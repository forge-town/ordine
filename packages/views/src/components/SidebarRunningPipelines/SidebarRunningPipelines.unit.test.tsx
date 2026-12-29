import { render, screen } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@repo/ui/sidebar";
import { SidebarRunningPipelines } from "./SidebarRunningPipelines";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    params,
    ...props
  }: React.ComponentProps<"a"> & { params?: { jobId?: string } }) => (
    <a {...props} href={`/pipelines/jobs/${params?.jobId ?? ""}`}>
      {children}
    </a>
  ),
}));

vi.mock("../../hooks/useWorkspace", () => ({
  useWorkspaceId: () => "local",
}));

vi.mock("@refinedev/core", () => ({
  useList: () => ({
    result: {
      data: [
        {
          id: "job-running-1",
          workspaceId: "local",
          pipelineName: "竞品分析流水线",
          state: "running",
          createdAt: "2026-12-29T01:00:00Z",
          startedAt: "2026-12-29T01:00:01Z",
          finishedAt: null,
        },
        {
          id: "job-done-2",
          workspaceId: "local",
          pipelineName: "日报生成",
          state: "succeeded",
          createdAt: "2026-12-29T00:50:00Z",
          startedAt: "2026-12-29T00:50:01Z",
          finishedAt: "2026-12-29T00:50:15Z",
        },
      ],
    },
  }),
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

  it("displays running pipelines prominently with active count and direct job links", () => {
    render(
      <SidebarProvider>
        <SidebarRunningPipelines currentPath="/pipelines" />
      </SidebarProvider>,
    );

    expect(screen.getByTestId("sidebar-running-pipelines")).toBeInTheDocument();
    expect(screen.getByText("正在运行")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByTestId("sidebar-job-job-running-1")).toHaveAttribute(
      "href",
      "/pipelines/jobs/job-running-1",
    );
    expect(screen.getByText("竞品分析流水线")).toBeInTheDocument();
    expect(screen.getByText("日报生成")).toBeInTheDocument();
  });
});
