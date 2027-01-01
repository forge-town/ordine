import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Loader2,
  Paperclip,
  RotateCcw,
  SkipForward,
  Sparkles,
  Workflow,
  Wrench,
} from "lucide-react";
import type { Order, OrderStep, OrderStepStatus } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { LiveTurnSegment } from "../../components/GlobalAgentControl/agentControlStore";
import {
  buildSegmentsFromRunEvents,
  resolveCompletedTurnSegments,
} from "../../components/GlobalAgentControl/turnSegments";
import { AgentAvatar } from "../../components/AgentAvatar";
import { MarkdownContent } from "../../components/MarkdownContent";
import { RuntimeBrandIcon } from "../../components/RuntimeBrandIcon";
import { usePlatform } from "../../platform";
import { createOrdersClient } from "../OrdersPage/ordersClient";
import {
  formatExecutorBadge,
  formatStepDuration,
  ORDER_STEP_STATUS_LABELS,
} from "../OrdersPage/orderStatusMeta";
import { AnimatedCollapse } from "./AnimatedCollapse";
import { OrderDeliverableCard } from "./OrderDeliverableCard";
import {
  extractConciseStepReply,
  resolvePlannerDisplay,
  resolveStepDownstreamSteps,
  resolveStepUpstreamSteps,
} from "./orderInteractionMeta";
import { OrderStepExecutionDisclosure } from "./OrderStepExecutionDisclosure";

export interface OrderWorkerSessionPanelProps {
  isRetrying?: boolean;
  order: Order;
  step: OrderStep;
  onOpenJob: (jobId: string) => void;
  onRetryStep?: () => void;
}

const isVisibleSegment = (segment: LiveTurnSegment): boolean => {
  if (segment.kind === "text") return segment.text.trim().length > 0;
  if (segment.kind === "thinking") return segment.active || segment.text.trim().length > 0;

  return true;
};

const splitConversationTurn = (
  segments: readonly LiveTurnSegment[],
  fallbackText: string,
): {
  processSegments: LiveTurnSegment[];
  replyMarkdown: string;
} => {
  const visible = segments.filter(isVisibleSegment);
  const last = visible.at(-1);
  if (last?.kind === "text") {
    return {
      processSegments: visible.slice(0, -1),
      replyMarkdown: last.text.trim(),
    };
  }

  return {
    processSegments: visible,
    replyMarkdown: fallbackText.trim(),
  };
};

const extractFullPrompt = (step: OrderStep): string | null => {
  if (
    step.executor.kind === "runtime" ||
    step.executor.kind === "skill" ||
    step.executor.kind === "agent"
  ) {
    const prompt = step.executor.prompt.trim();
    if (prompt && prompt !== step.objective.trim()) return prompt;
  }

  return null;
};

const renderStepStatusBadge = (status: OrderStepStatus) => {
  const styles: Record<OrderStepStatus, string> = {
    pending: "border-border bg-surface-2 text-muted-foreground",
    running: "border-cobalt/30 bg-cobalt/10 text-cobalt",
    waiting_for_input: "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    failed: "border-destructive/30 bg-destructive/10 text-destructive",
    skipped: "border-border bg-surface-2 text-muted-foreground",
    cancelled: "border-border bg-surface-2 text-muted-foreground",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
        styles[status],
      )}
    >
      {status === "running" ? (
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-cobalt" />
      ) : status === "completed" ? (
        <CheckCircle2 className="size-2.5" />
      ) : status === "failed" ? (
        <AlertCircle className="size-2.5" />
      ) : status === "waiting_for_input" ? (
        <Clock className="size-2.5" />
      ) : status === "skipped" ? (
        <SkipForward className="size-2.5" />
      ) : status === "cancelled" ? (
        <Ban className="size-2.5" />
      ) : null}
      <span>{ORDER_STEP_STATUS_LABELS[status]}</span>
    </span>
  );
};

const renderAgentAvatar = (
  step: OrderStep,
  fallbackRuntimeType: string | null | undefined,
  fallbackRuntimeConfigId: string | null | undefined,
) => {
  if (step.executor.kind === "pipeline") return <Workflow className="size-4 text-foreground/85" />;
  if (step.executor.kind === "operation") return <Wrench className="size-4 text-foreground/85" />;
  if (
    step.executor.kind === "skill" &&
    !step.executor.runtimeType &&
    !step.executor.runtimeConfigId
  ) {
    return <Sparkles className="size-4 text-foreground/85" />;
  }

  return (
    <RuntimeBrandIcon
      className="size-4 text-foreground"
      runtimeConfigId={step.executor.runtimeConfigId ?? fallbackRuntimeConfigId}
      runtimeType={step.executor.runtimeType ?? fallbackRuntimeType}
    />
  );
};

