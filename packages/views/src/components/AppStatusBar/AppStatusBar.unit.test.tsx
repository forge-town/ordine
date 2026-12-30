import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlatformProvider, type PlatformCapabilities } from "../../platform";
import { executionActivityStore } from "../../execution/executionActivity";
import { AppStatusBar } from "./AppStatusBar";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...props }: React.ComponentProps<"a"> & { to: string }) => (
    <a {...props} href={to}>
      {children}
    </a>
  ),
}));

const makePlatform = (
  request: PlatformCapabilities["request"],
  overrides: Partial<PlatformCapabilities> = {},
): PlatformCapabilities => ({
  apiBaseUrl: "http://127.0.0.1:9433/api",
  copyText: async () => {},
  downloadBlob: () => {},
  request,
  ...overrides,
});

describe("AppStatusBar", () => {
  beforeEach(() => {
    localStorage.clear();
    executionActivityStore.getState().reset();
  });

  it("shows 3 runtimes by default with official icons and allows pinning additional runtimes from popover", async () => {
    executionActivityStore.getState().setActiveJobCount(2);
    const request = vi.fn<PlatformCapabilities["request"]>().mockResolvedValue(
      new Response(
        JSON.stringify({
          providers: [
            {
              id: "codex",
              provider: "codex",
              name: "Codex",
              plan: "Pro",
              status: "exhausted",
              primaryWindow: {
                id: "primary",
                label: "本周",
                usedPercent: 98,
                remainingPercent: 2,
                resetAt: "2027-01-05T00:00:00.000Z",
                resetAfterSeconds: 360_000,
              },
              secondaryWindow: null,
              credits: { balance: 24_838.82, currency: "credits", unlimited: false },
              defaultModel: null,
              errorMessage: null,
              updatedAt: "2026-12-30T00:00:00.000Z",
            },
            {
              id: "kimi-code",
              provider: "kimi",
              name: "Kimi Code",
              plan: "Coding Plan",
              status: "ok",
              primaryWindow: {
                id: "5h",
                label: "5 小时",
                usedPercent: 5,
                remainingPercent: 95,
                resetAt: "2026-12-30T05:00:00.000Z",
                resetAfterSeconds: 18_000,
              },
              secondaryWindow: null,
              credits: null,
              defaultModel: null,
              errorMessage: null,
              updatedAt: "2026-12-30T00:00:00.000Z",
            },
            {
              id: "zcode",
              provider: "zcode",
              name: "ZCode",
              plan: "Pro",
              status: "ok",
              primaryWindow: {
                id: "zcode-mcp",
                label: "MCP 额度",
                usedPercent: 0,
                remainingPercent: 100,
                resetAt: "2026-12-30T06:00:00.000Z",
                resetAfterSeconds: 21_600,
              },
              secondaryWindow: null,
              credits: null,
              defaultModel: null,
              errorMessage: null,
              updatedAt: "2026-12-30T00:00:00.000Z",
            },
            {
              id: "pi-agent",
              provider: "pi-agent",
              name: "Pi",
              plan: null,
              status: "configured",
              primaryWindow: null,
              secondaryWindow: null,
              credits: null,
              defaultModel: "glm-5.4",
              errorMessage: null,
              updatedAt: "2026-12-30T00:00:00.000Z",
            },
          ],
          todayTokens: 42_500,
          todayRuns: 3,
          monthTokens: 1_250_000,
          monthRuns: 18,
          fetchedAt: "2026-12-30T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <PlatformProvider value={makePlatform(request)}>
        <AppStatusBar />
      </PlatformProvider>,
    );

    expect(screen.getByTestId("status-bar-workspace")).toHaveTextContent("本地工作台");
    expect(screen.getByTestId("status-bar-running-jobs")).toHaveTextContent("运行中 2");

    await waitFor(() => {
      expect(screen.getByTestId("status-bar-provider-codex")).toHaveTextContent("2%");
      expect(screen.getByTestId("status-bar-provider-kimi-code")).toHaveTextContent("95%");
      expect(screen.getByTestId("status-bar-provider-zcode")).toHaveTextContent("100%");
      expect(screen.queryByTestId("status-bar-provider-pi-agent")).not.toBeInTheDocument();
      expect(screen.getByTestId("status-bar-hidden-count")).toHaveTextContent("+1");
    });

    fireEvent.click(screen.getByTestId("status-bar-quota-trigger"));
    expect(await screen.findByTestId("status-bar-quota-popover")).toBeInTheDocument();
    expect(screen.getByText("运行时额度与用量")).toBeInTheDocument();
    expect(screen.getByText("即将用尽")).toBeInTheDocument();

    // Pin the 4th runtime so 4 runtimes are shown in the status bar
    fireEvent.click(screen.getByTestId("status-bar-pin-pi-agent"));
    expect(screen.getByTestId("status-bar-provider-pi-agent")).toBeInTheDocument();
    expect(screen.queryByTestId("status-bar-hidden-count")).not.toBeInTheDocument();
  });

  it("displays 已用尽 instead of 即将用尽 when remaining quota is 0%", async () => {
    const request = vi.fn<PlatformCapabilities["request"]>().mockResolvedValue(
      new Response(
        JSON.stringify({
          providers: [
            {
              id: "codex",
              provider: "codex",
              name: "Codex",
              plan: "Pro",
              status: "exhausted",
              primaryWindow: {
                id: "primary",
                label: "本周",
                usedPercent: 100,
                remainingPercent: 0,
                resetAt: "2027-01-05T00:00:00.000Z",
                resetAfterSeconds: 360_000,
              },
              secondaryWindow: null,
              credits: null,
              defaultModel: null,
              errorMessage: null,
              updatedAt: "2026-12-30T00:00:00.000Z",
            },
          ],
          todayTokens: 0,
          todayRuns: 0,
          monthTokens: 0,
          monthRuns: 0,
          fetchedAt: "2026-12-30T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <PlatformProvider value={makePlatform(request)}>
        <AppStatusBar />
      </PlatformProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status-bar-provider-codex")).toHaveTextContent("0%");
    });

    fireEvent.click(screen.getByTestId("status-bar-quota-trigger"));
    expect(await screen.findByText("已用尽")).toBeInTheDocument();
    expect(screen.queryByText("即将用尽")).not.toBeInTheDocument();
  });

  it("reads only the active remote workspace quotas without merging local machine runtimes", async () => {
    const request = vi.fn<PlatformCapabilities["request"]>().mockResolvedValue(
      new Response(
        JSON.stringify({
          providers: [
            {
              id: "pi-agent",
              provider: "pi-agent",
              name: "Pi",
              plan: null,
              status: "configured",
              primaryWindow: null,
              secondaryWindow: null,
              credits: null,
              defaultModel: "glm-5.4",
              errorMessage: null,
              updatedAt: "2026-12-30T00:00:00.000Z",
            },
          ],
          todayTokens: 1200,
          todayRuns: 1,
          monthTokens: 5000,
          monthRuns: 4,
          fetchedAt: "2026-12-30T00:00:00.000Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <PlatformProvider
        value={makePlatform(request, {
          apiBaseUrl: "http://127.0.0.1:19433/api/remote-workspaces/mini-1/proxy/api",
          localApiBaseUrl: "http://127.0.0.1:19433/api",
          activeRemoteWorkspace: {
            id: "mini-1",
            name: "hellomac-mini",
            remoteUrl: "http://8.222.131.52/nodes/hellomac-mini",
            apiKeyPrefix: "ord_",
            apiKeyLastFour: "1234",
            remoteWorkspaceId: "ws-remote",
            remoteWorkspaceName: "hellomac-mini",
            remoteInstanceId: "instance-mini",
            createdAt: "2026-12-29T00:00:00.000Z",
            updatedAt: "2026-12-29T00:00:00.000Z",
          },
        })}
      >
        <AppStatusBar />
      </PlatformProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("status-bar-provider-pi-agent")).toBeInTheDocument();
    });

    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(
      "http://127.0.0.1:19433/api/remote-workspaces/mini-1/proxy/api/usage/quotas",
    );
    expect(screen.queryByTestId("status-bar-provider-kimi-code")).not.toBeInTheDocument();
  });
});
