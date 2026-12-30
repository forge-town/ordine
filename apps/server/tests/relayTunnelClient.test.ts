import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRelayConfigStore } from "../src/lib/relayConfigStore";
import {
  buildRelayPublicNodeUrl,
  buildRelayTunnelWsUrl,
  createRelayTunnelClient,
  isAllowedRelayForwardPath,
  type RelaySocketLike,
} from "../src/lib/relayTunnelClient";

class FakeRelaySocket implements RelaySocketLike {
  readyState = 0;
  sent: Array<Record<string, unknown>> = [];
  closedWith: { code?: number; reason?: string } | null = null;
  private listeners: Record<string, Array<(event: unknown) => void>> = {
    open: [],
    message: [],
    close: [],
    error: [],
  };

  addEventListener(
    type: "open" | "message" | "close" | "error",
    listener: (event: unknown) => void,
  ) {
    this.listeners[type]?.push(listener);
  }

  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }

  close(code?: number, reason?: string) {
    this.readyState = 3;
    this.closedWith = { code, reason };
  }

  emitOpen() {
    this.readyState = 1;
    for (const listener of this.listeners.open ?? []) listener({});
  }

  emitMessage(payload: Record<string, unknown>) {
    const raw = JSON.stringify(payload);
    for (const listener of this.listeners.message ?? []) listener({ data: raw });
  }

  emitClose(code = 1006, reason = "") {
    this.readyState = 3;
    for (const listener of this.listeners.close ?? []) listener({ code, reason });
  }
}

describe("relayTunnelClient", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("builds valid WebSocket and public URLs and enforces forward path allowlist", () => {
    expect(buildRelayTunnelWsUrl("https://relay.ordine.ai", "hellomac-mini")).toBe(
      "wss://relay.ordine.ai/tunnel?nodeId=hellomac-mini",
    );
    expect(buildRelayTunnelWsUrl("http://127.0.0.1:19440/", "node-1")).toBe(
      "ws://127.0.0.1:19440/tunnel?nodeId=node-1",
    );
    expect(buildRelayPublicNodeUrl("https://relay.ordine.ai/", "hellomac-mini")).toBe(
      "https://relay.ordine.ai/nodes/hellomac-mini",
    );

    expect(isAllowedRelayForwardPath("/health")).toBe(true);
    expect(isAllowedRelayForwardPath("/api/execution/pipelines")).toBe(true);
    expect(isAllowedRelayForwardPath("/api/triggers/demo")).toBe(true);
    expect(isAllowedRelayForwardPath("/api/api-keys")).toBe(false);
    expect(isAllowedRelayForwardPath("/api/remote-workspaces")).toBe(false);
    expect(isAllowedRelayForwardPath("/api/relay")).toBe(false);
    expect(isAllowedRelayForwardPath("/api/relay/probe")).toBe(false);
    expect(isAllowedRelayForwardPath("/api/../secret")).toBe(false);
  });

  it("connects, responds to ping, forwards allowed requests while stripping x-desktop-token, and blocks forbidden paths", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ordine-relay-test-"));
    tempDirs.push(dir);
    const store = createRelayConfigStore(join(dir, "relay-config.json"));

    const sockets: Array<{
      url: string;
      headers: Record<string, string>;
      socket: FakeRelaySocket;
    }> = [];
    const fetchedRequests: Array<{ url: string; method: string; headers: Headers; body: string }> =
      [];

    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const headers = new Headers(init?.headers);
      const bodyText = await new Response(init?.body).text();
      fetchedRequests.push({
        url,
        method: init?.method ?? "GET",
        headers,
        body: bodyText,
      });

      return new Response(JSON.stringify({ ok: true, echo: bodyText }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const client = createRelayTunnelClient({
      store,
      resolveLocalTarget: () => "http://127.0.0.1:19433",
      fetcher,
      createWebSocket: (url, headers) => {
        const socket = new FakeRelaySocket();
        sockets.push({ url, headers, socket });

        return socket;
      },
      heartbeatIntervalMs: 60_000,
    });

    const updated = await client.updateConfig({
      enabled: true,
      relayUrl: "https://relay.ordine.ai",
      nodeId: "hellomac-mini",
      nodeSecret: "super-secret-node-token-1234",
    });

    expect(updated.config.enabled).toBe(true);
    expect(updated.config.hasSecret).toBe(true);
    expect(updated.config.secretLastFour).toBe("1234");
    expect(updated.status.state).toBe("connecting");
    expect(sockets).toHaveLength(1);
    expect(sockets[0]!.url).toBe("wss://relay.ordine.ai/tunnel?nodeId=hellomac-mini");
    expect(sockets[0]!.headers.Authorization).toBe("Bearer super-secret-node-token-1234");

    const sock = sockets[0]!.socket;
    sock.emitOpen();

    const connected = await client.getStatus();
    expect(connected.status.state).toBe("connected");
    expect(connected.status.publicNodeUrl).toBe("https://relay.ordine.ai/nodes/hellomac-mini");

    // Ping/pong
    sock.emitMessage({ t: "ping", ts: 12_345 });
    expect(sock.sent).toContainEqual({ t: "pong", ts: 12_345 });

    // Blocked path should return 403 immediately without calling local upstream
    sock.emitMessage({
      t: "req_start",
      id: "req-blocked",
      method: "GET",
      path: "/api/relay",
      headers: [],
      hasBody: false,
    });
    expect(sock.sent).toContainEqual({
      t: "res_error",
      id: "req-blocked",
      status: 403,
      message: "Forbidden path",
    });
    expect(fetchedRequests).toHaveLength(0);

    // Allowed POST with body + stripped x-desktop-token
    sock.emitMessage({
      t: "req_start",
      id: "req-1",
      method: "POST",
      path: "/api/triggers/demo?wait=true",
      headers: [
        ["Authorization", "Bearer ord_sk_test"],
        ["X-Desktop-Token", "forged-desktop-token"],
        ["Content-Type", "application/json"],
      ],
      hasBody: true,
    });
    sock.emitMessage({
      t: "req_chunk",
      id: "req-1",
      data: Buffer.from('{"hello":"world"}', "utf8").toString("base64"),
    });
    sock.emitMessage({ t: "req_end", id: "req-1" });

    await vi.waitFor(() => {
      expect(sock.sent.some((frame) => frame.t === "res_end" && frame.id === "req-1")).toBe(true);
    });

    expect(fetchedRequests).toHaveLength(1);
    expect(fetchedRequests[0]!.url).toBe("http://127.0.0.1:19433/api/triggers/demo?wait=true");
    expect(fetchedRequests[0]!.headers.get("authorization")).toBe("Bearer ord_sk_test");
    expect(fetchedRequests[0]!.headers.get("x-desktop-token")).toBeNull();
    expect(fetchedRequests[0]!.body).toBe('{"hello":"world"}');

    const resStart = sock.sent.find((f) => f.t === "res_start" && f.id === "req-1");
    expect(resStart?.status).toBe(200);

    const chunks = sock.sent
      .filter((f) => f.t === "res_chunk" && f.id === "req-1")
      .map((f) => Buffer.from(String(f.data), "base64"));
    expect(JSON.parse(Buffer.concat(chunks).toString("utf8"))).toEqual({
      ok: true,
      echo: '{"hello":"world"}',
    });

    // Disconnect cleanly
    const disconnected = await client.disconnect();
    expect(disconnected.config.enabled).toBe(false);
    expect(disconnected.status.state).toBe("disabled");
    expect(sock.closedWith?.code).toBe(1000);
    client.stop();
  });
});
