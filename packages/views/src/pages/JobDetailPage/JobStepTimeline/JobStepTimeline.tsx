import { useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  Copy,
  FileOutput,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { toastStore } from "../../../store/toastStore";
import {
  formatDurationMs,
  formatShortTime,
  type JobStepEntry,
  type JobStepState,
} from "../jobDetailUtils";

export interface JobStepTimelineProps {
  steps: readonly JobStepEntry[];
}

const STEP_STATE_LABELS: Record<JobStepState, string> = {
  pending: "待执行",
  queued: "排队中",
  running: "执行中",
  succeeded: "已完成",
  failed: "失败",
  skipped: "已跳过",
  cancelled: "已取消",
  waiting_for_input: "等待输入",
  timed_out: "超时",
  interrupted: "已中断",
};

const STEP_STATE_BADGE_CLASSES: Record<JobStepState, string> = {
  pending: "border-border bg-surface-2 text-muted-foreground",
  queued: "border-border bg-surface-2 text-muted-foreground",
  running: "border-cobalt/30 bg-cobalt/10 text-cobalt",
  succeeded: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  failed: "border-destructive/30 bg-destructive/10 text-destructive",
  skipped: "border-border bg-surface-2 text-muted-foreground",
  cancelled: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  waiting_for_input: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  timed_out: "border-destructive/30 bg-destructive/10 text-destructive",
  interrupted: "border-destructive/30 bg-destructive/10 text-destructive",
};

const renderStepNodeIcon = (state: JobStepState) => {
  if (state === "succeeded") {
    return <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />;
  }
  if (state === "running") {
    return <Loader2 className="size-4 animate-spin text-cobalt motion-reduce:animate-none" />;
  }
  if (state === "failed" || state === "timed_out" || state === "interrupted") {
    return <XCircle className="size-4 text-destructive" />;
  }
  if (state === "waiting_for_input" || state === "cancelled") {
    return <Clock className="size-4 text-amber-600 dark:text-amber-400" />;
  }

  return <Circle className="size-3.5 text-muted-foreground/45" />;
};

export const JobStepTimeline = ({ steps }: JobStepTimelineProps) => {
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleToggleStep = (nodeId: string, currentlyOpen: boolean) => {
    setCollapsedMap((prev) => ({ ...prev, [nodeId]: currentlyOpen }));
  };

  const handleCopyReply = (nodeId: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(nodeId);
    toastStore.getState().addToast({ type: "success", title: "已复制步骤输出" });
    setTimeout(() => {
      setCopiedId((current) => (current === nodeId ? null : current));
    }, 1500);
  };

  if (steps.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center">
        <Sparkles className="mx-auto size-5 text-muted-foreground/60" />
        <p className="mt-2.5 text-sm font-medium text-foreground">等待步骤上报</p>
        <p className="mt-1 text-xs text-muted-foreground">
          节点进入执行后，每一步的实时状态、耗时与生成内容都会自动展示在这里。
        </p>
      </div>
    );
  }

  return (
    <section aria-label="执行步骤时间线" className="space-y-3" data-testid="job-step-timeline">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          执行时间线
        </h2>
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          共 {steps.length} 步
        </span>
      </div>

      <ol className="relative space-y-3">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const hasRichContent = Boolean(
            step.replyText || step.errorMessage || step.events.length > 0,
          );
          const defaultOpen =
            step.state === "running" || step.state === "failed" || Boolean(step.replyText);
          const isOpen =
            collapsedMap[step.nodeId] === undefined ? defaultOpen : !collapsedMap[step.nodeId];

          return (
            <li
              key={step.nodeId}
              className="relative flex gap-3.5"
              data-testid={`job-step-${step.nodeId}`}
            >
              {/* Timeline rail */}
              <div className="relative flex flex-col items-center pt-3.5">
                <div
                  className={cn(
                    "relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border bg-surface",
                    step.state === "running" && "border-cobalt/40 bg-cobalt/10",
                    step.state === "succeeded" && "border-emerald-500/30 bg-emerald-500/10",
                    (step.state === "failed" ||
                      step.state === "timed_out" ||
                      step.state === "interrupted") &&
                      "border-destructive/35 bg-destructive/10",
                    (step.state === "pending" || step.state === "queued") && "border-border",
                  )}
                >
                  {renderStepNodeIcon(step.state)}
                </div>
                {isLast ? null : (
                  <div
                    className={cn(
                      "mt-1.5 w-px flex-1",
                      step.state === "succeeded" ? "bg-emerald-500/35" : "bg-border",
                    )}
                  />
                )}
              </div>

              {/* Step Card */}
              <div
                className={cn(
                  "min-w-0 flex-1 overflow-hidden rounded-xl border bg-surface transition-colors",
                  step.state === "running"
                    ? "border-cobalt/40"
                    : step.state === "failed"
                      ? "border-destructive/35"
                      : "border-border",
                )}
              >
                <Button
                  unstyled
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2/50"
                  type="button"
                  onClick={() => handleToggleStep(step.nodeId, isOpen)}
                >
                  <span className="font-mono text-[11px] font-medium tabular-nums text-muted-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-foreground">
                        {step.label}
                      </span>
                      {step.nodeType === "output" ? (
                        <Badge className="gap-1 text-[10px]" variant="outline">
                          <FileOutput className="size-2.5" />
                          产物写入
                        </Badge>
                      ) : null}
                      <span
                        className={cn(
                          "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium",
                          STEP_STATE_BADGE_CLASSES[step.state],
                        )}
                      >
                        {STEP_STATE_LABELS[step.state]}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10.5px] text-muted-foreground">
                      <span>{step.nodeId}</span>
                      {step.startedAt ? <span>开始 {formatShortTime(step.startedAt)}</span> : null}
                      {step.finishedAt ? (
                        <span>结束 {formatShortTime(step.finishedAt)}</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="font-mono text-xs tabular-nums text-muted-foreground">
                      {formatDurationMs(step.durationMs)}
                    </span>
                    {hasRichContent ? (
                      isOpen ? (
                        <ChevronDown className="size-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="size-4 text-muted-foreground" />
                      )
                    ) : null}
                  </div>
                </Button>

                {isOpen && hasRichContent ? (
                  <div className="space-y-3 border-t border-border/70 bg-surface-2/30 px-4 py-3.5">
                    {step.errorMessage ? (
                      <div
                        className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive"
                        role="alert"
                      >
                        <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                        <p className="min-w-0 flex-1 whitespace-pre-wrap break-words leading-5">
                          {step.errorMessage}
                        </p>
                      </div>
                    ) : null}

                    {step.replyText ? (
                      <div className="overflow-hidden rounded-lg border border-border bg-background">
                        <div className="flex items-center justify-between border-b border-border/70 bg-surface-2/50 px-3 py-1.5">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            步骤输出内容
                          </span>
                          <Button
                            className="h-6 gap-1 px-2 text-[11px]"
                            size="sm"
                            type="button"
                            variant="ghost"
                            onClick={() => handleCopyReply(step.nodeId, step.replyText)}
                          >
                            {copiedId === step.nodeId ? (
                              <Check className="size-3 text-emerald-600" />
                            ) : (
                              <Copy className="size-3" />
                            )}
                            <span>{copiedId === step.nodeId ? "已复制" : "复制"}</span>
                          </Button>
                        </div>
                        <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words px-3.5 py-3 font-mono text-[12px] leading-relaxed text-foreground">
                          {step.replyText}
                        </pre>
                      </div>
                    ) : null}

                    {step.events.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span>状态流转：</span>
                        {step.events
                          .filter(
                            (event) =>
                              event.type === "node_state" &&
                              typeof event.payload.state === "string",
                          )
                          .map((event) => (
                            <span
                              key={event.sequence}
                              className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10.5px]"
                            >
                              <span>{String(event.payload.state)}</span>
                              <span className="opacity-60">{formatShortTime(event.createdAt)}</span>
                            </span>
                          ))}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
