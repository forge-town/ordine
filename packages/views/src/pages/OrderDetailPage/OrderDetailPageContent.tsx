import { type ChangeEvent, type FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ResultAsync } from "neverthrow";
import {
  AlertCircle,
  MessageSquareWarning,
  Pause,
  Play,
  RotateCcw,
  Send,
  Square,
} from "lucide-react";
import type { OrderEvent } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Textarea } from "@repo/ui/textarea";
import { AgentAvatar } from "../../components/AgentAvatar";
import { MarkdownContent } from "../../components/MarkdownContent";
import { PageLoadingState } from "../../components/PageLoadingState";
import { RuntimeBrandIcon } from "../../components/RuntimeBrandIcon";
import { useWorkspaceScopeKey } from "../../hooks/useWorkspace";
import { usePlatform } from "../../platform";
import { toastStore } from "../../store/toastStore";
import { makeOrderStepTabId, workspaceTabsStore } from "../../store/workspaceTabsStore";
import { createOrdersClient } from "../OrdersPage/ordersClient";
import { OrderStatusBadge } from "../OrdersPage/OrderStatusBadge";
import { formatStepDuration, isOrderActiveStatus } from "../OrdersPage/orderStatusMeta";
import { OrderDeliverableCard } from "./OrderDeliverableCard";
import { OrderFailureBanner } from "./OrderFailureBanner";
import { OrderInteractionFlow } from "./OrderInteractionFlow";
import { OrderPlannerThinkingBlock } from "./OrderPlannerThinkingBlock";
import { resolvePlannerDisplay } from "./orderInteractionMeta";

export interface OrderDetailPageContentProps {
  orderId: string;
}

const filterMilestoneEvents = (events: readonly OrderEvent[]): OrderEvent[] =>
  events.filter((event) => {
    if (event.type !== "step_progress") return true;
    const trimmed = event.message.trim();
    if (!trimmed || trimmed === "思考中…" || trimmed.startsWith("调用工具：")) return false;

    return true;
  });

