import type { ExecutionEvent, PipelineNode } from "@repo/schemas";
import type { AgentReplay } from "../../components/ExecutionRequest/agentReplay";

export type JobStepState =
  | "pending"
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "skipped"
  | "cancelled"
  | "waiting_for_input"
  | "timed_out"
  | "interrupted";

export interface JobStepEntry {
  nodeId: string;
  label: string;
  nodeType: "operation" | "output" | "step";
  state: JobStepState;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs: number | null;
  replyText: string;
  errorMessage: string | null;
  reused?: boolean;
  events: ExecutionEvent[];
}

export const TERMINAL_STEP_STATES: readonly string[] = [
  "succeeded",
  "failed",
  "skipped",
  "cancelled",
  "timed_out",
  "interrupted",
];

export const formatJobDuration = (
  startedAt: string | Date | null | undefined,
  finishedAt: string | Date | null | undefined,
  nowMs: number,
): string => {
  if (!startedAt) return "—";
  const start = new Date(startedAt).getTime();
  const end = finishedAt ? new Date(finishedAt).getTime() : nowMs;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "—";
  const ms = Math.max(0, end - start);
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const minutes = Math.floor(seconds / 60);
  const remSeconds = Math.round(seconds % 60);

  return `${minutes}m ${String(remSeconds).padStart(2, "0")}s`;
};

export const formatDurationMs = (durationMs: number | null): string => {
  if (durationMs === null || !Number.isFinite(durationMs)) return "—";
  if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
  const seconds = durationMs / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const minutes = Math.floor(seconds / 60);
  const remSeconds = Math.round(seconds % 60);

  return `${minutes}m ${String(remSeconds).padStart(2, "0")}s`;
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const formatTimestamp = (value: string | Date | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString(undefined, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

export const formatShortTime = (value: string | Date | null | undefined): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

const toStepState = (raw: string | undefined): JobStepState => {
  switch (raw) {
    case "queued":
    case "running":
    case "succeeded":
    case "failed":
    case "skipped":
    case "cancelled":
    case "waiting_for_input":
    case "timed_out":
    case "interrupted": {
      return raw;
    }
    default: {
      return "pending";
    }
  }
};

export const buildJobStepTimeline = (options: {
  events: readonly ExecutionEvent[];
  pipelineNodes?: readonly PipelineNode[];
  replies: ReadonlyMap<string, AgentReplay>;
  nowMs: number;
}): {
  steps: JobStepEntry[];
  completedCount: number;
  totalCount: number;
  progressPercent: number;
} => {
  const { events, pipelineNodes = [], replies, nowMs } = options;
  const labelById = new Map<string, { label: string; nodeType: JobStepEntry["nodeType"] }>();
  const orderedIds: string[] = [];

  for (const node of pipelineNodes) {
    if (node.data.nodeType === "operation") {
      labelById.set(node.id, {
        label: node.data.label || node.data.operationName || node.id,
        nodeType: "operation",
      });
      orderedIds.push(node.id);
    } else if (node.data.nodeType === "output-local-path") {
      labelById.set(node.id, {
        label: node.data.label || node.data.outputFileName || node.id,
        nodeType: "output",
      });
      orderedIds.push(node.id);
    } else if (node.data.nodeType === "end") {
      labelById.set(node.id, {
        label: node.data.label || "End",
        nodeType: "output",
      });
      orderedIds.push(node.id);
    }
  }

  const eventsByNode = new Map<string, ExecutionEvent[]>();
  const sortedEvents = [...events].sort((left, right) => left.sequence - right.sequence);

  for (const event of sortedEvents) {
    if (!event.nodeId) continue;
    if (!orderedIds.includes(event.nodeId)) {
      orderedIds.push(event.nodeId);
    }
    const existing = eventsByNode.get(event.nodeId);
    if (existing) {
      existing.push(event);
    } else {
      eventsByNode.set(event.nodeId, [event]);
    }
  }

  const steps: JobStepEntry[] = orderedIds.map((nodeId) => {
    const nodeEvents = eventsByNode.get(nodeId) ?? [];
    const meta = labelById.get(nodeId);
    const stateEvents = nodeEvents.filter(
      (event) => event.type === "node_state" && typeof event.payload.state === "string",
    );
    const latestState = stateEvents.at(-1)?.payload.state;
    const state = toStepState(typeof latestState === "string" ? latestState : undefined);
    const reused = stateEvents.some((event) => event.payload.reused === true);
    const startedEvent = stateEvents.find((event) => event.payload.state === "running");
    const finishedEvent = stateEvents.find((event) =>
      TERMINAL_STEP_STATES.includes(String(event.payload.state)),
    );
    const startedAt = startedEvent?.createdAt ?? null;
    const finishedAt = finishedEvent?.createdAt ?? null;
    const durationMs = startedAt
      ? Math.max(
          0,
          (finishedAt ? new Date(finishedAt).getTime() : nowMs) - new Date(startedAt).getTime(),
        )
      : null;

    const matchingReplies = [...replies.values()].filter((reply) => reply.nodeId === nodeId);
    const replyText = matchingReplies
      .flatMap((reply) => reply.messages)
      .map((message) => message.trim())
      .filter(Boolean)
      .join("\n\n");

    const errorEvent = [...nodeEvents]
      .reverse()
      .find(
        (event) =>
          (event.type === "node_state" &&
            typeof event.payload.error === "object" &&
            event.payload.error !== null) ||
          (event.type === "runtime_event" &&
            (event.payload.type === "diagnostic" || event.payload.level === "error")),
      );
    const errorMessage = (() => {
      if (!errorEvent) return null;
      const payloadError = errorEvent.payload.error;
      if (payloadError && typeof payloadError === "object" && "message" in payloadError) {
        const msg = (payloadError as { message?: unknown }).message;
        if (typeof msg === "string" && msg.trim().length > 0) return msg;
      }
      if (typeof errorEvent.payload.message === "string" && errorEvent.payload.message.trim()) {
        return errorEvent.payload.message;
      }

      return null;
    })();

    return {
      nodeId,
      label: meta?.label ?? nodeId,
      nodeType: meta?.nodeType ?? "step",
      state,
      startedAt,
      finishedAt,
      durationMs,
      replyText,
      errorMessage,
      reused,
      events: nodeEvents,
    };
  });

  const totalCount = steps.length;
  const completedCount = steps.filter((step) => step.state === "succeeded").length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return { steps, completedCount, totalCount, progressPercent };
};
