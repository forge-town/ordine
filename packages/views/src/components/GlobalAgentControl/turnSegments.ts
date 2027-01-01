import type { AgentAction, AgentRunEventEnvelope } from "@repo/schemas";

export type LiveToolCall = {
  id: string;
  actionId?: string;
  name: string;
  status: "running" | "completed" | "failed";
  input?: unknown;
  output?: unknown;
};

export type LiveTurnSegment =
  | {
      kind: "thinking";
      id: string;
      text: string;
      active: boolean;
    }
  | {
      kind: "text";
      id: string;
      text: string;
    }
  | ({ kind: "tool" } & LiveToolCall);

const normalizeToolKey = (name: string): string =>
  name
    .replace(/^mcp__.+?__/u, "")
    .replaceAll(/[^a-zA-Z0-9_]/gu, "_")
    .toLowerCase();

export const closeActiveThinkingSegments = (segments: LiveTurnSegment[]): LiveTurnSegment[] =>
  segments.some((segment) => segment.kind === "thinking" && segment.active)
    ? segments.map((segment) =>
        segment.kind === "thinking" && segment.active ? { ...segment, active: false } : segment,
      )
    : segments;

export const settleRunningToolSegments = (
  segments: LiveTurnSegment[],
  terminalStatus: "completed" | "failed" = "completed",
): LiveTurnSegment[] =>
  segments.some((segment) => segment.kind === "tool" && segment.status === "running")
    ? segments.map((segment) =>
        segment.kind === "tool" && segment.status === "running"
          ? { ...segment, status: terminalStatus }
          : segment,
      )
    : segments;

export const appendThinkingSegment = (
  segments: LiveTurnSegment[],
  text: string,
  active: boolean,
): LiveTurnSegment[] => {
  const last = segments.at(-1);
  if (last && last.kind === "thinking") {
    return [...segments.slice(0, -1), { ...last, text: `${last.text}${text}`, active }];
  }

  return [
    ...closeActiveThinkingSegments(segments),
    {
      kind: "thinking",
      id: `thinking-${segments.length}`,
      text,
      active,
    },
  ];
};

export const appendTextSegment = (segments: LiveTurnSegment[], text: string): LiveTurnSegment[] => {
  const closed = closeActiveThinkingSegments(segments);
  const last = closed.at(-1);
  if (last && last.kind === "text") {
    return [...closed.slice(0, -1), { ...last, text: `${last.text}${text}` }];
  }

  return [
    ...closed,
    {
      kind: "text",
      id: `text-${closed.length}`,
      text,
    },
  ];
};

export const setMessageSegment = (segments: LiveTurnSegment[], text: string): LiveTurnSegment[] => {
  const closed = closeActiveThinkingSegments(segments);
  const last = closed.at(-1);
  if (last && last.kind === "text") {
    return [...closed.slice(0, -1), { ...last, text }];
  }

  return [
    ...closed,
    {
      kind: "text",
      id: `text-${closed.length}`,
      text,
    },
  ];
};

export const upsertToolSegment = (
  segments: LiveTurnSegment[],
  patch: Partial<LiveToolCall> & { id: string },
  matchByNameFallback = false,
): LiveTurnSegment[] => {
  const closed = closeActiveThinkingSegments(segments);
  const directIndex = closed.findIndex(
    (segment) =>
      segment.kind === "tool" &&
      (segment.id === patch.id ||
        (patch.actionId !== undefined && segment.actionId === patch.actionId)),
  );
  const matchedIndex = (() => {
    if (directIndex !== -1) return directIndex;
    if (!matchByNameFallback) return -1;
    if (patch.name) {
      const targetKey = normalizeToolKey(patch.name);
      const runningIndex = closed.findIndex(
        (candidate) =>
          candidate.kind === "tool" &&
          candidate.status === "running" &&
          normalizeToolKey(candidate.name) === targetKey &&
          (!candidate.actionId || candidate.actionId === patch.actionId),
      );
      if (runningIndex !== -1) return runningIndex;
      const unboundIndex = closed.findIndex(
        (candidate) =>
          candidate.kind === "tool" &&
          normalizeToolKey(candidate.name) === targetKey &&
          !candidate.actionId &&
          !candidate.id.startsWith("action:"),
      );
      if (unboundIndex !== -1) return unboundIndex;
    }
    if (patch.actionId && (patch.status === "completed" || patch.status === "failed")) {
      return closed.findIndex(
        (candidate) =>
          candidate.kind === "tool" && candidate.status === "running" && !candidate.actionId,
      );
    }

    return -1;
  })();

  if (matchedIndex === -1) {
    return [
      ...closed,
      {
        kind: "tool",
        id: patch.id,
        ...(patch.actionId ? { actionId: patch.actionId } : {}),
        name: patch.name ?? "tool",
        status: patch.status ?? "running",
        ...(patch.input === undefined ? {} : { input: patch.input }),
        ...(patch.output === undefined ? {} : { output: patch.output }),
      },
    ];
  }

  return closed.map((segment, index) => {
    if (index !== matchedIndex || segment.kind !== "tool") return segment;
    const preserveSettledStatus =
      matchByNameFallback && patch.status === "running" && segment.status !== "running";

    return {
      ...segment,
      ...(patch.actionId && !segment.actionId ? { actionId: patch.actionId } : {}),
      ...(patch.name ? { name: patch.name } : {}),
      ...(patch.status && !preserveSettledStatus ? { status: patch.status } : {}),
      ...(patch.input === undefined || (matchByNameFallback && segment.input !== undefined)
        ? {}
        : { input: patch.input }),
      ...(patch.output === undefined || (matchByNameFallback && segment.output !== undefined)
        ? {}
        : { output: patch.output }),
    };
  });
};

