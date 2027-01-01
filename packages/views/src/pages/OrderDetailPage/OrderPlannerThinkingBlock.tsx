import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Brain, ChevronRight } from "lucide-react";
import type { AgentRunEventEnvelope, Order, OrderStep } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { LiveTurnSegment } from "../../components/GlobalAgentControl/agentControlStore";
import {
  buildSegmentsFromRunEvents,
  closeActiveThinkingSegments,
  settleRunningToolSegments,
} from "../../components/GlobalAgentControl/turnSegments";
import { MarkdownContent } from "../../components/MarkdownContent";
import { usePlatform } from "../../platform";
import { createOrdersClient } from "../OrdersPage/ordersClient";
import { formatExecutorBadge, formatStepDuration } from "../OrdersPage/orderStatusMeta";
import { AnimatedCollapse } from "./AnimatedCollapse";
import {
  classifyToolAction,
  summarizeActionTarget,
  type ExtractedAgentAction,
} from "./orderActionExtractor";
import { OrderActionRow } from "./OrderActionRow";
import { resolvePlannerDisplay } from "./orderInteractionMeta";

export interface OrderPlannerThinkingBlockProps {
  order: Order;
}

type PlannerVisibleSegment =
  | Extract<LiveTurnSegment, { kind: "thinking" }>
  | Extract<LiveTurnSegment, { kind: "tool" }>;

