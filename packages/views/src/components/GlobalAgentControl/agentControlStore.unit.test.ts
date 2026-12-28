import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAgentControlStore } from "./agentControlStore";
import type { AgentControlClient } from "./agentControlClient";
import {
  savePendingPipelinePrompt,
  hasPendingPipelinePrompt,
} from "../../lib/pendingPipelinePrompt";

describe("homepage Agent handoff", () => {
  beforeEach(() => sessionStorage.clear());

  it("waits for bootstrap, starts a clean conversation and preserves the selected runtime", () => {
    const store = createAgentControlStore({} as AgentControlClient);
    const submit = vi.fn(async () => undefined);
    const openPanel = vi.fn();
    store.setState({
      activeThreadId: "old-thread",
      actions: [{ id: "old-result" }] as never,
      isBootstrapping: true,
      capabilities: { enabled: true } as never,
      canvasSurface: { pipelineId: "new-pipeline", openPanel } as never,
      submit,
    });
    savePendingPipelinePrompt("整理会议待办", {
      runtimeConfigId: "selected",
      model: "chosen-model",
    });
    store.getState().consumePipelinePrompt();
    expect(hasPendingPipelinePrompt()).toBe(true);
    expect(submit).not.toHaveBeenCalled();
    store.setState({ isBootstrapping: false });
    store.getState().consumePipelinePrompt();
    store.getState().consumePipelinePrompt();
    expect(store.getState().activeThreadId).toBeNull();
    expect(store.getState().actions).toEqual([]);
    expect(store.getState().draft).toBe("整理会议待办");
    expect(store.getState().executionChoice).toEqual({
      runtimeConfigId: "selected",
      model: "chosen-model",
    });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(openPanel).toHaveBeenCalledOnce();
  });

  it("restores the original demand when starting the run fails", async () => {
    const store = createAgentControlStore({
      createThread: async () => ({ id: "thread" }),
      updateThreadContext: async () => undefined,
      startRun: async () => {
        throw new Error("offline");
      },
    } as unknown as AgentControlClient);
    store.setState({
      capabilities: { enabled: true } as never,
      executionChoice: { runtimeConfigId: "codex" },
      draft: "keep this input",
    });
    await store.getState().submit();
    expect(store.getState().draft).toBe("keep this input");
    expect(store.getState().messages).toEqual([]);
    expect(store.getState().error).toBe("offline");
  });

  it("does not discard a pending demand while another run is active", () => {
    const store = createAgentControlStore({} as AgentControlClient);
    store.setState({ isRunning: true, activeThreadId: "running" });
    savePendingPipelinePrompt("new demand");
    store.getState().newThread();
    store.getState().consumePipelinePrompt();
    expect(store.getState().activeThreadId).toBe("running");
    expect(hasPendingPipelinePrompt()).toBe(true);
  });
});

describe("control initialization", () => {
  it("allows retry after thread loading fails", async () => {
    const listThreads = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue([]);
    const store = createAgentControlStore({
      getCapabilities: async () => ({ enabled: true, runtimes: [] }),
      listThreads,
    } as unknown as AgentControlClient);
    await store.getState().bootstrap();
    expect(store.getState()).toMatchObject({ isBootstrapping: false, error: "offline" });
    await store.getState().bootstrap();
    expect(store.getState()).toMatchObject({ isBootstrapping: false, error: null });
    expect(listThreads).toHaveBeenCalledTimes(2);
  });

  it("refreshes available runtimes without resetting thread, draft or model", async () => {
    const runtime = { runtimeConfigId: "codex", supported: true };
    const getCapabilities = vi.fn().mockResolvedValue({ enabled: true, runtimes: [runtime] });
    const store = createAgentControlStore({
      getCapabilities,
      listThreads: async () => [],
    } as unknown as AgentControlClient);
    await store.getState().bootstrap();
    const executionChoice = { runtimeConfigId: "codex", model: "chosen" };
    store.setState({ activeThreadId: "selected", draft: "unsent", executionChoice });
    await store.getState().bootstrap(true);
    expect(getCapabilities).toHaveBeenCalledTimes(2);
    expect(store.getState()).toMatchObject({
      activeThreadId: "selected",
      draft: "unsent",
      executionChoice,
    });
    getCapabilities.mockResolvedValue({ enabled: true, runtimes: [] });
    await store.getState().bootstrap(true);
    expect(store.getState().executionChoice).toBeNull();
  });
});
