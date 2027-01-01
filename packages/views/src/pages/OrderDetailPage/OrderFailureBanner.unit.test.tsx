import type * as Router from "@tanstack/react-router";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Order } from "@repo/schemas";
import { render } from "../../test/test-wrapper";
import { OrderFailureBanner } from "./OrderFailureBanner";

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof Router>();

  return {
    ...actual,
    Link: ({
      children,
      params,
      preload: _preload,
      preloadDelay: _preloadDelay,
      to,
      ...rest
    }: {
      children: React.ReactNode;
      params?: Record<string, string>;
      preload?: string;
      preloadDelay?: number;
      to: string;
    }) => {
      const resolvedHref = Object.entries(params ?? {}).reduce(
        (href, [key, value]) => href.replace(`$${key}`, value),
        to,
      );

      return (
        <a href={resolvedHref} {...rest}>
          {children}
        </a>
      );
    },
  };
});

const buildOrder = (overrides: Partial<Order> = {}): Order => ({
  id: "order-fail-1",
  workspaceId: "default",
  title: "全项目代码审查",
  goal: "检查代码问题",
  constraints: "",
  plannerChoice: null,
  resolvedPlannerChoice: null,
  planningRunId: null,
  planRationale: null,
  status: "failed",
  planRevision: 1,
  replanCount: 1,
  maxReplans: 3,
  activeStepId: null,
  waitingPrompt: null,
  userReplies: [],
  summary: null,
  deliverables: [],
  steps: [],
  errorMessage: "codex timed out after 600s",
  triggeredBy: null,
  createdAt: "2026-12-31T10:00:00.000Z",
  startedAt: "2026-12-31T10:00:01.000Z",
  finishedAt: "2026-12-31T10:21:34.000Z",
  updatedAt: "2026-12-31T10:21:34.000Z",
  ...overrides,
});

describe("OrderFailureBanner", () => {
  it("highlights the latest failed step, links directly to its session page, and triggers retry", async () => {
    const user = userEvent.setup();
    const handleRetry = vi.fn();

    render(
      <OrderFailureBanner
        isMutating={false}
        order={buildOrder({
          steps: [
            {
              id: "rev1-step-1",
              orderId: "order-fail-1",
              planRevision: 1,
              sequence: 0,
              title: "定位源码",
              objective: "定位仓库",
              dependsOn: [],
              executor: { kind: "runtime", runtimeName: "Codex CLI", prompt: "locate" },
              status: "completed",
              attempt: 1,
              agentRunId: "run-1",
              jobId: null,
              outputSummary: "完成",
              outputText: "完成",
              artifacts: [],
              error: null,
              startedAt: "2026-12-31T10:00:02.000Z",
              finishedAt: "2026-12-31T10:01:00.000Z",
            },
            {
              id: "rev1-step-2",
              orderId: "order-fail-1",
              planRevision: 1,
              sequence: 1,
              title: "执行工程质量与测试验证",
              objective: "跑全量测试",
              dependsOn: ["rev1-step-1"],
              executor: { kind: "runtime", runtimeName: "Codex CLI", prompt: "test" },
              status: "failed",
              attempt: 1,
              agentRunId: "run-2",
              jobId: null,
              outputSummary: null,
              outputText: null,
              artifacts: [],
              error: "codex timed out after 600s",
              startedAt: "2026-12-31T10:01:01.000Z",
              finishedAt: "2026-12-31T10:11:01.000Z",
            },
          ],
        })}
        onRetry={handleRetry}
      />,
    );

    expect(screen.getByTestId("order-error-banner")).toBeInTheDocument();
    expect(screen.getByText("在第 #2 步「执行工程质量与测试验证」执行失败")).toBeInTheDocument();
    expect(screen.getByText("codex timed out after 600s")).toBeInTheDocument();

    const jumpLink = screen.getByTestId("order-error-jump-step");
    expect(jumpLink).toHaveAttribute("href", "/orders/order-fail-1/steps/rev1-step-2");

    await user.click(screen.getByTestId("order-error-retry-button"));
    expect(handleRetry).toHaveBeenCalledOnce();
  });

  it("guides users to runtimes settings when planning fails due to runtime issues", () => {
    const handleRetry = vi.fn();

    render(
      <OrderFailureBanner
        isMutating={false}
        order={buildOrder({
          errorMessage: "当前节点暂无可用的 Agent Runtime，请先在「设置 → 运行时」中检测并启用。",
          steps: [],
        })}
        onRetry={handleRetry}
      />,
    );

    expect(screen.getByText("规划阶段执行中止")).toBeInTheDocument();
    expect(screen.getByTestId("order-error-jump-runtimes")).toHaveAttribute("href", "/runtimes");
  });
});
