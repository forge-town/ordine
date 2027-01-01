import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  ChevronRight,
  Clock,
  CornerDownRight,
  Loader2,
  Paperclip,
  SkipForward,
  Sparkles,
  Workflow,
  Wrench,
} from "lucide-react";
import type { Order, OrderEvent, OrderStep, OrderStepStatus } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { AgentAvatar } from "../../components/AgentAvatar";
import { RuntimeBrandIcon } from "../../components/RuntimeBrandIcon";
import {
  formatExecutorBadge,
  formatRelativeOrderTime,
  formatStepDuration,
  ORDER_STEP_STATUS_LABELS,
} from "../OrdersPage/orderStatusMeta";
import { AnimatedCollapse } from "./AnimatedCollapse";
import {
  extractConciseStepReply,
  resolvePlannerDisplay,
  resolveStepUpstreamSteps,
} from "./orderInteractionMeta";

export interface OrderInteractionFlowProps {
  milestoneEvents: readonly OrderEvent[];
  order: Order;
}

const renderStatusGlyph = (status: OrderStepStatus, index: number) => {
  if (status === "running") {
    return (
      <Loader2 className="size-3.5 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
    );
  }
  if (status === "completed") {
    return <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />;
  }
  if (status === "failed") {
    return <AlertCircle className="size-3.5 shrink-0 text-destructive" />;
  }
  if (status === "waiting_for_input") {
    return <Clock className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />;
  }
  if (status === "skipped") {
    return <SkipForward className="size-3.5 shrink-0 text-muted-foreground" />;
  }
  if (status === "cancelled") {
    return <Ban className="size-3.5 shrink-0 text-muted-foreground" />;
  }

  return (
    <span className="flex size-3.5 shrink-0 items-center justify-center rounded-full border border-border-strong font-mono text-[9px] text-muted-foreground">
      {index + 1}
    </span>
  );
};

const renderExecutorIcon = (
  step: OrderStep,
  fallbackRuntimeType: string | null | undefined,
  fallbackRuntimeConfigId: string | null | undefined,
) => {
  if (step.executor.kind === "pipeline") {
    return <Workflow className="size-3.5 shrink-0 text-muted-foreground" />;
  }
  if (step.executor.kind === "operation") {
    return <Wrench className="size-3.5 shrink-0 text-muted-foreground" />;
  }
  if (step.executor.kind === "agent") {
    return (
      <AgentAvatar
        avatar={step.executor.agentAvatar}
        className="size-4 rounded"
        name={step.executor.agentName ?? step.executor.agentId}
        seed={step.executor.agentId}
        size="xs"
      />
    );
  }
  if (
    step.executor.kind === "skill" &&
    !step.executor.runtimeType &&
    !step.executor.runtimeConfigId
  ) {
    return <Sparkles className="size-3.5 shrink-0 text-muted-foreground" />;
  }

  return (
    <RuntimeBrandIcon
      className="size-3.5 text-foreground/85"
      runtimeConfigId={step.executor.runtimeConfigId ?? fallbackRuntimeConfigId}
      runtimeType={step.executor.runtimeType ?? fallbackRuntimeType}
    />
  );
};

