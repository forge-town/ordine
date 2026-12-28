import { describe, expect, it } from "vitest";
import type { ExecutionEvent } from "@repo/schemas";
import { advanceAgentReplay } from "./agentReplay";

const event = (sequence: number, payload: ExecutionEvent["payload"]): ExecutionEvent => ({
  jobId: "job",
  nodeId: "node",
  attemptId: "first",
  sequence,
  payload,
  type: "runtime_event",
  createdAt: "2026-12-21T00:00:00Z",
});

describe("agent replay", () => {
  it("merges event pages once per attempt and only shows public replies and usage", () => {
    const reply = event(1, { type: "message", text: "Summary" });
    const first = advanceAgentReplay(new Map(), [reply], 0);
    const next = advanceAgentReplay(
      first,
      [
        reply,
        event(2, { type: "diagnostic", text: "private" }),
        event(3, { type: "usage", inputTokens: 123, outputTokens: 49 }),
        { ...event(4, { type: "message", text: "Final" }), attemptId: "retry" },
        { ...event(5, { type: "message", text: "private" }), type: "process_result" },
      ],
      1,
    );
    expect(first.get("first")?.messages).toEqual(["Summary"]);
    expect(next.get("first")).toEqual({
      nodeId: "node",
      messages: ["Summary"],
      usage: { inputTokens: 123, outputTokens: 49 },
    });
    expect(next.get("retry")?.messages).toEqual(["Final"]);
  });
});
