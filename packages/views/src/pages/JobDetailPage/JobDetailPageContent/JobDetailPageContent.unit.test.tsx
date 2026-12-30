import { render, screen } from "@testing-library/react";
import type * as RefineCore from "@refinedev/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { JobDetailPageContent } from "./JobDetailPageContent";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
  useNavigate: () => mockNavigate,
}));

vi.mock("../../CanvasPage/utils/useSelectableLocalRuntimes", () => ({
  useSelectableLocalRuntimes: () => [{ id: "local-codex", name: "Codex CLI", runtime: "codex" }],
}));

vi.mock("../../../components/ExecutionRequest/ExecutionArtifactButton", () => ({
  ExecutionArtifactButton: ({ artifact }: { artifact: { name: string } }) => (
    <button type="button">下载 {artifact.name}</button>
  ),
}));

vi.mock("@refinedev/core", async (importOriginal) => ({
  ...(await importOriginal<typeof RefineCore>()),
  useOne: ({ resource }: { resource: string }) => {
    if (resource === "job-summaries") {
      return {
        result: {
          apiVersion: 2,
          id: "job-1",
          workspaceId: "local",
          requestId: "req-1",
          pipelineId: "pipe-1",
          pipelineRevision: 3,
          pipelineName: "分析流水线",
          state: "succeeded",
          createdAt: "2026-12-28T10:00:00Z",
          startedAt: "2026-12-28T10:00:01Z",
          finishedAt: "2026-12-28T10:00:13Z",
          error: null,
        },
        query: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
      };
    }
    if (resource === "jobs") {
      return {
        result: {
          apiVersion: 2,
          id: "job-1",
          preparedRunId: "prep-1",
          revision: 4,
          state: "succeeded",
          createdAt: "2026-12-28T10:00:00Z",
          startedAt: "2026-12-28T10:00:01Z",
          finishedAt: "2026-12-28T10:00:13Z",
          deadlineAt: null,
          waitingDeadlineAt: null,
          stopReason: null,
          error: null,
          warnings: [],
        },
        query: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
      };
    }
    if (resource === "job-results") {
      return {
        result: {
          apiVersion: 2,
          jobId: "job-1",
          state: "succeeded",
          outputs: { output: [{ kind: "text", value: "最终分析结论" }] },
          artifacts: [
            {
              artifactId: "art-1",
              jobId: "job-1",
              nodeId: "out-1",
              portId: "file",
              attemptId: "att-1",
              name: "report.md",
              mimeType: "text/markdown",
              sizeBytes: 2048,
              sha256: "a".repeat(64),
              state: "published",
              createdAt: "2026-12-28T10:00:12Z",
            },
          ],
          sessions: [],
        },
        query: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
      };
    }

    return {
      result: {
        id: "pipe-1",
        name: "分析流水线",
        nodes: [
          {
            id: "step-1",
            type: "operation",
            position: { x: 0, y: 0 },
            data: {
              nodeType: "operation",
              label: "提取核心观点",
              operationId: "op-1",
              operationName: "提取核心观点",
              status: "idle",
            },
          },
        ],
        edges: [],
      },
      query: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
    };
  },
  useList: () => ({
    result: {
      data: [
        {
          apiVersion: 2,
          jobId: "job-1",
          sequence: 1,
          type: "node_state",
          nodeId: "step-1",
          createdAt: "2026-12-28T10:00:02Z",
          payload: { state: "running" },
        },
        {
          apiVersion: 2,
          jobId: "job-1",
          sequence: 2,
          type: "node_state",
          nodeId: "step-1",
          createdAt: "2026-12-28T10:00:11Z",
          payload: { state: "succeeded" },
        },
      ],
    },
    query: { isLoading: false, isError: false, error: null, refetch: vi.fn() },
  }),
  useCreate: () => ({ mutateAsync: vi.fn() }),
  useCustomMutation: () => ({ mutateAsync: vi.fn() }),
}));

describe("JobDetailPageContent", () => {
  beforeEach(() => {
    mockNavigate.mockReset();
  });

  it("renders full-page telemetry, step timeline, artifacts, outputs, and event logs", () => {
    render(<JobDetailPageContent jobId="job-1" />);

    expect(screen.getByTestId("job-detail-page")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "分析流水线" })).toBeInTheDocument();
    expect(screen.getByTestId("job-step-timeline")).toBeInTheDocument();
    expect(screen.getByText("提取核心观点")).toBeInTheDocument();
    expect(screen.getByTestId("job-artifacts-panel")).toBeInTheDocument();
    expect(screen.getByText("report.md")).toBeInTheDocument();
    expect(screen.getByTestId("job-final-outputs")).toBeInTheDocument();
    expect(screen.queryByTestId("job-event-log-panel")).not.toBeInTheDocument();
  });
});
