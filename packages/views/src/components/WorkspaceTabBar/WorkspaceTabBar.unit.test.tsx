import { fireEvent, render, screen } from "@testing-library/react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ExecutionJobSummary, PipelineData } from "@repo/schemas";
import { SidebarProvider } from "@repo/ui/sidebar";
import { createSidebarStore, SidebarStoreContext } from "../../store/sidebarStore";
import { workspaceTabsStore } from "../../store/workspaceTabsStore";
import { StatusBarExecutionPopover } from "./StatusBarExecutionPopover";
import { WorkspaceContentPane } from "./WorkspaceContentPane";
import { WorkspaceTabBar } from "./WorkspaceTabBar";

const navigateMock = vi.hoisted(() => vi.fn());
const locationState = vi.hoisted(() => ({
  pathname: "/pipelines",
  search: {} as Record<string, unknown>,
}));
const jobsData = vi.hoisted<{ current: ExecutionJobSummary[] }>(() => ({ current: [] }));
const pipelinesData = vi.hoisted<{ current: PipelineData[] }>(() => ({ current: [] }));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    "data-testid": testId,
    onClick: handleClick,
  }: React.ComponentProps<"a"> & { to: string; "data-testid"?: string }) => (
    <a data-testid={testId} href={to} onClick={handleClick}>
      {children}
    </a>
  ),
  useNavigate: () => navigateMock,
  useRouterState: ({ select }: { select: (s: { location: typeof locationState }) => unknown }) =>
    select({ location: locationState }),
}));

vi.mock("@refinedev/core", () => ({
  useCreate: () => ({ mutateAsync: vi.fn() }),
  useList: ({ resource }: { resource: string }) => {
    if (resource === "job-summaries") {
      return { result: { data: jobsData.current }, query: { refetch: vi.fn() } };
    }
    if (resource === "pipelines") {
      return { result: { data: pipelinesData.current }, query: {} };
    }

    return { result: { data: [] }, query: {} };
  },
}));

vi.mock("../../hooks/useWorkspace", () => ({
  useWorkspaceId: () => "ws-default",
  useWorkspaceScopeKey: () => "ws-default",
  useWorkspaceFilters: () => [],
}));

