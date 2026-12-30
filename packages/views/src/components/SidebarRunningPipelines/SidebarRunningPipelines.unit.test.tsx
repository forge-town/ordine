import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@repo/ui/sidebar";
import {
  executionActivityStore,
  registerOptimisticExecutionJob,
} from "../../execution/executionActivity";
import { SidebarRunningPipelines } from "./SidebarRunningPipelines";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({
    children,
    params,
    to,
    ...props
  }: React.ComponentProps<"a"> & { params?: { jobId?: string }; to?: string }) => (
    <a {...props} href={params?.jobId ? `/pipelines/jobs/${params.jobId}` : (to ?? "#")}>
      {children}
    </a>
  ),
}));

vi.mock("../../hooks/useWorkspace", () => ({
  useWorkspaceId: () => "local",
  useWorkspaceFilters: () => [{ field: "workspaceId", operator: "eq", value: "local" }],
}));

const refetchJobs = vi.hoisted(() => vi.fn());

vi.mock("@refinedev/core", () => ({
  useCreate: () => ({ mutateAsync: vi.fn() }),
  useList: ({ resource, meta }: { resource: string; meta?: { jobId?: string } }) => {
    if (resource === "job-summaries") {
      return {
        result: {
          data: [
            {
              id: "job-running-1",
              workspaceId: "local",
              pipelineId: "pipe-1",
              pipelineName: "竞品分析流水线",
              pipelineRevision: 2,
              requestId: "req-1",
              state: "running",
              createdAt: "2026-12-29T01:00:00Z",
              startedAt: "2026-12-29T01:00:01Z",
              finishedAt: null,
            },
            {
              id: "job-done-2",
              workspaceId: "local",
              pipelineId: "pipe-2",
              pipelineName: "日报生成",
              pipelineRevision: 1,
              requestId: "req-2",
              state: "succeeded",
              createdAt: "2026-12-29T00:50:00Z",
              startedAt: "2026-12-29T00:50:01Z",
              finishedAt: "2026-12-29T00:50:15Z",
            },
          ],
        },
        query: { refetch: refetchJobs },
      };
    }

    if (resource === "pipelines") {
      return {
        result: {
          data: [
            {
              id: "pipe-1",
              name: "竞品分析流水线",
              nodes: [
                {
                  id: "step-research",
                  data: { nodeType: "operation", label: "竞品拆解", operationName: "竞品拆解" },
                },
                {
                  id: "step-brief",
                  data: { nodeType: "operation", label: "生成 Brief", operationName: "生成 Brief" },
                },
              ],
            },
            {
              id: "pipe-2",
              name: "日报生成",
              nodes: [
                {
                  id: "step-summary",
                  data: { nodeType: "operation", label: "整理汇总", operationName: "整理汇总" },
                },
              ],
            },
          ],
        },
        query: { refetch: vi.fn() },
      };
    }

    if (resource === "job-events") {
      if (meta?.jobId === "job-running-1") {
        return {
          result: {
            data: [
              {
                sequence: 1,
                jobId: "job-running-1",
                nodeId: "step-research",
                attemptId: "att-1",
                type: "node_state",
                payload: { state: "succeeded" },
                createdAt: "2026-12-29T01:00:02Z",
              },
              {
                sequence: 2,
                jobId: "job-running-1",
                nodeId: "step-brief",
                attemptId: "att-2",
                type: "node_state",
                payload: { state: "running" },
                createdAt: "2026-12-29T01:00:05Z",
              },
            ],
          },
          query: { refetch: vi.fn() },
        };
      }
      if (meta?.jobId === "job-done-2") {
        return {
          result: {
            data: [
              {
                sequence: 1,
                jobId: "job-done-2",
                nodeId: "step-summary",
                attemptId: "att-3",
                type: "node_state",
                payload: { state: "succeeded" },
                createdAt: "2026-12-29T00:50:14Z",
              },
            ],
          },
          query: { refetch: vi.fn() },
        };
      }
    }

    return { result: { data: [] }, query: { refetch: vi.fn() } };
  },
}));

describe("SidebarRunningPipelines", () => {
  beforeAll(() => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    refetchJobs.mockClear();
    executionActivityStore.getState().reset();
  });

  it("separates running and completed runs into distinct sections and expands running step tree by default", () => {
    render(
      <SidebarProvider>
        <SidebarRunningPipelines currentPath="/pipelines" />
      </SidebarProvider>,
    );

    const runningSection = screen.getByTestId("sidebar-running-section");
    const completedSection = screen.getByTestId("sidebar-completed-section");

    expect(within(runningSection).getByText("正在运行")).toBeInTheDocument();
    expect(within(runningSection).getByText("竞品分析流水线")).toBeInTheDocument();
    expect(within(runningSection).queryByText("日报生成")).not.toBeInTheDocument();

    expect(within(completedSection).getByText("已完成")).toBeInTheDocument();
    expect(within(completedSection).getByText("日报生成")).toBeInTheDocument();
    expect(within(completedSection).queryByText("竞品分析流水线")).not.toBeInTheDocument();

    // Running job is expanded by default showing step-by-step tree
    const runningSteps = screen.getByTestId("sidebar-job-steps-job-running-1");
    expect(within(runningSteps).getByText("竞品拆解")).toBeInTheDocument();
    expect(within(runningSteps).getByText("生成 Brief")).toBeInTheDocument();

    // Completed job is collapsed by default, then expands when clicking chevron
    expect(screen.queryByTestId("sidebar-job-steps-job-done-2")).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("sidebar-job-toggle-job-done-2"));
    const completedSteps = screen.getByTestId("sidebar-job-steps-job-done-2");
    expect(within(completedSteps).getByText("整理汇总")).toBeInTheDocument();
  });

  it("immediately adds newly launched runs into the running section and triggers refetch", () => {
    render(
      <SidebarProvider>
        <SidebarRunningPipelines currentPath="/pipelines" />
      </SidebarProvider>,
    );

    act(() => {
      registerOptimisticExecutionJob({
        jobId: "job-instant-99",
        pipelineId: "pipe-1",
        pipelineName: "即时启动流水线",
        pipelineRevision: 3,
        requestId: "req-instant-99",
        workspaceId: "local",
      });
    });

    const runningSection = screen.getByTestId("sidebar-running-section");
    expect(within(runningSection).getByTestId("sidebar-job-job-instant-99")).toHaveAttribute(
      "href",
      "/pipelines/jobs/job-instant-99",
    );
    expect(within(runningSection).getByText("即时启动流水线")).toBeInTheDocument();
    // Newly started job immediately expands its pipeline steps
    expect(screen.getByTestId("sidebar-job-steps-job-instant-99")).toBeInTheDocument();
    expect(refetchJobs).toHaveBeenCalled();
  });
});
