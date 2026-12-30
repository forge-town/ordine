import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Activity, ArrowRight } from "lucide-react";
import type { ExecutionJobSummary, PipelineNode } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/popover";
import { cn } from "@repo/ui/lib/utils";
import { ExecutionPopoverJobItem } from "./ExecutionPopoverJobItem";

export interface ExecutionHistoryPopoverProps {
  activeJobs: readonly ExecutionJobSummary[];
  align?: "start" | "center" | "end";
  compact?: boolean;
  completedJobs: readonly ExecutionJobSummary[];
  currentPath: string;
  nowMs: number;
  pipelineNodesById: ReadonlyMap<string, readonly PipelineNode[]>;
  retryingStepKey: string | null;
  side?: "top" | "bottom";
  onRetryStep: (
    job: ExecutionJobSummary,
    nodeId: string,
    stepLabel: string,
    onDone?: () => void,
  ) => Promise<void>;
}

export const ExecutionHistoryPopover = ({
  activeJobs,
  align = "start",
  compact = true,
  completedJobs,
  currentPath,
  nowMs,
  pipelineNodesById,
  retryingStepKey,
  side = "top",
  onRetryStep,
}: ExecutionHistoryPopoverProps) => {
  const [open, setOpen] = useState(false);
  const [expandOverrides, setExpandOverrides] = useState<Record<string, boolean>>({});
  const hasActiveJobs = activeJobs.length > 0;
  const hasCompletedJobs = completedJobs.length > 0;
  const totalRecent = activeJobs.length + completedJobs.length;

  const handleToggleExpand = (jobId: string) => {
    setExpandOverrides((current) => {
      const isJobRunning = activeJobs.some((job) => job.id === jobId);
      const isJobRouteActive = currentPath === `/pipelines/jobs/${jobId}`;
      const currentExpanded = current[jobId] ?? (isJobRunning || isJobRouteActive);

      return { ...current, [jobId]: !currentExpanded };
    });
  };

  const handleOpenChange = (nextOpen: boolean) => setOpen(nextOpen);
  const handleClosePopover = () => setOpen(false);
  const handleJobRetryStep = (job: ExecutionJobSummary, nodeId: string, stepLabel: string) => {
    void onRetryStep(job, nodeId, stepLabel, handleClosePopover);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            aria-label={hasActiveJobs ? `正在运行 ${activeJobs.length} 个任务` : "执行记录"}
            className={cn(
              compact
                ? "h-5 gap-1.5 rounded px-1.5 text-[11px] font-medium"
                : "h-7 gap-1.5 rounded-md px-2 text-xs font-medium",
              hasActiveJobs
                ? "bg-cobalt/12 text-cobalt hover:bg-cobalt/18 hover:text-cobalt"
                : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
            )}
            data-testid="workspace-execution-trigger"
            size="sm"
            type="button"
            variant="ghost"
          />
        }
      >
        {hasActiveJobs ? (
          <>
            <span className="inline-block size-1.5 rounded-full bg-cobalt animate-pulse motion-reduce:animate-none" />
            <span>运行中</span>
            <span className="font-mono text-[10.5px] font-semibold tabular-nums">
              {activeJobs.length}
            </span>
          </>
        ) : (
          <>
            <Activity className="size-3 shrink-0" />
            <span>执行</span>
            {totalRecent > 0 ? (
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground/80">
                {totalRecent}
              </span>
            ) : null}
          </>
        )}
      </PopoverTrigger>

      <PopoverContent
        align={align}
        className="w-80 max-w-[calc(100vw-1rem)] overflow-hidden p-2"
        data-testid="workspace-execution-popover"
        side={side}
        sideOffset={6}
      >
        <div className="max-h-[380px] space-y-2 overflow-x-hidden overflow-y-auto pr-0.5 [scrollbar-gutter:stable]">
          {hasActiveJobs ? (
            <section data-testid="execution-popover-running-section">
              <div className="mb-1 flex items-center justify-between px-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block size-1.5 rounded-full bg-cobalt animate-pulse motion-reduce:animate-none" />
                  <span>正在运行</span>
                </span>
                <span className="rounded-full bg-cobalt/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-cobalt">
                  {activeJobs.length}
                </span>
              </div>
              <div className="space-y-0.5">
                {activeJobs.map((job) => {
                  const isActive = currentPath === `/pipelines/jobs/${job.id}`;
                  const expanded = expandOverrides[job.id] ?? true;

                  return (
                    <ExecutionPopoverJobItem
                      key={job.id}
                      isRunning
                      expanded={expanded}
                      isActive={isActive}
                      job={job}
                      nowMs={nowMs}
                      pipelineNodes={pipelineNodesById.get(job.pipelineId)}
                      onNavigate={handleClosePopover}
                      onToggleExpand={handleToggleExpand}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}

          {hasCompletedJobs ? (
            <section data-testid="execution-popover-completed-section">
              <div className="mb-1 flex items-center justify-between px-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                <span>最近完成</span>
                <span className="font-mono text-[10px] tabular-nums text-muted-foreground/75">
                  {completedJobs.length}
                </span>
              </div>
              <div className="space-y-0.5">
                {completedJobs.map((job) => {
                  const isActive = currentPath === `/pipelines/jobs/${job.id}`;
                  const expanded = expandOverrides[job.id] ?? isActive;

                  return (
                    <ExecutionPopoverJobItem
                      key={job.id}
                      expanded={expanded}
                      isActive={isActive}
                      isRunning={false}
                      job={job}
                      nowMs={nowMs}
                      pipelineNodes={pipelineNodesById.get(job.pipelineId)}
                      retryingStepKey={retryingStepKey}
                      onNavigate={handleClosePopover}
                      onRetryStep={handleJobRetryStep}
                      onToggleExpand={handleToggleExpand}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}

          {!hasActiveJobs && !hasCompletedJobs ? (
            <div className="px-3 py-6 text-center text-xs text-muted-foreground">
              当前工作区暂无执行记录
            </div>
          ) : null}
        </div>

        <div className="mt-2 border-t border-border/70 pt-1.5">
          <Link
            className="flex h-7 items-center justify-between rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            data-testid="execution-popover-view-all"
            to="/pipelines/jobs"
            onClick={handleClosePopover}
          >
            <span>查看全部运行记录</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
};