export const OrderWorkerSessionPanel = ({
  isRetrying = false,
  order,
  step,
  onOpenJob,
  onRetryStep: handleRetryStep,
}: OrderWorkerSessionPanelProps) => {
  const platform = usePlatform();
  const client = useMemo(() => createOrdersClient(platform), [platform]);
  const planner = resolvePlannerDisplay(order);
  const isStepRunning = step.status === "running";
  const [promptExpanded, setPromptExpanded] = useState(false);

  const runEventsQuery = useQuery({
    queryKey: ["order-step-agent-events", platform.apiBaseUrl, step.agentRunId] as const,
    queryFn: () => client.listAgentRunEvents(step.agentRunId!),
    enabled: Boolean(step.agentRunId),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: isStepRunning ? 1500 : false,
  });

  const segments = useMemo(() => {
    const events = runEventsQuery.data ?? [];
    if (events.length === 0) return [];
    const raw = buildSegmentsFromRunEvents(events);

    return isStepRunning ? raw : resolveCompletedTurnSegments(raw, step.outputText ?? "");
  }, [isStepRunning, runEventsQuery.data, step.outputText]);

  const { processSegments, replyMarkdown } = useMemo(
    () => splitConversationTurn(segments, step.outputText ?? ""),
    [segments, step.outputText],
  );

  const stepDeliverables = useMemo(() => {
    const linked = order.deliverables.filter((item) => item.stepId === step.id);

    return linked.length > 0 ? linked : step.artifacts;
  }, [order.deliverables, step.artifacts, step.id]);

  const stepIndexById = useMemo(
    () => new Map(order.steps.map((item, index) => [item.id, index + 1])),
    [order.steps],
  );
  const currentStepNumber = stepIndexById.get(step.id) ?? step.sequence + 1;
  const upstreamSteps = useMemo(() => resolveStepUpstreamSteps(order, step), [order, step]);
  const downstreamSteps = useMemo(() => resolveStepDownstreamSteps(order, step), [order, step]);

  const executorBadge = formatExecutorBadge(step.executor);
  const duration = formatStepDuration(step.startedAt, step.finishedAt);
  const fullPrompt = extractFullPrompt(step);

  const handleTogglePrompt = () => {
    setPromptExpanded((current) => !current);
  };

  const handleOpenJobClick = () => {
    if (step.jobId) onOpenJob(step.jobId);
  };

  return (
    <div className="space-y-6 py-2" data-testid="order-worker-session">
      {/* Incoming Interaction: Upstream Handoff (if any) + Coordinator Dispatch Bubble */}
      <div className="flex flex-col items-end gap-2" data-testid="order-step-prompt-bubble">
        {/* Clear Sender -> Receiver Identity Line */}
        <div
          className="flex flex-wrap items-center justify-end gap-1.5 text-[11px] text-muted-foreground"
          data-testid="order-step-dispatch-header"
        >
          <Link
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-foreground/90 transition-colors hover:bg-surface-2 hover:text-foreground"
            params={{ orderId: order.id }}
            preload="intent"
            preloadDelay={30}
            to="/orders/$orderId"
          >
            <RuntimeBrandIcon
              className="size-3.5"
              runtimeConfigId={planner.runtimeConfigId}
              runtimeType={planner.runtimeType}
            />
            <span>主控 · {planner.name}</span>
          </Link>
          <ArrowRight className="size-3 shrink-0 text-muted-foreground/75" />
          <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
            <span>派发给 #{currentStepNumber}</span>
            <span>{executorBadge.target}</span>
          </span>
        </div>

        {/* Upstream Handoff Context Cards (e.g. Step 2 receiving from Step 1) */}
        {upstreamSteps.length > 0 ? (
          <div
            className="w-full max-w-[88%] space-y-1.5"
            data-testid="order-step-upstream-handoffs"
          >
            {upstreamSteps.map((parent) => {
              const parentNumber = stepIndexById.get(parent.id) ?? parent.sequence + 1;
              const parentBadge = formatExecutorBadge(parent.executor);
              const parentReply = extractConciseStepReply(parent);
              const parentArtifacts = order.deliverables.filter(
                (item) => item.stepId === parent.id,
              );

              return (
                <Link
                  key={parent.id}
                  className="group block rounded-xl border border-cobalt/25 bg-cobalt/[0.04] px-3.5 py-2.5 text-left transition-colors hover:border-cobalt/45 hover:bg-cobalt/[0.07]"
                  data-testid={`order-step-upstream-link-${parent.id}`}
                  params={{ orderId: order.id, stepId: parent.id }}
                  preload="intent"
                  preloadDelay={30}
                  to="/orders/$orderId/steps/$stepId"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-cobalt">
                      <ArrowDownLeft className="size-3.5 shrink-0" />
                      <span>
                        接收上游交接 · #{parentNumber} {parent.title}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground transition-colors group-hover:text-foreground">
                      <RuntimeBrandIcon
                        className="size-3"
                        runtimeConfigId={
                          parent.executor.kind === "runtime" ||
                          parent.executor.kind === "skill" ||
                          parent.executor.kind === "agent"
                            ? (parent.executor.runtimeConfigId ?? planner.runtimeConfigId)
                            : planner.runtimeConfigId
                        }
                        runtimeType={
                          parent.executor.kind === "runtime" ||
                          parent.executor.kind === "skill" ||
                          parent.executor.kind === "agent"
                            ? (parent.executor.runtimeType ?? planner.runtimeType)
                            : planner.runtimeType
                        }
                      />
                      <span>{parentBadge.target}</span>
                      <ArrowUpRight className="size-3" />
                    </span>
                  </div>
                  {parentReply ? (
                    <p className="mt-1 truncate text-xs text-foreground/80">{parentReply}</p>
                  ) : null}
                  {parentArtifacts.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {parentArtifacts.map((artifact) => (
                        <span
                          key={artifact.id}
                          className="inline-flex items-center gap-1 rounded bg-background/85 px-1.5 py-0.5 font-mono text-[10px] text-foreground/85 ring-1 ring-border/70"
                        >
                          <Paperclip className="size-2.5" />
                          <span>{artifact.name}</span>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ) : null}

        {/* Coordinator Task Prompt Bubble */}
        <div className="max-w-[88%] rounded-2xl rounded-tr-sm border border-border/70 bg-surface-2/80 px-4 py-3 text-[13.5px] leading-relaxed text-foreground">
          <p className="whitespace-pre-wrap">{step.objective}</p>
          {fullPrompt ? (
            <div className="mt-2 border-t border-border/55 pt-2">
              <Button
                unstyled
                aria-expanded={promptExpanded}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                type="button"
                onClick={handleTogglePrompt}
              >
                <ChevronRight
                  className={cn(
                    "size-3 transition-transform duration-200 ease-out motion-reduce:transition-none",
                    promptExpanded && "rotate-90",
                  )}
                />
                <span>{promptExpanded ? "收起完整派发指令" : "查看完整派发指令"}</span>
              </Button>
              <AnimatedCollapse open={promptExpanded}>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                  {fullPrompt}
                </p>
              </AnimatedCollapse>
            </div>
          ) : null}
        </div>
      </div>

      {/* Agent Conversational Turn */}
      <div className="flex items-start gap-3" data-testid="order-step-agent-reply">
        {step.executor.kind === "agent" ? (
          <AgentAvatar
            avatar={step.executor.agentAvatar}
            className="mt-0.5 size-7 rounded-full shadow-xs"
            name={step.executor.agentName ?? step.executor.agentId}
            seed={step.executor.agentId}
            size="sm"
          />
        ) : (
          <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-border/80 bg-surface shadow-xs">
            {renderAgentAvatar(step, planner.runtimeType, planner.runtimeConfigId)}
          </span>
        )}

        <div className="min-w-0 flex-1 space-y-3">
          {/* Agent Name & Meta */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground">
              #{currentStepNumber} {executorBadge.target}
            </span>
            {step.executor.kind === "runtime" ? null : (
              <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                {step.executor.kind === "agent" && step.executor.runtimeName
                  ? `${executorBadge.kindLabel} · ${step.executor.runtimeName}`
                  : executorBadge.kindLabel}
              </span>
            )}
            {renderStepStatusBadge(step.status)}
            {duration ? (
              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                {duration}
              </span>
            ) : null}
            {(step.status === "failed" || step.status === "cancelled") && handleRetryStep ? (
              <Button
                className="ml-auto h-6 gap-1 rounded-md px-2 text-[11px]"
                data-testid="order-step-retry-button"
                disabled={isRetrying}
                size="xs"
                type="button"
                variant="outline"
                onClick={handleRetryStep}
              >
                <RotateCcw className="size-3" />
                <span>重试</span>
              </Button>
            ) : null}
            {step.jobId ? (
              <Button
                className={cn(
                  "h-6 gap-1 rounded-md px-2 text-[11px]",
                  !((step.status === "failed" || step.status === "cancelled") && handleRetryStep) &&
                    "ml-auto",
                )}
                size="xs"
                type="button"
                variant="outline"
                onClick={handleOpenJobClick}
              >
                <ExternalLink className="size-3" />
                <span>运行记录</span>
              </Button>
            ) : null}
          </div>

          {/* Folded Technical Execution Steps (collapsed by default!) */}
          {step.agentRunId && runEventsQuery.isPending && segments.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin text-cobalt motion-reduce:animate-none" />
              <span>正在加载对话记录…</span>
            </div>
          ) : (
            <OrderStepExecutionDisclosure isRunning={isStepRunning} segments={processSegments} />
          )}

          {/* Error Notice */}
          {step.error ? (
            <div
              className="rounded-xl border border-destructive/30 bg-destructive/[0.05] px-3.5 py-2.5"
              data-testid="order-worker-error"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-destructive">执行出错</p>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                    {step.error}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Conversational Final Reply */}
          {replyMarkdown ? (
            <div className="min-w-0" data-testid="order-step-reply-markdown">
              <MarkdownContent className="text-[13.5px] leading-7" content={replyMarkdown} />
            </div>
          ) : !isStepRunning && !step.error ? (
            <p className="text-xs text-muted-foreground">
              {step.status === "pending" ? "等待前置步骤完成后启动执行…" : "该步骤已完成。"}
            </p>
          ) : null}

          {/* Attached Deliverables (like chat attachments with inline live preview) */}
          {stepDeliverables.length > 0 ? (
            <div className="space-y-2 pt-1" data-testid="order-worker-artifacts">
              {stepDeliverables.map((artifact) => (
                <OrderDeliverableCard key={artifact.id} deliverable={artifact} orderId={order.id} />
              ))}
            </div>
          ) : null}

          {/* Outgoing Interaction: Handoff to Downstream Step(s) or Report Back to Coordinator */}
          {step.status === "completed" || step.status === "failed" ? (
            <div
              className="space-y-2 border-t border-border/60 pt-3"
              data-testid="order-step-outgoing-handoff"
            >
              {downstreamSteps.length > 0 && step.status === "completed" ? (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    已将本步骤结果{stepDeliverables.length > 0 ? "与产物" : ""}交接给下游执行体
                  </p>
                  {downstreamSteps.map((nextStep) => {
                    const nextNumber = stepIndexById.get(nextStep.id) ?? nextStep.sequence + 1;
                    const nextBadge = formatExecutorBadge(nextStep.executor);
                    const nextDuration = formatStepDuration(
                      nextStep.startedAt,
                      nextStep.finishedAt,
                    );

                    return (
                      <Link
                        key={nextStep.id}
                        className="group flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.04] px-3.5 py-2.5 text-xs transition-colors hover:border-emerald-500/45 hover:bg-emerald-500/[0.08]"
                        data-testid={`order-step-downstream-link-${nextStep.id}`}
                        params={{ orderId: order.id, stepId: nextStep.id }}
                        preload="intent"
                        preloadDelay={30}
                        to="/orders/$orderId/steps/$stepId"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <ArrowRight className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span className="truncate font-medium text-foreground">
                            #{nextNumber} {nextStep.title}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-background/85 px-1.5 py-0.5 text-[10px] text-foreground/85 ring-1 ring-border/70">
                            <RuntimeBrandIcon
                              className="size-3"
                              runtimeConfigId={
                                nextStep.executor.kind === "runtime" ||
                                nextStep.executor.kind === "skill" ||
                                nextStep.executor.kind === "agent"
                                  ? (nextStep.executor.runtimeConfigId ?? planner.runtimeConfigId)
                                  : planner.runtimeConfigId
                              }
                              runtimeType={
                                nextStep.executor.kind === "runtime" ||
                                nextStep.executor.kind === "skill" ||
                                nextStep.executor.kind === "agent"
                                  ? (nextStep.executor.runtimeType ?? planner.runtimeType)
                                  : planner.runtimeType
                              }
                            />
                            <span>{nextBadge.target}</span>
                          </span>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground transition-colors group-hover:text-foreground">
                          <span>{nextDuration ?? ORDER_STEP_STATUS_LABELS[nextStep.status]}</span>
                          <ArrowUpRight className="size-3.5" />
                        </span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <Link
                  className="group flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/75 bg-surface-2/40 px-3.5 py-2.5 text-xs transition-colors hover:border-border-strong hover:bg-surface-2/75"
                  data-testid="order-step-report-coordinator-link"
                  params={{ orderId: order.id }}
                  preload="intent"
                  preloadDelay={30}
                  to="/orders/$orderId"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <ArrowRight className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <RuntimeBrandIcon
                      className="size-3.5"
                      runtimeConfigId={planner.runtimeConfigId}
                      runtimeType={planner.runtimeType}
                    />
                    <span className="truncate font-medium text-foreground">
                      {step.status === "failed"
                        ? `已将异常回传给主控 · ${planner.name}${order.replanCount > 0 ? "（已触发重排）" : ""}`
                        : `已回传结果给主控 · ${planner.name}（汇总最终交付结论）`}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground transition-colors group-hover:text-foreground">
                    <span>查看指令总览</span>
                    <ArrowUpRight className="size-3.5" />
                  </span>
                </Link>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
