import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type * as RefineCore from "@refinedev/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@repo/ui/sidebar";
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

const renderSwitcher = () => {
  const store = createSidebarStore();
  render(
    <SidebarStoreContext.Provider value={store}>
      <SidebarProvider>
        <WorkspaceSwitcher />
      </SidebarProvider>
    </SidebarStoreContext.Provider>,
  );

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
});
