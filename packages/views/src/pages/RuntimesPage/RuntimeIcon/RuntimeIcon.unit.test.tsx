import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RuntimeIcon } from "./RuntimeIcon";

const EXPECTED_LABELS: ReadonlyArray<readonly [string, string]> = [
  ["claude-code", "Claude"],
  ["codex", "Codex"],
  ["hermes", "Hermes Agent"],
  ["mastra", "Mastra"],
  ["openclaw", "OpenClaw"],
  ["pi-agent", "Pi Agent"],
  ["opencode", "OpenCode"],
  ["kimi-code", "Kimi"],
  ["deepseek-harness", "DeepSeek"],
  ["mistral-vibe", "Mistral AI"],
  ["deepseek-reasonix", "DeepSeek"],
  ["kiro", "Kiro"],
  ["trae", "TRAE"],
];

describe("RuntimeIcon", () => {
  it.each(EXPECTED_LABELS)("renders official brand icon for %s (%s)", (runtime, expectedLabel) => {
    render(<RuntimeIcon type={runtime} />);

    expect(screen.getByRole("img", { name: expectedLabel })).toBeInTheDocument();
  });

  it("falls back cleanly for unknown runtime identifiers", () => {
    const { container } = render(<RuntimeIcon type="custom-runtime" />);

    expect(container.querySelector("svg")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
