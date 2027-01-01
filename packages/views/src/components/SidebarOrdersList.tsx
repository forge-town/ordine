import {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ResultAsync } from "neverthrow";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  HelpCircle,
  Loader2,
  Orbit,
  Pause,
  PauseCircle,
  Pencil,
  Pin,
  Play,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Workflow,
  Wrench,
  XCircle,
} from "lucide-react";
import type { OrderStatus, OrderStepPreview, OrderStepStatus, OrderSummary } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@repo/ui/context-menu";
import { Input } from "@repo/ui/input";
import { SidebarGroup, SidebarGroupContent, SidebarGroupLabel } from "@repo/ui/sidebar";
import { cn } from "@repo/ui/lib/utils";
import { useWorkspaceId, useWorkspaceScopeKey } from "../hooks/useWorkspace";
import { createOrdersClient, type OrdersTransport } from "../pages/OrdersPage/ordersClient";
import { isOrderActiveStatus, ORDER_STATUS_LABELS } from "../pages/OrdersPage/orderStatusMeta";
import type { PlatformCapabilities } from "../platform";
import { toastStore } from "../store/toastStore";
import {
  makeOrderStepTabId,
  makeOrderTabId,
  workspaceTabsStore,
} from "../store/workspaceTabsStore";
import { AgentAvatar } from "./AgentAvatar";
import { RuntimeBrandIcon } from "./RuntimeBrandIcon";

const MAX_SIDEBAR_ORDERS = 6;
const EMPTY_ORDERS: readonly OrderSummary[] = [];

const renderOrderStatusGlyph = (status: OrderStatus) => {
  if (isOrderActiveStatus(status)) {
    return (
      <Loader2 className="size-3.5 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
    );
  }
  if (status === "waiting_for_input") {
    return <HelpCircle className="size-3.5 shrink-0 text-amber-500" />;
  }
  if (status === "paused") {
    return <PauseCircle className="size-3.5 shrink-0 text-muted-foreground" />;
  }
  if (status === "completed") {
    return <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />;
  }
  if (status === "failed") {
    return <XCircle className="size-3.5 shrink-0 text-destructive" />;
  }

  return <Ban className="size-3.5 shrink-0 text-muted-foreground" />;
};

const renderStepStatusGlyph = (status: OrderStepStatus) => {
  if (status === "running") {
    return (
      <Loader2 className="size-3 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
    );
  }
  if (status === "completed") {
    return <CheckCircle2 className="size-3 shrink-0 text-emerald-500" />;
  }
  if (status === "failed") {
    return <AlertCircle className="size-3 shrink-0 text-destructive" />;
  }
  if (status === "waiting_for_input") {
    return <Clock className="size-3 shrink-0 text-amber-500" />;
  }
  if (status === "skipped") {
    return <SkipForward className="size-3 shrink-0 text-muted-foreground/70" />;
  }
  if (status === "cancelled") {
    return <Ban className="size-3 shrink-0 text-muted-foreground/70" />;
  }

  return (
    <span aria-hidden="true" className="mx-[3px] size-1.5 shrink-0 rounded-full bg-border-strong" />
  );
};

const renderStepExecutorIcon = (step: OrderStepPreview) => {
  if (step.executorKind === "pipeline") {
    return <Workflow className="size-3 shrink-0 text-muted-foreground" />;
  }
  if (step.executorKind === "operation") {
    return <Wrench className="size-3 shrink-0 text-muted-foreground" />;
  }
  if (step.executorKind === "skill" && !step.runtimeType) {
    return <Sparkles className="size-3 shrink-0 text-muted-foreground" />;
  }
  if (step.executorKind === "agent") {
    return (
      <AgentAvatar
        avatar={step.agentAvatar}
        className="size-3.5 rounded-[4px]"
        name={step.executorLabel}
        seed={step.executorLabel}
        size="xs"
      />
    );
  }

  return <RuntimeBrandIcon className="size-3 text-foreground/75" runtimeType={step.runtimeType} />;
};

const getOrderSidebarPriority = (order: OrderSummary): number => {
  if (order.status === "waiting_for_input") return 0;
  if (isOrderActiveStatus(order.status)) return 1;
  if (order.status === "paused") return 2;

  return 3;
};

