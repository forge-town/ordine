import { type MouseEvent, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ResultAsync } from "neverthrow";
import { ArrowRight, Orbit, Pause, Play, Square, Trash2 } from "lucide-react";
import type { OrderSummary } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/table";
import { AgentAvatar } from "../../components/AgentAvatar";
import { PageLoadingState } from "../../components/PageLoadingState";
import { RuntimeBrandIcon } from "../../components/RuntimeBrandIcon";
import { TablePagination } from "../../components/TablePagination";
import { Chip, SearchInput } from "../../components/primitives";
import { useWorkspaceId } from "../../hooks/useWorkspace";
import { useOptionalPlatform } from "../../platform";
import { toastStore } from "../../store/toastStore";
import { createOrdersClient } from "./ordersClient";
import { OrderStatusBadge } from "./OrderStatusBadge";
import {
  formatRelativeOrderTime,
  isOrderActiveStatus,
  matchesOrderFilter,
  ORDER_FILTER_LABELS,
  ORDER_STATUS_FILTERS,
  type OrderStatusFilter,
} from "./orderStatusMeta";

const DEFAULT_PAGE_SIZE = 20;
const EMPTY_ORDERS: readonly OrderSummary[] = [];

const handleStopRowPropagation = (event: MouseEvent<HTMLTableCellElement>) => {
  event.stopPropagation();
};

