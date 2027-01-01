import { describe, expect, it } from "vitest";
import type { AgentAction, AgentRunEventEnvelope } from "@repo/schemas";
import {
  buildSegmentsFromRunEvents,
  mergeActionsIntoSegments,
  resolveCompletedTurnSegments,
} from "./turnSegments";

const createAction = (overrides: Partial<AgentAction> & { id: string }): AgentAction => ({
  threadId: "thread-1",
  runId: "run-1",
  changeSetId: null,
  sequence: 1,
  toolName: "ordine.describe_resource",
  risk: "read",
  status: "succeeded",
  target: null,
  redactedInput: { resourceType: "pipeline", resourceId: "pipe-1" },
  result: { ok: true },
  forwardAction: null,
  inverseActions: null,
  idempotencyKey: null,
  createdAt: "2026-12-31T08:00:00.000Z",
  completedAt: "2026-12-31T08:00:01.000Z",
  ...overrides,
});

describe("turnSegments", () => {
  it("matches repeated calls to the same tool in FIFO order and resolves action_succeeded without toolName", () => {
    const events: AgentRunEventEnvelope[] = [
      {
        runId: "run-1",
        sequence: 1,
        createdAt: "2026-12-31T08:00:00.000Z",
        event: {
          type: "tool_start",
          runtime: "pi-agent",
          timestamp: "",
          id: "call-1",
          name: "mcp__ordine_control__ordine_describe_resource",
          input: { resourceId: "pipe-1" },
        },
      },
      {
        runId: "run-1",
        sequence: 2,
        createdAt: "2026-12-31T08:00:00.100Z",
        event: {
          type: "tool_start",
          runtime: "pi-agent",
          timestamp: "",
          id: "call-2",
          name: "mcp__ordine_control__ordine_describe_resource",
          input: { resourceId: "pipe-2" },
        },
      },
      {
        runId: "run-1",
        sequence: 3,
        createdAt: "2026-12-31T08:00:00.200Z",
        event: {
          type: "action_started",
          runtime: "pi-agent",
          timestamp: "",
          actionId: "act-1",
          toolName: "ordine.describe_resource",
          risk: "read",
          summary: "Describe resource",
        },
      },
      {
        runId: "run-1",
        sequence: 4,
        createdAt: "2026-12-31T08:00:00.300Z",
        event: {
          type: "action_succeeded",
          runtime: "pi-agent",
          timestamp: "",
          actionId: "act-1",
          result: {
            status: "succeeded",
            actionId: "act-1",
            summary: "Described pipe-1",
            resources: [],
            warnings: [],
          },
        },
      },
      {
        runId: "run-1",
        sequence: 5,
        createdAt: "2026-12-31T08:00:00.400Z",
        event: {
          type: "action_started",
          runtime: "pi-agent",
          timestamp: "",
          actionId: "act-2",
          toolName: "ordine.describe_resource",
          risk: "read",
          summary: "Describe resource",
        },
      },
      {
        runId: "run-1",
        sequence: 6,
        createdAt: "2026-12-31T08:00:00.500Z",
        event: {
          type: "action_succeeded",
          runtime: "pi-agent",
          timestamp: "",
          actionId: "act-2",
          result: {
            status: "succeeded",
            actionId: "act-2",
            summary: "Described pipe-2",
            resources: [],
            warnings: [],
          },
        },
      },
    ];

    const segments = buildSegmentsFromRunEvents(events, [
      createAction({ id: "act-1", sequence: 1, redactedInput: { resourceId: "pipe-1" } }),
      createAction({ id: "act-2", sequence: 2, redactedInput: { resourceId: "pipe-2" } }),
    ]);

    expect(segments).toHaveLength(2);
    expect(segments).toMatchObject([
      {
        kind: "tool",
        id: "call-1",
        actionId: "act-1",
        name: "ordine.describe_resource",
        status: "completed",
        input: { resourceId: "pipe-1" },
        output: "Described pipe-1",
      },
      {
        kind: "tool",
        id: "call-2",
        actionId: "act-2",
        name: "ordine.describe_resource",
        status: "completed",
        input: { resourceId: "pipe-2" },
        output: "Described pipe-2",
      },
    ]);
  });

  it("merges multiple completed actions for the same tool without leaving earlier tool calls running", () => {
    const merged = mergeActionsIntoSegments(
      [
        {
          kind: "tool",
          id: "call-1",
          name: "ordine_describe_resource",
          status: "running",
          input: { id: "first" },
        },
        {
          kind: "tool",
          id: "call-2",
          name: "ordine_describe_resource",
          status: "running",
          input: { id: "second" },
        },
      ],
      [
        createAction({ id: "act-1", sequence: 1, result: { id: "first" } }),
        createAction({ id: "act-2", sequence: 2, result: { id: "second" } }),
      ],
    );

    expect(merged).toMatchObject([
      { kind: "tool", id: "call-1", actionId: "act-1", status: "completed" },
      { kind: "tool", id: "call-2", actionId: "act-2", status: "completed" },
    ]);
  });

  it("never downgrades a completed tool segment back to running on late action_started", () => {
    const events: AgentRunEventEnvelope[] = [
      {
        runId: "run-1",
        sequence: 1,
        createdAt: "2026-12-31T08:00:00.000Z",
        event: {
          type: "tool_start",
          runtime: "pi-agent",
          timestamp: "",
          id: "call-1",
          name: "ordine_describe_resource",
          input: { id: "pipe-1" },
        },
      },
      {
        runId: "run-1",
        sequence: 2,
        createdAt: "2026-12-31T08:00:00.100Z",
        event: {
          type: "tool_result",
          runtime: "pi-agent",
          timestamp: "",
          id: "call-1",
          output: '{"ok":true}',
          isError: false,
        },
      },
      {
        runId: "run-1",
        sequence: 3,
        createdAt: "2026-12-31T08:00:00.200Z",
        event: {
          type: "action_started",
          runtime: "pi-agent",
          timestamp: "",
          actionId: "act-1",
          toolName: "ordine.describe_resource",
          risk: "read",
          summary: "Describe resource",
        },
      },
    ];

    const segments = buildSegmentsFromRunEvents(events);
    expect(segments).toMatchObject([
      {
        kind: "tool",
        id: "call-1",
        actionId: "act-1",
        name: "ordine.describe_resource",
        status: "completed",
      },
    ]);
  });

  it("settles lingering running tool segments when rendering a completed assistant turn", () => {
    const resolved = resolveCompletedTurnSegments(
      [
        {
          kind: "thinking",
          id: "thinking-0",
          text: "检查流水线配置",
          active: true,
        },
        {
          kind: "tool",
          id: "call-1",
          name: "ordine.describe_resource",
          status: "running",
          input: { id: "pipe-1" },
        },
      ],
      "已完成检查",
    );

    expect(resolved).toEqual([
      {
        kind: "thinking",
        id: "thinking-0",
        text: "检查流水线配置",
        active: false,
      },
      {
        kind: "tool",
        id: "call-1",
        name: "ordine.describe_resource",
        status: "completed",
        input: { id: "pipe-1" },
      },
      {
        kind: "text",
        id: "final-text",
        text: "已完成检查",
      },
    ]);
  });
});
