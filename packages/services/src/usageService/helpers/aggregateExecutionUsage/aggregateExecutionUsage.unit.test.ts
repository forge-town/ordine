import { describe, expect, it } from "vitest";
import type { ExecutionUsageDataset } from "@repo/models";
import type { PreparedRun } from "@repo/schemas";
import { aggregateExecutionUsage, deduplicateAttemptUsageEvents } from "./aggregateExecutionUsage";

const makePreparedRun = (options: {
  pipelineId: string;
  pipelineName: string;
  nodes: Array<{
    nodeId: string;
    operationId: string;
    runtime: "codex" | "pi-agent" | "claude-code";
    model: string;
  }>;
}): PreparedRun =>
  ({
    pipeline: {
      id: options.pipelineId,
      name: options.pipelineName,
      graph: {
        nodes: options.nodes.map((node) => ({
          id: node.nodeId,
          operation: { operationId: node.operationId, revision: 1 },
        })),
      },
    },
    resolvedNodes: Object.fromEntries(
      options.nodes.map((node) => [
        node.nodeId,
        {
          executorKind: "agent",
          agent: node.runtime,
          model: node.model,
        },
      ]),
    ),
  }) as unknown as PreparedRun;

describe("deduplicateAttemptUsageEvents", () => {
  it("removes consecutive identical usage emissions while keeping distinct turns", () => {
    const result = deduplicateAttemptUsageEvents([
      {
        id: 1,
        jobId: "job-1",
        nodeId: "n1",
        attemptId: "att-1",
        payload: { type: "usage", inputTokens: 1000, outputTokens: 200, cachedInputTokens: 400 },
        createdAt: new Date("2026-12-30T01:00:00Z"),
      },
      {
        id: 2,
        jobId: "job-1",
        nodeId: "n1",
        attemptId: "att-1",
        payload: { type: "usage", inputTokens: 1000, outputTokens: 200, cachedInputTokens: 400 },
        createdAt: new Date("2026-12-30T01:00:01Z"),
      },
      {
        id: 3,
        jobId: "job-1",
        nodeId: "n1",
        attemptId: "att-1",
        payload: {
          type: "usage",
          inputTokens: 1500,
          outputTokens: 350,
          cachedInputTokens: 1000,
          model: "gpt-5.4",
        },
        createdAt: new Date("2026-12-30T01:00:05Z"),
      },
    ]);

    expect(result.rawEvents).toBe(3);
    expect(result.deduplicatedEvents).toBe(1);
    expect(result.tokens).toEqual({
      totalTokens: 3050,
      inputTokens: 2500,
      cachedInputTokens: 1400,
      billableInputTokens: 1100,
      outputTokens: 550,
    });
    expect(result.model).toBe("gpt-5.4");
  });
});

