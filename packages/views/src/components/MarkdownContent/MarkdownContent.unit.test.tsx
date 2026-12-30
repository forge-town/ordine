import { describe, expect, it } from "vitest";
import { render } from "../../test/test-wrapper";
import { MarkdownContent } from "./MarkdownContent";

describe("MarkdownContent", () => {
  it("renders headings, bold text, lists, code blocks, and GFM tables", () => {
    const sample = [
      "## 创意结论",
      "",
      "**核心发现**：四条竞品样本均采用四段式结构。",
      "",
      "- 第一条要点",
      "- 第二条要点",
      "",
      "| 编号 | 类型 |",
      "| --- | --- |",
      "| A | 痛点钩子 |",
      "",
      "```json",
      '{"ok": true}',
      "```",
    ].join("\n");

    const { container } = render(<MarkdownContent content={sample} />);

    expect(container.querySelector("h2")?.textContent).toBe("创意结论");
    expect(container.querySelector("strong")?.textContent).toBe("核心发现");
    expect(container.querySelectorAll("ul > li")).toHaveLength(2);
    expect(container.querySelector("table")).toBeInTheDocument();
    expect(container.querySelector("th")?.textContent).toBe("编号");
    expect(container.querySelector("td")?.textContent).toBe("A");
    expect(container.querySelector("pre code")?.textContent).toContain('"ok": true');
  });
});
