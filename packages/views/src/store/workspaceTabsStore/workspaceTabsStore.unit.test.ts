import { beforeEach, describe, expect, it } from "vitest";
import {
  createWorkspaceTabsStore,
  makeJobTabId,
  makePipelineTabId,
  makeRouteTabId,
} from "./workspaceTabsStore";

describe("workspaceTabsStore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("replaces unpinned preview tabs on single-click navigation and opens new tab after pinning", () => {
    const store = createWorkspaceTabsStore();

    // 1. Click 流水线 -> opens as italic preview tab
    store.getState().openTab(
      "ws-1",
      {
        id: makeRouteTabId("pipelines"),
        kind: "pipelines",
        path: "/pipelines",
        title: "流水线",
      },
      { preview: true },
    );
    expect(store.getState().tabsByWorkspace["ws-1"]).toEqual([
      {
        id: "route:pipelines",
        kind: "pipelines",
        path: "/pipelines",
        title: "流水线",
        isPreview: true,
      },
    ]);

    // 2. Click into pipeline detail/canvas -> replaces preview tab in place
    store.getState().openTab(
      "ws-1",
      {
        id: makePipelineTabId("p-1"),
        kind: "pipeline",
        entityId: "p-1",
        path: "/canvas?id=p-1",
        title: "竞品到拍摄 Brief",
      },
      { preview: true },
    );
    expect(store.getState().tabsByWorkspace["ws-1"]).toEqual([
      {
        id: "pipeline:p-1",
        kind: "pipeline",
        entityId: "p-1",
        path: "/canvas?id=p-1",
        title: "竞品到拍摄 Brief",
        isPreview: true,
      },
    ]);

    // 3. Double-click pins the tab (isPreview -> false)
    store.getState().pinTab("ws-1", makePipelineTabId("p-1"));
    expect(store.getState().tabsByWorkspace["ws-1"]?.[0]?.isPreview).toBe(false);

    // 4. Now clicking 运行记录 opens a NEW preview tab beside the pinned tab
    store.getState().openTab(
      "ws-1",
      {
        id: makeRouteTabId("jobs"),
        kind: "jobs",
        path: "/pipelines/jobs",
        title: "运行记录",
      },
      { preview: true },
    );
    expect(store.getState().tabsByWorkspace["ws-1"]?.map((tab) => [tab.id, tab.isPreview])).toEqual(
      [
        ["pipeline:p-1", false],
        ["route:jobs", true],
      ],
    );

    // 5. Persists & restores cleanly
    const restored = createWorkspaceTabsStore();
    restored.getState().hydrateWorkspace("ws-1");
    expect(restored.getState().tabsByWorkspace["ws-1"]).toHaveLength(2);
    expect(restored.getState().tabsByWorkspace["ws-1"]?.[0]?.isPreview).toBe(false);
    expect(restored.getState().tabsByWorkspace["ws-1"]?.[1]?.isPreview).toBe(true);
  });

  it("auto-surfaces active jobs as non-destructive tabs and respects dismissal", () => {
    const store = createWorkspaceTabsStore();
    store.getState().openTab(
      "ws-1",
      {
        id: makeRouteTabId("pipelines"),
        kind: "pipelines",
        path: "/pipelines",
        title: "流水线",
      },
      { preview: true },
    );

    store
      .getState()
      .syncActiveJobs("ws-1", [{ id: "job-1", pipelineId: "p-1", pipelineName: "视频脚本生成" }]);
    // Active job is appended without replacing the user's preview tab
    expect(store.getState().tabsByWorkspace["ws-1"]?.map((tab) => tab.id)).toEqual([
      "route:pipelines",
      "job:job-1",
    ]);

    const neighbor = store.getState().closeTab("ws-1", makeJobTabId("job-1"));
    expect(neighbor?.id).toBe("route:pipelines");

    // Polling again should not re-add a dismissed job
    store
      .getState()
      .syncActiveJobs("ws-1", [{ id: "job-1", pipelineId: "p-1", pipelineName: "视频脚本生成" }]);
    expect(store.getState().tabsByWorkspace["ws-1"]?.map((tab) => tab.id)).toEqual([
      "route:pipelines",
    ]);
  });

  it("returns adjacent fallback tab when closing a tab and syncs pipeline renames", () => {
    const store = createWorkspaceTabsStore();
    store.getState().openTab(
      "ws-1",
      {
        id: makePipelineTabId("p-1"),
        kind: "pipeline",
        entityId: "p-1",
        path: "/canvas?id=p-1",
        title: "A",
      },
      { preview: false },
    );
    store.getState().openTab(
      "ws-1",
      {
        id: makePipelineTabId("p-2"),
        kind: "pipeline",
        entityId: "p-2",
        path: "/canvas?id=p-2",
        title: "B",
      },
      { preview: false },
    );

    store.getState().syncPipelineTitles("ws-1", new Map([["p-1", "A 重命名"]]));
    expect(store.getState().tabsByWorkspace["ws-1"]?.[0]?.title).toBe("A 重命名");

    const fallback = store.getState().closeTab("ws-1", makePipelineTabId("p-2"));
    expect(fallback?.id).toBe("pipeline:p-1");
    expect(store.getState().emptyByWorkspace["ws-1"]).toBe(false);

    // Closing the final remaining tab enters empty state until a tab is opened or empty state is exited
    const lastFallback = store.getState().closeTab("ws-1", makePipelineTabId("p-1"));
    expect(lastFallback).toBeNull();
    expect(store.getState().tabsByWorkspace["ws-1"]).toEqual([]);
    expect(store.getState().emptyByWorkspace["ws-1"]).toBe(true);

    store.getState().exitEmptyState("ws-1");
    expect(store.getState().emptyByWorkspace["ws-1"]).toBe(false);
  });
});
