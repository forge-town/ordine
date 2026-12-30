import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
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
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarSeparator,
  useSidebar,
} from "@repo/ui/sidebar";
import { ResourceName } from "../../constants";
import {
  executionActivityStore,
  reconcileOptimisticExecutionJobs,
  registerOptimisticExecutionJob,
  setActiveExecutionJobCount,
} from "../../execution/executionActivity";
import { useWorkspaceFilters, useWorkspaceId } from "../../hooks/useWorkspace";
import { toastStore } from "../../store/toastStore";
import { SidebarJobTreeItem } from "./SidebarJobTreeItem";

export interface SidebarRunningPipelinesProps {
  currentPath: string;
  onNavigate?: () => void;
}

const ACTIVE_JOB_STATES = new Set([
  "queued",
  "running",
  "waiting_for_input",
  "paused",
  "cancelling",
]);

export const SidebarRunningPipelines = ({
  currentPath,
  onNavigate: handleNavigate,
}: SidebarRunningPipelinesProps) => {
  const navigate = useNavigate();
  const workspaceId = useWorkspaceId();
  const { state: sidebarState } = useSidebar();
  const sidebarCollapsed = sidebarState === "collapsed";
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [expandOverrides, setExpandOverrides] = useState<Record<string, boolean>>({});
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

  const pipelineNodesById = useMemo(() => {
    const map = new Map<string, readonly PipelineNode[]>();
    for (const pipeline of pipelinesResult.data) {
      map.set(pipeline.id, pipeline.nodes);
    }

    return map;
  }, [pipelinesResult.data]);

  const { activeJobs, completedJobs } = useMemo(() => {
    const byId = new Map<string, ExecutionJobSummary>();
    for (const job of jobsResult.data) {
      if (job.workspaceId === workspaceId) {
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
      completedJobs: sorted.filter((job) => !ACTIVE_JOB_STATES.has(job.state)).slice(0, 6),
    };
  }, [jobsResult.data, optimisticJobs, workspaceId]);

  const hasActiveJobs = activeJobs.length > 0;
  const hasCompletedJobs = completedJobs.length > 0;

  useEffect(() => {
    setActiveExecutionJobCount(activeJobs.length);
  }, [activeJobs.length]);

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);

    return () => clearInterval(timer);
  }, [hasActiveJobs]);

  const handleToggleExpand = (jobId: string) => {
    setExpandOverrides((current) => {
      const isJobRunning = activeJobs.some((job) => job.id === jobId);
      const isJobRouteActive = currentPath === `/pipelines/jobs/${jobId}`;
      const currentExpanded = current[jobId] ?? (isJobRunning || isJobRouteActive);

      return { ...current, [jobId]: !currentExpanded };
    });
  };

  const handleRetryStep = async (job: ExecutionJobSummary, nodeId: string, stepLabel: string) => {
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
        handleNavigate?.();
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

  if (!hasActiveJobs && !hasCompletedJobs) return null;

  return (
    <div data-testid="sidebar-running-pipelines">
      {hasActiveJobs ? (
        <>
          <SidebarSeparator className="my-1" />
          <SidebarGroup className="overflow-hidden px-2 py-1" data-testid="sidebar-running-section">
            <SidebarGroupLabel className="flex items-center justify-between gap-2 pl-2 pr-0 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground group-data-[collapsible=icon]/sidebar:pointer-events-none">
              <span className="flex items-center gap-1.5 truncate">
                <span className="inline-block size-1.5 rounded-full bg-cobalt animate-pulse motion-reduce:animate-none" />
                <span>正在运行</span>
              </span>
              <span className="flex w-7 shrink-0 items-center justify-center">
                <span className="rounded-full bg-cobalt/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-cobalt">
                  {activeJobs.length}
                </span>
              </span>
            </SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {activeJobs.map((job) => {
                  const isActive = currentPath === `/pipelines/jobs/${job.id}`;
                  const expanded = expandOverrides[job.id] ?? true;

                  return (
                    <SidebarJobTreeItem
                      key={job.id}
                      isRunning
                      expanded={expanded}
                      isActive={isActive}
                      job={job}
                      nowMs={nowMs}
                      pipelineNodes={pipelineNodesById.get(job.pipelineId)}
                      sidebarCollapsed={sidebarCollapsed}
                      onNavigate={handleNavigate}
                      onToggleExpand={handleToggleExpand}
                    />
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </>
      ) : null}

      {hasCompletedJobs ? (
        <>
          <SidebarSeparator className="my-1" />
          <SidebarGroup
            className="overflow-hidden px-2 py-1"
            data-testid="sidebar-completed-section"
          >
            <SidebarGroupLabel className="flex items-center justify-between gap-2 pl-2 pr-0 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground group-data-[collapsible=icon]/sidebar:pointer-events-none">
              <Link
                className="truncate transition-colors hover:text-foreground"
                to="/pipelines/jobs"
                onClick={handleNavigate}
              >
                已完成
              </Link>
              <span className="flex w-7 shrink-0 items-center justify-center font-mono text-[10px] tabular-nums text-muted-foreground/70">
                {completedJobs.length}
              </span>
            </SidebarGroupLabel>

            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {completedJobs.map((job) => {
                  const isActive = currentPath === `/pipelines/jobs/${job.id}`;
                  const expanded = expandOverrides[job.id] ?? isActive;

                  return (
                    <SidebarJobTreeItem
                      key={job.id}
                      expanded={expanded}
                      isActive={isActive}
                      isRunning={false}
                      job={job}
                      nowMs={nowMs}
                      pipelineNodes={pipelineNodesById.get(job.pipelineId)}
                      retryingStepKey={retryingStepKey}
                      sidebarCollapsed={sidebarCollapsed}
                      onNavigate={handleNavigate}
                      onRetryStep={handleRetryStep}
                      onToggleExpand={handleToggleExpand}
                    />
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </>
      ) : null}
    </div>
  );
};