describe("WorkspaceTabBar & StatusBarExecutionPopover", () => {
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
    localStorage.clear();
    navigateMock.mockReset();
    workspaceTabsStore.setState({
      tabsByWorkspace: {},
      hydratedWorkspaces: {},
      dismissedJobIdsByWorkspace: {},
      emptyByWorkspace: {},
    });
    locationState.pathname = "/pipelines";
    locationState.search = {};
    pipelinesData.current = [
      {
        id: "pipe-1",
        name: "竞品到拍摄 Brief",
        description: "",
        sharedContext: "",
        tags: [],
        createdAt: new Date("2026-12-30T00:00:00Z"),
        updatedAt: new Date("2026-12-30T00:00:00Z"),
        timeoutMs: null,
        workspaceId: "ws-default",
        status: "ready",
        version: 1,
        nodes: [],
        edges: [],
      },
    ];
    jobsData.current = [];
  });

  it("opens route as italic preview tab, pins on double-click, and opens a new tab on next route", () => {
    const store = createSidebarStore();
    const { rerender } = render(
      <SidebarStoreContext.Provider value={store}>
        <SidebarProvider>
          <WorkspaceTabBar />
        </SidebarProvider>
      </SidebarStoreContext.Provider>,
    );

    const pipelinesTab = screen.getByTestId("workspace-tab-route:pipelines");
    expect(pipelinesTab).toHaveAttribute("data-active", "true");
    expect(pipelinesTab).toHaveAttribute("data-preview", "true");
    expect(pipelinesTab.querySelector(".italic")).not.toBeNull();

    // Navigate to canvas detail while preview is unpinned -> replaces preview tab
    locationState.pathname = "/canvas";
    locationState.search = { id: "pipe-1" };
    rerender(
      <SidebarStoreContext.Provider value={store}>
        <SidebarProvider>
          <WorkspaceTabBar />
        </SidebarProvider>
      </SidebarStoreContext.Provider>,
    );

    expect(screen.queryByTestId("workspace-tab-route:pipelines")).not.toBeInTheDocument();
    const canvasTab = screen.getByTestId("workspace-tab-pipeline:pipe-1");
    expect(canvasTab).toHaveAttribute("data-preview", "true");

    // Double-click pins the canvas tab (no longer italic)
    fireEvent.doubleClick(canvasTab);
    expect(canvasTab).toHaveAttribute("data-preview", "false");
    expect(canvasTab.querySelector(".italic")).toBeNull();

    // Now navigating to 运行记录 opens a NEW tab beside the pinned tab
    locationState.pathname = "/pipelines/jobs";
    locationState.search = {};
    rerender(
      <SidebarStoreContext.Provider value={store}>
        <SidebarProvider>
          <WorkspaceTabBar />
        </SidebarProvider>
      </SidebarStoreContext.Provider>,
    );

    expect(screen.getByTestId("workspace-tab-pipeline:pipe-1")).toHaveAttribute(
      "data-preview",
      "false",
    );
    expect(screen.getByTestId("workspace-tab-route:jobs")).toHaveAttribute("data-preview", "true");
    expect(screen.getByTestId("workspace-tab-route:jobs")).toHaveAttribute("data-active", "true");
  });

  it("opens the + popover bubble to pick pipelines or quick routes into a new pinned tab", () => {
    render(
      <SidebarStoreContext.Provider value={createSidebarStore()}>
        <SidebarProvider>
          <WorkspaceTabBar />
        </SidebarProvider>
      </SidebarStoreContext.Provider>,
    );

    fireEvent.click(screen.getByTestId("workspace-tab-add"));
    expect(screen.getByTestId("workspace-tab-add-popover")).toBeInTheDocument();
    expect(screen.getByTestId("workspace-tab-add-new-pipeline")).toBeInTheDocument();
    expect(screen.getByTestId("workspace-tab-add-pipeline-pipe-1")).toHaveTextContent(
      "竞品到拍摄 Brief",
    );

    fireEvent.click(screen.getByTestId("workspace-tab-add-pipeline-pipe-1"));
    expect(navigateMock).toHaveBeenCalledWith({ to: "/canvas", search: { id: "pipe-1" } });
    expect(screen.getByTestId("workspace-tab-pipeline:pipe-1")).toHaveAttribute(
      "data-preview",
      "false",
    );
  });

  it("moves execution popover cleanly to StatusBarExecutionPopover", () => {
    jobsData.current = [
      {
        apiVersion: 2,
        id: "job-running-1",
        preparedRunId: "prep-1",
        revision: 1,
        requestId: "req-1",
        pipelineId: "pipe-1",
        pipelineName: "竞品到拍摄 Brief",
        pipelineRevision: 1,
        workspaceId: "ws-default",
        state: "running",
        createdAt: "2026-12-30T08:00:00Z",
        startedAt: "2026-12-30T08:00:00Z",
        finishedAt: null,
        deadlineAt: null,
        waitingDeadlineAt: null,
        stopReason: null,
        error: null,
        warnings: [],
      },
    ];

    render(
      <SidebarStoreContext.Provider value={createSidebarStore()}>
        <SidebarProvider>
          <WorkspaceTabBar />
          <StatusBarExecutionPopover />
        </SidebarProvider>
      </SidebarStoreContext.Provider>,
    );

    expect(screen.getByTestId("workspace-execution-trigger")).toHaveTextContent("运行中");
    expect(screen.getByTestId("workspace-execution-trigger")).toHaveTextContent("1");
    fireEvent.click(screen.getByTestId("workspace-execution-trigger"));
    expect(screen.getByTestId("workspace-execution-popover")).toBeInTheDocument();
    expect(screen.getByTestId("execution-popover-running-section")).toBeInTheDocument();
    expect(screen.getByTestId("execution-popover-view-all")).toHaveAttribute(
      "href",
      "/pipelines/jobs",
    );
  });

  it("opens custom right-click context menu on a pipeline tab and copies its pipeline ID", () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    locationState.pathname = "/canvas";
    locationState.search = { id: "pipe-1" };

    render(
      <SidebarStoreContext.Provider value={createSidebarStore()}>
        <SidebarProvider>
          <WorkspaceTabBar />
        </SidebarProvider>
      </SidebarStoreContext.Provider>,
    );

    const tab = screen.getByTestId("workspace-tab-pipeline:pipe-1");
    fireEvent.contextMenu(tab);
    const copyPipelineId = screen.getByTestId("workspace-tab-copy-pipeline-id-pipeline:pipe-1");
    fireEvent.click(copyPipelineId);

    expect(writeText).toHaveBeenCalledWith("pipe-1");
  });

  it("shows the default empty state when closing the last tab and restores content on quick launch", () => {
    render(
      <SidebarStoreContext.Provider value={createSidebarStore()}>
        <SidebarProvider>
          <WorkspaceTabBar />
          <WorkspaceContentPane>
            <div data-testid="active-route-content">Pipelines List</div>
          </WorkspaceContentPane>
        </SidebarProvider>
      </SidebarStoreContext.Provider>,
    );

    expect(screen.getByTestId("active-route-content")).toBeInTheDocument();
    expect(screen.queryByTestId("workspace-empty-state")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("workspace-tab-close-route:pipelines"));

    expect(screen.queryByTestId("workspace-tab-route:pipelines")).not.toBeInTheDocument();
    expect(screen.queryByTestId("active-route-content")).not.toBeInTheDocument();
    expect(screen.getByTestId("workspace-empty-state")).toBeInTheDocument();
    expect(navigateMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("workspace-empty-open-pipelines"));

    expect(screen.queryByTestId("workspace-empty-state")).not.toBeInTheDocument();
    expect(screen.getByTestId("active-route-content")).toBeInTheDocument();
    expect(screen.getByTestId("workspace-tab-route:pipelines")).toHaveAttribute(
      "data-active",
      "true",
    );
    expect(navigateMock).toHaveBeenCalledWith({ to: "/pipelines" });
  });
});
