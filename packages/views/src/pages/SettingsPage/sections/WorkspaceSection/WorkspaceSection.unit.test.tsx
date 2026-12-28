import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSidebarStore, SidebarStoreContext } from "../../../../store/sidebarStore";
import { WorkspaceSection } from "./WorkspaceSection";

const { updateWorkspace } = vi.hoisted(() => ({
  updateWorkspace: vi.fn(),
}));

const workspaces = [
  {
    id: "workspace-1",
    name: "Alpha",
    description: "First workspace",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "workspace-2",
    name: "Beta",
    description: "Second workspace",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

vi.mock("@refinedev/core", () => ({
  useList: () => ({ result: { data: workspaces, total: workspaces.length } }),
  useUpdate: () => ({ mutate: updateWorkspace }),
}));

const renderWorkspaceSection = (currentWorkspaceId: string | null) => {
  const store = createSidebarStore();
  if (currentWorkspaceId) store.getState().setCurrentWorkspaceId(currentWorkspaceId);

  render(
    <SidebarStoreContext.Provider value={store}>
      <WorkspaceSection />
    </SidebarStoreContext.Provider>,
  );
};

describe("WorkspaceSection", () => {
  beforeEach(() => {
    localStorage.clear();
    updateWorkspace.mockReset();
  });

  it("does not fall back to the first workspace when the selected workspace is missing", () => {
    renderWorkspaceSection(null);

    expect(screen.getByText("还没有选中工作区 — 先在侧栏创建一个。")).toBeInTheDocument();
    expect(screen.queryByTestId("settings-workspace-name")).not.toBeInTheDocument();
    expect(screen.queryByTestId("settings-workspace-save")).not.toBeInTheDocument();
    expect(updateWorkspace).not.toHaveBeenCalled();
  });

  it("updates only the explicitly selected workspace", () => {
    renderWorkspaceSection("workspace-2");

    fireEvent.change(screen.getByTestId("settings-workspace-name"), {
      target: { value: "Beta updated" },
    });
    fireEvent.click(screen.getByTestId("settings-workspace-save"));

    expect(updateWorkspace).toHaveBeenCalledWith(
      {
        errorNotification: false,
        id: "workspace-2",
        resource: "workspaces",
        successNotification: false,
        values: { description: "Second workspace", name: "Beta updated" },
      },
      { onError: expect.any(Function), onSuccess: expect.any(Function) },
    );
  });
});