export const applyRunEventToSegments = (
  segments: LiveTurnSegment[],
  event: AgentRunEventEnvelope["event"],
): LiveTurnSegment[] => {
  if (event.type === "thinking") {
    return event.phase === "started"
      ? appendThinkingSegment(segments, "", true)
      : closeActiveThinkingSegments(segments);
  }
  if (event.type === "thinking_delta") {
    return appendThinkingSegment(segments, event.text, true);
  }
  if (event.type === "text_delta") {
    return appendTextSegment(segments, event.text);
  }
  if (event.type === "message") {
    return setMessageSegment(segments, event.text);
  }
  if (event.type === "tool_start") {
    return upsertToolSegment(segments, {
      id: event.id,
      name: event.name,
      status: "running",
      input: event.input,
    });
  }
  if (event.type === "tool_update") {
    return upsertToolSegment(segments, {
      id: event.id,
      name: event.name,
      status:
        event.status === "failed"
          ? "failed"
          : event.status === "completed"
            ? "completed"
            : "running",
      input: event.input,
      output: event.output,
    });
  }
  if (event.type === "tool_result") {
    return upsertToolSegment(segments, {
      id: event.id,
      status: event.isError ? "failed" : "completed",
      output: event.output,
    });
  }
  if (event.type === "action_started") {
    return upsertToolSegment(
      segments,
      {
        id: `action:${event.actionId}`,
        actionId: event.actionId,
        name: event.toolName,
        status: "running",
      },
      true,
    );
  }
  if (event.type === "action_succeeded") {
    return upsertToolSegment(
      segments,
      {
        id: `action:${event.actionId}`,
        actionId: event.actionId,
        status: "completed",
        output: event.result.summary,
      },
      true,
    );
  }
  if (event.type === "action_failed") {
    return upsertToolSegment(
      segments,
      {
        id: `action:${event.actionId}`,
        actionId: event.actionId,
        name: event.toolName,
        status: "failed",
        output: event.error.message,
      },
      true,
    );
  }

  return segments;
};

const actionToToolPatch = (action: AgentAction): Partial<LiveToolCall> & { id: string } => ({
  id: `action:${action.id}`,
  actionId: action.id,
  name: action.toolName,
  status:
    action.status === "failed"
      ? "failed"
      : action.status === "succeeded" || action.status === "replayed"
        ? "completed"
        : "running",
  ...(Object.keys(action.redactedInput).length > 0 ? { input: action.redactedInput } : {}),
  ...(action.result === null ? {} : { output: action.result }),
});

export const mergeActionsIntoSegments = (
  segments: LiveTurnSegment[],
  actions: readonly AgentAction[],
): LiveTurnSegment[] =>
  [...actions]
    .sort((left, right) => left.sequence - right.sequence)
    .reduce(
      (current, action) => upsertToolSegment(current, actionToToolPatch(action), true),
      closeActiveThinkingSegments(segments),
    );

export const buildSegmentsFromRunEvents = (
  events: readonly AgentRunEventEnvelope[],
  actions: readonly AgentAction[] = [],
): LiveTurnSegment[] => {
  const ordered = [...events].sort((left, right) => left.sequence - right.sequence);
  const reduced = ordered.reduce<LiveTurnSegment[]>(
    (segments, envelope) => applyRunEventToSegments(segments, envelope.event),
    [],
  );

  return mergeActionsIntoSegments(reduced, actions);
};

export const buildSegmentsByRunIdFromActions = (
  actions: readonly AgentAction[],
): Record<string, LiveTurnSegment[]> => {
  const grouped = new Map<string, AgentAction[]>();
  for (const action of actions) {
    if (!action.runId) continue;
    const bucket = grouped.get(action.runId);
    if (bucket) bucket.push(action);
    else grouped.set(action.runId, [action]);
  }

  return Object.fromEntries(
    [...grouped.entries()].map(([runId, runActions]) => [
      runId,
      mergeActionsIntoSegments([], runActions),
    ]),
  );
};

export const resolveCompletedTurnSegments = (
  segments: readonly LiveTurnSegment[] | undefined,
  fallbackText: string,
): LiveTurnSegment[] => {
  if (!segments || segments.length === 0) {
    return fallbackText.trim() ? [{ kind: "text", id: "final-text", text: fallbackText }] : [];
  }

  const normalized = settleRunningToolSegments(
    closeActiveThinkingSegments([...segments]),
    "completed",
  ).filter((segment) =>
    segment.kind === "text"
      ? segment.text.trim().length > 0
      : segment.kind === "thinking"
        ? segment.text.trim().length > 0
        : true,
  );
  const hasVisibleText = normalized.some((segment) => segment.kind === "text");
  if (!hasVisibleText && fallbackText.trim()) {
    return [...normalized, { kind: "text", id: "final-text", text: fallbackText }];
  }

  return normalized;
};
