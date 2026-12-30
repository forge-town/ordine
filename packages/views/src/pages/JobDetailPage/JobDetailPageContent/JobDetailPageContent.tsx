import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useCreate, useCustomMutation, useList, useOne } from "@refinedev/core";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Layers,
  Loader2,
  Package,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Workflow,
} from "lucide-react";
import { ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import {
  ExecutionJobSchema,
  ExecutionOverridesSchema,
  ExecutionPortValuesSchema,
  PipelineDefinitionSchema,
  RunRequestInputSchema,
  RunRequestReceiptSchema,
  type ExecutionEvent,
  type ExecutionJob,
  type ExecutionJobResult,
  type ExecutionJobSummary,
  type PipelineData,
  type RunRequestReceipt,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../../constants";
import { PageLoadingState } from "../../../components/PageLoadingState";
import {
  advanceAgentReplay,
  type AgentReplay,
} from "../../../components/ExecutionRequest/agentReplay";
import { mergeExecutionEvents } from "../../../execution/events";
import { registerOptimisticExecutionJob } from "../../../execution/executionActivity";
import { toastStore } from "../../../store/toastStore";
import { terminalStates, jobLabels } from "../../ExecutionWorkspacePage/useJobData";
import { useSelectableLocalRuntimes } from "../../CanvasPage/utils/useSelectableLocalRuntimes";
import { JobStateBadge } from "../../JobsPage/JobStateBadge";
import { JobTriggerBadge } from "../../JobsPage/JobTriggerBadge";
import { JobStepTimeline } from "../JobStepTimeline";
import { JobArtifactsPanel } from "../JobArtifactsPanel";
import { buildJobStepTimeline, formatJobDuration, formatTimestamp } from "../jobDetailUtils";

export interface JobDetailPageContentProps {
  jobId: string;
}

const HERO_ACCENT_BAR: Record<string, string> = {
  succeeded: "bg-emerald-500",
  running: "bg-cobalt animate-pulse motion-reduce:animate-none",
  queued: "bg-cobalt/70 animate-pulse motion-reduce:animate-none",
  failed: "bg-destructive",
  timed_out: "bg-destructive",
  interrupted: "bg-destructive",
  paused: "bg-amber-500",
  waiting_for_input: "bg-amber-500",
  cancelling: "bg-amber-500",
  cancelled: "bg-muted-foreground/50",
};

export const JobDetailPageContent = ({ jobId }: JobDetailPageContentProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const selectableRuntimes = useSelectableLocalRuntimes();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyControl, setBusyControl] = useState(false);
  const [isRerunning, setIsRerunning] = useState(false);
  const [retryingNodeId, setRetryingNodeId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const controlLockRef = useRef(false);

  const summaryQuery = useOne<ExecutionJobSummary>({
    dataProviderName: "execution",
    resource: "job-summaries",
    id: jobId,
    queryOptions: {
      retry: false,
      refetchInterval: (query) =>
        terminalStates.includes(query.state.data?.data.state ?? "") ? false : 1500,
    },
  });

  const jobQuery = useOne<ExecutionJob>({
    dataProviderName: "execution",
    resource: "jobs",
    id: jobId,
    queryOptions: {
      retry: false,
      refetchInterval: (query) =>
        terminalStates.includes(query.state.data?.data.state ?? "") ? false : 1500,
    },
  });

  const resultQuery = useOne<ExecutionJobResult>({
    dataProviderName: "execution",
    resource: "job-results",
    id: jobId,
    queryOptions: {
      retry: false,
      refetchInterval: (query) =>
        terminalStates.includes(query.state.data?.data.state ?? "") ? false : 1500,
    },
  });

  const summary = summaryQuery.result;
  const job = jobQuery.result;
  const currentState = job?.state ?? summary?.state;
  const isTerminal = currentState ? terminalStates.includes(currentState) : false;
  const isLive = Boolean(currentState && !isTerminal);

  const pipelineQuery = useOne<PipelineData>({
    resource: ResourceName.pipelines,
    id: summary?.pipelineId ?? "",
    queryOptions: {
      enabled: Boolean(summary?.pipelineId),
      retry: false,
    },
  });

  const [eventState, setEventState] = useState<{
    jobId: string;
    cursor: number;
    events: ExecutionEvent[];
    replies: Map<string, AgentReplay>;
  }>(() => ({
    jobId,
    cursor: 0,
    events: [],
    replies: new Map(),
  }));

  const eventsQuery = useList<ExecutionEvent>({
    dataProviderName: "execution",
    resource: "job-events",
    meta: {
      jobId,
      afterSequence: eventState.jobId === jobId ? eventState.cursor : 0,
    },
    pagination: { mode: "off" },
    queryOptions: {
      retry: false,
      refetchInterval: isTerminal ? false : 1500,
    },
  });

  useEffect(() => {
    setEventState({ jobId, cursor: 0, events: [], replies: new Map() });
  }, [jobId]);

  useEffect(() => {
    const incoming = eventsQuery.result.data.filter((event) => event.jobId === jobId);
    if (incoming.length === 0) return;
    setEventState((current) => {
      const baseEvents = current.jobId === jobId ? current.events : [];
      const baseCursor = current.jobId === jobId ? current.cursor : 0;
      const baseReplies =
        current.jobId === jobId ? current.replies : new Map<string, AgentReplay>();
      const maxSeq = Math.max(...incoming.map((event) => event.sequence));
      if (maxSeq <= baseCursor) return current;

      return {
        jobId,
        cursor: maxSeq,
        events: mergeExecutionEvents(jobId, baseEvents, incoming),
        replies: advanceAgentReplay(baseReplies, incoming, baseCursor),
      };
    });
  }, [eventsQuery.result.data, jobId]);

  useEffect(() => {
    if (!isLive) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);

    return () => clearInterval(timer);
  }, [isLive]);

  const { mutateAsync: controlJobMutate } = useCreate<ExecutionJob>({
    mutationOptions: { retry: false },
  });
  const { mutateAsync: retryStepMutate } = useCreate<ExecutionJob>({
    mutationOptions: { retry: false },
  });
  const { mutateAsync: publishCanvasMutate } = useCustomMutation({
    mutationOptions: { retry: false },
  });
  const { mutateAsync: createExecutionMutate } = useCreate<RunRequestReceipt>({
    mutationOptions: { retry: false },
  });

  const handleRefresh = () => {
    void summaryQuery.query.refetch();
    void jobQuery.query.refetch();
    void resultQuery.query.refetch();
    void eventsQuery.query.refetch();
  };

  const handleControl = async (action: "pause" | "resume" | "cancel") => {
    if (controlLockRef.current) return;
    controlLockRef.current = true;
    setBusyControl(true);
    const outcome = await ResultAsync.fromPromise(
      controlJobMutate({
        dataProviderName: "execution",
        resource: "job-control",
        values: { jobId, action },
        successNotification: false,
        errorNotification: false,
      }),
      (cause) => (cause instanceof Error ? cause.message : t("executionUi.runControlFailed")),
    );
    setBusyControl(false);
    controlLockRef.current = false;
    outcome.match(
      () => {
        toastStore.getState().addToast({
          type: "success",
          title: t("jobs.table.controlRequested", t("executionUi.controlRequestSent")),
        });
        handleRefresh();
      },
      (message) => {
        toastStore.getState().addToast({
          type: "error",
          title: t("jobs.table.actionFailed"),
          description: message,
        });
      },
    );
  };

  const handleRerun = async () => {
    const pipelineId = summary?.pipelineId;
    if (!pipelineId || isRerunning) return;
    setIsRerunning(true);

    const pipelineNodes = pipelineQuery.result?.nodes ?? [];
    const needsFallbackRuntime = pipelineNodes.some(
      (node) =>
        node.data.nodeType === "operation" && !node.data.executionOverrides?.runtimeConfigId,
    );
    const defaultRuntimeId = selectableRuntimes[0]?.id;
    const executionOverrides =
      needsFallbackRuntime && defaultRuntimeId ? { runtimeConfigId: defaultRuntimeId } : {};

    const outcome = await ResultAsync.fromPromise(
      (async () => {
        const publishedResponse = await publishCanvasMutate({
          url: "execution/publish-canvas",
          method: "post",
          values: { pipelineId, executionOverrides },
        });
        const publishedPayload = publishedResponse.data as {
          pipeline: unknown;
          inputs?: unknown;
          executionOverrides?: unknown;
        };
        const publishedPipeline = PipelineDefinitionSchema.parse(publishedPayload.pipeline);
        const request = RunRequestInputSchema.parse({
          apiVersion: 2,
          requestId: crypto.randomUUID(),
          pipelineId: publishedPipeline.id,
          expectedRevision: publishedPipeline.revision,
          inputs: ExecutionPortValuesSchema.parse(publishedPayload.inputs ?? {}),
          executionOverrides: ExecutionOverridesSchema.parse(
            publishedPayload.executionOverrides ?? {},
          ),
          deliveryRequirements: [],
        });

        const submission = await createExecutionMutate({
          dataProviderName: "execution",
          resource: "run-requests",
          values: request,
          successNotification: false,
          errorNotification: false,
        });
        const initialReceipt = RunRequestReceiptSchema.parse(submission.data);
        const approvedResponse =
          initialReceipt.state === "awaiting_approval"
            ? await createExecutionMutate({
                dataProviderName: "execution",
                resource: "approval-actions",
                values: { approvalId: initialReceipt.approvalId, action: "approve" },
                successNotification: false,
                errorNotification: false,
              })
            : null;
        const finalReceipt = approvedResponse
          ? RunRequestReceiptSchema.parse(approvedResponse.data)
          : initialReceipt;

        if (finalReceipt.state === "accepted") {
          registerOptimisticExecutionJob({
            jobId: finalReceipt.jobId,
            pipelineId: publishedPipeline.id,
            pipelineName: summary?.pipelineName ?? pipelineQuery.result?.name ?? pipelineId,
            pipelineRevision: publishedPipeline.revision,
            requestId: request.requestId,
            workspaceId: summary?.workspaceId ?? "default",
          });
        }

        return finalReceipt;
      })(),
      (cause) => (cause instanceof Error ? cause.message : "重新运行失败"),
    );

    setIsRerunning(false);

    outcome.match(
      (receipt) => {
        toastStore.getState().addToast({
          type: "success",
          title: `已重新启动「${summary?.pipelineName ?? pipelineId}」`,
        });
        if (receipt.state === "accepted") {
          void navigate({ to: "/pipelines/jobs/$jobId", params: { jobId: receipt.jobId } });
        }
      },
      (message) => {
        toastStore.getState().addToast({
          type: "error",
          title: "重新运行失败",
          description: message,
        });
      },
    );
  };

  const handleRetryStep = async (nodeId: string, stepLabel: string) => {
    if (retryingNodeId) return;
    setRetryingNodeId(nodeId);
    const outcome = await ResultAsync.fromPromise(
      retryStepMutate({
        dataProviderName: "execution",
        resource: "job-retry-step",
        values: { jobId, nodeId },
        successNotification: false,
        errorNotification: false,
      }).then((response) => ExecutionJobSchema.parse(response.data)),
      (cause) => (cause instanceof Error ? cause.message : "步骤重试失败"),
    );
    setRetryingNodeId(null);
    outcome.match(
      (createdJob) => {
        if (summary?.pipelineId) {
          registerOptimisticExecutionJob({
            jobId: createdJob.id,
            pipelineId: summary.pipelineId,
            pipelineName: summary.pipelineName ?? pipelineQuery.result?.name ?? summary.pipelineId,
            pipelineRevision: summary.pipelineRevision,
            requestId: createdJob.id,
            workspaceId: summary.workspaceId ?? "default",
          });
        }
        toastStore.getState().addToast({
          type: "success",
          title: `已从「${stepLabel}」恢复执行`,
        });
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

  const handleOpenCanvas = () => {
    if (!summary?.pipelineId) return;
    if (summary.sourceOperationId) {
      void navigate({
        to: "/pipelines/operations/$operationId",
        params: { operationId: summary.sourceOperationId },
      });

      return;
    }
    void navigate({ to: "/canvas", search: { id: summary.pipelineId } });
  };

  const handleCopyValue = (key: string, value: string) => {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    toastStore.getState().addToast({ type: "success", title: "已复制到剪贴板" });
    setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1500);
  };

  const handlePauseClick = () => void handleControl("pause");
  const handleResumeClick = () => void handleControl("resume");
  const handleCancelClick = () => void handleControl("cancel");
  const handleRerunClick = () => void handleRerun();

  const timeline = useMemo(
    () =>
      buildJobStepTimeline({
        events: eventState.events,
        pipelineNodes: pipelineQuery.result?.nodes,
        replies: eventState.replies,
        nowMs,
      }),
    [eventState.events, eventState.replies, nowMs, pipelineQuery.result?.nodes],
  );

  const currentResult =
    resultQuery.result?.jobId === jobId && !resultQuery.query.error ? resultQuery.result : null;
  const artifacts =
    currentResult?.artifacts.filter(
      (artifact) => artifact.jobId === jobId && artifact.state === "published",
    ) ?? [];

  const isLoadingInitial =
    summaryQuery.query.isLoading && jobQuery.query.isLoading && !summary && !job;

  if (isLoadingInitial) {
    return (
      <div className="flex h-full flex-col overflow-hidden bg-background">
        <PageLoadingState variant="job-detail" />
      </div>
    );
  }

  if ((jobQuery.query.isError && summaryQuery.query.isError) || (!job && !summary)) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
        <div className="flex size-12 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="mt-4 text-base font-semibold text-foreground">无法加载运行详情</h1>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {jobQuery.query.error?.message ??
            summaryQuery.query.error?.message ??
            "未找到对应的运行记录。"}
        </p>
        <div className="mt-5 flex items-center gap-2">
          <Button
            nativeButton={false}
            render={<Link to="/pipelines/jobs" />}
            size="sm"
            variant="outline"
          >
            <ArrowLeft className="size-3.5" />
            返回运行记录
          </Button>
          <Button size="sm" type="button" onClick={handleRefresh}>
            <RefreshCw className="size-3.5" />
            重新加载
          </Button>
        </div>
      </div>
    );
  }

  const pipelineTitle = summary?.pipelineName ?? pipelineQuery.result?.name ?? jobId;
  const startedAt = job?.startedAt ?? summary?.startedAt;
  const finishedAt = job?.finishedAt ?? summary?.finishedAt;
  const createdAt = job?.createdAt ?? summary?.createdAt;
  const elapsedLabel = formatJobDuration(startedAt, finishedAt, nowMs);
  const accentClass = currentState ? (HERO_ACCENT_BAR[currentState] ?? "bg-border") : "bg-border";
  const displayProgress =
    currentState === "succeeded" ? 100 : timeline.totalCount > 0 ? timeline.progressPercent : 0;

  return (
    <div
      className="flex h-full flex-col overflow-hidden bg-background"
      data-testid="job-detail-page"
    >
      {/* Slim Unified Header with Clean Breadcrumb */}
      <header
        className="flex h-[38px] shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-background px-4 sm:px-7"
        data-slot="page-top-bar"
        data-tauri-drag-region=""
      >
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-1.5 text-[13px] leading-none"
        >
          <Link
            className="inline-flex h-7 shrink-0 items-center rounded-md px-1 -ml-1 text-[13px] font-medium leading-none text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
            data-testid="job-detail-back"
            to="/pipelines/jobs"
          >
            运行记录
          </Link>
          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/45" />
          <h1 className="truncate text-[13.5px] font-semibold leading-none tracking-[-0.015em] text-foreground">
            {pipelineTitle}
          </h1>
          {currentState ? (
            <span className="ml-1 inline-flex shrink-0 items-center">
              <JobStateBadge state={currentState} />
            </span>
          ) : null}
          {summary ? (
            <span className="hidden h-5 shrink-0 items-center rounded border border-border bg-surface-2 px-1.5 font-mono text-[10.5px] leading-none text-muted-foreground sm:inline-flex">
              r{summary.pipelineRevision}
            </span>
          ) : null}
          {summary ? (
            <JobTriggerBadge className="hidden shrink-0 sm:inline-flex" job={summary} />
          ) : null}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          {isLive ? (
            <>
              {currentState === "running" ? (
                <Button
                  className="h-7 px-2.5 text-xs"
                  disabled={busyControl}
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={handlePauseClick}
                >
                  <Pause className="size-3" />
                  <span>{t("executionUi.pause")}</span>
                </Button>
              ) : null}
              {currentState === "paused" ? (
                <Button
                  className="h-7 px-2.5 text-xs"
                  disabled={busyControl}
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={handleResumeClick}
                >
                  <Play className="size-3" />
                  <span>{t("executionUi.continue")}</span>
                </Button>
              ) : null}
              <Button
                className="h-7 px-2.5 text-xs"
                disabled={busyControl || currentState === "cancelling"}
                size="sm"
                type="button"
                variant="outline"
                onClick={handleCancelClick}
              >
                <Square className="size-3" />
                <span>
                  {currentState === "cancelling"
                    ? t("executionUi.stopping")
                    : t("executionUi.stop")}
                </span>
              </Button>
            </>
          ) : summary?.pipelineId ? (
            <Button
              className="h-7 px-2.5 text-xs"
              data-testid="job-detail-rerun"
              disabled={isRerunning}
              size="sm"
              type="button"
              onClick={handleRerunClick}
            >
              {isRerunning ? (
                <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
              ) : (
                <RotateCcw className="size-3" />
              )}
              <span>{isRerunning ? "启动中..." : "重新运行"}</span>
            </Button>
          ) : null}

          {summary?.pipelineId ? (
            <Button
              className="h-7 px-2.5 text-xs"
              data-testid="job-detail-open-canvas"
              size="sm"
              type="button"
              variant="outline"
              onClick={handleOpenCanvas}
            >
              <Workflow className="size-3" />
              <span>打开画布</span>
            </Button>
          ) : null}

          <Button
            aria-label="刷新"
            className="size-7"
            size="icon-sm"
            type="button"
            variant="ghost"
            onClick={handleRefresh}
          >
            <RefreshCw className="size-3.5" />
          </Button>
        </div>
      </header>

      {/* Scrollable Page Content */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* Hero Telemetry Card */}
          <section className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className={cn("h-0.5 w-full", accentClass)} />
            <div className="space-y-4 p-5">
              {/* Progress Bar */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "inline-block size-2 rounded-full",
                        currentState === "succeeded"
                          ? "bg-emerald-500"
                          : isLive
                            ? "bg-cobalt animate-pulse motion-reduce:animate-none"
                            : currentState === "failed" ||
                                currentState === "timed_out" ||
                                currentState === "interrupted"
                              ? "bg-destructive"
                              : "bg-muted-foreground/50",
                      )}
                    />
                    <span className="text-sm font-semibold text-foreground">
                      {currentState
                        ? t("executionUi.jobState." + currentState, {
                            defaultValue: jobLabels[currentState],
                          })
                        : "加载中"}
                    </span>
                    {isLive ? (
                      <span className="text-xs text-muted-foreground">正在自动执行中...</span>
                    ) : null}
                  </div>
                  <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                    {timeline.totalCount > 0
                      ? `${timeline.completedCount} / ${timeline.totalCount} 步 · ${displayProgress}%`
                      : `${displayProgress}%`}
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      currentState === "failed" ||
                        currentState === "timed_out" ||
                        currentState === "interrupted"
                        ? "bg-destructive"
                        : currentState === "succeeded"
                          ? "bg-emerald-500"
                          : "bg-cobalt",
                    )}
                    style={{ width: `${Math.max(isLive ? 10 : 0, displayProgress)}%` }}
                  />
                </div>
              </div>

              {/* 4 KPI Metrics */}
              <div className="grid grid-cols-2 divide-y divide-border/60 rounded-lg border border-border/70 bg-surface-2/50 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Activity className="size-3" />
                    <span>当前状态</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-foreground">
                    {currentState
                      ? t("executionUi.jobState." + currentState, {
                          defaultValue: jobLabels[currentState],
                        })
                      : "—"}
                  </div>
                </div>
                <div className="px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock className="size-3" />
                    <span>总耗时</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                    {elapsedLabel}
                  </div>
                </div>
                <div className="px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Layers className="size-3" />
                    <span>步骤进度</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                    {timeline.totalCount > 0
                      ? `${timeline.completedCount} / ${timeline.totalCount}`
                      : "—"}
                  </div>
                </div>
                <div className="px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Package className="size-3" />
                    <span>生成产物</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                    {artifacts.length}
                  </div>
                </div>
              </div>

              {/* Error Banner if Failed */}
              {job?.error ? (
                <div
                  className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-xs text-destructive"
                  role="alert"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-medium">
                      <span>{job.error.code}</span>
                      <span className="rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-[10px]">
                        {job.error.stage}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap break-words leading-5">{job.error.message}</p>
                  </div>
                </div>
              ) : null}

              {/* Metadata Footer */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-border/60 pt-3 font-mono text-[11px] text-muted-foreground">
                {summary ? (
                  <span className="inline-flex items-center gap-1.5 font-sans">
                    <span className="text-muted-foreground">触发来源</span>
                    <JobTriggerBadge job={summary} />
                  </span>
                ) : null}
                <span>创建 {formatTimestamp(createdAt)}</span>
                <span>开始 {formatTimestamp(startedAt)}</span>
                <span>结束 {formatTimestamp(finishedAt)}</span>
                <Button
                  unstyled
                  className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
                  type="button"
                  onClick={() => handleCopyValue("jobId", jobId)}
                >
                  <span>Job: {jobId.slice(0, 12)}</span>
                  {copiedKey === "jobId" ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Copy className="size-3 opacity-65" />
                  )}
                </Button>
                {summary?.requestId ? (
                  <Button
                    unstyled
                    className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
                    type="button"
                    onClick={() => handleCopyValue("requestId", summary.requestId)}
                  >
                    <span>Req: {summary.requestId.slice(0, 12)}</span>
                    {copiedKey === "requestId" ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3 opacity-65" />
                    )}
                  </Button>
                ) : null}
              </div>
            </div>
          </section>

          {/* Main 2-Column Workspace */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-8">
              <JobStepTimeline
                canRetryStep={isTerminal}
                retryingNodeId={retryingNodeId}
                steps={timeline.steps}
                onRetryStep={handleRetryStep}
              />
            </div>
            <div className="min-w-0 space-y-4 lg:col-span-4">
              <JobArtifactsPanel artifacts={artifacts} outputs={currentResult?.outputs} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
