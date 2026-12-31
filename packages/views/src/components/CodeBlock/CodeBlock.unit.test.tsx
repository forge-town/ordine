import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CodeBlock } from "./CodeBlock";
import { tokenizeCode } from "./tokenizeCode";

describe("CodeBlock", () => {
  it("tokenizes JavaScript keywords, strings, comments, numbers, and functions", () => {
    const lines = tokenizeCode(
      `// read input\nconst count = 42;\nconsole.log("hello");`,
      "javascript",
    );
    expect(lines).toHaveLength(3);
    expect(lines[0]).toEqual([{ kind: "comment", value: "// read input" }]);
    expect(lines[1]?.some((token) => token.kind === "keyword" && token.value === "const")).toBe(
      true,
    );
    expect(lines[1]?.some((token) => token.kind === "number" && token.value === "42")).toBe(true);
    expect(lines[2]?.some((token) => token.kind === "function" && token.value === "log")).toBe(
      true,
    );
    expect(lines[2]?.some((token) => token.kind === "string" && token.value === '"hello"')).toBe(
      true,
    );
  });

  it("renders line numbers, language badge, and toggles line wrapping", () => {
    render(
      <CodeBlock code={"const x = 1;\nconsole.log(x);"} language="javascript" title="script.mjs" />,
    );

    expect(screen.getByText("JAVASCRIPT")).toBeInTheDocument();
    expect(screen.getByText("2 行")).toBeInTheDocument();
    const wrapButton = screen.getByRole("button", { name: "自动换行" });
    expect(wrapButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(wrapButton);
    expect(screen.getByRole("button", { name: "取消自动换行" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
