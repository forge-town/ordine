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
  Maximize2,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { Switch } from "@repo/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import { CodeBlock } from "../../../components/CodeBlock";
import { HtmlPreviewFrame, parseHtmlReply } from "../../../components/HtmlPreviewFrame";
import { parseJsonOutput } from "../../../components/JsonOutputView";
import { MarkdownContent } from "../../../components/MarkdownContent";
import { toastStore } from "../../../store/toastStore";
import {
  formatDurationMs,
  formatShortTime,
  type JobStepEntry,
  type JobStepState,
} from "../jobDetailUtils";

export interface JobStepTimelineProps {
  canRetryStep?: boolean;
  retryingNodeId?: string | null;
  steps: readonly JobStepEntry[];
  onRetryStep?: (nodeId: string, stepLabel: string) => void;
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

export const JobStepTimeline = ({
  canRetryStep = false,
  retryingNodeId = null,
  steps,
  onRetryStep: handleRetryStep,
}: JobStepTimelineProps) => {
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [viewModeMap, setViewModeMap] = useState<Record<string, "rendered" | "raw">>({});
  const [jsonFormatMap, setJsonFormatMap] = useState<Record<string, boolean>>({});
  const [expandedHtml, setExpandedHtml] = useState<{ label: string; html: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleToggleStep = (nodeId: string, currentlyOpen: boolean) => {
    setCollapsedMap((prev) => ({ ...prev, [nodeId]: currentlyOpen }));
  };

  const handleSelectViewMode = (nodeId: string, mode: "rendered" | "raw") => {
    setViewModeMap((prev) => ({ ...prev, [nodeId]: mode }));
  };

  const handleToggleJsonFormat = (nodeId: string, checked: boolean) => {
    setJsonFormatMap((prev) => ({ ...prev, [nodeId]: checked }));
  };

  const handleExpandHtml = (label: string, html: string) => {
    setExpandedHtml({ label, html });
  };

  const handleExpandedHtmlOpenChange = (open: boolean) => {
    if (!open) setExpandedHtml(null);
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
          const isStepFailed =
            step.state === "failed" || step.state === "timed_out" || step.state === "interrupted";
          const isRetryableStep =
            canRetryStep &&
            Boolean(handleRetryStep) &&
            (isStepFailed ||
              step.state === "cancelled" ||
              step.state === "skipped" ||
              step.state === "succeeded");
          const isRetryingThisStep = retryingNodeId === step.nodeId;
          const hasRichContent = Boolean(
            step.replyText || step.errorMessage || step.events.length > 0,
          );
          const defaultOpen =
            step.state === "running" || step.state === "failed" || Boolean(step.replyText);
          const isOpen =
            collapsedMap[step.nodeId] === undefined ? defaultOpen : !collapsedMap[step.nodeId];
          const handleStepRetryClick = () => {
            handleRetryStep?.(step.nodeId, step.label);
          };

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
                <div className="group/step-header flex w-full items-center transition-colors hover:bg-surface-2/50">
                  <Button
                    unstyled
                    className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 pr-2 text-left"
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
                        {step.reused ? (
                          <span className="inline-flex items-center rounded-md border border-border bg-surface-2 px-1.5 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                            已复用
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10.5px] text-muted-foreground">
                        <span>{step.nodeId}</span>
                        {step.startedAt ? (
                          <span>开始 {formatShortTime(step.startedAt)}</span>
                        ) : null}
                        {step.finishedAt ? (
                          <span>结束 {formatShortTime(step.finishedAt)}</span>
                        ) : null}
                      </div>
                    </div>
                  </Button>
                  <div className="flex shrink-0 items-center gap-2 pr-4">
                    {isRetryableStep ? (
                      <div className="relative flex min-h-7 items-center justify-end">
                        <span
                          className={cn(
                            "font-mono text-xs tabular-nums text-muted-foreground transition-opacity",
                            isRetryingThisStep
                              ? "opacity-0"
                              : "group-hover/step-header:opacity-0 group-focus-within/step-header:opacity-0",
                          )}
                        >
                          {step.reused ? "已复用" : formatDurationMs(step.durationMs)}
                        </span>
                        <Button
                          className={cn(
                            "absolute right-0 h-6 gap-1 whitespace-nowrap bg-surface px-2 text-[11px] transition-opacity",
                            isStepFailed
                              ? "border-destructive/35 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              : "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
                            isRetryingThisStep
                              ? "opacity-100"
                              : "opacity-0 group-hover/step-header:opacity-100 group-focus-within/step-header:opacity-100",
                          )}
                          data-testid={`job-step-retry-${step.nodeId}`}
                          disabled={Boolean(retryingNodeId)}
                          size="sm"
                          title="保留已完成的前置步骤，从这一步继续执行"
                          type="button"
                          variant={isStepFailed ? "outline" : "ghost"}
                          onClick={handleStepRetryClick}
                        >
                          {isRetryingThisStep ? (
                            <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
                          ) : (
                            <RotateCcw className="size-3" />
                          )}
                          <span>{isRetryingThisStep ? "恢复中..." : "从此步重试"}</span>
                        </Button>
                      </div>
                    ) : (
                      <span className="font-mono text-xs tabular-nums text-muted-foreground">
                        {step.reused ? "已复用" : formatDurationMs(step.durationMs)}
                      </span>
                    )}
                    {hasRichContent ? (
                      <Button
                        unstyled
                        aria-label={isOpen ? "收起步骤详情" : "展开步骤详情"}
                        className="inline-flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground"
                        type="button"
                        onClick={() => handleToggleStep(step.nodeId, isOpen)}
                      >
                        {isOpen ? (
                          <ChevronDown className="size-4" />
                        ) : (
                          <ChevronRight className="size-4" />
                        )}
                      </Button>
                    ) : null}
                  </div>
                </div>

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
                        {isRetryableStep ? (
                          <Button
                            className="h-6 shrink-0 gap-1 border-destructive/35 px-2 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={Boolean(retryingNodeId)}
                            size="sm"
                            type="button"
                            variant="outline"
                            onClick={handleStepRetryClick}
                          >
                            {isRetryingThisStep ? (
                              <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
                            ) : (
                              <RotateCcw className="size-3" />
                            )}
                            <span>{isRetryingThisStep ? "恢复中..." : "从此步重试"}</span>
                          </Button>
                        ) : null}
                      </div>
                    ) : null}

                    {step.replyText
                      ? (() => {
                          const parsedHtml = parseHtmlReply(step.replyText);
                          const htmlDocument = parsedHtml?.html ?? null;
                          const parsedJson = htmlDocument ? null : parseJsonOutput(step.replyText);
                          const isJsonOutput = Boolean(parsedJson?.isJson);
                          const jsonFormatted = jsonFormatMap[step.nodeId] ?? true;
                          const viewMode = viewModeMap[step.nodeId] ?? "rendered";

                          return (
                            <div className="overflow-hidden rounded-lg border border-border bg-background">
                              <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-surface-2/50 px-3 py-1.5">
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-medium text-muted-foreground">
                                    步骤输出内容
                                  </span>
                                  {htmlDocument ? (
                                    <Badge className="font-mono text-[10px]" variant="secondary">
                                      HTML
                                    </Badge>
                                  ) : isJsonOutput ? (
                                    <Badge className="font-mono text-[10px]" variant="secondary">
                                      JSON
                                    </Badge>
                                  ) : null}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {isJsonOutput ? (
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] text-muted-foreground select-none hover:text-foreground">
                                      <span>格式化</span>
                                      <Switch
                                        aria-label="格式化 JSON"
                                        checked={jsonFormatted}
                                        className="h-4 w-7 [&_[data-slot=switch-thumb]]:size-3"
                                        data-testid={`job-step-json-format-${step.nodeId}`}
                                        onCheckedChange={(checked) =>
                                          handleToggleJsonFormat(step.nodeId, checked)
                                        }
                                      />
                                    </label>
                                  ) : (
                                    <div className="inline-flex items-center rounded-md border border-border/70 bg-background p-0.5">
                                      <Button
                                        unstyled
                                        className={cn(
                                          "rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors",
                                          viewMode === "rendered"
                                            ? "bg-surface-2 text-foreground"
                                            : "text-muted-foreground hover:text-foreground",
                                        )}
                                        type="button"
                                        onClick={() =>
                                          handleSelectViewMode(step.nodeId, "rendered")
                                        }
                                      >
                                        {htmlDocument ? "HTML 预览" : "渲染"}
                                      </Button>
                                      <Button
                                        unstyled
                                        className={cn(
                                          "rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors",
                                          viewMode === "raw"
                                            ? "bg-surface-2 text-foreground"
                                            : "text-muted-foreground hover:text-foreground",
                                        )}
                                        type="button"
                                        onClick={() => handleSelectViewMode(step.nodeId, "raw")}
                                      >
                                        {htmlDocument ? "源码" : "原文"}
                                      </Button>
                                    </div>
                                  )}
                                  {htmlDocument ? (
                                    <Button
                                      className="h-6 gap-1 px-2 text-[11px]"
                                      size="sm"
                                      type="button"
                                      variant="ghost"
                                      onClick={() => handleExpandHtml(step.label, htmlDocument)}
                                    >
                                      <Maximize2 className="size-3" />
                                      <span>全屏</span>
                                    </Button>
                                  ) : null}
                                  <Button
                                    className="h-6 gap-1 px-2 text-[11px]"
                                    size="sm"
                                    type="button"
                                    variant="ghost"
                                    onClick={() =>
                                      handleCopyReply(
                                        step.nodeId,
                                        htmlDocument ??
                                          (isJsonOutput && jsonFormatted && parsedJson?.formatted
                                            ? parsedJson.formatted
                                            : step.replyText),
                                      )
                                    }
                                  >
                                    {copiedId === step.nodeId ? (
                                      <Check className="size-3 text-emerald-600" />
                                    ) : (
                                      <Copy className="size-3" />
                                    )}
                                    <span>{copiedId === step.nodeId ? "已复制" : "复制"}</span>
                                  </Button>
                                </div>
                              </div>
                              {isJsonOutput && parsedJson?.isJson ? (
                                jsonFormatted ? (
                                  <div className="p-2.5">
                                    <CodeBlock
                                      code={parsedJson.formatted}
                                      language="json"
                                      maxHeightClassName="max-h-[420px]"
                                    />
                                  </div>
                                ) : (
                                  <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-all px-4 py-3 font-mono text-xs leading-relaxed text-foreground">
                                    {parsedJson.raw}
                                  </pre>
                                )
                              ) : viewMode === "rendered" && htmlDocument ? (
                                <div>
                                  {parsedHtml?.preamble ? (
                                    <div className="border-b border-border/60 bg-surface-2/25 px-3.5 py-2 text-xs text-muted-foreground">
                                      <MarkdownContent
                                        className="text-xs text-muted-foreground"
                                        content={parsedHtml.preamble}
                                      />
                                    </div>
                                  ) : null}
                                  <HtmlPreviewFrame
                                    className="h-[460px]"
                                    html={htmlDocument}
                                    title={step.label}
                                  />
                                  {parsedHtml?.epilogue ? (
                                    <div className="border-t border-border/60 bg-surface-2/25 px-3.5 py-2 text-xs text-muted-foreground">
                                      <MarkdownContent
                                        className="text-xs text-muted-foreground"
                                        content={parsedHtml.epilogue}
                                      />
                                    </div>
                                  ) : null}
                                </div>
                              ) : viewMode === "rendered" ? (
                                <div className="max-h-[420px] overflow-auto px-4 py-3.5">
                                  <MarkdownContent content={step.replyText} />
                                </div>
                              ) : (
                                <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap break-words px-3.5 py-3 font-mono text-[12px] leading-relaxed text-foreground">
                                  {step.replyText}
                                </pre>
                              )}
                            </div>
                          );
                        })()
                      : null}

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

      <Dialog open={expandedHtml !== null} onOpenChange={handleExpandedHtmlOpenChange}>
        <DialogContent className="flex h-[85vh] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
          <DialogHeader className="border-b border-border/70 px-4 py-3 pr-12">
            <DialogTitle className="truncate text-sm font-semibold">
              {expandedHtml?.label ?? "HTML 预览"}
            </DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 bg-white">
            {expandedHtml ? (
              <HtmlPreviewFrame
                className="h-full"
                html={expandedHtml.html}
                title={expandedHtml.label}
              />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
};
