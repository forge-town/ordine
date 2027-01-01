import type * as Router from "@tanstack/react-router";
import type * as PlatformModule from "../../platform";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canvasTestDataProvider, render } from "../../test/test-wrapper";
import { OrdersHistoryPanel } from "./OrdersHistoryPanel";
import { OrdersPageContent } from "./OrdersPageContent";

const { mockNavigate, mockRequest } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockRequest: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof Router>()),
  useNavigate: () => mockNavigate,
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

describe("OrdersPageContent & OrdersHistoryPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(canvasTestDataProvider, "custom").mockResolvedValue({
      data: [
        {
          runtime: "codex",
          displayName: "Codex CLI",
          binaryName: "codex",
          availability: "launchable",
          runtimeConfigId: "local-codex",
          path: "/opt/homebrew/bin/codex",
          version: "0.149.0",
          models: [],
          modelsSource: "live",
          authenticationStatus: "authenticated",
          authenticationMessage: null,
          supportsCustomModel: true,
          diagnostics: [],
          compatibility: {
            runtime: "codex",
            displayName: "Codex CLI",
            supportLevel: "supported",
            binaries: ["codex"],
            versionArgs: ["--version"],
            streamFormat: "json-event-stream",
            capabilities: {
              textStreaming: "message",
              thinking: true,
              toolEvents: true,
              usage: true,
              cancellation: "signal",
              resume: "session",
              mcpInjection: "config",
              imageInput: false,
            },
          },
        },
      ] as never,
    });
    mockRequest.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes("/agent-runtimes/catalog")) {
        return new Response(
          JSON.stringify([
            {
              runtimeConfigId: "local-codex",
              runtime: "codex",
              displayName: "Codex CLI",
              availability: "launchable",
            },
          ]),
          { status: 200 },
        );
      }
      if (url.includes("/orders") && init?.method === "POST") {
        const now = "2026-12-31T10:00:00.000Z";

        return new Response(
          JSON.stringify({
            order: {
              id: "order-new-1",
              workspaceId: "default",
              title: "整理 PPT 报告",
              goal: "整理一份 PPT 文案检查报告",
              constraints: "",
              plannerChoice: null,
              resolvedPlannerChoice: null,
              planningRunId: null,
              planRationale: null,
              status: "queued",
              planRevision: 0,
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
              createdAt: now,
              startedAt: null,
              finishedAt: null,
              updatedAt: now,
            },
          }),
          { status: 201 },
        );
      }

      return new Response(
        JSON.stringify({
          orders: [
            {
              id: "order-1",
              workspaceId: "default",
              title: "竞品分析并生成 Brief",
              goal: "拆解竞品视频并输出拍摄 Brief",
              status: "completed",
              planRevision: 1,
              replanCount: 0,
              stepCount: 3,
              completedStepCount: 3,
              failedStepCount: 0,
              deliverableCount: 1,
              activeStepTitle: null,
              waitingPrompt: null,
              plannerLabel: "Codex CLI",
              plannerRuntimeType: "codex",
              errorMessage: null,
              createdAt: "2026-12-31T09:00:00.000Z",
              startedAt: "2026-12-31T09:00:01.000Z",
              finishedAt: "2026-12-31T09:02:00.000Z",
              updatedAt: "2026-12-31T09:02:00.000Z",
            },
          ],
        }),
        { status: 200 },
      );
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("guides user to create an agent when none exist while allowing runtime fallback submission", async () => {
    const user = userEvent.setup();
    render(<OrdersPageContent />);

    expect(screen.getByTestId("orders-launchpad-page")).toBeInTheDocument();
    expect(screen.queryByTestId("orders-history-table")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId("order-runtime-select-trigger")).toBeInTheDocument();
      expect(screen.getByTestId("orders-empty-agents-banner")).toBeInTheDocument();
    });

    await user.click(screen.getByTestId("order-runtime-select-trigger"));
    expect(screen.getByTestId("order-empty-agents-guide")).toBeInTheDocument();
    expect(screen.getByTestId("order-runtime-option-local-codex")).toBeInTheDocument();

    await user.click(screen.getByTestId("order-picker-create-agent-button"));
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/agents",
      search: { create: true },
    });

    await user.type(screen.getByTestId("order-goal-input"), "整理一份 PPT 文案检查报告");
    await user.click(screen.getByTestId("order-submit-button"));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith({
        to: "/orders/$orderId",
        params: { orderId: "order-new-1" },
      });
    });
  });

  it("auto-selects the first configured agent by default, keeps Agents section first, and submits agentId", async () => {
    vi.spyOn(canvasTestDataProvider, "getList").mockResolvedValue({
      data: [
        {
          id: "agent-frontend",
          name: "前端架构师",
          avatar: "pixel:architect",
          description: "负责页面实现",
          defaultRuntime: "codex",
          defaultModel: "gpt-5.6-luna",
          systemPrompt: "追求高质感 UI",
          capabilities: [],
          allowedTools: [],
          allowedSkillIds: [],
          tags: [],
        },
        {
          id: "agent-claude",
          name: "审查专家",
          description: "默认绑定未安装的 Claude Code",
          defaultRuntime: "claude-code",
          defaultModel: "claude-sonnet-4",
          systemPrompt: null,
          capabilities: [],
          allowedTools: [],
          allowedSkillIds: [],
          tags: [],
        },
      ] as never,
      total: 2,
    });

    const user = userEvent.setup();
    render(<OrdersPageContent />);

    await waitFor(() => {
      expect(screen.getByTestId("order-runtime-select-trigger")).toHaveAttribute(
        "aria-label",
        "主控智能体：前端架构师（Codex CLI）",
      );
    });
    expect(screen.queryByTestId("orders-empty-agents-banner")).not.toBeInTheDocument();

    await user.click(screen.getByTestId("order-runtime-select-trigger"));
    expect(screen.getByTestId("order-picker-agents-section")).toBeInTheDocument();
    expect(screen.getByTestId("order-picker-create-agent-button")).toBeInTheDocument();
    expect(screen.queryByTestId("order-empty-agents-guide")).not.toBeInTheDocument();
    expect(screen.getByTestId("order-agent-option-agent-frontend")).toBeInTheDocument();
    expect(screen.getByText(/claude-code 不可用 · 回退至 Codex CLI/u)).toBeInTheDocument();

    // Close popover without clicking the agent — it remains auto-selected by default
    await user.click(screen.getByTestId("order-runtime-select-trigger"));
    await user.type(screen.getByTestId("order-goal-input"), "帮我重构首页排版");
    await user.click(screen.getByTestId("order-submit-button"));

    await waitFor(() => {
      const postCall = mockRequest.mock.calls.find(
        ([url, init]) =>
          String(url).includes("/orders") && (init as RequestInit)?.method === "POST",
      );
      expect(postCall).toBeDefined();
      const postInit = postCall?.[1] as RequestInit | undefined;
      expect(postInit?.body).toBeDefined();
      const body = JSON.parse(String(postInit?.body ?? "{}")) as {
        plannerChoice?: {
          agentId?: string;
          agentName?: string;
          agentAvatar?: string;
          runtimeConfigId?: string;
        };
      };
      expect(body.plannerChoice).toMatchObject({
        agentId: "agent-frontend",
        agentName: "前端架构师",
        agentAvatar: "pixel:architect",
        runtimeConfigId: "local-codex",
      });
    });
  });

  it("renders orders history table cleanly with single-row toolbar inside JobsPage orders tab", async () => {
    render(<OrdersHistoryPanel />);

    await waitFor(() => {
      expect(screen.getByText("竞品分析并生成 Brief")).toBeInTheDocument();
    });
    expect(screen.getByTestId("orders-toolbar")).toHaveClass("flex-nowrap");
    expect(screen.getByTestId("orders-status-select-trigger")).toBeInTheDocument();
  });
});
