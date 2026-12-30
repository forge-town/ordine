import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlatformProvider, type PlatformCapabilities } from "../../../../platform";
import { ApiKeysSection } from "./ApiKeysSection";

const createMockPlatform = (
  requestImpl: PlatformCapabilities["request"],
): PlatformCapabilities => ({
  apiBaseUrl: "http://127.0.0.1:19433/api",
  copyText: vi.fn(async () => undefined),
  downloadBlob: vi.fn(),
  request: requestImpl,
});

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("ApiKeysSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows blocked notice when empty, then creates, reveals, toggles, and deletes an API key", async () => {
    const user = userEvent.setup();
    const requestMock = vi.fn<PlatformCapabilities["request"]>(async (url, init) => {
      const method = init?.method ?? "GET";
      if (url === "http://127.0.0.1:19433/api/api-keys" && method === "GET") {
        return jsonResponse({ keys: [], hasEnabledKey: false });
      }
      if (url === "http://127.0.0.1:19433/api/api-keys" && method === "POST") {
        return jsonResponse(
          {
            key: {
              id: "key-1",
              name: "Mac Mini Tailscale",
              prefix: "ord_sk_12345678",
              lastFour: "abcd",
              enabled: true,
              createdAt: "2026-12-29T10:00:00.000Z",
              lastUsedAt: null,
            },
            secret: "ord_sk_1234567890abcdef1234567890abcdef1234567890abcd",
          },
          201,
        );
      }
      if (url === "http://127.0.0.1:19433/api/api-keys/key-1" && method === "PATCH") {
        return jsonResponse({
          key: {
            id: "key-1",
            name: "Mac Mini Tailscale",
            prefix: "ord_sk_12345678",
            lastFour: "abcd",
            enabled: false,
            createdAt: "2026-12-29T10:00:00.000Z",
            lastUsedAt: null,
          },
        });
      }
      if (url === "http://127.0.0.1:19433/api/api-keys/key-1" && method === "DELETE") {
        return jsonResponse({ deleted: true, id: "key-1" });
      }

      return jsonResponse({ error: "not found" }, 404);
    });

    const platform = createMockPlatform(requestMock);
    render(
      <PlatformProvider value={platform}>
        <ApiKeysSection />
      </PlatformProvider>,
    );

    expect(await screen.findByTestId("api-keys-empty")).toBeInTheDocument();
    expect(screen.getByTestId("api-keys-guard-status")).toHaveTextContent("当前已拦截所有外部请求");

    await user.type(screen.getByTestId("api-key-name-input"), "Mac Mini Tailscale");
    await user.click(screen.getByTestId("api-key-create-button"));

    expect(await screen.findByTestId("api-key-revealed-secret")).toHaveTextContent(
      "ord_sk_1234567890abcdef1234567890abcdef1234567890abcd",
    );
    expect(screen.getByTestId("api-keys-guard-status")).toHaveTextContent("1 把启用中密钥");

    await user.click(screen.getByTestId("api-key-copy-secret"));
    expect(platform.copyText).toHaveBeenCalledWith(
      "ord_sk_1234567890abcdef1234567890abcdef1234567890abcd",
    );

    await user.click(screen.getByTestId("api-key-toggle-key-1"));
    await waitFor(() => {
      expect(screen.getByTestId("api-key-toggle-key-1")).toHaveTextContent("启用");
    });

    await user.click(screen.getByTestId("api-key-delete-key-1"));
    expect(await screen.findByTestId("api-keys-empty")).toBeInTheDocument();
  });
});