describe("aggregateExecutionUsage", () => {
  it("aggregates pipeline, runtime, custom agent, duration, and deduplicated tokens consistently", () => {
    const dataset: ExecutionUsageDataset = {
      jobs: [
        {
          id: "job-1",
          workspaceId: "ws-1",
          state: "succeeded",
          createdAt: new Date("2026-12-29T08:00:00Z"),
          startedAt: new Date("2026-12-29T08:00:00Z"),
          finishedAt: new Date("2026-12-29T08:02:00Z"),
          prepared: makePreparedRun({
            pipelineId: "pipe-shoot",
            pipelineName: "竞品到拍摄",
            nodes: [
              {
                nodeId: "step-brief",
                operationId: "op-brief:agent:agent-creative",
                runtime: "claude-code",
                model: "claude-sonnet-4",
              },
              {
                nodeId: "step-script",
                operationId: "op-script",
                runtime: "pi-agent",
                model: "glm-5",
              },
            ],
          }),
        },
        {
          id: "job-2",
          workspaceId: "ws-1",
          state: "failed",
          createdAt: new Date("2026-12-30T09:00:00Z"),
          startedAt: new Date("2026-12-30T09:00:00Z"),
          finishedAt: new Date("2026-12-30T09:00:30Z"),
          prepared: makePreparedRun({
            pipelineId: "pipe-shoot",
            pipelineName: "竞品到拍摄",
            nodes: [
              {
                nodeId: "step-script",
                operationId: "op-script",
                runtime: "pi-agent",
                model: "glm-5",
              },
            ],
          }),
        },
      ],
      attempts: [
        {
          id: "att-1",
          jobId: "job-1",
          nodeId: "step-brief",
          attemptNumber: 1,
          iteration: 1,
          state: "succeeded",
          startedAt: new Date("2026-12-29T08:00:00Z"),
          finishedAt: new Date("2026-12-29T08:00:45Z"),
        },
        {
          id: "att-2",
          jobId: "job-1",
          nodeId: "step-script",
          attemptNumber: 1,
          iteration: 1,
          state: "succeeded",
          startedAt: new Date("2026-12-29T08:00:45Z"),
          finishedAt: new Date("2026-12-29T08:02:00Z"),
        },
        {
          id: "att-3",
          jobId: "job-2",
          nodeId: "step-script",
          attemptNumber: 2,
          iteration: 1,
          state: "failed",
          startedAt: new Date("2026-12-30T09:00:00Z"),
          finishedAt: new Date("2026-12-30T09:00:30Z"),
        },
      ],
      usageEvents: [
        {
          id: 1,
          jobId: "job-1",
          nodeId: "step-brief",
          attemptId: "att-1",
          payload: {
            type: "usage",
            inputTokens: 4000,
            outputTokens: 1000,
            cachedInputTokens: 1500,
          },
          createdAt: new Date("2026-12-29T08:00:44Z"),
        },
        {
          id: 2,
          jobId: "job-1",
          nodeId: "step-brief",
          attemptId: "att-1",
          payload: {
            type: "usage",
            inputTokens: 4000,
            outputTokens: 1000,
            cachedInputTokens: 1500,
          },
          createdAt: new Date("2026-12-29T08:00:45Z"),
        },
      ],
      agentNamesById: {
        "agent-creative": "创意总监 Agent",
      },
    };

    const analytics = aggregateExecutionUsage(dataset, {
      from: new Date("2026-12-29T00:00:00Z"),
      to: new Date("2026-12-30T23:59:59Z"),
      workspaceId: "ws-1",
    });

    expect(analytics.summary).toMatchObject({
      runCount: 2,
      succeededRuns: 1,
      failedRuns: 1,
      totalDurationMs: 150_000,
      avgDurationMs: 75_000,
      totalTokens: 5000,
      inputTokens: 4000,
      cachedInputTokens: 1500,
      billableInputTokens: 2500,
      outputTokens: 1000,
      activeRuntimeCount: 2,
      activeAgentCount: 2,
      activePipelineCount: 1,
      totalAttempts: 3,
      retryAttempts: 1,
      rawUsageEvents: 2,
      deduplicatedUsageEvents: 1,
    });

    expect(analytics.byPipeline).toHaveLength(1);
    expect(analytics.byPipeline[0]).toMatchObject({
      pipelineId: "pipe-shoot",
      pipelineName: "竞品到拍摄",
      runCount: 2,
      totalDurationMs: 150_000,
      totalTokens: 5000,
    });

    expect(analytics.byAgent.find((item) => item.kind === "agent")).toMatchObject({
      id: "agent-creative",
      name: "创意总监 Agent",
      runtime: "claude-code",
      totalDurationMs: 45_000,
      totalTokens: 5000,
    });
    expect(analytics.byAgent.find((item) => item.kind === "runtime")).toMatchObject({
      id: "pi-agent",
      runtime: "pi-agent",
      stepCount: 2,
      totalDurationMs: 105_000,
      totalTokens: 0,
    });

    // Cross-dimension token total consistency
    expect(analytics.byPipeline.reduce((s, r) => s + r.totalTokens, 0)).toBe(
      analytics.summary.totalTokens,
    );
    expect(analytics.byRuntime.reduce((s, r) => s + r.totalTokens, 0)).toBe(
      analytics.summary.totalTokens,
    );
    expect(analytics.byAgent.reduce((s, r) => s + r.totalTokens, 0)).toBe(
      analytics.summary.totalTokens,
    );
    expect(analytics.daily.reduce((s, d) => s + d.totalTokens, 0)).toBe(
      analytics.summary.totalTokens,
    );
    expect(analytics.daily).toHaveLength(2);
  });
});
