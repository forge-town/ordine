import type { ExecutionEvent } from "@repo/schemas";

export type AgentReplay = {
  nodeId: string;
  messages: string[];
  usage?: { inputTokens: number; outputTokens: number };
};

const tokenCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

export const advanceAgentReplay = (
  previous: ReadonlyMap<string, AgentReplay>,
  events: readonly ExecutionEvent[],
  cursor: number,
) => {
  const next = new Map(previous);
  for (const { attemptId, nodeId, sequence, payload, type } of events) {
    if (sequence <= cursor || !attemptId || !nodeId || type !== "runtime_event") continue;
    const current = next.get(attemptId) ?? { nodeId, messages: [] };
    if (current.nodeId !== nodeId) continue;
    const { text, inputTokens, outputTokens } = payload;
    if (payload.type === "message" && typeof text === "string" && text.trim())
      next.set(attemptId, { ...current, messages: [...current.messages, text] });
    if (payload.type === "usage" && tokenCount(inputTokens) && tokenCount(outputTokens))
      next.set(attemptId, { ...current, usage: { inputTokens, outputTokens } });
  }

  return next;
};
