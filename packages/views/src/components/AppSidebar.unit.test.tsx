import { fireEvent, render, screen } from "@testing-library/react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@repo/ui/sidebar";
import { setActiveExecutionJobCount } from "../execution/executionActivity";
import { createNotificationStore, NotificationStoreContext } from "../store/notificationStore";
import { createSidebarStore, SidebarStoreContext } from "../store/sidebarStore";
import { AppSidebar } from "./AppSidebar";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: React.ComponentProps<"a"> & { to: string }) => (
    <a aria-label={props["aria-label"]} href={to}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
  useRouterState: () => "/pipelines",
}));

vi.mock("./WorkspaceSwitcher/WorkspaceSwitcher", () => ({
  WorkspaceSwitcher: ({ compact }: { compact?: boolean }) => (
    <div data-compact={String(Boolean(compact))} data-testid="workspace-switcher">
      Workspace switcher
    </div>
  ),
}));

const localUsername = vi.hoisted(() => vi.fn<() => Promise<string | null>>());
const platformState = vi.hoisted(() => ({
  clientSurface: "desktop" as "desktop" | "web-cloud",
}));
vi.mock("../platform", () => ({
  useOptionalPlatform: () => ({
    localUsername,
    clientSurface: platformState.clientSurface,
  }),
  usePlatform: () => ({
    localUsername,
    clientSurface: platformState.clientSurface,
  }),
}));

describe("AppSidebar", () => {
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
    localUsername.mockResolvedValue(null);
    platformState.clientSurface = "desktop";
    setActiveExecutionJobCount(0);
  });

  it("shows only major top-level modules (Pipelines, Runs, Schedule) and keeps Settings in the footer", () => {
    localUsername.mockResolvedValue("Ada");
    setActiveExecutionJobCount(2);
    const store = createSidebarStore();
    const notificationStore = createNotificationStore();
    const handleSearch = vi.fn();
    render(
      <NotificationStoreContext.Provider value={notificationStore}>
        <SidebarStoreContext.Provider value={store}>
          <SidebarProvider>
            <AppSidebar onSearch={handleSearch} />
          </SidebarProvider>
        </SidebarStoreContext.Provider>
      </NotificationStoreContext.Provider>,
    );

    const workspace = screen.getByTestId("workspace-switcher");
    expect(workspace).toHaveAttribute("data-compact", "true");

    const searchBtn = screen.getByTestId("sidebar-search-button");
    fireEvent.click(searchBtn);
    expect(handleSearch).toHaveBeenCalledOnce();

    expect(screen.getByTestId("sidebar-primary-nav")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "流水线" })).toHaveAttribute("href", "/pipelines");
    expect(screen.getByRole("link", { name: /运行记录/ })).toHaveAttribute(
      "href",
      "/pipelines/jobs",
    );
    expect(screen.getByTestId("sidebar-nav-jobs-badge")).toHaveTextContent("2");
    expect(screen.getByRole("link", { name: "定时任务" })).toHaveAttribute("href", "/schedule");

    // Inline pipeline lists and execution result trees are moved out of the sidebar
    expect(screen.queryByTestId("sidebar-pipelines-list")).not.toBeInTheDocument();
    expect(screen.queryByTestId("sidebar-running-pipelines")).not.toBeInTheDocument();

    // Secondary/settings pages stay inside Settings
    expect(screen.queryByRole("link", { name: "智能体" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "运行时" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "操作库" })).not.toBeInTheDocument();

    const settingsLink = screen.getByRole("link", { name: "设置" });
    expect(settingsLink).toHaveAttribute("href", "/settings");
    expect(settingsLink).not.toHaveAttribute("data-active");
    expect(screen.queryByTestId("notification-center")).not.toBeInTheDocument();
    expect(screen.queryByText("Ada")).not.toBeInTheDocument();
    expect(screen.getByRole("separator", { name: "Resize or toggle sidebar" })).toBeInTheDocument();
  });

  it("preserves Web account actions and the separate settings link", () => {
    render(
      <NotificationStoreContext.Provider value={createNotificationStore()}>
        <SidebarStoreContext.Provider value={createSidebarStore()}>
          <SidebarProvider>
            <AppSidebar footer={<button type="button">Web account</button>} />
          </SidebarProvider>
        </SidebarStoreContext.Provider>
      </NotificationStoreContext.Provider>,
    );
    expect(screen.getByRole("link", { name: "设置" })).toHaveAttribute("href", "/settings");
    expect(screen.getByRole("button", { name: "Web account" })).toBeInTheDocument();
  });

  it("collapses into a clean icon rail with only top-level navigation icons", () => {
    const store = createSidebarStore();
    const notificationStore = createNotificationStore();
    render(
      <NotificationStoreContext.Provider value={notificationStore}>
        <SidebarStoreContext.Provider value={store}>
          <SidebarProvider>
            <AppSidebar />
          </SidebarProvider>
        </SidebarStoreContext.Provider>
      </NotificationStoreContext.Provider>,
    );

    expect(screen.queryByTestId("sidebar-collapsed-controls")).not.toBeInTheDocument();
    expect(screen.queryByTestId("sidebar-collapsed-header-cap")).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: "Toggle Sidebar" });
    fireEvent.click(trigger);

    expect(screen.getByTestId("sidebar-collapsed-controls")).toBeInTheDocument();
    expect(screen.getByTestId("sidebar-collapsed-header-cap")).toBeInTheDocument();
    expect(screen.getByTestId("sidebar-search-button")).toBeInTheDocument();
    expect(screen.getByTestId("workspace-switcher")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "流水线" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /运行记录/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "定时任务" })).toBeInTheDocument();
  });

  it("hides desktop titlebar cap in web-cloud surface", () => {
    platformState.clientSurface = "web-cloud";
    render(
      <NotificationStoreContext.Provider value={createNotificationStore()}>
        <SidebarStoreContext.Provider value={createSidebarStore()}>
          <SidebarProvider>
            <AppSidebar />
          </SidebarProvider>
        </SidebarStoreContext.Provider>
      </NotificationStoreContext.Provider>,
    );

    expect(screen.queryByTestId("sidebar-titlebar")).not.toBeInTheDocument();
  });
});
