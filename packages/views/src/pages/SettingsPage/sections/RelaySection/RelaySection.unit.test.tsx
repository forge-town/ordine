import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { RelayStatusResponse } from "@repo/schemas";
import { PlatformProvider, type PlatformCapabilities } from "../../../../platform";
import { RelaySection } from "./RelaySection";

const makeSnapshot = (overrides?: Partial<RelayStatusResponse>): RelayStatusResponse => ({
  config: {
    enabled: false,
    relayUrl: "https://relay.ordine.ai",
    nodeId: "",
    hasSecret: false,
    secretPrefix: null,
    secretLastFour: null,
    updatedAt: null,
    ...overrides?.config,
  },
  status: {
    state: "disabled",
    publicNodeUrl: null,
    connectedAt: null,
    lastHeartbeatAt: null,
    reconnectAttempts: 0,
    activeRequests: 0,
    totalForwardedRequests: 0,
    lastError: null,
    ...overrides?.status,
  },
});

const createMockPlatform = (
  requestImpl: PlatformCapabilities["request"],
): PlatformCapabilities => ({
  apiBaseUrl: "http://127.0.0.1:19433/api",
  localApiBaseUrl: "http://127.0.0.1:19433/api",
  request: requestImpl,
  downloadBlob: vi.fn(),
  copyText: vi.fn(async () => undefined),
});

describe("RelaySection", () => {
  it("loads status, probes relay, saves and connects, and disconnects", async () => {
    const user = userEvent.setup();
    const request = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/api/relay") && (!init?.method || init.method === "GET")) {
        return Response.json(makeSnapshot());
      }
      if (url.endsWith("/api/relay/probe") && init?.method === "POST") {
        return Response.json({
          ok: true,
          relayUrl: "https://relay.ordine.ai",
          onlineNodes: ["hellomac-mini"],
          nodeOnline: true,
        });
      }
      if (url.endsWith("/api/relay") && init?.method === "PUT") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;

        return Response.json(
          makeSnapshot({
            config: {
              enabled: Boolean(body.enabled),
              relayUrl: String(body.relayUrl),
              nodeId: String(body.nodeId),
              hasSecret: true,
              secretPrefix: "secret-tok",
              secretLastFour: "9999",
              updatedAt: "2026-12-30T10:00:00.000Z",
            },
            status: {
              state: body.enabled ? "connected" : "disabled",
              publicNodeUrl: `https://relay.ordine.ai/nodes/${String(body.nodeId)}`,
              connectedAt: body.enabled ? "2026-12-30T10:00:01.000Z" : null,
              lastHeartbeatAt: body.enabled ? "2026-12-30T10:00:01.000Z" : null,
              reconnectAttempts: 0,
              activeRequests: 0,
              totalForwardedRequests: 3,
              lastError: null,
            },
          }),
        );
      }
      if (url.endsWith("/api/relay/disconnect") && init?.method === "POST") {
        return Response.json(
          makeSnapshot({
            config: {
              enabled: false,
              relayUrl: "https://relay.ordine.ai",
              nodeId: "hellomac-mini",
              hasSecret: true,
              secretPrefix: "secret-tok",
              secretLastFour: "9999",
              updatedAt: "2026-12-30T10:05:00.000Z",
            },
            status: {
              state: "disabled",
              publicNodeUrl: "https://relay.ordine.ai/nodes/hellomac-mini",
              connectedAt: null,
              lastHeartbeatAt: null,
              reconnectAttempts: 0,
              activeRequests: 0,
              totalForwardedRequests: 3,
              lastError: null,
            },
          }),
        );
      }

      return Response.json({ error: "unexpected" }, { status: 404 });
    });

    const platform = createMockPlatform(request as unknown as PlatformCapabilities["request"]);

    render(
      <PlatformProvider value={platform}>
        <RelaySection />
      </PlatformProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("relay-status-banner")).toHaveTextContent("未启用中继接入");
    });

    await user.type(screen.getByTestId("relay-node-id-input"), "hellomac-mini");
    await user.type(screen.getByTestId("relay-secret-input"), "secret-token-value-9999");

    await user.click(screen.getByTestId("relay-probe-button"));
    await waitFor(() => {
      expect(screen.getByTestId("relay-probe-result")).toHaveTextContent(
        "节点「hellomac-mini」当前在线",
      );
    });

    await user.click(screen.getByTestId("relay-connect-button"));
    await waitFor(() => {
      expect(screen.getByTestId("relay-status-banner")).toHaveTextContent("已接入中继 · 在线");
      expect(screen.getByTestId("relay-public-url-card")).toHaveTextContent(
        "https://relay.ordine.ai/nodes/hellomac-mini",
      );
    });

    await user.click(screen.getByTestId("relay-disconnect-button"));
    await waitFor(() => {
      expect(screen.getByTestId("relay-status-banner")).toHaveTextContent("未启用中继接入");
    });
  });
});
