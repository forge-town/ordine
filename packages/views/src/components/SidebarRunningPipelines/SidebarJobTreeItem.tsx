import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useList } from "@refinedev/core";
import {
  Activity,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import type { ExecutionEvent, ExecutionJobSummary, PipelineNode } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@repo/ui/collapsible";
import { SidebarMenuButton, SidebarMenuItem } from "@repo/ui/sidebar";
import { cn } from "@repo/ui/lib/utils";
import type { AgentReplay } from "../ExecutionRequest/agentReplay";
import { buildJobStepTimeline, type JobStepState } from "../../pages/JobDetailPage/jobDetailUtils";

const EMPTY_REPLIES: ReadonlyMap<string, AgentReplay> = new Map();

export interface SidebarJobTreeItemProps {
  expanded: boolean;
  isActive: boolean;
  isRunning: boolean;
  job: ExecutionJobSummary;
  nowMs: number;
  pipelineNodes?: readonly PipelineNode[];
  retryingStepKey?: string | null;
  sidebarCollapsed: boolean;
  onNavigate?: () => void;
  onRetryStep?: (job: ExecutionJobSummary, nodeId: string, stepLabel: string) => void;
  onToggleExpand: (jobId: string) => void;
}

const formatElapsed = (job: ExecutionJobSummary, nowMs: number): string => {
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

const formatStepDuration = (durationMs: number | null): string => {
  if (durationMs === null || !Number.isFinite(durationMs)) return "";
  const seconds = Math.max(0, durationMs) / 1000;
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);

  return `${minutes}m${String(rem).padStart(2, "0")}s`;
};

const renderJobStatusIndicator = (state: ExecutionJobSummary["state"]) => {
  if (state === "running" || state === "queued" || state === "cancelling") {
    return (
      <Loader2 className="size-3.5 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
    );
  }
  if (state === "waiting_for_input" || state === "paused") {
    return <Clock className="size-3.5 shrink-0 text-amber-500" />;
  }
  if (state === "succeeded") {
    return <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />;
  }
  if (state === "failed" || state === "timed_out" || state === "interrupted") {
    return <XCircle className="size-3.5 shrink-0 text-destructive" />;
  }

  return <Activity className="size-3.5 shrink-0 text-muted-foreground" />;
};

const renderStepStatusIndicator = (state: JobStepState) => {
  if (state === "running") {
    return (
      <Loader2 className="size-3 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
    );
  }
  if (state === "succeeded") {
    return <CheckCircle2 className="size-3 shrink-0 text-emerald-500" />;
  }
  if (state === "failed" || state === "timed_out" || state === "interrupted") {
    return <XCircle className="size-3 shrink-0 text-destructive" />;
  }
  if (state === "waiting_for_input" || state === "queued") {
    return <Clock className="size-3 shrink-0 text-amber-500" />;
  }

  return <Circle className="size-2.5 shrink-0 text-muted-foreground/45" />;
};

export const SidebarJobTreeItem = ({
  expanded,
  isActive,
  isRunning,
  job,
  nowMs,
  pipelineNodes,
  retryingStepKey,
  sidebarCollapsed,
  onNavigate: handleNavigate,
  onRetryStep: handleRetryStep,
  onToggleExpand,
}: SidebarJobTreeItemProps) => {
  const shouldFetchEvents = expanded && !sidebarCollapsed;
  const { result: eventsResult } = useList<ExecutionEvent>({
    dataProviderName: "execution",
    resource: "job-events",
    meta: {
      jobId: job.id,
      afterSequence: 0,
    },
    pagination: { mode: "off" },
    queryOptions: {
      enabled: shouldFetchEvents,
      retry: false,
      refetchOnWindowFocus: false,
      refetchInterval: shouldFetchEvents && isRunning ? 1500 : false,
    },
  });

  const jobEvents = useMemo(
    () => eventsResult.data.filter((event) => event.jobId === job.id),
    [eventsResult.data, job.id],
  );

  const timeline = useMemo(
    () =>
      buildJobStepTimeline({
        events: jobEvents,
        pipelineNodes,
        replies: EMPTY_REPLIES,
        nowMs,
      }),
    [jobEvents, nowMs, pipelineNodes],
  );

  const elapsed = formatElapsed(job, nowMs);
  const handleOpenChange = () => onToggleExpand(job.id);

  if (sidebarCollapsed) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          className={cn(
            "h-8 gap-2 text-xs group-data-[collapsible=icon]/sidebar:justify-center",
            isRunning && !isActive && "bg-cobalt/[0.06] text-foreground",
          )}
          data-testid={`sidebar-job-${job.id}`}
          isActive={isActive}
          render={
            <Link
              params={{ jobId: job.id }}
              preload="intent"
              preloadDelay={30}
              to="/pipelines/jobs/$jobId"
              onClick={handleNavigate}
            />
          }
          tooltip={elapsed ? `${job.pipelineName} · ${elapsed}` : job.pipelineName}
        >
          {renderJobStatusIndicator(job.state)}
          <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]/sidebar:hidden">
            {job.pipelineName}
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  return (
    <SidebarMenuItem>
      <Collapsible open={expanded} onOpenChange={handleOpenChange}>
        <div
          className={cn(
            "group/job-row flex h-8 items-center gap-0.5 rounded-md pr-0 pl-0.5 text-xs transition-colors",
            isActive
              ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
              : isRunning
                ? "bg-cobalt/[0.06] text-foreground hover:bg-cobalt/[0.1]"
                : "text-sidebar-foreground/85 hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground",
          )}
        >
          <CollapsibleTrigger
            aria-label={
              expanded ? `收起 ${job.pipelineName} 步骤` : `展开 ${job.pipelineName} 步骤`
            }
            className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center bg-transparent text-muted-foreground/75 outline-none transition-colors group-hover/job-row:text-foreground/80 focus-visible:ring-2 focus-visible:ring-sidebar-ring"
            data-testid={`sidebar-job-toggle-${job.id}`}
            type="button"
          >
            <ChevronRight
              className={cn(
                "size-3 transition-transform duration-200 ease-out motion-reduce:transition-none",
                expanded && "rotate-90",
              )}
            />
          </CollapsibleTrigger>

          <Link
            className="flex min-w-0 flex-1 items-center gap-1.5 py-1"
            data-testid={`sidebar-job-${job.id}`}
            params={{ jobId: job.id }}
            preload="intent"
            preloadDelay={30}
            to="/pipelines/jobs/$jobId"
            onClick={handleNavigate}
          >
            {renderJobStatusIndicator(job.state)}
            <span className="min-w-0 flex-1 truncate font-medium">{job.pipelineName}</span>
            {elapsed ? (
              <span
                className={cn(
                  "flex min-w-7 shrink-0 items-center justify-center px-1 font-mono text-[10px] tabular-nums",
                  isRunning ? "text-cobalt" : "text-muted-foreground",
                )}
              >
                {elapsed}
              </span>
            ) : null}
          </Link>
        </div>

        <CollapsiblePanel>
          <div
            className="mt-0.5 mb-1 ml-[13px] space-y-0.5 border-l border-sidebar-border/80 pl-2"
            data-testid={`sidebar-job-steps-${job.id}`}
          >
            {timeline.steps.length === 0 ? (
              <div className="flex items-center gap-1.5 px-1.5 py-1 text-[11px] text-muted-foreground/75">
                {isRunning ? (
                  <>
                    <Loader2 className="size-3 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
                    <span>正在准备步骤…</span>
                  </>
                ) : (
                  <span>暂无步骤记录</span>
                )}
              </div>
            ) : (
              timeline.steps.map((step, index) => {
                const duration = formatStepDuration(step.durationMs);
                const isStepRunning = step.state === "running";
                const isStepFailed =
                  step.state === "failed" ||
                  step.state === "timed_out" ||
                  step.state === "interrupted";
                const canRetryStep =
                  !isRunning &&
                  Boolean(handleRetryStep) &&
                  (isStepFailed || step.state === "cancelled" || step.state === "skipped");
                const stepKey = `${job.id}:${step.nodeId}`;
                const isRetryingThisStep = retryingStepKey === stepKey;
                const handleStepRetryClick = () => {
                  handleRetryStep?.(job, step.nodeId, step.label);
                };

                return (
                  <div
                    key={step.nodeId}
                    className={cn(
                      "group/step-row relative flex items-center rounded-md transition-colors hover:bg-sidebar-accent/70",
                      isStepRunning
                        ? "bg-cobalt/[0.08] font-medium text-foreground"
                        : isStepFailed
                          ? "text-destructive"
                          : step.state === "succeeded"
                            ? "text-foreground/80"
                            : "text-muted-foreground/75",
                    )}
                  >
                    <Link
                      className="flex min-w-0 flex-1 items-center gap-1.5 py-1 pl-1.5 pr-0 text-[11px] leading-tight"
                      data-testid={`sidebar-job-step-${job.id}-${step.nodeId}`}
                      params={{ jobId: job.id }}
                      preload="intent"
                      preloadDelay={30}
                      to="/pipelines/jobs/$jobId"
                      onClick={handleNavigate}
                    >
                      {renderStepStatusIndicator(step.state)}
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground/70">
                        {index + 1}.
                      </span>
                      <span className="min-w-0 flex-1 truncate">{step.label}</span>
                    </Link>
                    {canRetryStep ? (
                      <div className="relative flex h-6 min-w-7 shrink-0 items-center justify-center">
                        {duration ? (
                          <span
                            className={cn(
                              "px-1 font-mono text-[10px] tabular-nums text-muted-foreground/70 transition-opacity",
                              isRetryingThisStep
                                ? "opacity-0"
                                : "group-hover/step-row:opacity-0 group-focus-within/step-row:opacity-0",
                            )}
                          >
                            {duration}
                          </span>
                        ) : null}
                        <Button
                          aria-label={`从 ${step.label} 重试`}
                          className={cn(
                            "absolute inset-y-0 right-0 my-auto size-7 rounded-md transition-opacity active:translate-y-0!",
                            isStepFailed
                              ? "text-destructive hover:bg-destructive/12 hover:text-destructive"
                              : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
                            isRetryingThisStep
                              ? "opacity-100"
                              : "opacity-0 group-hover/step-row:opacity-100 group-focus-within/step-row:opacity-100",
                          )}
                          data-testid={`sidebar-job-step-retry-${job.id}-${step.nodeId}`}
                          disabled={Boolean(retryingStepKey)}
                          size="icon-sm"
                          title="从此步重试"
                          type="button"
                          variant="ghost"
                          onClick={handleStepRetryClick}
                        >
                          {isRetryingThisStep ? (
                            <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
                          ) : (
                            <RotateCcw className="size-3" />
                          )}
                        </Button>
                      </div>
                    ) : duration || step.reused ? (
                      <span
                        className={cn(
                          "flex min-w-7 shrink-0 items-center justify-center px-1 font-mono text-[10px] tabular-nums",
                          isStepRunning ? "text-cobalt" : "text-muted-foreground/70",
                        )}
                      >
                        {step.reused ? "复用" : duration}
                      </span>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </CollapsiblePanel>
      </Collapsible>
    </SidebarMenuItem>
  );
};
