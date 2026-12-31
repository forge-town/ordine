import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgentLiveTurnBubble } from "./AgentLiveTurnBubble";

describe("AgentLiveTurnBubble", () => {
  it("renders GFM markdown tables with react-markdown + remark-gfm and keeps completed tool calls collapsible", () => {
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
            kind: "tool",
            id: "call-1",
            name: "ordine_list_pipelines",
            status: "completed",
            input: { workspaceId: "default" },
            output: '{"count":2}',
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
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("pipeline-ppt-copy-check")).toBeInTheDocument();
    expect(screen.getByText("PPT 文案检查")).toBeInTheDocument();

    // Completed thinking and tool calls remain collapsed by default for post-mortem review
    expect(screen.queryByText("先检查默认工作区中的流水线")).not.toBeInTheDocument();
    expect(screen.queryByText("Output")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /思考过程/u }));
    expect(screen.getByText("先检查默认工作区中的流水线")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /ordine\.list_pipelines/u }));
    expect(screen.getByText("Input")).toBeInTheDocument();
    expect(screen.getByText("Output")).toBeInTheDocument();
  });
});
