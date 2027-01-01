import type * as PlatformModule from "../../platform";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Order } from "@repo/schemas";
import { render } from "../../test/test-wrapper";
import { OrderPlannerThinkingBlock } from "./OrderPlannerThinkingBlock";

const { mockRequest } = vi.hoisted(() => ({
  mockRequest: vi.fn(),
}));

vi.mock("../../platform", async (importOriginal) => {
  const actual = await importOriginal<typeof PlatformModule>();

  return {
    ...actual,
    useOptionalPlatform: () => ({
      apiBaseUrl: "http://127.0.0.1:19433/api",
      request: mockRequest,
    }),
    usePlatform: () => ({
      apiBaseUrl: "http://127.0.0.1:19433/api",
      request: mockRequest,
    }),
  };
});

const buildOrder = (overrides: Partial<Order> = {}): Order => ({
  id: "order-1",
  workspaceId: "default",
  title: "全项目代码审查",
  goal: "检查 ordine 代码问题并输出报告",
  constraints: "",
  plannerChoice: null,
  resolvedPlannerChoice: {
    runtimeConfigId: "local-codex",
    runtimeType: "codex",
    runtimeName: "Codex CLI",
  },
  planningRunId: "run-plan-1",
  planRationale: null,
  status: "running",
  planRevision: 1,
  replanCount: 0,
  maxReplans: 3,
  activeStepId: "rev1-step-1",
  waitingPrompt: null,
  userReplies: [],
  summary: null,
  deliverables: [],
  steps: [],
  errorMessage: null,
  triggeredBy: null,
  createdAt: "2026-12-31T10:00:00.000Z",
  startedAt: "2026-12-31T10:00:01.000Z",
  finishedAt: null,
  updatedAt: "2026-12-31T10:01:00.000Z",
  ...overrides,
});

