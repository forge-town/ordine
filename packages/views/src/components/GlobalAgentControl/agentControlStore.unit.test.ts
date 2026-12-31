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

  it("appends the user message immediately before network calls settle and tracks live thinking/tools", async () => {
    const deferred = {
      resolveThread: (_value: { id: string; title: string; status: "active" }) => undefined,
    };
    const streamListener = {
      fn: null as ((envelope: unknown) => Promise<void> | void) | null,
    };
    const navigate = vi.fn();
    const store = createAgentControlStore({
      createThread: () =>
        new Promise((resolve) => {
          deferred.resolveThread = resolve as typeof deferred.resolveThread;
        }),
      updateThreadContext: async () => undefined,
      startRun: async () => ({ runId: "run-live-1" }),
      subscribeActivity: (_runId: string, onEvent: (envelope: unknown) => Promise<void> | void) => {
        streamListener.fn = onEvent;

        return () => undefined;
      },
      listMessages: async () => [],
      listActions: async () => [],
      listChangeSets: async () => [],
      listApprovals: async () => [],
    } as unknown as AgentControlClient);

    store.getState().registerNavigator(navigate);
    store.setState({
      capabilities: { enabled: true } as never,
      executionChoice: { runtimeConfigId: "local-pi-agent" },
      draft: "创建一个日报流水线",
    });

    const pendingSubmit = store.getState().submit();
    expect(store.getState().draft).toBe("");
    expect(store.getState().isRunning).toBe(true);
    expect(store.getState().messages).toHaveLength(1);
    expect(store.getState().messages[0]).toMatchObject({
      role: "user",
      content: "创建一个日报流水线",
    });

    deferred.resolveThread({ id: "thread-1", title: "创建一个日报流水线", status: "active" });
    await pendingSubmit;

    await streamListener.fn?.({
      runId: "run-live-1",
      sequence: 1,
      createdAt: new Date().toISOString(),
      event: {
        type: "thinking_delta",
        runtime: "pi-agent",
        timestamp: "",
        text: "先查一下现有模板",
      },
    });
    await streamListener.fn?.({
      runId: "run-live-1",
      sequence: 2,
      createdAt: new Date().toISOString(),
      event: {
        type: "tool_start",
        runtime: "pi-agent",
        timestamp: "",
        id: "tool-1",
        name: "ordine_create_resource",
        input: { type: "pipeline", name: "日报" },
      },
    });
    await streamListener.fn?.({
      runId: "run-live-1",
      sequence: 3,
      createdAt: new Date().toISOString(),
      event: {
        type: "tool_result",
        runtime: "pi-agent",
        timestamp: "",
        id: "tool-1",
        output: '{"ok":true}',
        isError: false,
      },
    });
    await streamListener.fn?.({
      runId: "run-live-1",
      sequence: 4,
      createdAt: new Date().toISOString(),
      event: {
        type: "navigation_requested",
        runtime: "pi-agent",
        timestamp: "",
        pathname: "/canvas?id=pipe-1",
      },
    });

    expect(store.getState().streamingThinking).toBe("先查一下现有模板");
    expect(store.getState().liveTools).toEqual([
      {
        id: "tool-1",
        name: "ordine_create_resource",
        status: "completed",
        input: { type: "pipeline", name: "日报" },
        output: '{"ok":true}',
      },
    ]);
    await streamListener.fn?.({
      runId: "run-live-1",
      sequence: 5,
      createdAt: new Date().toISOString(),
      event: { type: "text_delta", runtime: "pi-agent", timestamp: "", text: "已经建好啦" },
    });
    expect(store.getState().liveSegments.map((segment) => segment.kind)).toEqual([
      "thinking",
      "tool",
      "text",
    ]);
    expect(navigate).not.toHaveBeenCalled();
    expect(store.getState().suggestedNavigationPath).toBe("/canvas?id=pipe-1");
  });

  it("restores the last used runtime and model when switching to an existing session", async () => {
    const store = createAgentControlStore({
      listMessages: async () => [],
      listActions: async () => [],
      listChangeSets: async () => [],
      listApprovals: async () => [],
      getLatestRun: async () => ({
        id: "run-pi-1",
        runtimeConfigId: "local-pi-agent",
        model: "bifrost/glm-5.4",
        reasoningEffort: "high",
        speed: null,
        status: "completed",
        errorMessage: null,
      }),
    } as unknown as AgentControlClient);

    store.setState({
      capabilities: {
        enabled: true,
        toolContractVersion: 1,
        toolCount: 22,
        runtimes: [
          {
            runtimeConfigId: "local-claude-code",
            runtime: "claude-code",
            name: "Claude Code",
            supported: true,
            reason: "",
            controlModel: null,
            controlReasoningEffort: null,
          },
          {
            runtimeConfigId: "local-pi-agent",
            runtime: "pi-agent",
            name: "Pi Agent",
            supported: true,
            reason: "",
            controlModel: null,
            controlReasoningEffort: null,
          },
        ],
      },
      executionChoice: { runtimeConfigId: "local-claude-code", model: "default" },
    });

    await store.getState().selectThread("thread-pi");

    expect(store.getState().sessionExecutionChoice).toEqual({
      runtimeConfigId: "local-pi-agent",
      model: "bifrost/glm-5.4",
      reasoningEffort: "high",
    });
    expect(store.getState().executionChoice).toEqual({
      runtimeConfigId: "local-pi-agent",
      model: "bifrost/glm-5.4",
      reasoningEffort: "high",
    });
  });

  it("archives live thinking and tool segments by runId when a run completes and hydrates historical runs on thread load", async () => {
    const streamListener = {
      fn: null as ((envelope: unknown) => Promise<void> | void) | null,
    };
    const store = createAgentControlStore({
      createThread: async () => ({ id: "thread-archive", title: "测试复盘", status: "active" }),
      updateThreadContext: async () => undefined,
      startRun: async () => ({ runId: "run-archive-1" }),
      subscribeActivity: (_runId: string, onEvent: (envelope: unknown) => Promise<void> | void) => {
        streamListener.fn = onEvent;

        return () => undefined;
      },
      listMessages: async () => [
        {
          id: "msg-user-1",
          sessionId: "thread-archive",
          role: "user",
          kind: "text",
          content: "列出流水线",
          context: null,
          runId: null,
          createdAt: "2026-12-30T15:00:00.000Z",
        },
        {
          id: "msg-assistant-1",
          sessionId: "thread-archive",
          role: "assistant",
          kind: "text",
          content: "| ID | 名称 |\n|---|---|\n| p-1 | PPT 文案检查 |",
          context: null,
          runId: "run-archive-1",
          createdAt: "2026-12-30T15:00:05.000Z",
        },
      ],
      listActions: async () => [
        {
          id: "act-1",
          threadId: "thread-archive",
          runId: "run-archive-1",
          changeSetId: null,
          sequence: 1,
          toolName: "ordine.list_pipelines",
          risk: "read",
          status: "succeeded",
          target: null,
          redactedInput: { workspaceId: "default" },
          result: { count: 2 },
          forwardAction: null,
          inverseActions: null,
          idempotencyKey: null,
          createdAt: "2026-12-30T15:00:01.000Z",
          completedAt: "2026-12-30T15:00:02.000Z",
        },
      ],
      listRunEvents: async () => [
        {
          runId: "run-archive-1",
          sequence: 1,
          createdAt: "2026-12-30T15:00:01.000Z",
          event: {
            type: "thinking_delta",
            runtime: "pi-agent",
            timestamp: "",
            text: "先拉取工作区内的流水线列表",
          },
        },
        {
          runId: "run-archive-1",
          sequence: 2,
          createdAt: "2026-12-30T15:00:01.500Z",
          event: {
            type: "tool_start",
            runtime: "pi-agent",
            timestamp: "",
            id: "call-1",
            name: "ordine_list_pipelines",
            input: { workspaceId: "default" },
          },
        },
        {
          runId: "run-archive-1",
          sequence: 3,
          createdAt: "2026-12-30T15:00:02.000Z",
          event: {
            type: "tool_result",
            runtime: "pi-agent",
            timestamp: "",
            id: "call-1",
            output: '{"count":2}',
            isError: false,
          },
        },
        {
          runId: "run-archive-1",
          sequence: 4,
          createdAt: "2026-12-30T15:00:04.000Z",
          event: {
            type: "text_delta",
            runtime: "pi-agent",
            timestamp: "",
            text: "| ID | 名称 |\n|---|---|\n| p-1 | PPT 文案检查 |",
          },
        },
      ],
      listChangeSets: async () => [],
      listApprovals: async () => [],
      getLatestRun: async () => null,
    } as unknown as AgentControlClient);

    store.setState({
      capabilities: { enabled: true } as never,
      executionChoice: { runtimeConfigId: "local-pi-agent" },
      draft: "列出流水线",
    });

    await store.getState().submit();
    await streamListener.fn?.({
      runId: "run-archive-1",
      sequence: 1,
      createdAt: "2026-12-30T15:00:01.000Z",
      event: {
        type: "thinking_delta",
        runtime: "pi-agent",
        timestamp: "",
        text: "先拉取工作区内的流水线列表",
      },
    });
    await streamListener.fn?.({
      runId: "run-archive-1",
      sequence: 2,
      createdAt: "2026-12-30T15:00:01.500Z",
      event: {
        type: "tool_start",
        runtime: "pi-agent",
        timestamp: "",
        id: "call-1",
        name: "ordine_list_pipelines",
        input: { workspaceId: "default" },
      },
    });
    await streamListener.fn?.({
      runId: "run-archive-1",
      sequence: 3,
      createdAt: "2026-12-30T15:00:02.000Z",
      event: {
        type: "tool_result",
        runtime: "pi-agent",
        timestamp: "",
        id: "call-1",
        output: '{"count":2}',
        isError: false,
      },
    });
    await streamListener.fn?.({
      runId: "run-archive-1",
      sequence: 4,
      createdAt: "2026-12-30T15:00:05.000Z",
      event: {
        type: "terminal",
        runtime: "pi-agent",
        timestamp: "",
        status: "completed",
      },
    });

    expect(store.getState().liveSegments).toEqual([]);
    expect(store.getState().runSegmentsByRunId["run-archive-1"]).toMatchObject([
      { kind: "thinking", text: "先拉取工作区内的流水线列表", active: false },
      { kind: "tool", name: "ordine.list_pipelines", status: "completed", output: '{"count":2}' },
    ]);

    await store.getState().selectThread("thread-archive");
    await vi.waitFor(() => {
      expect(
        store.getState().runSegmentsByRunId["run-archive-1"]?.map((item) => item.kind),
      ).toEqual(["thinking", "tool", "text"]);
    });
  });
});