const sortOrdersForSidebar = (orders: readonly OrderSummary[]): OrderSummary[] =>
  [...orders]
    .sort((left, right) => {
      const diff = getOrderSidebarPriority(left) - getOrderSidebarPriority(right);
      if (diff !== 0) return diff;

      return right.updatedAt.localeCompare(left.updatedAt);
    })
    .slice(0, MAX_SIDEBAR_ORDERS);

export interface SidebarOrdersListProps {
  onNavigate?: () => void;
  platform: OrdersTransport & Partial<Pick<PlatformCapabilities, "copyText">>;
}

export const SidebarOrdersList = ({
  onNavigate: handleNavigate,
  platform,
}: SidebarOrdersListProps) => {
  const workspaceId = useWorkspaceId();
  const tabScopeKey = useWorkspaceScopeKey();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const client = useMemo(() => createOrdersClient(platform), [platform]);
  const [expandedOverrides, setExpandedOverrides] = useState<Readonly<Record<string, boolean>>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const renameSubmittingRef = useRef(false);
  const renameOpenedAtRef = useRef(0);

  useEffect(() => {
    if (!editingOrderId) return;
    const timer = globalThis.setTimeout(() => {
      const input = renameInputRef.current;
      if (!input) return;
      input.focus();
      input.select();
    }, 60);

    return () => globalThis.clearTimeout(timer);
  }, [editingOrderId]);

  const ordersQueryKey = useMemo(
    () => ["orders", platform.apiBaseUrl, workspaceId] as const,
    [platform.apiBaseUrl, workspaceId],
  );

  const ordersQuery = useQuery({
    queryKey: ordersQueryKey,
    queryFn: () => client.listOrders(workspaceId),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: (query) => {
      if (query.state.status === "error") return false;
      const items = query.state.data ?? [];
      const hasActive = items.some(
        (item) => isOrderActiveStatus(item.status) || item.status === "waiting_for_input",
      );

      return hasActive ? 2000 : 10_000;
    },
  });

  const allOrders = ordersQuery.data ?? EMPTY_ORDERS;

  useEffect(() => {
    if (allOrders.length === 0) return;
    const titlesById = new Map(allOrders.map((order) => [order.id, order.title]));
    workspaceTabsStore.getState().syncOrderTitles(tabScopeKey, titlesById);

    const stepTitlesByTabId = new Map<string, string>();
    for (const order of allOrders) {
      for (const step of order.stepsPreview ?? []) {
        stepTitlesByTabId.set(makeOrderStepTabId(order.id, step.id), step.title);
      }
    }
    if (stepTitlesByTabId.size > 0) {
      workspaceTabsStore.getState().syncOrderStepTitles(tabScopeKey, stepTitlesByTabId);
    }
  }, [allOrders, tabScopeKey]);

  const visibleOrders = useMemo(() => sortOrdersForSidebar(allOrders), [allOrders]);
  const activeCount = useMemo(
    () =>
      allOrders.filter(
        (order) => isOrderActiveStatus(order.status) || order.status === "waiting_for_input",
      ).length,
    [allOrders],
  );

  if (visibleOrders.length === 0) return null;

  const copyValue = (value: string, label: string) => {
    void ResultAsync.fromPromise(
      Promise.resolve(platform.copyText?.(value) ?? navigator.clipboard?.writeText(value)),
      () => null,
    ).then((outcome) => {
      if (outcome.isOk()) {
        toastStore.getState().addToast({ type: "success", title: `已复制${label}` });
      }
    });
  };

  const runOrderMutation = async (
    orderId: string,
    action: () => Promise<unknown>,
    successTitle: string,
    afterSuccess?: () => void,
  ) => {
    setBusyOrderId(orderId);
    const outcome = await ResultAsync.fromPromise(action(), (cause) =>
      cause instanceof Error ? cause.message : "操作失败",
    );
    setBusyOrderId(null);
    outcome.match(
      () => {
        void queryClient.invalidateQueries({ queryKey: ordersQueryKey });
        void queryClient.invalidateQueries({
          queryKey: ["order-detail", platform.apiBaseUrl, orderId],
        });
        toastStore.getState().addToast({ type: "success", title: successTitle });
        afterSuccess?.();
      },
      (message) => {
        toastStore.getState().addToast({ type: "error", title: "操作失败", description: message });
      },
    );
  };

  const handleToggleOrder = (orderId: string, currentlyExpanded: boolean) => () => {
    setExpandedOverrides((current) => ({ ...current, [orderId]: !currentlyExpanded }));
  };

  const handleOpenOrderInPinnedTab = (order: OrderSummary) => () => {
    workspaceTabsStore.getState().openTab(
      tabScopeKey,
      {
        id: makeOrderTabId(order.id),
        kind: "order",
        entityId: order.id,
        path: `/orders/${order.id}`,
        title: order.title,
      },
      { preview: false },
    );
    handleNavigate?.();
    void navigate({ to: "/orders/$orderId", params: { orderId: order.id } });
  };

  const handleOpenStepInPinnedTab = (order: OrderSummary, step: OrderStepPreview) => () => {
    workspaceTabsStore.getState().openTab(
      tabScopeKey,
      {
        id: makeOrderStepTabId(order.id, step.id),
        kind: "orderStep",
        entityId: step.id,
        orderId: order.id,
        path: `/orders/${order.id}/steps/${step.id}`,
        title: step.title,
      },
      { preview: false },
    );
    handleNavigate?.();
    void navigate({
      to: "/orders/$orderId/steps/$stepId",
      params: { orderId: order.id, stepId: step.id },
    });
  };

  const handleOpenParentOrder = (orderId: string) => () => {
    handleNavigate?.();
    void navigate({ to: "/orders/$orderId", params: { orderId } });
  };

  const handleCopyText = (value: string, label: string) => () => {
    copyValue(value, label);
  };

  const handleStartRename = (order: OrderSummary) => () => {
    renameSubmittingRef.current = false;
    renameOpenedAtRef.current = Date.now();
    setEditingOrderId(order.id);
    setEditingTitle(order.title);
  };

  const handleCancelRename = () => {
    setEditingOrderId(null);
    setEditingTitle("");
  };

  const commitRename = (order: OrderSummary) => {
    if (renameSubmittingRef.current) return;
    const trimmed = editingTitle.trim();
    if (!trimmed || trimmed === order.title) {
      handleCancelRename();

      return;
    }
    renameSubmittingRef.current = true;
    setEditingOrderId(null);
    setEditingTitle("");
    void runOrderMutation(
      order.id,
      () => client.renameOrder(order.id, trimmed),
      "已重命名指令",
      () => {
        workspaceTabsStore.getState().syncOrderTitles(tabScopeKey, new Map([[order.id, trimmed]]));
        renameSubmittingRef.current = false;
      },
    ).finally(() => {
      renameSubmittingRef.current = false;
    });
  };

  const handleRenameInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    setEditingTitle(event.target.value);
  };

  const handleRenameInputKeyDown =
    (order: OrderSummary) => (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commitRename(order);
      } else if (event.key === "Escape") {
        event.preventDefault();
        handleCancelRename();
      }
    };

  const handleRenameInputBlur = (order: OrderSummary) => () => {
    if (Date.now() - renameOpenedAtRef.current < 180) return;
    commitRename(order);
  };

  const handlePauseOrder = (orderId: string) => () => {
    void runOrderMutation(orderId, () => client.pauseOrder(orderId), "已暂停指令");
  };

  const handleCancelOrder = (orderId: string) => () => {
    void runOrderMutation(orderId, () => client.cancelOrder(orderId), "已取消指令");
  };

  const handleResumeOrder = (orderId: string) => () => {
    void runOrderMutation(orderId, () => client.resumeOrder(orderId), "已继续执行指令");
  };

  const handleRetryOrder = (orderId: string) => () => {
    void runOrderMutation(orderId, () => client.retryOrder(orderId), "已重新启动指令");
  };

  const handleRetryStepFromSidebar =
    (orderId: string) => (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      void runOrderMutation(orderId, () => client.retryOrder(orderId), "已重新启动失败步骤");
    };

  const handleDeleteOrder = (order: OrderSummary) => () => {
    void runOrderMutation(
      order.id,
      () => client.deleteOrder(order.id),
      "已删除指令",
      () => {
        const store = workspaceTabsStore.getState();
        store.closeTab(tabScopeKey, makeOrderTabId(order.id));
        for (const step of order.stepsPreview ?? []) {
          store.closeTab(tabScopeKey, makeOrderStepTabId(order.id, step.id));
        }
        if (pathname === `/orders/${order.id}` || pathname.startsWith(`/orders/${order.id}/`)) {
          void navigate({ to: "/orders" });
        }
      },
    );
  };

  return (
    <SidebarGroup
      className="border-t border-border/60 px-2 py-2 group-data-[collapsible=icon]/sidebar:hidden"
      data-testid="sidebar-orders-tree"
    >
      <SidebarGroupLabel className="mb-1 flex h-6 items-center justify-between px-1.5 text-[11px] font-medium text-muted-foreground">
        <span>{activeCount > 0 ? "当前指令" : "最近指令"}</span>
        {activeCount > 0 ? (
          <span
            className="rounded-full bg-cobalt/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-cobalt"
            data-testid="sidebar-orders-active-count"
          >
            {activeCount}
          </span>
        ) : null}
      </SidebarGroupLabel>

      <SidebarGroupContent>
        <div className="space-y-1">
          {visibleOrders.map((order) => {
            const orderBasePath = `/orders/${order.id}`;
            const isOrderExactSelected =
              pathname === orderBasePath || pathname === `${orderBasePath}/`;
            const isWithinOrder =
              isOrderExactSelected || pathname.startsWith(`${orderBasePath}/steps/`);
            const steps = order.stepsPreview ?? [];
            const defaultExpanded =
              isWithinOrder ||
              isOrderActiveStatus(order.status) ||
              order.status === "waiting_for_input";
            const isExpanded = expandedOverrides[order.id] ?? defaultExpanded;
            const statusText = ORDER_STATUS_LABELS[order.status];
            const isBusy = busyOrderId === order.id;
            const orderActive = isOrderActiveStatus(order.status);
            const runtimeTooltip = order.plannerLabel
              ? `${order.title} · ${order.plannerLabel}（${statusText}）`
              : `${order.title}（${statusText}）`;

            return (
              <div key={order.id} className="space-y-0.5" data-testid={`sidebar-order-${order.id}`}>
                <ContextMenu>
                  <ContextMenuTrigger
                    className={cn(
                      "group/order-row flex h-7 items-center gap-1 rounded-md px-1 transition-colors",
                      isOrderExactSelected
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : isWithinOrder
                          ? "bg-sidebar-accent/45 text-sidebar-foreground"
                          : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                    )}
                    data-testid={`sidebar-order-row-${order.id}`}
                  >
                    {steps.length > 0 ? (
                      <Button
                        unstyled
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? "收起执行步骤" : "展开执行步骤"}
                        className="flex size-4 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground/80 hover:bg-foreground/10 hover:text-foreground"
                        data-testid={`sidebar-order-toggle-${order.id}`}
                        type="button"
                        onClick={handleToggleOrder(order.id, isExpanded)}
                      >
                        <ChevronRight
                          className={cn(
                            "size-3 transition-transform duration-200 ease-out motion-reduce:transition-none",
                            isExpanded && "rotate-90",
                          )}
                        />
                      </Button>
                    ) : (
                      <span aria-hidden="true" className="w-4 shrink-0" />
                    )}

                    {editingOrderId === order.id ? (
                      <div className="flex min-w-0 flex-1 items-center gap-1.5 pr-1">
                        {renderOrderStatusGlyph(order.status)}
                        <Input
                          ref={renameInputRef}
                          aria-label="重命名指令"
                          className="h-6 min-w-0 flex-1 rounded-sm border-foreground/30 bg-background px-1.5 py-0 text-[12px] shadow-none focus-visible:ring-1"
                          data-testid={`sidebar-order-rename-input-${order.id}`}
                          maxLength={200}
                          value={editingTitle}
                          onBlur={handleRenameInputBlur(order)}
                          onChange={handleRenameInputChange}
                          onKeyDown={handleRenameInputKeyDown(order)}
                        />
                      </div>
                    ) : (
                      <Link
                        className="flex min-w-0 flex-1 items-center gap-1.5 py-1 pr-1"
                        params={{ orderId: order.id }}
                        preload="intent"
                        preloadDelay={30}
                        title={runtimeTooltip}
                        to="/orders/$orderId"
                        onClick={handleNavigate}
                      >
                        {renderOrderStatusGlyph(order.status)}
                        <span className="min-w-0 flex-1 truncate text-[12px] font-medium leading-none">
                          {order.title}
                        </span>
                        <span
                          className="flex shrink-0 items-center gap-1 text-muted-foreground"
                          title={order.plannerLabel ?? undefined}
                        >
                          <RuntimeBrandIcon
                            className="size-3 text-foreground/75"
                            runtimeType={order.plannerRuntimeType}
                          />
                          {order.stepCount > 0 ? (
                            <span className="font-mono text-[10px] tabular-nums">
                              {order.completedStepCount}/{order.stepCount}
                            </span>
                          ) : null}
                        </span>
                      </Link>
                    )}
                  </ContextMenuTrigger>

                  <ContextMenuContent
                    className="w-52"
                    data-testid={`sidebar-order-menu-${order.id}`}
                  >
                    <ContextMenuGroup>
                      <ContextMenuLabel className="flex flex-col gap-0.5 py-1">
                        <span className="truncate text-xs font-medium text-foreground">
                          {order.title}
                        </span>
                        <span className="truncate font-mono text-[10px] font-normal text-muted-foreground">
                          {order.id}
                        </span>
                      </ContextMenuLabel>
                    </ContextMenuGroup>
                    <ContextMenuSeparator />

                    <ContextMenuItem onClick={handleOpenOrderInPinnedTab(order)}>
                      <Pin className="size-3.5" />
                      <span>在新标签页固定打开</span>
                    </ContextMenuItem>

                    <ContextMenuItem
                      data-testid={`sidebar-order-rename-${order.id}`}
                      disabled={isBusy}
                      onClick={handleStartRename(order)}
                    >
                      <Pencil className="size-3.5" />
                      <span>重命名</span>
                    </ContextMenuItem>

                    {steps.length > 0 ? (
                      <ContextMenuItem onClick={handleToggleOrder(order.id, isExpanded)}>
                        {isExpanded ? (
                          <ChevronDown className="size-3.5" />
                        ) : (
                          <ChevronRight className="size-3.5" />
                        )}
                        <span>{isExpanded ? "收起执行步骤" : "展开执行步骤"}</span>
                      </ContextMenuItem>
                    ) : null}

                    {orderActive ||
                    order.status === "paused" ||
                    order.status === "failed" ||
                    order.status === "cancelled" ? (
                      <>
                        <ContextMenuSeparator />
                        {orderActive ? (
                          <>
                            <ContextMenuItem disabled={isBusy} onClick={handlePauseOrder(order.id)}>
                              <Pause className="size-3.5" />
                              <span>暂停指令</span>
                            </ContextMenuItem>
                            <ContextMenuItem
                              disabled={isBusy}
                              onClick={handleCancelOrder(order.id)}
                            >
                              <Square className="size-3.5" />
                              <span>取消指令</span>
                            </ContextMenuItem>
                          </>
                        ) : order.status === "paused" ? (
                          <ContextMenuItem disabled={isBusy} onClick={handleResumeOrder(order.id)}>
                            <Play className="size-3.5" />
                            <span>继续执行</span>
                          </ContextMenuItem>
                        ) : (
                          <ContextMenuItem disabled={isBusy} onClick={handleRetryOrder(order.id)}>
                            <RotateCcw className="size-3.5" />
                            <span>重新执行</span>
                          </ContextMenuItem>
                        )}
                      </>
                    ) : null}

                    <ContextMenuSeparator />

                    <ContextMenuItem
                      data-testid={`sidebar-order-copy-id-${order.id}`}
                      onClick={handleCopyText(order.id, "指令 ID")}
                    >
                      <Copy className="size-3.5" />
                      <span>复制指令 ID</span>
                    </ContextMenuItem>

                    <ContextMenuItem onClick={handleCopyText(order.goal, "指令目标")}>
                      <FileText className="size-3.5" />
                      <span>复制指令目标</span>
                    </ContextMenuItem>

                    <ContextMenuSeparator />

                    <ContextMenuItem
                      data-testid={`sidebar-order-delete-${order.id}`}
                      disabled={isBusy}
                      variant="destructive"
                      onClick={handleDeleteOrder(order)}
                    >
                      <Trash2 className="size-3.5" />
                      <span>删除指令</span>
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>

                {steps.length > 0 ? (
                  <div
                    aria-hidden={!isExpanded}
                    className={cn(
                      "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                      isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                    )}
                    data-state={isExpanded ? "open" : "closed"}
                    data-testid={`sidebar-order-steps-collapse-${order.id}`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div
                        className={cn(
                          "ml-[13px] space-y-0.5 border-l border-border/75 pt-0.5 pl-2 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                          isExpanded ? "translate-y-0" : "pointer-events-none -translate-y-1",
                        )}
                        data-testid={`sidebar-order-steps-${order.id}`}
                      >
                        {steps.map((step) => {
                          const stepPath = `${orderBasePath}/steps/${step.id}`;
                          const isStepSelected = pathname === stepPath;
                          const canRetryStep =
                            !orderActive &&
                            (step.status === "failed" || step.status === "cancelled");

                          return (
                            <ContextMenu key={step.id}>
                              <ContextMenuTrigger
                                className={cn(
                                  "group/step-row flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] transition-colors",
                                  isStepSelected
                                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                                    : "text-muted-foreground hover:bg-sidebar-accent/55 hover:text-foreground",
                                )}
                                data-testid={`sidebar-order-step-row-${step.id}`}
                              >
                                <Link
                                  className="flex min-w-0 flex-1 items-center gap-1.5"
                                  data-testid={`sidebar-order-step-${step.id}`}
                                  params={{ orderId: order.id, stepId: step.id }}
                                  preload="intent"
                                  preloadDelay={30}
                                  tabIndex={isExpanded ? undefined : -1}
                                  title={`${step.title} · ${step.executorLabel}`}
                                  to="/orders/$orderId/steps/$stepId"
                                  onClick={handleNavigate}
                                >
                                  {renderStepStatusGlyph(step.status)}
                                  {renderStepExecutorIcon(step)}
                                  <span className="min-w-0 flex-1 truncate">{step.title}</span>
                                </Link>
                                {canRetryStep ? (
                                  <Button
                                    unstyled
                                    aria-label={`重试步骤：${step.title}`}
                                    className={cn(
                                      "flex size-4 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100 group-hover/step-row:opacity-100 group-focus-within/step-row:opacity-100",
                                      isBusy && "pointer-events-none opacity-60",
                                    )}
                                    data-testid={`sidebar-order-step-retry-${step.id}`}
                                    disabled={isBusy}
                                    tabIndex={isExpanded ? undefined : -1}
                                    title="重试此步骤"
                                    type="button"
                                    onClick={handleRetryStepFromSidebar(order.id)}
                                  >
                                    <RefreshCw className="size-3" />
                                  </Button>
                                ) : null}
                              </ContextMenuTrigger>

                              <ContextMenuContent
                                className="w-52"
                                data-testid={`sidebar-order-step-menu-${step.id}`}
                              >
                                <ContextMenuGroup>
                                  <ContextMenuLabel className="flex flex-col gap-0.5 py-1">
                                    <span className="truncate text-xs font-medium text-foreground">
                                      {step.title}
                                    </span>
                                    <span className="truncate font-mono text-[10px] font-normal text-muted-foreground">
                                      {step.executorLabel} · {step.id}
                                    </span>
                                  </ContextMenuLabel>
                                </ContextMenuGroup>
                                <ContextMenuSeparator />

                                {canRetryStep ? (
                                  <>
                                    <ContextMenuItem
                                      disabled={isBusy}
                                      onClick={handleRetryOrder(order.id)}
                                    >
                                      <RefreshCw className="size-3.5" />
                                      <span>重试此步骤</span>
                                    </ContextMenuItem>
                                    <ContextMenuSeparator />
                                  </>
                                ) : null}

                                <ContextMenuItem onClick={handleOpenStepInPinnedTab(order, step)}>
                                  <Pin className="size-3.5" />
                                  <span>在新标签页固定打开</span>
                                </ContextMenuItem>

                                <ContextMenuItem onClick={handleOpenParentOrder(order.id)}>
                                  <Orbit className="size-3.5" />
                                  <span>打开所属指令</span>
                                </ContextMenuItem>

                                <ContextMenuSeparator />

                                <ContextMenuItem
                                  data-testid={`sidebar-order-step-copy-id-${step.id}`}
                                  onClick={handleCopyText(step.id, "步骤 ID")}
                                >
                                  <Copy className="size-3.5" />
                                  <span>复制步骤 ID</span>
                                </ContextMenuItem>

                                <ContextMenuItem onClick={handleCopyText(order.id, "指令 ID")}>
                                  <Copy className="size-3.5" />
                                  <span>复制所属指令 ID</span>
                                </ContextMenuItem>
                              </ContextMenuContent>
                            </ContextMenu>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};
