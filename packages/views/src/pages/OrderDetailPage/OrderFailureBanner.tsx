import { Link } from "@tanstack/react-router";
import { AlertCircle, ArrowUpRight, RotateCcw } from "lucide-react";
import type { Order } from "@repo/schemas";
import { Button, buttonVariants } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { formatExecutorBadge } from "../OrdersPage/orderStatusMeta";

export interface OrderFailureBannerProps {
  isMutating: boolean;
  onRetry: () => void;
  order: Order;
}

const findLatestFailedStep = (order: Order) => {
  const failedEntries = order.steps
    .map((step, index) => ({ number: index + 1, step }))
    .filter((entry) => entry.step.status === "failed");

  return failedEntries.at(-1) ?? null;
};

export const OrderFailureBanner = ({
  isMutating,
  onRetry: handleRetry,
  order,
}: OrderFailureBannerProps) => {
  if (order.status !== "failed") return null;

  const failedEntry = findLatestFailedStep(order);
  const errorDetail =
    order.errorMessage?.trim() || failedEntry?.step.error?.trim() || "执行过程中发生异常中止。";
  const failedExecutorLabel = failedEntry
    ? formatExecutorBadge(failedEntry.step.executor).target
    : null;
  const runtimeRelated =
    !failedEntry &&
    /runtime|运行时|codex|claude|pi|opencode|openclaw|zcode|timed out|超时/iu.test(errorDetail);

  return (
    <section
      aria-live="polite"
      className="rounded-xl border border-destructive/30 bg-destructive/[0.06] px-4 py-3"
      data-testid="order-error-banner"
      role="alert"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p className="text-xs font-semibold text-destructive">
                {failedEntry
                  ? `在第 #${failedEntry.number} 步「${failedEntry.step.title}」执行失败`
                  : "规划阶段执行中止"}
              </p>
              {failedExecutorLabel ? (
                <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive/90">
                  {failedExecutorLabel}
                </span>
              ) : null}
            </div>
            <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground/85">
              {errorDetail}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-6 sm:pl-0">
          {failedEntry ? (
            <Link
              className={cn(
                buttonVariants({ variant: "outline", size: "xs" }),
                "h-7 gap-1 rounded-md border-destructive/30 bg-background/85 px-2.5 text-[11px] text-foreground hover:bg-background",
              )}
              data-testid="order-error-jump-step"
              params={{ orderId: order.id, stepId: failedEntry.step.id }}
              preload="intent"
              preloadDelay={30}
              to="/orders/$orderId/steps/$stepId"
            >
              <span>定位到 #{failedEntry.number} 现场</span>
              <ArrowUpRight className="size-3" />
            </Link>
          ) : runtimeRelated ? (
            <Link
              className={cn(
                buttonVariants({ variant: "outline", size: "xs" }),
                "h-7 gap-1 rounded-md border-destructive/30 bg-background/85 px-2.5 text-[11px] text-foreground hover:bg-background",
              )}
              data-testid="order-error-jump-runtimes"
              preload="intent"
              preloadDelay={30}
              to="/runtimes"
            >
              <span>检查运行时</span>
              <ArrowUpRight className="size-3" />
            </Link>
          ) : null}

          <Button
            className="h-7 gap-1 rounded-md px-2.5 text-[11px]"
            data-testid="order-error-retry-button"
            disabled={isMutating}
            size="xs"
            type="button"
            onClick={handleRetry}
          >
            <RotateCcw className="size-3" />
            <span>重试</span>
          </Button>
        </div>
      </div>
    </section>
  );
};
