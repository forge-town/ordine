import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useCreate, useList } from "@refinedev/core";
import { ResultAsync } from "neverthrow";
import { useStore } from "zustand";
import {
  ExecutionJobSchema,
  type ExecutionJob,
  type ExecutionJobSummary,
  type PipelineData,
  type PipelineNode,
} from "@repo/schemas";
import { ResourceName } from "../../constants";
import {
  executionActivityStore,
  reconcileOptimisticExecutionJobs,
  registerOptimisticExecutionJob,
  setActiveExecutionJobCount,
} from "../../execution/executionActivity";
import { useWorkspaceFilters, useWorkspaceId } from "../../hooks/useWorkspace";
import { toastStore } from "../../store/toastStore";

export const ACTIVE_JOB_STATES = new Set<ExecutionJobSummary["state"]>([
  "queued",
  "running",
  "waiting_for_input",
  "paused",
  "cancelling",
]);

export const formatJobElapsed = (job: ExecutionJobSummary, nowMs: number): string => {
  const startRaw = job.startedAt ?? job.createdAt;
  if (!startRaw) return "";
  const start = new Date(startRaw).getTime();
  const end = job.finishedAt ? new Date(job.finishedAt).getTime() : nowMs;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "";
  const seconds = Math.max(0, end - start) / 1000;
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);

  return `${minutes}m${String(rem).padStart(2, "0")}s`;
};

export const useWorkspaceExecutionJobs = () => {
  const navigate = useNavigate();
  const workspaceId = useWorkspaceId();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [retryingStepKey, setRetryingStepKey] = useState<string | null>(null);

  const { mutateAsync: retryStepMutate } = useCreate<ExecutionJob>({
    mutationOptions: { retry: false },
  });

  const refreshVersion = useStore(executionActivityStore, (state) => state.refreshVersion);
  const optimisticJobs = useStore(executionActivityStore, (state) => state.optimisticJobs);

  const { result: jobsResult, query: jobsQuery } = useList<ExecutionJobSummary>({
    dataProviderName: "execution",
    resource: "job-summaries",
    pagination: { mode: "off" },
    queryOptions: {
      retry: false,
      refetchOnWindowFocus: false,
      refetchInterval: (query) => {
        if (query.state.status === "error") return 5000;
        const rows = query.state.data?.data ?? [];

        return rows.some((job) => ACTIVE_JOB_STATES.has(job.state)) ? 1500 : 5000;
      },
    },
  });

  const { result: pipelinesResult } = useList<PipelineData>({
    filters: useWorkspaceFilters(),
    resource: ResourceName.pipelines,
  });

  useEffect(() => {
    if (refreshVersion === 0) return;
    void jobsQuery?.refetch?.();
  }, [jobsQuery, refreshVersion]);

  useEffect(() => {
    if (jobsResult.data.length === 0) return;
    reconcileOptimisticExecutionJobs(jobsResult.data.map((job) => job.id));
  }, [jobsResult.data]);

  const { pipelineNameById, pipelineNodesById } = useMemo(() => {
    const names = new Map<string, string>();
    const nodes = new Map<string, readonly PipelineNode[]>();
    for (const pipeline of pipelinesResult.data) {
      names.set(pipeline.id, pipeline.name);
      nodes.set(pipeline.id, pipeline.nodes);
    }

    return { pipelineNameById: names, pipelineNodesById: nodes };
  }, [pipelinesResult.data]);

  const { activeJobs, completedJobs, jobById } = useMemo(() => {
    const byId = new Map<string, ExecutionJobSummary>();
    for (const job of jobsResult.data) {
      if (job.workspaceId === workspaceId || (!job.workspaceId && workspaceId === "default")) {
        byId.set(job.id, job);
      }
    }
    for (const optimistic of optimisticJobs) {
      if (optimistic.workspaceId === workspaceId && !byId.has(optimistic.id)) {
        byId.set(optimistic.id, optimistic);
      }
    }

    const sorted = [...byId.values()].sort((left, right) => {
      const leftTs = new Date(left.startedAt ?? left.createdAt).getTime();
      const rightTs = new Date(right.startedAt ?? right.createdAt).getTime();

      return rightTs - leftTs;
    });

    return {
      activeJobs: sorted.filter((job) => ACTIVE_JOB_STATES.has(job.state)).slice(0, 8),
      completedJobs: sorted.filter((job) => !ACTIVE_JOB_STATES.has(job.state)).slice(0, 8),
      jobById: byId,
    };
  }, [jobsResult.data, optimisticJobs, workspaceId]);

  const hasActiveJobs = activeJobs.length > 0;

  useEffect(() => {
    setActiveExecutionJobCount(activeJobs.length);
  }, [activeJobs.length]);

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);

    return () => clearInterval(timer);
  }, [hasActiveJobs]);

  const handleRetryStep = async (
    job: ExecutionJobSummary,
    nodeId: string,
    stepLabel: string,
    onDone?: () => void,
  ) => {
    if (retryingStepKey) return;
    const stepKey = `${job.id}:${nodeId}`;
    setRetryingStepKey(stepKey);
    const outcome = await ResultAsync.fromPromise(
      retryStepMutate({
        dataProviderName: "execution",
        resource: "job-retry-step",
        values: { jobId: job.id, nodeId },
        successNotification: false,
        errorNotification: false,
      }).then((response) => ExecutionJobSchema.parse(response.data)),
      (cause) => (cause instanceof Error ? cause.message : "步骤重试失败"),
    );
    setRetryingStepKey(null);
    outcome.match(
      (createdJob) => {
        registerOptimisticExecutionJob({
          jobId: createdJob.id,
          pipelineId: job.pipelineId,
          pipelineName: job.pipelineName,
          pipelineRevision: job.pipelineRevision,
          requestId: createdJob.id,
          workspaceId: job.workspaceId ?? workspaceId,
        });
        toastStore.getState().addToast({
          type: "success",
          title: `已从「${stepLabel}」恢复执行`,
        });
        onDone?.();
        void navigate({ to: "/pipelines/jobs/$jobId", params: { jobId: createdJob.id } });
      },
      (message) => {
        toastStore.getState().addToast({
          type: "error",
          title: "步骤重试失败",
          description: message,
        });
      },
    );
  };

  return {
    workspaceId,
    activeJobs,
    completedJobs,
    jobById,
    nowMs,
    pipelines: pipelinesResult.data,
    pipelineNameById,
    pipelineNodesById,
    retryingStepKey,
    handleRetryStep,
  };
};
