import { AlertCircle, Ban, CheckCircle2, MessageSquareWarning, PauseCircle } from "lucide-react";
import type { OrderStatus } from "@repo/schemas";
import { cn } from "@repo/ui/lib/utils";
import { isOrderActiveStatus, ORDER_STATUS_LABELS } from "./orderStatusMeta";

export interface OrderStatusBadgeProps {
  className?: string;
  status: OrderStatus;
}

export const OrderStatusBadge = ({ className, status }: OrderStatusBadgeProps) => {
  const active = isOrderActiveStatus(status);
  const toneClass = active
    ? "border-cobalt/25 bg-cobalt/10 text-cobalt"
    : status === "completed"
      ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
      : status === "waiting_for_input" || status === "paused"
        ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
        : status === "failed"
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-border bg-surface-2 text-muted-foreground";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        toneClass,
        className,
      )}
      data-status={status}
      data-testid="order-status-badge"
    >
      {active ? (
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-cobalt" />
      ) : status === "completed" ? (
        <CheckCircle2 className="size-3 shrink-0" />
      ) : status === "waiting_for_input" ? (
        <MessageSquareWarning className="size-3 shrink-0" />
      ) : status === "paused" ? (
        <PauseCircle className="size-3 shrink-0" />
      ) : status === "failed" ? (
        <AlertCircle className="size-3 shrink-0" />
      ) : (
        <Ban className="size-3 shrink-0" />
      )}
      <span>{ORDER_STATUS_LABELS[status]}</span>
    </span>
  );
};