export const OrderInteractionFlow = ({ milestoneEvents, order }: OrderInteractionFlowProps) => {
  const planner = resolvePlannerDisplay(order);
  const [milestonesOpen, setMilestonesOpen] = useState(false);

  const completedCount = order.steps.filter((step) => step.status === "completed").length;
  const totalCount = order.steps.length;
  const stepIndexById = new Map(order.steps.map((step, index) => [step.id, index + 1]));
  const hasBodyContent = order.steps.length > 0 || (milestonesOpen && milestoneEvents.length > 0);

  const handleToggleMilestones = () => {
    setMilestonesOpen((current) => !current);
  };

  return (
    <div
      className="@container/order-flow overflow-hidden rounded-xl border border-border/70 bg-surface/80"
      data-testid="order-interaction-flow"
    >
      {/* Compact Header Strip */}
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-muted-foreground",
          hasBodyContent && "border-b border-border/55",
        )}
      >
        <div className="flex items-center gap-2">
          <span className="font-medium text-foreground/85">
            {totalCount > 0 ? `分派 ${totalCount} 个执行体` : "正在拆解执行计划…"}
          </span>
          {totalCount > 0 ? (
            <span className="font-mono text-[10px] tabular-nums">
              {completedCount}/{totalCount}
            </span>
          ) : null}
          {order.replanCount > 0 ? (
            <span className="rounded bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-700 dark:text-amber-400">
              重排 {order.replanCount} 次
            </span>
          ) : null}
        </div>

        {milestoneEvents.length > 0 ? (
          <Button
            unstyled
            aria-expanded={milestonesOpen}
            className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            data-testid="order-milestones-toggle"
            type="button"
            onClick={handleToggleMilestones}
          >
            <span>记录 ({milestoneEvents.length})</span>
            <ChevronRight
              className={cn(
                "size-3 transition-transform duration-200 ease-out motion-reduce:transition-none",
                milestonesOpen && "rotate-90",
              )}
            />
          </Button>
        ) : null}
      </div>

      {/* Flat, Clean Handoff Rows */}
      {order.steps.length > 0 ? (
        <div className="divide-y divide-border/50">
          {order.steps.map((step, index) => {
            const upstream = resolveStepUpstreamSteps(order, step);
            const badge = formatExecutorBadge(step.executor);
            const duration = formatStepDuration(step.startedAt, step.finishedAt);
            const conciseReply = extractConciseStepReply(step, 96);
            const handoffArtifacts =
              upstream.length > 0
                ? order.deliverables.filter(
                    (item) => item.stepId && step.dependsOn.includes(item.stepId),
                  )
                : [];

            return (
              <Link
                key={step.id}
                className="group block px-3 py-2.5 transition-colors hover:bg-surface-2/55"
                data-testid={`order-step-link-${step.id}`}
                params={{ orderId: order.id, stepId: step.id }}
                preload="intent"
                preloadDelay={30}
                to="/orders/$orderId/steps/$stepId"
              >
                {upstream.length > 0 ? (
                  <div className="mb-1 flex flex-wrap items-center gap-1.5 pl-5 text-[10px] text-muted-foreground/85">
                    <CornerDownRight className="size-3 shrink-0 text-cobalt/75" />
                    <span>
                      承接{" "}
                      {upstream
                        .map((parent) => `#${stepIndexById.get(parent.id) ?? "?"}`)
                        .join("、")}
                    </span>
                    {handoffArtifacts.map((artifact) => (
                      <span
                        key={artifact.id}
                        className="inline-flex items-center gap-0.5 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-foreground/80"
                      >
                        <Paperclip className="size-2.5" />
                        <span>{artifact.name}</span>
                      </span>
                    ))}
                  </div>
                ) : null}

                <div className="flex items-center gap-2">
                  {renderStatusGlyph(step.status, index)}
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                    {step.title}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                    {renderExecutorIcon(step, planner.runtimeType, planner.runtimeConfigId)}
                    <span className="hidden @[460px]/order-flow:inline">{badge.target}</span>
                  </span>
                  <span className="w-12 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground">
                    {duration ?? ORDER_STEP_STATUS_LABELS[step.status]}
                  </span>
                  <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/60 transition-colors group-hover:text-foreground" />
                </div>

                {step.error ? (
                  <p className="mt-1 truncate pl-[22px] text-[11px] text-destructive">
                    {step.error}
                  </p>
                ) : conciseReply ? (
                  <p className="mt-1 truncate pl-[22px] text-[11px] text-muted-foreground">
                    {conciseReply}
                  </p>
                ) : step.objective.trim() ? (
                  <p className="mt-1 truncate pl-[22px] text-[11px] text-muted-foreground/75">
                    派发：{step.objective.trim()}
                  </p>
                ) : null}
              </Link>
            );
          })}
        </div>
      ) : null}

      {/* Inline Collapsible Milestones */}
      {milestoneEvents.length > 0 ? (
        <AnimatedCollapse open={milestonesOpen} testId="order-events-collapse">
          <div
            className="max-h-64 space-y-1.5 overflow-y-auto border-t border-border/60 bg-background/60 px-3 py-2.5"
            data-testid="order-events-section"
          >
            {[...milestoneEvents].reverse().map((event) => (
              <div key={event.id} className="flex items-baseline justify-between gap-3 text-[11px]">
                <span className="min-w-0 flex-1 truncate text-foreground/85">{event.message}</span>
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {formatRelativeOrderTime(event.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </AnimatedCollapse>
      ) : null}
    </div>
  );
};
