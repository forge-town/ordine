import type * as RefineCore from "@refinedev/core";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import type { AgentRuntimeCatalogEntry } from "@repo/schemas";
import { render } from "../../../test/test-wrapper";
import { RuntimesPageStoreProvider } from "../_store";
import { RuntimesPageContent } from "./RuntimesPageContent";

const makeEntry = (
  overrides: Partial<AgentRuntimeCatalogEntry> = {},
): AgentRuntimeCatalogEntry => ({
  runtime: "codex",
  displayName: "Codex CLI",
  runtimeConfigId: "local-codex",
  availability: "launchable",
  binaryName: "codex",
  path: "/usr/local/bin/codex",
  version: "0.149.0",
  authenticationStatus: "authenticated",
  authenticationMessage: null,
  diagnostics: [],
  models: [{ id: "gpt-5.6", displayName: "GPT-5.6" }],
  modelsSource: "live",
  supportsCustomModel: true,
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
      pause: "none",
      mcpInjection: "config",
      imageInput: false,
    },
  },
  ...overrides,
});

const mockCatalog: AgentRuntimeCatalogEntry[] = [
  makeEntry({
    runtime: "claude-code",
    displayName: "Claude Code",
    runtimeConfigId: "local-claude-code",
    availability: "launchable",
  }),
  makeEntry({
    runtime: "codex",
    displayName: "Codex CLI",
    runtimeConfigId: "local-codex",
    availability: "detected",
  }),
  makeEntry({
    runtime: "kiro",
    displayName: "Kiro CLI",
    runtimeConfigId: null,
    availability: "unavailable",
    path: null,
    version: null,
    models: [],
    modelsSource: "none",
    compatibility: {
      ...makeEntry().compatibility,
      runtime: "kiro",
      displayName: "Kiro CLI",
      supportLevel: "experimental",
    },
  }),
];

vi.mock("@refinedev/core", async (importOriginal) => {
  const actual = await importOriginal<typeof RefineCore>();

  return {
    ...actual,
    useCustom: () => ({
      result: { data: mockCatalog },
      query: { isLoading: false, isError: false, refetch: vi.fn() },
    }),
    useCustomMutation: () => ({ mutateAsync: vi.fn() }),
  };
});

describe("RuntimesPageContent", () => {
  it("groups detected local runtimes at the top, hides the verbose banner, and collapses undetected ones by default", () => {
    render(
      <RuntimesPageStoreProvider>
        <RuntimesPageContent />
      </RuntimesPageStoreProvider>,
    );

    expect(screen.queryByText(/daemon connection|常驻连接/i)).not.toBeInTheDocument();
    expect(screen.getByText("Claude Code")).toBeInTheDocument();
    expect(screen.getByText("Codex CLI")).toBeInTheDocument();
    expect(screen.queryByText("Kiro CLI")).not.toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: /Not detected/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Kiro CLI")).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Kiro CLI")).not.toBeInTheDocument();
  });
});
