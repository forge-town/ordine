import type { OrderStatus, OrderStepExecutor, OrderStepStatus } from "@repo/schemas";

export type OrderStatusFilter = "all" | "active" | "waiting" | "completed" | "failed";

export const ORDER_STATUS_FILTERS: readonly OrderStatusFilter[] = [
  "all",
  "active",
  "waiting",
  "completed",
  "failed",
];

export const ORDER_FILTER_LABELS: Record<OrderStatusFilter, string> = {
  all: "全部",
  active: "执行中",
  waiting: "待补充",
  completed: "已完成",
  failed: "失败 / 取消",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  queued: "排队中",
  planning: "拆解计划中",
  running: "自动执行中",
  replanning: "自动重排中",
  waiting_for_input: "待补充输入",
  paused: "已暂停",
  synthesizing: "汇总交付中",
  completed: "已完成",
  failed: "执行失败",
  cancelled: "已取消",
};

export const ORDER_STEP_STATUS_LABELS: Record<OrderStepStatus, string> = {
  pending: "待执行",
  running: "执行中",
  waiting_for_input: "等待处理",
  completed: "已完成",
  failed: "失败",
  skipped: "已跳过",
  cancelled: "已取消",
};

export const isOrderActiveStatus = (status: OrderStatus): boolean =>
  status === "queued" ||
  status === "planning" ||
  status === "running" ||
  status === "replanning" ||
  status === "synthesizing";

export const matchesOrderFilter = (status: OrderStatus, filter: OrderStatusFilter): boolean => {
  if (filter === "all") return true;
  if (filter === "active") return isOrderActiveStatus(status);
  if (filter === "waiting") return status === "waiting_for_input" || status === "paused";
  if (filter === "completed") return status === "completed";

  return status === "failed" || status === "cancelled";
};

export const formatExecutorBadge = (
  executor: OrderStepExecutor,
): { kindLabel: string; target: string } => {
  if (executor.kind === "pipeline") {
    return { kindLabel: "流水线", target: executor.pipelineName ?? executor.pipelineId };
  }
  if (executor.kind === "operation") {
    return { kindLabel: "操作", target: executor.operationName ?? executor.operationId };
  }
  if (executor.kind === "skill") {
    return { kindLabel: "技能", target: executor.skillName ?? executor.skillId };
  }
  if (executor.kind === "agent") {
    return { kindLabel: "智能体", target: executor.agentName ?? executor.agentId };
  }

  return {
    kindLabel: "Runtime",
    target: executor.runtimeName ?? executor.runtimeConfigId ?? "默认主控",
  };
};

export const formatRelativeOrderTime = (iso: string): string => {
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return "—";
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "刚刚";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} 分钟前`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} 小时前`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "昨天";
  if (diffDays < 7) return `${diffDays} 天前`;

  return new Date(timestamp).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
};

export const formatStepDuration = (
  startedAt: string | null | undefined,
  finishedAt: string | null | undefined,
): string | null => {
  if (!startedAt) return null;
  const start = Date.parse(startedAt);
  const end = finishedAt ? Date.parse(finishedAt) : Date.now();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  const seconds = Math.floor((end - start) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remain = seconds % 60;

  return `${minutes}m${remain}s`;
};
