import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSidebarStore } from "./sidebarStore";
import { SidebarView } from "./sidebarView";

describe("sidebarStore", () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => values.set(key, value)),
      removeItem: vi.fn((key: string) => values.delete(key)),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("selects a view from the current route", () => {
    const store = createSidebarStore();

    store.getState().handleSidebarLocationChange("/canvas/pipeline-1");
    expect(store.getState().view).toBe(SidebarView.Pipeline);

    store.getState().handleSidebarLocationChange("/jobs");
    expect(store.getState().view).toBe(SidebarView.Main);
  });

  it("controls sidebar dialogs", () => {
    const store = createSidebarStore();

    store.getState().handleSearchButtonClick();
    store.getState().handleNewPipelineButtonClick();
    expect(store.getState()).toMatchObject({ searchOpen: true, newPipelineOpen: true });

    store.getState().handleSearchDialogOpenChange(false);
    expect(store.getState().searchOpen).toBe(false);
  });

  it("persists and validates the current workspace", () => {
    const store = createSidebarStore();

    store.getState().setCurrentWorkspaceId("workspace-2");
    expect(store.getState().currentWorkspaceId).toBe("workspace-2");
    expect(localStorage.getItem("ordine.sidebar.currentWorkspaceId")).toBe("workspace-2");

    store.getState().syncCurrentWorkspaceId(["workspace-1", "workspace-3"]);
    expect(store.getState().currentWorkspaceId).toBe("workspace-1");
    expect(localStorage.getItem("ordine.sidebar.currentWorkspaceId")).toBe("workspace-1");

    store.getState().setCurrentWorkspaceId("workspace-3");
    store.getState().syncCurrentWorkspaceId([]);
    expect(store.getState().currentWorkspaceId).toBe("default");
    expect(localStorage.getItem("ordine.sidebar.currentWorkspaceId")).toBe("default");
  });
});
