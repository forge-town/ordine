import { fireEvent, render, screen } from "@testing-library/react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@repo/ui/sidebar";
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
  WorkspaceSwitcher: () => <div>Workspace switcher</div>,
}));

const localUsername = vi.hoisted(() => vi.fn<() => Promise<string | null>>());
vi.mock("../platform", () => ({ usePlatform: () => ({ localUsername }) }));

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
  });

  it("renders the flat main navigation and valid routes", async () => {
    localUsername.mockResolvedValue("Ada");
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

    expect(screen.getByRole("link", { name: "运行记录" })).toHaveAttribute(
      "href",
      "/pipelines/jobs",
    );
    expect(screen.getByRole("link", { name: "操作库" })).toHaveAttribute(
      "href",
      "/pipelines/operations",
    );
    expect(screen.getByRole("link", { name: "流水线" })).toHaveAttribute("href", "/pipelines");
    expect(screen.getByRole("link", { name: "定时任务" })).toHaveAttribute("href", "/schedule");
    expect(screen.getByRole("link", { name: "插件" })).toHaveAttribute("href", "/plugins");
    expect(screen.getByRole("link", { name: "智能体" })).toHaveAttribute("href", "/agents");
    expect(screen.getByRole("link", { name: "对话" })).toHaveAttribute("href", "/assistant");
    const profile = await screen.findByRole("link", { name: /Ada.*设置/ });
    expect(profile).toHaveAttribute("href", "/settings");
    expect(profile).toHaveTextContent("Ada");
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(document.querySelectorAll('a[href="/settings"]')).toHaveLength(1);
    expect(screen.queryByText("Ordine Desktop")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "组件" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "连接器" })).not.toBeInTheDocument();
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

  it("centers the only visible header control when collapsed", async () => {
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

    const brand = screen.getByText("ordine").parentElement;
    expect(brand?.querySelector('[data-slot="ordine-mark"]')).toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: "Toggle Sidebar" });
    fireEvent.click(trigger);

    expect(await screen.findByRole("link", { name: /本地用户.*设置/ })).toHaveAttribute(
      "href",
      "/settings",
    );
    expect(brand).toHaveAttribute("aria-hidden", "true");
    expect(trigger).toHaveClass(
      "right-0.5",
      "top-0.5",
      "active:translate-y-0!",
      "group-data-[state=collapsed]/sidebar:right-[calc(50%_-_0.875rem)]",
    );
  });
});
