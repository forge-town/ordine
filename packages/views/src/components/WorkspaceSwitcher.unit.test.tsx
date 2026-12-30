import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type * as RefineCore from "@refinedev/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@repo/ui/sidebar";
import { PlatformProvider, type PlatformCapabilities } from "../platform";
import { createSidebarStore, SidebarStoreContext } from "../store/sidebarStore";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useRouterState: () => "/pipelines",
}));
const refetch = vi.fn();
const createWorkspace = vi.fn();
const workspaces = [
  {
    id: "workspace-1",
    name: "Alpha",
    description: "",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "workspace-2",
    name: "Beta",
    description: "",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

vi.mock("@refinedev/core", async (importOriginal) => ({
  ...(await importOriginal<typeof RefineCore>()),
  useList: () => ({
    result: { data: workspaces, total: workspaces.length },
    query: { isSuccess: true, isFetching: false, isLoading: false, refetch },
  }),
  useCreate: () => ({ mutateAsync: createWorkspace, mutation: { isPending: false } }),
}));

const renderSwitcher = (platform?: PlatformCapabilities) => {
  const store = createSidebarStore();
  const content = (
    <SidebarStoreContext.Provider value={store}>
      <SidebarProvider>
        <WorkspaceSwitcher />
      </SidebarProvider>
    </SidebarStoreContext.Provider>
  );
  render(platform ? <PlatformProvider value={platform}>{content}</PlatformProvider> : content);

  return store;
};

describe("WorkspaceSwitcher", () => {
  beforeEach(() => {
    refetch.mockReset();
    createWorkspace.mockReset();
  });

  it("inherits the sidebar header padding so its icon aligns with navigation items", () => {
    renderSwitcher();

    const trigger = screen.getByRole("button", { name: "工作区" });

    expect(trigger.parentElement).toHaveClass("py-2");
    expect(trigger.parentElement).not.toHaveClass("px-2");
    expect(trigger).toHaveClass("h-9", "w-full");
  });

  it("selects a single workspace and persists the choice", async () => {
    localStorage.clear();
    const store = renderSwitcher();
    await waitFor(() => expect(store.getState().currentWorkspaceId).toBe("workspace-1"));
    fireEvent.click(screen.getByRole("button", { name: "工作区" }));
    fireEvent.click(await screen.findByText("Beta"));
    expect(store.getState().currentWorkspaceId).toBe("workspace-2");
    expect(localStorage.getItem("ordine.sidebar.currentWorkspaceId")).toBe("workspace-2");
  });

  it("creates and selects a workspace through the dialog", async () => {
    createWorkspace.mockResolvedValue({
      data: { ...workspaces[0], id: "workspace-3", name: "Gamma" },
    });
    const store = renderSwitcher();

    fireEvent.click(screen.getByRole("button", { name: "工作区" }));
    fireEvent.click(await screen.findByText("新建工作区"));
    fireEvent.change(screen.getByRole("textbox", { name: "工作区名称" }), {
      target: { value: "Gamma" },
    });
    fireEvent.click(screen.getByRole("button", { name: "创建" }));

    await waitFor(() => expect(createWorkspace).toHaveBeenCalled());
    expect(createWorkspace).toHaveBeenCalledWith({
      resource: "workspaces",
      values: { name: "Gamma", description: "" },
    });
    await waitFor(() => expect(store.getState().currentWorkspaceId).toBe("workspace-3"));
    await waitFor(() => expect(refetch).toHaveBeenCalled());
  });

  it("probes, binds, and switches to a remote workspace", async () => {
    localStorage.clear();
    const request = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url === "http://127.0.0.1:19433/api/remote-workspaces" && !init?.method) {
        return Response.json({ bindings: [] });
      }
      if (url === "http://127.0.0.1:19433/api/remote-workspaces/probe") {
        return Response.json({
          ok: true,
          remoteUrl: "http://100.81.107.94:19433",
          instanceId: "mini-1",
          localAgentRuntimeIds: ["local-pi-agent"],
          workspaces: [{ id: "default", name: "Default", description: "" }],
        });
      }
      if (url === "http://127.0.0.1:19433/api/remote-workspaces" && init?.method === "POST") {
        return Response.json(
          {
            binding: {
              id: "remote_mini_1",
              name: "Mac Mini",
              remoteUrl: "http://100.81.107.94:19433",
              apiKeyPrefix: "ord_sk_81bc6ad0",
              apiKeyLastFour: "1234",
              remoteWorkspaceId: "default",
              remoteWorkspaceName: "Default",
              remoteInstanceId: "mini-1",
              createdAt: "2026-12-29T00:00:00.000Z",
              updatedAt: "2026-12-29T00:00:00.000Z",
            },
          },
          { status: 201 },
        );
      }

      return new Response("not found", { status: 404 });
    });

    const store = renderSwitcher({
      apiBaseUrl: "http://127.0.0.1:19433/api",
      localApiBaseUrl: "http://127.0.0.1:19433/api",
      request: request as PlatformCapabilities["request"],
      copyText: vi.fn(),
      downloadBlob: vi.fn(),
    });

    fireEvent.click(screen.getByRole("button", { name: "工作区" }));
    fireEvent.click(await screen.findByText("新建工作区"));
    fireEvent.click(await screen.findByRole("button", { name: "绑定远程工作区" }));

    fireEvent.change(screen.getByLabelText("远程 Ordine 地址"), {
      target: { value: "http://100.81.107.94:19433" },
    });
    fireEvent.change(screen.getByLabelText("远程 API 密钥"), {
      target: { value: "ord_sk_test_key_1234" },
    });
    fireEvent.click(screen.getByRole("button", { name: "连接并拉取远程工作区" }));

    await screen.findByText(/已连接 100\.81\.107\.94:19433/u);
    fireEvent.click(screen.getByRole("button", { name: "绑定并切换" }));

    await waitFor(() =>
      expect(store.getState().activeRemoteWorkspace).toMatchObject({
        id: "remote_mini_1",
        remoteUrl: "http://100.81.107.94:19433",
        remoteWorkspaceId: "default",
      }),
    );
    expect(store.getState().currentWorkspaceId).toBe("remote_mini_1");
  });
});
