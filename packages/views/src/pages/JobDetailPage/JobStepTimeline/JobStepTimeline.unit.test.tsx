import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { render } from "../../../test/test-wrapper";
import type { JobStepEntry } from "../jobDetailUtils";
import { JobStepTimeline } from "./JobStepTimeline";

const makeStep = (overrides: Partial<JobStepEntry>): JobStepEntry => ({
  nodeId: "step-1",
  label: "竞品批量拆解",
  nodeType: "operation",
  state: "succeeded",
  startedAt: null,
  finishedAt: null,
  durationMs: null,
  replyText: "## 创意结论\n\n**核心结论**：四条样本均采用四段式结构。",
  errorMessage: null,
  events: [],
  ...overrides,
});

describe("JobStepTimeline", () => {
  it("renders step replyText as Markdown by default and supports toggling to raw view", () => {
    const { container } = render(<JobStepTimeline steps={[makeStep({})]} />);

    expect(container.querySelector('[data-slot="markdown-content"] h2')?.textContent).toBe(
      "创意结论",
    );
    expect(container.querySelector('[data-slot="markdown-content"] strong')?.textContent).toBe(
      "核心结论",
    );

    fireEvent.click(screen.getByRole("button", { name: "原文" }));
    expect(container.querySelector("pre")?.textContent).toContain("## 创意结论");
  });

  it("renders HTML output in a sandboxed preview frame by default and toggles to source view", () => {
    const { container } = render(
      <JobStepTimeline
        steps={[
          makeStep({
            nodeId: "step-html",
            label: "单文件 HTML 交付",
            replyText: "<!DOCTYPE html><html><body><h1>Brief</h1></body></html>",
          }),
        ]}
      />,
    );

    const iframe = container.querySelector('iframe[data-slot="html-preview-frame"]');
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
    expect(iframe?.getAttribute("srcdoc")).toContain("<h1>Brief</h1>");

    fireEvent.click(screen.getByRole("button", { name: "源码" }));
    expect(container.querySelector("pre")?.textContent).toContain("<!DOCTYPE html>");
  });

  it("extracts and renders HTML when preceded by an agent preamble message", () => {
    const { container } = render(
      <JobStepTimeline
        steps={[
          makeStep({
            nodeId: "step-preamble-html",
            label: "竞品到 Brief 双门编排",
            replyText:
              '我会使用「竞品到 Brief 双门编排」技能，然后直接输出完整 HTML。\n\n<!DOCTYPE html>\n<html lang="zh-CN"><head><title>Brief</title></head><body><h1>施华蔻 1按染</h1></body></html>',
          }),
        ]}
      />,
    );

    const iframe = container.querySelector('iframe[data-slot="html-preview-frame"]');
    expect(iframe).toBeInTheDocument();
    expect(iframe?.getAttribute("srcdoc")).toMatch(/^<!DOCTYPE html>/u);
    expect(iframe?.getAttribute("srcdoc")).toContain("施华蔻 1按染");
    expect(screen.getByText(/我会使用「竞品到 Brief 双门编排」技能/)).toBeInTheDocument();
  });

  it("triggers step-level retry on failed steps and labels reused steps", () => {
    const handleRetryStep = vi.fn();
    render(
      <JobStepTimeline
        canRetryStep
        steps={[
          makeStep({
            nodeId: "step-1",
            label: "竞品批量拆解",
            state: "succeeded",
            reused: true,
          }),
          makeStep({
            nodeId: "step-3",
            label: "单文件 HTML 交付",
            state: "failed",
            replyText: "",
            errorMessage: "INVALID_INPUT",
          }),
        ]}
        onRetryStep={handleRetryStep}
      />,
    );

    expect(screen.getAllByText("已复用").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByTestId("job-step-retry-step-3"));
    expect(handleRetryStep).toHaveBeenCalledWith("step-3", "单文件 HTML 交付");
  });
});
