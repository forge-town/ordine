import { describe, expect, it } from "vitest";
import type { LiveTurnSegment } from "../../components/GlobalAgentControl/agentControlStore";
import { extractAgentActions } from "./orderActionExtractor";

describe("orderActionExtractor", () => {
  it("extracts only tool execution actions with concise targets and omits thinking/prose", () => {
    const segments: LiveTurnSegment[] = [
      { kind: "thinking", id: "t-1", text: "Let me plan...", active: false },
      { kind: "text", id: "txt-1", text: "我来创建页面" },
      {
        kind: "tool",
        id: "call-1",
        name: "write",
        status: "completed",
        input: { path: "/Users/amin/Desktop/hello-world.html", content: "<!doctype html>" },
        output: "Wrote 17057 bytes",
      },
      {
        kind: "tool",
        id: "call-2",
        name: "bash",
        status: "completed",
        input: {
          command: "# check syntax\nnode --check /Users/amin/Desktop/hello-world.html\necho ok",
        },
        output: "ok",
      },
      {
        kind: "tool",
        id: "call-3",
        name: "read",
        status: "completed",
        input: { path: "/Users/amin/Desktop/hello-world.html", offset: 1, limit: 80 },
      },
      {
        kind: "tool",
        id: "call-4",
        name: "mcp__ordine_control__ordine_list_jobs",
        status: "failed",
        input: { workspaceId: "default" },
        output: "timeout",
      },
      { kind: "text", id: "txt-2", text: "## 最终总结" },
    ];

    const actions = extractAgentActions(segments);
    expect(actions).toHaveLength(4);

    expect(actions[0]).toMatchObject({
      index: 1,
      category: "file",
      verbLabel: "写入",
      target: "~/Desktop/hello-world.html",
      status: "completed",
    });

    expect(actions[1]).toMatchObject({
      index: 2,
      category: "command",
      verbLabel: "命令",
      target: "node --check ~/Desktop/hello-world.html (+1 行)",
      status: "completed",
    });

    expect(actions[2]).toMatchObject({
      index: 3,
      category: "read",
      verbLabel: "读取",
      target: "~/Desktop/hello-world.html:1-81",
      status: "completed",
    });

    expect(actions[3]).toMatchObject({
      index: 4,
      category: "tool",
      verbLabel: "ordine.list_jobs",
      target: "workspaceId=default",
      status: "failed",
    });
  });
});
