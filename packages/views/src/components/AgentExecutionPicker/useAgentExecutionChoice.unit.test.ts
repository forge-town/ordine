import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentRuntimeCatalogEntry, Settings } from "@repo/schemas";
import { useAgentExecutionChoice } from "./useAgentExecutionChoice";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  catalog: [] as AgentRuntimeCatalogEntry[],
  settings: {} as Settings,
}));
vi.mock("@refinedev/core", () => ({
  useCustom: () => ({ result: { data: mocks.catalog }, query: { isLoading: false } }),
  useOne: () => ({ result: mocks.settings, query: { isLoading: false } }),
  useUpdate: () => ({ mutate: mocks.update, mutation: { isPending: false } }),
}));
const entry = (id: string): AgentRuntimeCatalogEntry => ({
  runtime: "codex",
  displayName: "Codex",
  runtimeConfigId: id,
  availability: "launchable",
  binaryName: "codex",
  path: "/codex",
  version: "1",
  authenticationStatus: "authenticated",
  authenticationMessage: null,
  diagnostics: [],
  models: [{ id: "model", displayName: "Model" }],
  modelsSource: "live",
  supportsCustomModel: true,
  compatibility: {
    runtime: "codex",
    displayName: "Codex",
    supportLevel: "supported",
    binaries: ["codex"],
    versionArgs: ["--version"],
    streamFormat: "jsonl",
    capabilities: {
      textStreaming: "delta",
      thinking: true,
      toolEvents: true,
      usage: true,
      cancellation: "signal",
      resume: "cli",
      pause: "none",
      mcpInjection: "config",
      imageInput: false,
    },
  },
});
beforeEach(() => {
  mocks.update.mockClear();
  mocks.catalog = [entry("runtime-1"), entry("runtime-2")];
  mocks.settings = {
    id: "default",
    defaultAgentRuntime: "codex",
    defaultAgentRuntimeConfigId: "runtime-1",
    defaultApiKey: "",
    defaultModel: "model",
    defaultOutputPath: "",
    agentRuntimePreferences: {
      "runtime-1": {
        model: "model",
        reasoningEffort: "high",
        speed: "priority",
        firstOutputTimeoutSeconds: 180,
      },
    },
  };
});

describe("useAgentExecutionChoice", () => {
  it("preserves the Agent session global preference behavior", () => {
    const { result } = renderHook(() => useAgentExecutionChoice());
    act(() =>
      result.current.persistChoice({ ...result.current.choice!, firstOutputTimeoutSeconds: 0 }),
    );
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(
      mocks.update.mock.calls[0]?.[0].values.agentRuntimePreferences["runtime-1"]
        .firstOutputTimeoutSeconds,
    ).toBe(0);
  });

  it("only offers verified runtimes in control mode without changing preferences", () => {
    const { result, rerender } = renderHook(
      (allowedRuntimeIds: string[]) => useAgentExecutionChoice({ allowedRuntimeIds }),
      { initialProps: ["runtime-2"] },
    );
    expect(result.current.catalog.map((runtime) => runtime.runtimeConfigId)).toEqual(["runtime-2"]);
    expect(result.current.choice?.runtimeConfigId).toBe("runtime-2");
    rerender([]);
    expect(result.current.choice).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
