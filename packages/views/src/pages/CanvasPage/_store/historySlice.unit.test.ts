import { expect, it, vi } from "vitest";
import { createCanvasPageStore } from "./canvasPageStore";

const snapshot = { nodes: [], edges: [] };

const setup = (id: string) => {
  const store = createCanvasPageStore([], [], id, "", "", 2);
  const gateway = {
    revert: vi.fn(async () => ({ snapshot, newVersion: 3 })),
    redo: vi.fn(async () => ({ snapshot, newVersion: 4 })),
    reportError: vi.fn(),
  };
  store.getState().setAgentHistoryGateway(gateway);
  store.getState().recordAgentChangeSet(id, 1, 2, snapshot, snapshot);

  return { store, gateway };
};

it("keeps undo and redo scoped to their own canvas and serializes repeated clicks", async () => {
  const first = setup("first");
  const second = setup("second");
  first.store.getState().handleUndo();
  first.store.getState().handleUndo();
  expect(first.gateway.revert).toHaveBeenCalledExactlyOnceWith("first", 2);
  expect(second.gateway.revert).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(first.store.getState().canRedo).toBe(true));
  second.store.getState().setAgentHistoryGateway(null);
  first.store.getState().handleRedo();
  first.store.getState().handleRedo();
  expect(first.gateway.redo).toHaveBeenCalledExactlyOnceWith("first", 3);
  await vi.waitFor(() => expect(first.store.getState().pipelineVersion).toBe(4));
  expect(first.store.getState()._history).toHaveLength(1);
});

it("ignores an old response after history is cleared", async () => {
  const { store } = setup("previous");
  store.getState().handleUndo();
  store.getState().clearHistory();
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  expect(store.getState().pipelineVersion).toBe(2);
  expect(store.getState().canRedo).toBe(false);
});

it("reports failures to the requesting canvas and allows retry", async () => {
  const { store, gateway } = setup("retry");
  gateway.revert.mockRejectedValueOnce(new Error("conflict"));
  store.getState().handleUndo();
  await vi.waitFor(() => expect(gateway.reportError).toHaveBeenCalledWith("conflict"));
  expect(store.getState().canUndo).toBe(true);
  store.getState().handleUndo();
  await vi.waitFor(() => expect(store.getState().canRedo).toBe(true));
});
