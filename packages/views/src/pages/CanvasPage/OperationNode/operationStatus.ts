import {
  CheckCircle2,
  XCircle,
  Circle,
  Repeat,
  Clock,
  UserCircle2,
  SkipForward,
  Ban,
} from "lucide-react";
import { type ElementType, type SyntheticEvent } from "react";
import type { NodeRunStatus } from "@repo/schemas";

export const statusConfig: Record<
  NodeRunStatus,
  { icon: ElementType; color: string; labelKey: string }
> = {
  idle: {
    icon: Circle,
    color: "text-muted-foreground",
    labelKey: "nodes.operation.statusIdle",
  },
  queued: {
    icon: Clock,
    color: "text-muted-foreground",
    labelKey: "nodes.operation.statusQueued",
  },
  running: {
    icon: Circle,
    color: "fill-current text-blue-500 dark:text-blue-400",
    labelKey: "nodes.operation.statusRunning",
  },
  waitingForUser: {
    icon: UserCircle2,
    color: "text-amber-500 dark:text-amber-400",
    labelKey: "nodes.operation.statusWaitingForUser",
  },
  retrying: {
    icon: Repeat,
    color: "animate-spin text-blue-500 dark:text-blue-400",
    labelKey: "nodes.operation.statusRetrying",
  },
  done: {
    icon: CheckCircle2,
    color: "text-emerald-500 dark:text-emerald-400",
    labelKey: "nodes.operation.statusDone",
  },
  failed: {
    icon: XCircle,
    color: "text-red-500 dark:text-red-400",
    labelKey: "nodes.operation.statusFailed",
  },
  skipped: {
    icon: SkipForward,
    color: "text-muted-foreground",
    labelKey: "nodes.operation.statusSkipped",
  },
  cancelled: {
    icon: Ban,
    color: "text-amber-500 dark:text-amber-400",
    labelKey: "nodes.operation.statusCancelled",
  },
};
export const stopCanvasInteraction = (event: SyntheticEvent) => event.stopPropagation();
