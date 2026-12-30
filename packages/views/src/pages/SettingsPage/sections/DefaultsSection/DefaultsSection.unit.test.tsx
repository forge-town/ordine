import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DefaultsSection } from "./DefaultsSection";

const { updateSettings } = vi.hoisted(() => ({
  updateSettings: vi.fn(),
}));

const MOCK_SETTINGS = {
  defaultAgentRuntime: "codex",
  defaultApiKey: "sk-secret",
  defaultModel: "legacy-model",
  defaultOutputPath: "/tmp/out",
};

const MOCK_RUNTIMES = [
  { id: "local-codex", name: "Codex", type: "codex" },
  { id: "local-claude-code", name: "Claude Code", type: "claude-code" },
];

vi.mock("@refinedev/core", () => ({
  useOne: () => ({
    result: MOCK_SETTINGS,
  }),
  useList: () => ({
    result: {
      data: MOCK_RUNTIMES,
      total: MOCK_RUNTIMES.length,
    },
  }),
  useUpdate: () => ({ mutate: updateSettings }),
}));

describe("DefaultsSection", () => {
  beforeEach(() => {
    updateSettings.mockReset();
  });

  it("omits default model, renders runtime brand icon, and places save in the top-right header", () => {
    render(<DefaultsSection />);

    expect(screen.queryByTestId("settings-default-model")).not.toBeInTheDocument();
    expect(screen.getByText("默认运行时")).toBeInTheDocument();

    const trigger = screen.getByTestId("settings-default-runtime");
    expect(trigger).toHaveTextContent("Codex");
    expect(trigger.querySelector("svg")).not.toBeNull();

    fireEvent.click(screen.getByTestId("settings-defaults-save"));
    expect(updateSettings).toHaveBeenCalledWith(
      {
        errorNotification: false,
        id: "default",
        resource: "settings",
        successNotification: false,
        values: {
          defaultAgentRuntime: "codex",
          defaultApiKey: "sk-secret",
          defaultOutputPath: "/tmp/out",
        },
      },
      { onError: expect.any(Function), onSuccess: expect.any(Function) },
    );
  });
});
