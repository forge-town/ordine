import { Hono } from "hono";
import { ok } from "neverthrow";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.ORDINE_AGENT_API_TOKEN = "test-agent-api-token-that-is-long-enough";
  process.env.ORDINE_AGENT_CONTROL_ENABLED = "true";
});

const mocks = vi.hoisted(() => ({
  runtimes: { getAll: vi.fn() },
  runs: {
    getById: vi.fn(),
    getLatestByOwner: vi.fn(),
    start: vi.fn(),
    wait: vi.fn(),
  },
  threads: {
    addMessage: vi.fn(),
    getById: vi.fn(),
    updateContext: vi.fn(),
  },
  control: {
    getCanvasRunCompletion: vi.fn(),
    rollbackDraftsForRun: vi.fn(),
  },
  capabilities: {
    mint: vi.fn(),
    revokeRun: vi.fn(),
  },
}));

vi.mock("../../src/services.js", () => ({
  agentControlService: mocks.control,
  agentRunCapabilityStore: mocks.capabilities,
  agentRuntimesService: mocks.runtimes,
  agentRunsService: mocks.runs,
  agentThreadsService: mocks.threads,
}));

import { agentThreadsRoutes } from "../../src/routes/agentThreads";

const makeApp = () => {
  const app = new Hono();
  app.route("/agent-threads", agentThreadsRoutes);

  return app;
};

const authorizedHeaders = {
  Authorization: "Bearer test-agent-api-token-that-is-long-enough",
};

describe("agentThreadsRoutes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.capabilities.mint.mockReturnValue({ token: "cap-token" });
    mocks.runs.getLatestByOwner.mockResolvedValue(null);
    mocks.runs.wait.mockResolvedValue({ id: "run-1", status: "completed", resultText: "ok" });
    mocks.control.getCanvasRunCompletion.mockResolvedValue({
      hasCanvasMutations: false,
      complete: true,
    });
    mocks.threads.addMessage.mockResolvedValue(ok({ id: "msg-1" }));
    mocks.threads.updateContext.mockResolvedValue(ok({ id: "thread-1" }));
  });

  it("advertises both Claude Code and Codex as supported in Agent Control capabilities", async () => {
    mocks.runtimes.getAll.mockResolvedValue([
      { id: "rt-claude", name: "Claude Code", type: "claude-code" },
      { id: "rt-codex", name: "Codex", type: "codex" },
      { id: "rt-opencode", name: "OpenCode", type: "opencode" },
    ]);

    const response = await makeApp().request("/agent-threads/capabilities", {
      headers: authorizedHeaders,
    });
    const body = (await response.json()) as {
      enabled: boolean;
      runtimes: Array<{
        runtimeConfigId: string;
        runtime: string;
        supported: boolean;
        controlModel: string | null;
        controlReasoningEffort: string | null;
      }>;
    };

    expect(response.status).toBe(200);
    expect(body.enabled).toBe(true);
    expect(body.runtimes).toEqual([
      expect.objectContaining({
        runtimeConfigId: "rt-claude",
        runtime: "claude-code",
        supported: true,
        controlModel: null,
        controlReasoningEffort: null,
      }),
      expect.objectContaining({
        runtimeConfigId: "rt-codex",
        runtime: "codex",
        supported: true,
        controlModel: "gpt-5.6-luna",
        controlReasoningEffort: "xhigh",
      }),
      expect.objectContaining({
        runtimeConfigId: "rt-opencode",
        runtime: "opencode",
        supported: false,
      }),
    ]);
  });

  it("starts a Claude Code control run without forcing Codex default model or reasoning effort", async () => {
    mocks.runtimes.getAll.mockResolvedValue([
      { id: "rt-claude", name: "Claude Code", type: "claude-code" },
    ]);
    mocks.threads.getById.mockResolvedValue(ok({ id: "thread-1", activeContext: null }));
    mocks.runs.start.mockResolvedValue({ runId: "run-1" });

    const response = await makeApp().request("/agent-threads/thread-1/runs", {
      method: "POST",
      headers: { ...authorizedHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Hello Claude", runtimeId: "rt-claude" }),
    });

    expect(response.status).toBe(202);
    expect(mocks.runs.start).toHaveBeenCalledWith(
      expect.objectContaining({
        runtimeConfigId: "rt-claude",
        model: undefined,
        reasoningEffort: undefined,
        controlMode: true,
      }),
      expect.any(Function),
    );
  });
});
