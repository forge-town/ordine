import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAgentsPageStore, AgentsPageStoreContext } from "../_store";
import { AgentFormDialog } from "./AgentFormDialog";

const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockCatalog = vi.hoisted(() => ({
  data: [
    {
      runtime: "codex",
      displayName: "Codex CLI",
      binaryName: "codex",
      availability: "launchable",
      runtimeConfigId: "local-codex",
      path: "/opt/homebrew/bin/codex",
      version: "0.149.0",
      models: [],
      modelsSource: "live",
      authenticationStatus: "authenticated",
      authenticationMessage: null,
      supportsCustomModel: true,
      diagnostics: [],
      compatibility: {
        runtime: "codex",
        displayName: "Codex CLI",
        supportLevel: "supported",
        binaries: ["codex"],
        versionArgs: ["--version"],
        streamFormat: "json-event-stream",
        capabilities: {
          textStreaming: "message",
          thinking: true,
          toolEvents: true,
          usage: true,
          cancellation: "signal",
          resume: "session",
          mcpInjection: "config",
          imageInput: false,
        },
      },
    },
    {
      runtime: "pi-agent",
      displayName: "Pi Agent",
      binaryName: "pi",
      availability: "detected",
      runtimeConfigId: "local-pi-agent",
      path: "/opt/homebrew/bin/pi",
      version: "0.60.0",
      models: [],
      modelsSource: "live",
      authenticationStatus: "unknown",
      authenticationMessage: null,
      supportsCustomModel: false,
      diagnostics: [],
      compatibility: {
        runtime: "pi-agent",
        displayName: "Pi Agent",
        supportLevel: "experimental",
        binaries: ["pi"],
        versionArgs: ["--version"],
        streamFormat: "pi-rpc",
        capabilities: {
          textStreaming: "delta",
          thinking: true,
          toolEvents: true,
          usage: true,
          cancellation: "protocol",
          resume: "session",
          mcpInjection: "none",
          imageInput: true,
        },
      },
    },
  ],
}));

vi.mock("@refinedev/core", () => ({
  useCreate: () => ({ mutateAsync: mockCreate }),
  useUpdate: () => ({ mutateAsync: mockUpdate }),
  useCustom: () => ({ result: { data: mockCatalog.data } }),
}));

describe("AgentFormDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreate.mockResolvedValue({ data: {} });
  });

  it("shows only detected runtimes on the active workspace, omits unavailable/Mastra/defaultModel, and submits cleanly", async () => {
    const store = createAgentsPageStore();
    store.getState().handleAddAgentButtonClick();

    render(
      <AgentsPageStoreContext.Provider value={store}>
        <AgentFormDialog />
      </AgentsPageStoreContext.Provider>,
    );

    expect(screen.getByTestId("agent-runtime-option-codex")).toBeInTheDocument();
    expect(screen.getByTestId("agent-runtime-option-pi-agent")).toBeInTheDocument();
    expect(screen.queryByTestId("agent-runtime-option-kimi-code")).not.toBeInTheDocument();
    expect(screen.queryByTestId("agent-runtime-option-claude-code")).not.toBeInTheDocument();
    expect(screen.queryByTestId("agent-runtime-option-mastra")).not.toBeInTheDocument();
    expect(screen.queryByText("默认模型")).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("输入智能体名称"), {
      target: { value: "需求审查员" },
    });
    fireEvent.click(screen.getByTestId("agent-runtime-option-codex"));
    fireEvent.click(screen.getByRole("button", { name: "创建" }));

    await waitFor(() => {
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          values: expect.objectContaining({
            name: "需求审查员",
            defaultRuntime: "codex",
            defaultModel: null,
          }),
        }),
      );
    });
  });
});