export const OrdersHistoryPanel = () => {
  const platform = useOptionalPlatform();
  const workspaceId = useWorkspaceId();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hasTransport = Boolean(platform?.apiBaseUrl && typeof platform.request === "function");
  const client = useMemo(
    () => (hasTransport && platform ? createOrdersClient(platform) : null),
    [hasTransport, platform],
  );

  const [filter, setFilter] = useState<OrderStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const ordersQueryKey = useMemo(
    () => ["orders", platform?.apiBaseUrl ?? "", workspaceId] as const,
    [platform?.apiBaseUrl, workspaceId],
  );

  const ordersQuery = useQuery({
    queryKey: ordersQueryKey,
    queryFn: () => client!.listOrders(workspaceId),
    enabled: Boolean(client),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: (query) => {
      if (query.state.status === "error") return false;
      const items = query.state.data ?? [];
      const hasActive = items.some((item) => isOrderActiveStatus(item.status));

      return hasActive ? 2000 : 8000;
    },
  });

  const orders = ordersQuery.data ?? EMPTY_ORDERS;

  const filterCounts: Record<OrderStatusFilter, number> = {
    all: orders.length,
    active: orders.filter((item) => matchesOrderFilter(item.status, "active")).length,
    waiting: orders.filter((item) => matchesOrderFilter(item.status, "waiting")).length,
    completed: orders.filter((item) => matchesOrderFilter(item.status, "completed")).length,
    failed: orders.filter((item) => matchesOrderFilter(item.status, "failed")).length,
  };

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return orders.filter((item) => {
      if (!matchesOrderFilter(item.status, filter)) return false;
      if (!query) return true;

      return (
        item.title.toLowerCase().includes(query) ||
        item.goal.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query) ||
        (item.plannerLabel?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [filter, orders, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pagedOrders = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const filterSelectItems = ORDER_STATUS_FILTERS.map((key) => ({
    value: key,
    label: `${ORDER_FILTER_LABELS[key]} · ${filterCounts[key]}`,
  }));

  const runOrderAction = async (
    orderId: string,
    action: () => Promise<unknown>,
    successTitle: string,
  ) => {
    setBusyOrderId(orderId);
    const outcome = await ResultAsync.fromPromise(action(), (cause) =>
      cause instanceof Error ? cause.message : "操作失败",
    );
    setBusyOrderId(null);
    outcome.match(
      () => {
        void queryClient.invalidateQueries({ queryKey: ordersQueryKey });
        toastStore.getState().addToast({ type: "success", title: successTitle });
      },
      (message) => {
        toastStore.getState().addToast({ type: "error", title: "操作失败", description: message });
      },
    );
  };

  const handleFilterSelectChange = (next: string | null) => {
    if (!next) return;
    setFilter(next as OrderStatusFilter);
    setPage(0);
  };

  const handleFilterChipClick = (nextFilter: OrderStatusFilter) => () => {
    setFilter(nextFilter);
    setPage(0);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(0);
  };

  const handleSearchClear = () => {
    setSearch("");
    setPage(0);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
  };

  const handlePageSizeChange = (nextSize: number) => {
    setPageSize(nextSize);
    setPage(0);
  };

  const handleOpenOrder = (order: OrderSummary) => {
    void navigate({ to: "/orders/$orderId", params: { orderId: order.id } });
  };

  const handleNewOrderClick = () => {
    void navigate({ to: "/orders" });
  };

  const handleRetryQuery = () => {
    void ordersQuery.refetch();
  };

  const handlePauseOrderClick = (orderId: string) => () => {
    if (!client) return;
    void runOrderAction(orderId, () => client.pauseOrder(orderId), "已暂停指令");
  };

  const handleCancelOrderClick = (orderId: string) => () => {
    if (!client) return;
    void runOrderAction(orderId, () => client.cancelOrder(orderId), "已取消指令");
  };

  const handleResumeOrderClick = (orderId: string) => () => {
    if (!client) return;
    void runOrderAction(orderId, () => client.resumeOrder(orderId), "已继续执行指令");
  };

  const handleDeleteOrderClick = (orderId: string) => () => {
    if (!client) return;
    void runOrderAction(orderId, () => client.deleteOrder(orderId), "已删除指令");
  };

  return (
    <>
      <div
        className="@container/orders-toolbar flex shrink-0 flex-nowrap items-center gap-3 px-3 py-3.5"
        data-testid="orders-toolbar"
      >
        <div
          className="min-w-0 shrink-0 @[740px]/orders-toolbar:hidden"
          data-testid="orders-status-select"
        >
          <Select items={filterSelectItems} value={filter} onValueChange={handleFilterSelectChange}>
            <SelectTrigger
              aria-label="状态筛选"
              className="h-8 max-w-[144px] gap-1.5 rounded-lg border-border bg-surface-2/60 px-2.5 text-xs font-medium text-foreground tabular-nums [&_svg]:size-3.5"
              data-testid="orders-status-select-trigger"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              {filterSelectItems.map((item) => (
                <SelectItem
                  key={item.value}
                  className="tabular-nums"
                  data-testid={`orders-status-option-${item.value}`}
                  value={item.value}
                >
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div
          aria-label="状态筛选"
          className="hidden min-w-0 flex-nowrap items-center gap-1 @[740px]/orders-toolbar:flex"
          role="group"
        >
          {ORDER_STATUS_FILTERS.map((key) => (
            <Chip
              key={key}
              active={filter === key}
              className="shrink-0 whitespace-nowrap px-2.5"
              count={filterCounts[key]}
              onClick={handleFilterChipClick(key)}
            >
              {ORDER_FILTER_LABELS[key]}
            </Chip>
          ))}
        </div>

        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end @[740px]/orders-toolbar:flex-none">
          <SearchInput
            className="min-w-0 flex-1 max-w-56 @[740px]/orders-toolbar:w-56 @[740px]/orders-toolbar:flex-none"
            clearLabel="清除搜索"
            label="搜索指令"
            placeholder="搜索指令目标或标题…"
            value={search}
            onChange={handleSearchChange}
            onClear={handleSearchClear}
          />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-6 pt-px">
        {ordersQuery.isPending && ordersQuery.data === undefined ? (
          <PageLoadingState immediate variant="list" />
        ) : ordersQuery.isError ? (
          <div
            className="flex min-h-[240px] flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-destructive/20 bg-destructive/[0.04] px-6 py-10 text-center text-sm"
            role="alert"
          >
            <p className="max-w-md text-destructive">
              {ordersQuery.error instanceof Error
                ? ordersQuery.error.message
                : "加载指令运行记录失败。"}
            </p>
            <Button size="sm" variant="outline" onClick={handleRetryQuery}>
              重试
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="canvas-grid flex min-h-[300px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong/75 px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-surface text-foreground/75">
              <Orbit className="size-5" />
            </div>
            <p className="mt-4 text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              {orders.length === 0 ? "还没有指令运行记录" : "没有匹配的指令记录"}
            </p>
            <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-pretty text-muted-foreground">
              {orders.length === 0
                ? "前往「指令」下达目标后，所有自主编排的执行记录都会汇集到这里。"
                : "试试调整筛选条件或清空搜索关键词。"}
            </p>
            {orders.length === 0 ? (
              <Button
                className="mt-5 h-9 gap-1.5 rounded-xl px-4 shadow-soft"
                size="sm"
                onClick={handleNewOrderClick}
              >
                <Orbit className="size-3.5" />
                <span>下达指令</span>
              </Button>
            ) : null}
          </div>
        ) : (
          <div
            className={cn(surfaceCardVariants(), "overflow-hidden")}
            data-testid="orders-history-table"
          >
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="whitespace-nowrap px-3 pl-4">
                      <span className="text-[11px] font-medium text-muted-foreground">指令</span>
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-3">
                      <span className="text-[11px] font-medium text-muted-foreground">状态</span>
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-3">
                      <span className="text-[11px] font-medium text-muted-foreground">进度</span>
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-3">
                      <span className="text-[11px] font-medium text-muted-foreground">主控</span>
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-3 text-right">
                      <span className="text-[11px] font-medium text-muted-foreground">更新</span>
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-3 pr-4 text-right">
                      <span className="text-[11px] font-medium text-muted-foreground">操作</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedOrders.map((order) => {
                    const active = isOrderActiveStatus(order.status);
                    const isBusy = busyOrderId === order.id;
                    const progressPercent =
                      order.stepCount > 0
                        ? Math.round((order.completedStepCount / order.stepCount) * 100)
                        : order.status === "completed"
                          ? 100
                          : 0;

                    return (
                      <TableRow
                        key={order.id}
                        className="cursor-pointer transition-colors hover:bg-surface-2/45"
                        data-testid={`orders-row-${order.id}`}
                        onClick={() => handleOpenOrder(order)}
                      >
                        <TableCell className="max-w-[380px] px-3 py-3 pl-4">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-foreground">
                              {order.title}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              {order.activeStepTitle
                                ? `正在执行：${order.activeStepTitle}`
                                : order.waitingPrompt
                                  ? `待补充：${order.waitingPrompt}`
                                  : order.goal}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3 py-3">
                          <OrderStatusBadge status={order.status} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-2">
                              <div
                                className={cn(
                                  "h-full rounded-full transition-all",
                                  order.status === "failed"
                                    ? "bg-destructive"
                                    : order.status === "completed"
                                      ? "bg-emerald-500"
                                      : "bg-foreground/75",
                                )}
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                              {order.stepCount > 0
                                ? `${order.completedStepCount}/${order.stepCount}`
                                : "—"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3 py-3 text-[11px] text-muted-foreground">
                          <span className="inline-flex max-w-[150px] items-center gap-1.5">
                            {order.plannerAgentName ? (
                              <AgentAvatar
                                avatar={order.plannerAgentAvatar}
                                className="size-4 rounded"
                                name={order.plannerAgentName}
                                seed={order.plannerAgentName}
                                size="xs"
                              />
                            ) : (
                              <RuntimeBrandIcon
                                className="size-3.5 text-foreground/80"
                                runtimeType={order.plannerRuntimeType}
                              />
                            )}
                            <span className="truncate">{order.plannerLabel ?? "自动"}</span>
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap px-3 py-3 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                          {formatRelativeOrderTime(order.updatedAt)}
                        </TableCell>
                        <TableCell
                          className="whitespace-nowrap px-3 py-3 pr-4 text-right"
                          onClick={handleStopRowPropagation}
                        >
                          <div className="inline-flex items-center gap-1">
                            {active ? (
                              <>
                                <Button
                                  aria-label="暂停"
                                  disabled={isBusy}
                                  size="icon-xs"
                                  title="暂停"
                                  type="button"
                                  variant="ghost"
                                  onClick={handlePauseOrderClick(order.id)}
                                >
                                  <Pause className="size-3.5" />
                                </Button>
                                <Button
                                  aria-label="取消"
                                  disabled={isBusy}
                                  size="icon-xs"
                                  title="取消"
                                  type="button"
                                  variant="ghost"
                                  onClick={handleCancelOrderClick(order.id)}
                                >
                                  <Square className="size-3" />
                                </Button>
                              </>
                            ) : order.status === "paused" ? (
                              <Button
                                aria-label="继续"
                                disabled={isBusy}
                                size="icon-xs"
                                title="继续"
                                type="button"
                                variant="ghost"
                                onClick={handleResumeOrderClick(order.id)}
                              >
                                <Play className="size-3.5" />
                              </Button>
                            ) : null}
                            <Button
                              aria-label="删除"
                              className="text-muted-foreground hover:text-destructive"
                              disabled={isBusy}
                              size="icon-xs"
                              title="删除"
                              type="button"
                              variant="ghost"
                              onClick={handleDeleteOrderClick(order.id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                            <Button
                              aria-label="查看详情"
                              size="icon-xs"
                              title="查看详情"
                              type="button"
                              variant="ghost"
                              onClick={() => handleOpenOrder(order)}
                            >
                              <ArrowRight className="size-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <TablePagination
              page={safePage}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          </div>
        )}
      </div>
    </>
  );
};