const extractFirstLine = (text: string): string | null => {
  const line = text
    .split(/\r?\n/u)
    .map((item) =>
      item
        .replaceAll(/[*_`#>]+/gu, "")
        .replaceAll(/\s+/gu, " ")
        .trim(),
    )
    .find((item) => item.length > 0);

  return line ?? null;
};

const extractFirstThinkingLine = (segments: readonly PlannerVisibleSegment[]): string | null => {
  for (const segment of segments) {
    if (segment.kind !== "thinking") continue;
    const line = extractFirstLine(segment.text);
    if (line) return line;
  }

  return null;
};

const extractPlanningDuration = (events: readonly AgentRunEventEnvelope[]): string | null => {
  if (events.length < 2) return null;
  const ordered = [...events].sort((left, right) => left.sequence - right.sequence);
  const startEvent =
    ordered.find(
      (item) =>
        (item.event.type === "status" && item.event.phase === "thinking") ||
        item.event.type === "thinking" ||
        item.event.type === "thinking_delta",
    ) ?? ordered[0];
  const endEvent =
    [...ordered]
      .reverse()
      .find((item) => item.event.type === "message" || item.event.type === "terminal") ??
    ordered.at(-1);
  if (!startEvent || !endEvent) return null;

  return formatStepDuration(startEvent.createdAt, endEvent.createdAt);
};

const extractStepDispatchPrompt = (step: OrderStep): string | null => {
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

const formatSummaryMeta = (options: {
  duration: string | null;
  hasRationale: boolean;
  stepCount: number;
  thinkingCount: number;
  toolCount: number;
}): string => {
  const parts: string[] = [];
  if (options.thinkingCount > 0) parts.push(`${options.thinkingCount} 段思考`);
  if (options.toolCount > 0) parts.push(`${options.toolCount} 次探查`);
  if (parts.length === 0 && options.duration) parts.push(`思考 ${options.duration}`);
  if (parts.length === 0 && options.hasRationale) parts.push("编排思路");
  if (options.thinkingCount === 0 && options.toolCount === 0 && options.stepCount > 0) {
    parts.push(`派发 ${options.stepCount} 条指令`);
  }

  return parts.join(" · ");
};

export const OrderPlannerThinkingBlock = ({ order }: OrderPlannerThinkingBlockProps) => {
  const platform = usePlatform();
  const client = useMemo(() => createOrdersClient(platform), [platform]);
  const [expandedOverride, setExpandedOverride] = useState<boolean | null>(null);
  const [openPromptIds, setOpenPromptIds] = useState<Readonly<Record<string, boolean>>>({});
  const isPlanning = order.status === "planning";
  const planner = resolvePlannerDisplay(order);

  const runEventsQuery = useQuery({
    queryKey: ["order-planner-agent-events", platform.apiBaseUrl, order.planningRunId] as const,
    queryFn: () => client.listAgentRunEvents(order.planningRunId!),
    enabled: Boolean(order.planningRunId),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: isPlanning ? 1500 : false,
  });

  const runEvents = useMemo(() => runEventsQuery.data ?? [], [runEventsQuery.data]);
  const planningDuration = useMemo(() => extractPlanningDuration(runEvents), [runEvents]);

  const visibleSegments = useMemo<PlannerVisibleSegment[]>(() => {
    if (runEvents.length === 0) return [];
    const raw = buildSegmentsFromRunEvents(runEvents);
    const segments = isPlanning
      ? raw
      : settleRunningToolSegments(closeActiveThinkingSegments(raw), "completed");

    return segments.filter((segment): segment is PlannerVisibleSegment => {
      if (segment.kind === "thinking") return segment.text.trim().length > 0;
      if (segment.kind === "tool") return true;

      return false;
    });
  }, [isPlanning, runEvents]);

  const toolActionById = useMemo(() => {
    const map = new Map<string, ExtractedAgentAction>();
    const toolSegments = visibleSegments.filter(
      (segment): segment is Extract<PlannerVisibleSegment, { kind: "tool" }> =>
        segment.kind === "tool",
    );
    toolSegments.forEach((segment, index) => {
      const { category, verbLabel } = classifyToolAction(segment.name);
      map.set(segment.id, {
        id: segment.id,
        index: index + 1,
        rawName: segment.name,
        verbLabel,
        category,
        target: summarizeActionTarget(segment.name, segment.input),
        status: segment.status,
        ...(segment.input === undefined ? {} : { input: segment.input }),
        ...(segment.output === undefined ? {} : { output: segment.output }),
      });
    });

    return map;
  }, [visibleSegments]);

  const rationaleText = order.planRationale?.trim() ?? "";
  const hasThinkingOrTools = visibleSegments.length > 0;
  const hasDispatchFallback = !isPlanning && order.steps.length > 0;

  if (!isPlanning && !rationaleText && !hasThinkingOrTools && !hasDispatchFallback) {
    return null;
  }

  const thinkingCount = visibleSegments.filter((segment) => segment.kind === "thinking").length;
  const toolCount = toolActionById.size;
  const previewText =
    (rationaleText ? extractFirstLine(rationaleText) : null) ??
    extractFirstThinkingLine(visibleSegments);
  const metaText = formatSummaryMeta({
    duration: planningDuration,
    hasRationale: Boolean(rationaleText),
    stepCount: order.steps.length,
    thinkingCount,
    toolCount,
  });
  const isExpanded = expandedOverride ?? isPlanning;

  const handleToggle = () => {
    setExpandedOverride(!isExpanded);
  };

  const handleToggleStepPrompt = (stepId: string) => () => {
    setOpenPromptIds((current) => ({ ...current, [stepId]: !current[stepId] }));
  };

  return (
    <div
      className="space-y-2"
      data-state={isExpanded ? "open" : "closed"}
      data-testid="order-planner-thinking"
    >
      <Button
        unstyled
        aria-expanded={isExpanded}
        className="group flex max-w-full cursor-pointer items-center gap-1.5 py-0.5 text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
        data-testid="order-planner-thinking-toggle"
        type="button"
        onClick={handleToggle}
      >
        <Brain className="size-3.5 shrink-0 text-muted-foreground/75 transition-colors group-hover:text-foreground/80" />
        <span className="shrink-0 font-medium text-foreground/80 group-hover:text-foreground">
          {isPlanning ? "正在思考拆解" : "分派前思考"}
        </span>
        {metaText ? (
          <span className="shrink-0 text-[11px] text-muted-foreground/80">· {metaText}</span>
        ) : null}
        {!isExpanded && previewText ? (
          <span className="min-w-0 truncate text-[11px] text-muted-foreground/70">
            — {previewText}
          </span>
        ) : null}
        <ChevronRight
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground/70 transition-transform duration-200 ease-out motion-reduce:transition-none",
            isExpanded && "rotate-90",
          )}
        />
      </Button>

      <AnimatedCollapse open={isExpanded} testId="order-planner-thinking-collapse">
        <div
          className="ml-1.5 space-y-3 border-l-2 border-border/65 pl-3.5 text-xs"
          data-testid="order-planner-thinking-body"
        >
          {rationaleText ? (
            <div data-testid="order-planner-rationale">
              <MarkdownContent
                className="text-xs leading-relaxed text-foreground/85"
                content={rationaleText}
              />
            </div>
          ) : null}

          {visibleSegments.map((segment) => {
            if (segment.kind === "thinking") {
              return (
                <div key={segment.id} data-testid="order-planner-thinking-segment">
                  <MarkdownContent
                    className="text-xs leading-relaxed text-muted-foreground"
                    content={segment.text.trim()}
                  />
                </div>
              );
            }

            const action = toolActionById.get(segment.id);
            if (!action) return null;

            return (
              <div key={segment.id} data-testid="order-planner-tool-segment">
                <OrderActionRow action={action} />
              </div>
            );
          })}

          {isPlanning && !rationaleText && !hasThinkingOrTools ? (
            <p className="leading-relaxed text-muted-foreground">
              主控正在分析目标与当前工作区能力，完成后将自动生成步骤并分派执行体…
            </p>
          ) : null}

          {!isPlanning && !rationaleText && !hasThinkingOrTools && order.steps.length > 0 ? (
            <div className="space-y-2.5" data-testid="order-planner-dispatch-summary">
              <p className="text-[11px] leading-relaxed text-muted-foreground/85">
                本次规划{planningDuration ? `耗时 ${planningDuration}，` : ""}
                {planner.runtimeName ?? planner.name} 未流式返回原始思维链，已拆解并下发以下任务：
              </p>
              <ol className="space-y-2.5">
                {order.steps.map((step, index) => {
                  const badge = formatExecutorBadge(step.executor);
                  const fullPrompt = extractStepDispatchPrompt(step);
                  const promptOpen = openPromptIds[step.id] === true;

                  return (
                    <li
                      key={step.id}
                      className="space-y-1"
                      data-testid={`order-planner-dispatch-step-${step.id}`}
                    >
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-snug">
                        <span className="font-mono text-[11px] text-muted-foreground/80">
                          {index + 1}.
                        </span>
                        <span className="font-medium text-foreground/90">{step.title}</span>
                        <span className="text-[11px] text-muted-foreground">· {badge.target}</span>
                      </div>
                      <p className="pl-4 leading-relaxed text-muted-foreground">{step.objective}</p>
                      {fullPrompt ? (
                        <div className="pl-4">
                          <Button
                            unstyled
                            aria-expanded={promptOpen}
                            className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] text-muted-foreground/80 transition-colors hover:text-foreground"
                            data-testid={`order-planner-dispatch-prompt-toggle-${step.id}`}
                            type="button"
                            onClick={handleToggleStepPrompt(step.id)}
                          >
                            <span>{promptOpen ? "收起派发指令" : "查看派发指令"}</span>
                            <ChevronRight
                              className={cn(
                                "size-3 transition-transform duration-200 ease-out motion-reduce:transition-none",
                                promptOpen && "rotate-90",
                              )}
                            />
                          </Button>
                          <AnimatedCollapse open={promptOpen}>
                            <p className="mt-1 whitespace-pre-wrap border-l border-border/60 pl-2.5 text-[11px] leading-relaxed text-muted-foreground/90">
                              {fullPrompt}
                            </p>
                          </AnimatedCollapse>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : null}
        </div>
      </AnimatedCollapse>
    </div>
  );
};