describe("OrderPlannerThinkingBlock", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequest.mockResolvedValue(
      new Response(
        JSON.stringify({
          events: [
            {
              runId: "run-plan-1",
              sequence: 1,
              createdAt: "2026-12-31T10:00:02.000Z",
              event: {
                runtime: "codex",
                timestamp: "2026-12-31T10:00:02.000Z",
                type: "thinking_delta",
                text: "**拆解代码审查策略**\n先定位源码目录，再并行审查架构与前端体验。",
              },
            },
            {
              runId: "run-plan-1",
              sequence: 2,
              createdAt: "2026-12-31T10:00:03.000Z",
              event: {
                runtime: "codex",
                timestamp: "2026-12-31T10:00:03.000Z",
                type: "tool_start",
                id: "tool-1",
                name: "read_file",
                input: { path: "package.json" },
              },
            },
            {
              runId: "run-plan-1",
              sequence: 3,
              createdAt: "2026-12-31T10:00:04.000Z",
              event: {
                runtime: "codex",
                timestamp: "2026-12-31T10:00:04.000Z",
                type: "tool_result",
                id: "tool-1",
                output: '{ "name": "ordine" }',
                isError: false,
              },
            },
            {
              runId: "run-plan-1",
              sequence: 4,
              createdAt: "2026-12-31T10:00:05.000Z",
              event: {
                runtime: "codex",
                timestamp: "2026-12-31T10:00:05.000Z",
                type: "text_delta",
                text: '{"action":"plan","steps":[]}',
              },
            },
          ],
          terminal: true,
        }),
        { status: 200 },
      ),
    );
  });

  it("renders collapsed pre-dispatch thinking preview when running and expands thinking/tools without raw JSON plan text", async () => {
    const user = userEvent.setup();
    render(<OrderPlannerThinkingBlock order={buildOrder({ status: "running" })} />);

    await waitFor(() => {
      expect(screen.getByTestId("order-planner-thinking")).toBeInTheDocument();
    });

    expect(screen.getByTestId("order-planner-thinking")).toHaveAttribute("data-state", "closed");
    const toggle = screen.getByTestId("order-planner-thinking-toggle");
    expect(within(toggle).getByText("分派前思考")).toBeInTheDocument();
    expect(within(toggle).getByText(/拆解代码审查策略/)).toBeInTheDocument();
    expect(within(toggle).getByText(/1 段思考 · 1 次探查/)).toBeInTheDocument();
    expect(screen.getByTestId("order-planner-thinking-collapse")).toHaveClass(
      "grid-rows-[0fr]",
      "opacity-0",
    );

    await user.click(toggle);
    expect(screen.getByTestId("order-planner-thinking")).toHaveAttribute("data-state", "open");
    expect(screen.getByTestId("order-planner-thinking-collapse")).toHaveClass(
      "grid-rows-[1fr]",
      "opacity-100",
    );
    expect(screen.getByTestId("order-planner-thinking-body")).toBeInTheDocument();
    expect(screen.getByText(/先定位源码目录/)).toBeInTheDocument();
    expect(screen.getByTestId("order-planner-tool-segment")).toBeInTheDocument();
    expect(screen.queryByText(/"action":"plan"/)).not.toBeInTheDocument();
  });

  it("renders structured planRationale and falls back to coordinator dispatch directives when runtime emits no raw thinking", async () => {
    const user = userEvent.setup();
    mockRequest.mockResolvedValue(
      new Response(
        JSON.stringify({
          events: [
            {
              runId: "run-plan-1",
              sequence: 1,
              createdAt: "2026-12-31T10:00:00.000Z",
              event: {
                runtime: "codex",
                timestamp: "2026-12-31T10:00:00.000Z",
                type: "status",
                phase: "thinking",
                message: "Codex turn started",
              },
            },
            {
              runId: "run-plan-1",
              sequence: 2,
              createdAt: "2026-12-31T10:00:32.000Z",
              event: {
                runtime: "codex",
                timestamp: "2026-12-31T10:00:32.000Z",
                type: "message",
                text: '{"action":"plan","steps":[]}',
              },
            },
          ],
          terminal: true,
        }),
        { status: 200 },
      ),
    );

    render(
      <OrderPlannerThinkingBlock
        order={buildOrder({
          status: "failed",
          steps: [
            {
              id: "rev1-step-1",
              orderId: "order-1",
              planRevision: 1,
              sequence: 0,
              title: "定位源码并梳理项目架构",
              objective: "确认 ORDINE 真实源码仓库与模块边界",
              dependsOn: [],
              executor: {
                kind: "runtime",
                runtimeConfigId: "local-codex",
                runtimeType: "codex",
                runtimeName: "Codex CLI",
                prompt: "从工作区定位 ORDINE 实际源码目录并输出架构说明。",
              },
              status: "completed",
              attempt: 1,
              agentRunId: "run-step-1",
              jobId: null,
              outputSummary: "完成",
              outputText: "完成",
              artifacts: [],
              error: null,
              startedAt: "2026-12-31T10:00:33.000Z",
              finishedAt: "2026-12-31T10:02:00.000Z",
            },
          ],
        })}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/思考 32s · 派发 1 条指令/)).toBeInTheDocument();
    });

    await user.click(screen.getByTestId("order-planner-thinking-toggle"));
    expect(screen.getByTestId("order-planner-dispatch-summary")).toBeInTheDocument();
    expect(screen.getByText("确认 ORDINE 真实源码仓库与模块边界")).toBeInTheDocument();

    await user.click(screen.getByTestId("order-planner-dispatch-prompt-toggle-rev1-step-1"));
    expect(
      screen.getByText("从工作区定位 ORDINE 实际源码目录并输出架构说明。"),
    ).toBeInTheDocument();
  });

  it("auto-expands while the order is actively planning", async () => {
    render(<OrderPlannerThinkingBlock order={buildOrder({ status: "planning" })} />);

    await waitFor(() => {
      expect(screen.getByTestId("order-planner-thinking")).toHaveAttribute("data-state", "open");
    });
    expect(screen.getByText("正在思考拆解")).toBeInTheDocument();
    expect(screen.getByTestId("order-planner-thinking-body")).toBeInTheDocument();
  });
});
