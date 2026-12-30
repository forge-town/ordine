import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import type { AgentRuntimeCatalogEntry } from "@repo/schemas";
import { render } from "../../test/test-wrapper";
import { LocalAgentCard } from "./LocalAgentCard";

const catalogEntry = (
  overrides: Partial<AgentRuntimeCatalogEntry> = {},
): AgentRuntimeCatalogEntry => ({
  runtime: "codex",
  displayName: "Codex Local",
  runtimeConfigId: "local-codex",
  availability: "launchable",
  binaryName: "codex",
  path: "C:\\tools\\codex.exe",
  version: "codex-cli 1.2.3",
  authenticationStatus: "authenticated",
  authenticationMessage: null,
  diagnostics: [],
  models: [{ id: "gpt-5.6", displayName: "GPT-5.6" }],
  modelsSource: "live",
  supportsCustomModel: true,
  compatibility: {
    runtime: "codex",
    displayName: "Codex",
    supportLevel: "supported",
    binaries: ["codex"],
    versionArgs: ["--version"],
    streamFormat: "codex-jsonl",
    capabilities: {
      textStreaming: "message",
      thinking: true,
      toolEvents: true,
      usage: true,
      cancellation: "signal",
      resume: "cli",
      pause: "none",
      mcpInjection: "config",
      imageInput: true,
    },
  },
  ...overrides,
});

describe("LocalAgentCard", () => {
  it("separates detection, launchability, auth, and model evidence", () => {
    render(<LocalAgentCard entry={catalogEntry()} />);

    expect(screen.getByText("Codex Local")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Codex" })).toBeInTheDocument();
    expect(screen.queryByText("Cx")).not.toBeInTheDocument();
    expect(screen.getByText("Launchable")).toBeInTheDocument();
    expect(screen.getByText("authenticated · models live")).toBeInTheDocument();
    expect(screen.getByText("C:\\tools\\codex.exe")).toBeInTheDocument();
    expect(screen.getByText("GPT-5.6")).toBeInTheDocument();
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
  });

  it("starts a real connection test only for a supported configured runtime", () => {
    const handleConnectionTest = vi.fn();
    render(<LocalAgentCard entry={catalogEntry()} onConnectionTest={handleConnectionTest} />);

    screen.getByRole("button", { name: "Connection test" }).click();
    expect(handleConnectionTest).toHaveBeenCalledWith("local-codex");
    expect(screen.getByRole("button", { name: /Configure/ })).toHaveAttribute(
      "href",
      "/runtimes/local-codex",
    );
  });

  it("shows experimental entries without presenting them as formal execution choices", () => {
    const handleConnectionTest = vi.fn();
    render(
      <LocalAgentCard
        entry={catalogEntry({
          runtime: "pi-agent",
          displayName: "Pi Agent",
          runtimeConfigId: null,
          availability: "detected",
          compatibility: {
            ...catalogEntry().compatibility,
            runtime: "pi-agent",
            supportLevel: "experimental",
          },
        })}
        onConnectionTest={handleConnectionTest}
      />,
    );

    expect(screen.getByRole("img", { name: "Pi Agent" })).toBeInTheDocument();
    expect(screen.getByText("experimental")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Connection test" })).not.toBeInTheDocument();
  });

  it("keeps capability tags and models on single non-wrapping rows with overflow counts", () => {
    render(
      <LocalAgentCard
        entry={catalogEntry({
          models: [
            { id: "gpt-5.6", displayName: "GPT-5.6" },
            { id: "gpt-5.4", displayName: "GPT-5.4" },
            { id: "gpt-5.3", displayName: "GPT-5.3" },
            { id: "gpt-5.2", displayName: "GPT-5.2" },
          ],
        })}
      />,
    );

    const card = screen.getByTestId("runtime-card-codex");
    const tagsRow = screen.getByTestId("runtime-card-tags-codex");
    const modelsRow = screen.getByTestId("runtime-card-models-codex");

    expect(card).toHaveClass("h-[212px]");
    expect(tagsRow).toHaveClass("flex-nowrap", "whitespace-nowrap");
    expect(tagsRow).toHaveTextContent("+3");
    expect(modelsRow).toHaveClass("flex-nowrap");
    expect(modelsRow).toHaveTextContent("GPT-5.6");
    expect(modelsRow).toHaveTextContent("GPT-5.4");
    expect(modelsRow).toHaveTextContent("+2");
  });
});
