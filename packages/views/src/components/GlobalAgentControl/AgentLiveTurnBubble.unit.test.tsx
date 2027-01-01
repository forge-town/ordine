import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgentLiveTurnBubble } from "./AgentLiveTurnBubble";

describe("AgentLiveTurnBubble", () => {
  it("collapses all process steps before the final reply on completed turns and expands them in one click", () => {
    render(
      <AgentLiveTurnBubble
        isRunning={false}
        isThinking={false}
        livePhase={null}
        liveSegments={[
          {
            kind: "thinking",
            id: "thinking-0",
            text: "先检查默认工作区中的流水线",
            active: false,
          },
          {
            kind: "text",
            id: "text-1",
            text: "先列出工作区中的流水线再对比版本：",
          },
          {
            kind: "tool",
            id: "call-1",
            name: "ordine_list_pipelines",
            status: "completed",
            input: { workspaceId: "default" },
            output: '{"count":2}',
          },
          {
            kind: "tool",
            id: "call-2",
            name: "ordine_describe_resource",
            status: "failed",
            input: { id: "pipeline-ppt-copy-check" },
            output: "Not found",
          },
          {
            kind: "text",
            id: "text-2",
            text: [
              "| ID | 名称 | 版本 |",
              "|---|---|---|",
              "| pipeline-ppt-copy-check | PPT 文案检查 | v2，5 节点 |",
            ].join("\n"),
          },
        ]}
        testId="agent-assistant-turn"
      />,
    );

    expect(screen.getByTestId("agent-assistant-turn")).toBeInTheDocument();
    // Final reply stays visible even when the execution process is collapsed
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("pipeline-ppt-copy-check")).toBeInTheDocument();
    expect(screen.getByText("PPT 文案检查")).toBeInTheDocument();

    // All steps before the final reply are collapsed into a single summary toggle by default
    const processToggle = screen.getByTestId("agent-turn-process-toggle");
    expect(processToggle).toHaveAttribute("aria-expanded", "false");
    expect(processToggle).toHaveTextContent("执行过程 · 2 次工具（1 失败） · 1 次思考");
    expect(screen.queryByTestId("agent-turn-process-body")).not.toBeInTheDocument();
    expect(screen.queryByText("先列出工作区中的流水线再对比版本：")).not.toBeInTheDocument();

    // Expand all process steps in one click
    fireEvent.click(processToggle);
    expect(processToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("先列出工作区中的流水线再对比版本：")).toBeInTheDocument();

    // Individual thinking & tool details remain collapsible inside the process log
    expect(screen.queryByText("先检查默认工作区中的流水线")).not.toBeInTheDocument();
    expect(screen.queryByText("Output")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /思考过程/u }));
    expect(screen.getByText("先检查默认工作区中的流水线")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /ordine\.list_pipelines/u }));
    expect(screen.getByText("Input")).toBeInTheDocument();
    expect(screen.getByText("Output")).toBeInTheDocument();

    // Bottom collapse button collapses the entire process log back in one click
    fireEvent.click(screen.getByTestId("agent-turn-process-collapse-bottom"));
    expect(processToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("agent-turn-process-body")).not.toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("keeps live execution steps expanded while running and allows collapsing them in one click", () => {
    render(
      <AgentLiveTurnBubble
        isRunning
        isThinking={false}
        livePhase="streaming"
        liveSegments={[
          {
            kind: "tool",
            id: "call-1",
            name: "ordine_describe_resource",
            status: "completed",
            input: { id: "pipe-1" },
          },
          {
            kind: "text",
            id: "text-1",
            text: "正在整理最终结论…",
          },
        ]}
      />,
    );

    const processToggle = screen.getByTestId("agent-turn-process-toggle");
    expect(processToggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("agent-live-tool")).toBeInTheDocument();
    expect(screen.getByText("正在整理最终结论…")).toBeInTheDocument();

    fireEvent.click(processToggle);
    expect(processToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("agent-live-tool")).not.toBeInTheDocument();
    expect(screen.getByText("正在整理最终结论…")).toBeInTheDocument();
  });
});