export const OrderDetailPageContent = ({ orderId }: OrderDetailPageContentProps) => {
  const platform = usePlatform();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tabScopeKey = useWorkspaceScopeKey();
  const client = useMemo(() => createOrdersClient(platform), [platform]);

  const [replyText, setReplyText] = useState("");
  const [isMutating, setIsMutating] = useState(false);

  const detailQueryKey = useMemo(
    () => ["order-detail", platform.apiBaseUrl, orderId] as const,
    [orderId, platform.apiBaseUrl],
  );

  const detailQuery = useQuery({
    queryKey: detailQueryKey,
    queryFn: () => client.getOrder(orderId),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: (query) => {
      if (query.state.status === "error") return false;
      const status = query.state.data?.order.status;
      if (!status) return false;
      if (isOrderActiveStatus(status)) return 1200;
      if (status === "waiting_for_input" || status === "paused") return 5000;

      return false;
    },
  });

  const loadedOrder = detailQuery.data?.order ?? null;
  useEffect(() => {
    if (!loadedOrder) return;
    workspaceTabsStore
      .getState()
      .syncOrderTitles(tabScopeKey, new Map([[loadedOrder.id, loadedOrder.title]]));
    if (loadedOrder.steps.length > 0) {
      workspaceTabsStore
        .getState()
        .syncOrderStepTitles(
          tabScopeKey,
          new Map(
            loadedOrder.steps.map((step) => [
              makeOrderStepTabId(loadedOrder.id, step.id),
              step.title,
            ]),
          ),
        );
    }
  }, [loadedOrder, tabScopeKey]);

  const handleBackToOrders = () => {
    void navigate({ to: "/orders" });
  };

  const runMutation = async (action: () => Promise<unknown>, successTitle: string) => {
    setIsMutating(true);
    const outcome = await ResultAsync.fromPromise(action(), (cause) =>
      cause instanceof Error ? cause.message : "操作失败",
    );
    setIsMutating(false);
    outcome.match(
      () => {
        void queryClient.invalidateQueries({ queryKey: detailQueryKey });
        void queryClient.invalidateQueries({ queryKey: ["orders", platform.apiBaseUrl] });
        toastStore.getState().addToast({ type: "success", title: successTitle });
      },
      (message) => {
        toastStore.getState().addToast({ type: "error", title: "操作失败", description: message });
      },
    );
  };

  const handlePauseClick = () => {
    void runMutation(() => client.pauseOrder(orderId), "已暂停指令");
  };

  const handleCancelClick = () => {
    void runMutation(() => client.cancelOrder(orderId), "已取消指令");
  };

  const handleResumeClick = () => {
    void runMutation(() => client.resumeOrder(orderId), "已继续执行指令");
  };

  const handleRetryClick = () => {
    void runMutation(() => client.retryOrder(orderId), "已重新启动指令");
  };

  const handleReplyChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setReplyText(event.target.value);
  };

  const handleReplySubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = replyText.trim();
    if (!trimmed || isMutating) return;
    void runMutation(async () => {
      await client.replyOrder(orderId, trimmed);
      setReplyText("");
    }, "已提交补充说明并继续执行");
  };

  if (detailQuery.isPending && detailQuery.data === undefined) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageLoadingState immediate variant="list" />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <AlertCircle className="size-6 text-destructive" />
          <p className="text-sm font-medium text-foreground">无法加载指令详情</p>
          <p className="max-w-md text-xs text-muted-foreground">
            {detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "指令不存在或已被删除。"}
          </p>
          <Button size="sm" variant="outline" onClick={handleBackToOrders}>
            返回指令列表
          </Button>
        </div>
      </div>
    );
  }

  const { order, events } = detailQuery.data;
  const active = isOrderActiveStatus(order.status);
  const planner = resolvePlannerDisplay(order);
  const totalDuration = formatStepDuration(order.startedAt ?? order.createdAt, order.finishedAt);
  const milestoneEvents = filterMilestoneEvents(events);

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="order-detail-page">
      <main
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-12 pt-6"
        data-testid="order-overview-pane"
      >
        <div className="mx-auto w-full max-w-3xl space-y-6">
          {/* Top-Level Failure Alert with Direct Navigation to Failing Step */}
          <OrderFailureBanner isMutating={isMutating} order={order} onRetry={handleRetryClick} />

          {/* User Goal Bubble */}
          <div className="flex flex-col items-end gap-1" data-testid="order-goal-bubble">
            <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-border/70 bg-surface-2/80 px-4 py-3 text-[13.5px] leading-relaxed text-foreground">
              <p className="whitespace-pre-wrap">{order.goal}</p>
              {order.constraints ? (
                <p className="mt-2 border-t border-border/55 pt-2 whitespace-pre-wrap text-xs text-muted-foreground">
                  {order.constraints}
                </p>
              ) : null}
            </div>
            {order.triggeredBy?.label ? (
              <span className="pr-1 font-mono text-[10px] text-muted-foreground/80">
                {order.triggeredBy.label}
              </span>
            ) : null}
          </div>

          {/* Coordinator Conversation Turn */}
          <div className="flex items-start gap-3" data-testid="order-coordinator-turn">
            {planner.agentName ? (
              <AgentAvatar
                avatar={planner.agentAvatar}
                className="mt-0.5 size-7 rounded-full shadow-xs"
                name={planner.agentName}
                seed={planner.agentId ?? planner.agentName}
                size="sm"
              />
            ) : (
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-border/80 bg-surface shadow-xs">
                <RuntimeBrandIcon
                  className="size-4 text-foreground"
                  runtimeConfigId={planner.runtimeConfigId}
                  runtimeType={planner.runtimeType}
                />
              </span>
            )}

            <div className="min-w-0 flex-1 space-y-4">
              {/* Coordinator Identity & Inline Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-foreground">{planner.name}</span>
                  <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {planner.agentName && planner.runtimeName
                      ? `主控 · ${planner.runtimeName}`
                      : "主控"}
                  </span>
                  <OrderStatusBadge status={order.status} />
                  {totalDuration ? (
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {totalDuration}
                    </span>
                  ) : null}
                </div>

                {active || order.status === "paused" || order.status === "cancelled" ? (
                  <div className="flex items-center gap-1.5">
                    {active ? (
                      <>
                        <Button
                          className="h-6 gap-1 rounded-md px-2 text-[11px]"
                          disabled={isMutating}
                          size="xs"
                          type="button"
                          variant="outline"
                          onClick={handlePauseClick}
                        >
                          <Pause className="size-3" />
                          <span>暂停</span>
                        </Button>
                        <Button
                          className="h-6 gap-1 rounded-md px-2 text-[11px]"
                          disabled={isMutating}
                          size="xs"
                          type="button"
                          variant="outline"
                          onClick={handleCancelClick}
                        >
                          <Square className="size-2.5" />
                          <span>取消</span>
                        </Button>
                      </>
                    ) : order.status === "paused" ? (
                      <Button
                        className="h-6 gap-1 rounded-md px-2 text-[11px]"
                        disabled={isMutating}
                        size="xs"
                        type="button"
                        onClick={handleResumeClick}
                      >
                        <Play className="size-3" />
                        <span>继续执行</span>
                      </Button>
                    ) : (
                      <Button
                        className="h-6 gap-1 rounded-md px-2 text-[11px]"
                        disabled={isMutating}
                        size="xs"
                        type="button"
                        onClick={handleRetryClick}
                      >
                        <RotateCcw className="size-3" />
                        <span>重试</span>
                      </Button>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Coordinator Pre-Dispatch Thinking & Exploration */}
              <OrderPlannerThinkingBlock order={order} />

              {/* Clean Sub-Agent Delegation & Handoff Strip */}
              <OrderInteractionFlow milestoneEvents={milestoneEvents} order={order} />

              {/* Human-in-the-loop Replies (if any) */}
              {order.userReplies.length > 0 ? (
                <div className="space-y-2">
                  {order.userReplies.map((reply) => (
                    <div key={reply.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-amber-500/30 bg-amber-500/[0.06] px-3.5 py-2 text-xs text-foreground">
                        {reply.message}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Waiting for User Input Prompt */}
              {order.status === "waiting_for_input" ? (
                <section
                  className="rounded-xl border border-amber-500/40 bg-amber-500/[0.06] p-4"
                  data-testid="order-waiting-input-card"
                >
                  <div className="flex items-start gap-2.5">
                    <MessageSquareWarning className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground">需要你补充信息以继续</p>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                        {order.waitingPrompt ?? "主控暂停等待你的确认或补充说明。"}
                      </p>
                    </div>
                  </div>
                  <form className="mt-3 space-y-2" onSubmit={handleReplySubmit}>
                    <Textarea
                      aria-label="回复补充信息"
                      className="min-h-[64px] bg-background text-xs"
                      data-testid="order-reply-input"
                      disabled={isMutating}
                      placeholder="输入补充信息、确认内容或调整方向…"
                      value={replyText}
                      onChange={handleReplyChange}
                    />
                    <div className="flex justify-end">
                      <Button
                        className="gap-1.5"
                        data-testid="order-reply-submit"
                        disabled={isMutating || !replyText.trim()}
                        size="sm"
                        type="submit"
                      >
                        <Send className="size-3.5" />
                        <span>提交并继续</span>
                      </Button>
                    </div>
                  </form>
                </section>
              ) : null}

              {/* Coordinator's Final Delivery Reply (clean borderless prose!) */}
              {order.summary ? (
                <div className="min-w-0" data-testid="order-summary-card">
                  <MarkdownContent className="text-[13.5px] leading-7" content={order.summary} />
                </div>
              ) : order.status === "synthesizing" ? (
                <p className="text-xs text-muted-foreground">
                  正在汇总各执行体结果并生成最终交付结论…
                </p>
              ) : null}

              {/* Deliverable Attachments (inline previewable) */}
              {order.deliverables.length > 0 ? (
                <div className="space-y-2 pt-1" data-testid="order-deliverables-section">
                  {order.deliverables.map((item) => (
                    <OrderDeliverableCard key={item.id} deliverable={item} orderId={order.id} />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
