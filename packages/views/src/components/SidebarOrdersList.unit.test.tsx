import type * as Router from "@tanstack/react-router";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SidebarProvider } from "@repo/ui/sidebar";
import { render } from "../test/test-wrapper";
import { SidebarOrdersList } from "./SidebarOrdersList";

const { mockNavigate, mockRequest } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockRequest: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal<typeof Router>();

  return {
    ...actual,
    Link: ({
      children,
      to,
      params,
      preload: _preload,
      preloadDelay: _preloadDelay,
      ...props
    }: React.ComponentProps<"a"> & {
      to: string;
      params?: Record<string, string>;
      preload?: string;
      preloadDelay?: number;
    }) => {
      const href = params
        ? Object.entries(params).reduce(
            (current, [key, value]) => current.replace(`$${key}`, value),
            to,
          )
        : to;

      return (
        <a href={href} {...props}>
          {children}
        </a>
      );
    },
    useNavigate: () => mockNavigate,
    useRouterState: ({
      select,
    }: {
      select: (state: { location: { pathname: string } }) => unknown;
    }) => select({ location: { pathname: "/orders/order-1" } }),
  };
});

describe("SidebarOrdersList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    mockRequest.mockResolvedValue(
      new Response(
        JSON.stringify({
          orders: [
            {
              id: "order-1",
              workspaceId: "default",
              title: "生成最酷 Hello World HTML",
              goal: "桌面上生成一个最酷的hello world html",
              status: "completed",
              planRevision: 1,
              replanCount: 0,
              stepCount: 2,
              completedStepCount: 2,
              failedStepCount: 0,
              deliverableCount: 1,
              activeStepTitle: null,
              waitingPrompt: null,
              plannerLabel: "Pi Agent",
              plannerRuntimeType: "pi-agent",
              stepsPreview: [
                {
                  id: "step-1",
                  title: "编写页面",
                  status: "completed",
                  executorKind: "runtime",
                  executorLabel: "Pi Agent",
                  runtimeType: "pi-agent",
                },
              ],
              errorMessage: null,
              createdAt: "2026-12-31T10:00:00.000Z",
              startedAt: "2026-12-31T10:00:01.000Z",
              finishedAt: "2026-12-31T10:05:00.000Z",
              updatedAt: "2026-12-31T10:05:00.000Z",
            },
          ],
        }),
        { status: 200 },
      ),
    );
  });

  it("keeps step container mounted and animates grid rows, opacity, and chevron rotation on toggle", async () => {
    const user = userEvent.setup();
    render(
      <SidebarProvider>
        <SidebarOrdersList
          platform={{ apiBaseUrl: "http://127.0.0.1:19433/api", request: mockRequest }}
        />
      </SidebarProvider>,
    );

    const collapse = await waitFor(() =>
      screen.getByTestId("sidebar-order-steps-collapse-order-1"),
    );
    const toggle = screen.getByTestId("sidebar-order-toggle-order-1");
    const stepLink = screen.getByTestId("sidebar-order-step-step-1");

    expect(collapse).toHaveAttribute("data-state", "open");
    expect(collapse).toHaveClass("grid-rows-[1fr]", "opacity-100");
    expect(toggle.querySelector("svg")).toHaveClass("rotate-90");
    expect(stepLink).not.toHaveAttribute("tabindex", "-1");

    await user.click(toggle);

    expect(collapse).toBeInTheDocument();
    expect(collapse).toHaveAttribute("data-state", "closed");
    expect(collapse).toHaveAttribute("aria-hidden", "true");
    expect(collapse).toHaveClass("grid-rows-[0fr]", "opacity-0");
    expect(toggle.querySelector("svg")).not.toHaveClass("rotate-90");
    expect(stepLink).toHaveAttribute("tabindex", "-1");

    await user.click(toggle);

    expect(collapse).toHaveAttribute("data-state", "open");
    expect(collapse).toHaveClass("grid-rows-[1fr]", "opacity-100");
    expect(toggle.querySelector("svg")).toHaveClass("rotate-90");
    expect(stepLink).not.toHaveAttribute("tabindex", "-1");
  });

  it("shows a hover refresh retry button on failed steps and triggers retryOrder without navigating", async () => {
    const user = userEvent.setup();
    mockRequest.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/orders/order-fail/retry") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            order: {
              id: "order-fail",
              workspaceId: "default",
              title: "代码审查",
              goal: "检查代码",
              constraints: "",
              plannerChoice: null,
              resolvedPlannerChoice: null,
              planningRunId: null,
              planRationale: null,
              status: "running",
              planRevision: 1,
              replanCount: 0,
              maxReplans: 3,
              activeStepId: null,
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
              updatedAt: "2026-12-31T10:15:00.000Z",
            },
          }),
          { status: 200 },
        );
      }

      return new Response(
        JSON.stringify({
          orders: [
            {
              id: "order-fail",
              workspaceId: "default",
              title: "代码审查",
              goal: "检查代码",
              status: "failed",
              planRevision: 1,
              replanCount: 1,
              stepCount: 2,
              completedStepCount: 1,
              failedStepCount: 1,
              deliverableCount: 0,
              activeStepTitle: null,
              waitingPrompt: null,
              plannerLabel: "Codex CLI",
              plannerRuntimeType: "codex",
              stepsPreview: [
                {
                  id: "step-ok",
                  title: "定位源码",
                  status: "completed",
                  executorKind: "runtime",
                  executorLabel: "Codex CLI",
                  runtimeType: "codex",
                },
                {
                  id: "step-bad",
                  title: "执行测试验证",
                  status: "failed",
                  executorKind: "runtime",
                  executorLabel: "Codex CLI",
                  runtimeType: "codex",
                },
              ],
              errorMessage: "codex timed out",
              createdAt: "2026-12-31T10:00:00.000Z",
              startedAt: "2026-12-31T10:00:01.000Z",
              finishedAt: "2026-12-31T10:12:00.000Z",
              updatedAt: "2026-12-31T10:12:00.000Z",
            },
          ],
        }),
        { status: 200 },
      );
    });

    render(
      <SidebarProvider>
        <SidebarOrdersList
          platform={{ apiBaseUrl: "http://127.0.0.1:19433/api", request: mockRequest }}
        />
      </SidebarProvider>,
    );

    const toggle = await waitFor(() => screen.getByTestId("sidebar-order-toggle-order-fail"));
    await user.click(toggle);

    expect(screen.queryByTestId("sidebar-order-step-retry-step-ok")).not.toBeInTheDocument();
    const retryBtn = screen.getByTestId("sidebar-order-step-retry-step-bad");
    expect(retryBtn).toBeInTheDocument();

    await user.click(retryBtn);
    await waitFor(() => {
      expect(mockRequest).toHaveBeenCalledWith(
        "http://127.0.0.1:19433/api/orders/order-fail/retry",
        expect.objectContaining({ method: "POST" }),
      );
    });
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
