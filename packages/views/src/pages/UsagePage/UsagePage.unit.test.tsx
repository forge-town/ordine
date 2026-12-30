import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import type * as RefineCore from "@refinedev/core";
import type { UsageAnalytics } from "@repo/schemas";
import { render } from "../../test/test-wrapper";
import { UsagePage } from "./UsagePage";

const mockAnalytics: UsageAnalytics = {
  summary: {
    totalTokens: 12_000,
    inputTokens: 9000,
    cachedInputTokens: 3000,
    billableInputTokens: 6000,
    outputTokens: 3000,
    runCount: 4,
    succeededRuns: 3,
    failedRuns: 1,
    activeRuns: 0,
    totalDurationMs: 185_000,
    avgDurationMs: 46_250,
    avgTokensPerRun: 3000,
    activeRuntimeCount: 2,
    activeAgentCount: 2,
    activePipelineCount: 1,
    totalAttempts: 6,
    retryAttempts: 1,
    rawUsageEvents: 8,
    deduplicatedUsageEvents: 2,
  },
  daily: [
    {
      date: "2026-12-29",
      runCount: 2,
      succeededRuns: 2,
      failedRuns: 0,
      durationMs: 95_000,
      totalTokens: 7000,
      inputTokens: 5000,
      cachedInputTokens: 2000,
      billableInputTokens: 3000,
      outputTokens: 2000,
    },
    {
      date: "2026-12-30",
      runCount: 2,
      succeededRuns: 1,
      failedRuns: 1,
      durationMs: 90_000,
      totalTokens: 5000,
      inputTokens: 4000,
      cachedInputTokens: 1000,
      billableInputTokens: 3000,
      outputTokens: 1000,
    },
  ],
  byPipeline: [
    {
      pipelineId: "pipeline-1",
      pipelineName: "Release Review",
      runCount: 4,
      succeededRuns: 3,
      failedRuns: 1,
      totalDurationMs: 185_000,
      avgDurationMs: 46_250,
      totalTokens: 12_000,
      inputTokens: 9000,
      cachedInputTokens: 3000,
      billableInputTokens: 6000,
      outputTokens: 3000,
    },
  ],
  byRuntime: [
    {
      runtime: "codex",
      stepCount: 4,
      succeededSteps: 3,
      failedSteps: 1,
      retrySteps: 1,
      totalDurationMs: 120_000,
      avgDurationMs: 30_000,
      models: ["gpt-5.4"],
      totalTokens: 12_000,
      inputTokens: 9000,
      cachedInputTokens: 3000,
      billableInputTokens: 6000,
      outputTokens: 3000,
    },
    {
      runtime: "pi-agent",
      stepCount: 2,
      succeededSteps: 2,
      failedSteps: 0,
      retrySteps: 0,
      totalDurationMs: 65_000,
      avgDurationMs: 32_500,
      models: ["glm-5"],
      totalTokens: 0,
      inputTokens: 0,
      cachedInputTokens: 0,
      billableInputTokens: 0,
      outputTokens: 0,
    },
  ],
  byAgent: [
    {
      id: "agent-reviewer",
      kind: "agent",
      name: "代码审阅 Agent",
      runtime: "codex",
      stepCount: 4,
      succeededSteps: 3,
      failedSteps: 1,
      totalDurationMs: 120_000,
      avgDurationMs: 30_000,
      models: ["gpt-5.4"],
      totalTokens: 12_000,
      inputTokens: 9000,
      cachedInputTokens: 3000,
      billableInputTokens: 6000,
      outputTokens: 3000,
    },
  ],
};

vi.mock("@refinedev/core", async (importOriginal) => {
  const actual = await importOriginal<typeof RefineCore>();

  return {
    ...actual,
    useList: () => ({
      result: { data: [{ id: "pipeline-1", name: "Release Review" }] },
      query: { isLoading: false },
    }),
    useCustom: ({ url }: { url: string }) => {
      const dataByUrl: Record<string, unknown> = {
        "usage/analytics": mockAnalytics,
      };

      return {
        result: { data: dataByUrl[url] },
        query: { isLoading: false, isFetching: false, refetch: vi.fn() },
      };
    },
  };
});

vi.mock("recharts", async (importOriginal) => {
  const actual = await importOriginal<object>();

  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="usage-chart">{children}</div>
    ),
  };
});

beforeEach(() => vi.clearAllMocks());

describe("UsagePage", () => {
  it("renders deduplicated tokens, duration stats, pipeline breakdown, and runtime/agent toggle", () => {
    render(<UsagePage />);

    expect(screen.getByRole("heading", { name: "Usage" })).toBeInTheDocument();
    expect(screen.getByText("3m 5s")).toBeInTheDocument();
    expect(screen.getByText("12k")).toBeInTheDocument();
    expect(screen.getByText(/过滤 2 条重复上报/)).toBeInTheDocument();
    expect(screen.getByTestId("usage-chart")).toBeInTheDocument();
    expect(screen.getByText("Release Review")).toBeInTheDocument();
    expect(screen.getByTestId("usage-by-runtime")).toHaveTextContent("Codex");
    expect(screen.getByTestId("usage-by-runtime")).toHaveTextContent("Pi");

    fireEvent.click(screen.getByTestId("usage-view-agent"));
    expect(screen.getByTestId("usage-by-agent")).toHaveTextContent("代码审阅 Agent");

    fireEvent.click(screen.getByTestId("usage-metric-duration"));
    expect(screen.getByText("按耗时排序")).toBeInTheDocument();
  });
});
