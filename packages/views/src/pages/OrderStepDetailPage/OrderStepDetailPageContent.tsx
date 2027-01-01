import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ResultAsync } from "neverthrow";
import { AlertCircle } from "lucide-react";
import { Button } from "@repo/ui/button";
import { PageLoadingState } from "../../components/PageLoadingState";
import { useWorkspaceScopeKey } from "../../hooks/useWorkspace";
import { usePlatform } from "../../platform";
import { toastStore } from "../../store/toastStore";
import { makeOrderStepTabId, workspaceTabsStore } from "../../store/workspaceTabsStore";
import { OrderWorkerSessionPanel } from "../OrderDetailPage/OrderWorkerSessionPanel";
import { createOrdersClient } from "../OrdersPage/ordersClient";
import { isOrderActiveStatus } from "../OrdersPage/orderStatusMeta";

export interface OrderStepDetailPageContentProps {
  orderId: string;
  stepId: string;
}

export const OrderStepDetailPageContent = ({
  orderId,
  stepId,
}: OrderStepDetailPageContentProps) => {
  const platform = usePlatform();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const tabScopeKey = useWorkspaceScopeKey();
  const client = useMemo(() => createOrdersClient(platform), [platform]);
  const [isRetrying, setIsRetrying] = useState(false);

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

  const order = detailQuery.data?.order ?? null;
  const step = useMemo(
    () => order?.steps.find((item) => item.id === stepId) ?? null,
    [order?.steps, stepId],
  );

  useEffect(() => {
    if (!order) return;
    workspaceTabsStore.getState().syncOrderTitles(tabScopeKey, new Map([[order.id, order.title]]));
    if (step) {
      workspaceTabsStore
        .getState()
        .syncOrderStepTitles(
          tabScopeKey,
          new Map([[makeOrderStepTabId(order.id, step.id), step.title]]),
        );
    }
  }, [order, step, tabScopeKey]);

  const handleOpenJob = (jobId: string) => {
    void navigate({ to: "/pipelines/jobs/$jobId", params: { jobId } });
  };

  const handleOpenOrder = () => {
    void navigate({ to: "/orders/$orderId", params: { orderId } });
  };

  const handleRetryStep = () => {
    if (isRetrying) return;
    setIsRetrying(true);
    void ResultAsync.fromPromise(client.retryOrder(orderId), (cause) =>
      cause instanceof Error ? cause.message : "重试失败",
    ).then((outcome) => {
      setIsRetrying(false);
      outcome.match(
        () => {
          void queryClient.invalidateQueries({ queryKey: detailQueryKey });
          void queryClient.invalidateQueries({ queryKey: ["orders", platform.apiBaseUrl] });
          toastStore.getState().addToast({ type: "success", title: "已重新启动失败步骤" });
        },
        (message) => {
          toastStore
            .getState()
            .addToast({ type: "error", title: "重试失败", description: message });
        },
      );
    });
  };

  if (detailQuery.isPending && detailQuery.data === undefined) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageLoadingState immediate variant="list" />
      </div>
    );
  }

  if (detailQuery.isError || !order || !step) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <AlertCircle className="size-6 text-destructive" />
          <p className="text-sm font-medium text-foreground">未找到该执行步骤</p>
          <p className="max-w-md text-xs text-muted-foreground">
            {detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "对应指令或执行步骤不存在。"}
          </p>
          <Button size="sm" variant="outline" onClick={handleOpenOrder}>
            查看所属指令
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="order-step-detail-page">
      <main
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-12 pt-6"
        data-testid="order-step-main"
      >
        <div className="mx-auto w-full max-w-3xl">
          <OrderWorkerSessionPanel
            key={step.id}
            isRetrying={isRetrying}
            order={order}
            step={step}
            onOpenJob={handleOpenJob}
            onRetryStep={handleRetryStep}
          />
        </div>
      </main>
    </div>
  );
};
