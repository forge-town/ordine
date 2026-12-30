import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Hono } from "hono";
import { createRemoteWorkspacesStore } from "../../src/lib/remoteWorkspacesStore";
import { createRemoteWorkspacesRoutes } from "../../src/routes/remoteWorkspaces";

describe("remoteWorkspaces routes", () => {
  const state = { tempDir: "" };

  beforeEach(async () => {
    state.tempDir = await mkdtemp(join(tmpdir(), "ordine-remote-ws-"));
  });

  afterEach(async () => {
    if (state.tempDir) {
      await rm(state.tempDir, { recursive: true, force: true });
    }
  });

  it("probes a remote Ordine server and lists its workspaces", async () => {
    const store = createRemoteWorkspacesStore(join(state.tempDir, "remote-workspaces.json"));
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe("Bearer ord_sk_test_secret_value_123456");

      if (url === "http://100.81.107.94:19433/api/execution/readiness") {
        return Response.json({
          status: "ready",
          instanceId: "inst-mini-1",
          capabilities: { localAgentRuntimeIds: ["local-pi-agent"] },
        });
      }
      if (url === "http://100.81.107.94:19433/api/workspaces") {
        return Response.json([{ id: "default", name: "Default", description: "" }]);
      }

      return new Response("not found", { status: 404 });
    });

    const app = new Hono();
    app.route(
      "/api/remote-workspaces",
      createRemoteWorkspacesRoutes(store, fetcher as typeof fetch),
    );

    const res = await app.request("/api/remote-workspaces/probe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        remoteUrl: "100.81.107.94:19433/",
        apiKey: "ord_sk_test_secret_value_123456",
      }),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      ok: boolean;
      remoteUrl: string;
      instanceId: string;
      localAgentRuntimeIds: string[];
      workspaces: Array<{ id: string; name: string }>;
    };
    expect(body).toEqual({
      ok: true,
      remoteUrl: "http://100.81.107.94:19433",
      instanceId: "inst-mini-1",
      localAgentRuntimeIds: ["local-pi-agent"],
      workspaces: [{ id: "default", name: "Default", description: "" }],
    });
  });

  it("creates, lists without leaking secret, proxies with Bearer API key, and blocks management routes", async () => {
    const store = createRemoteWorkspacesStore(join(state.tempDir, "remote-workspaces.json"));
    const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe("Bearer ord_sk_remote_secret_987654");
      expect(headers.get("X-Desktop-Token")).toBeNull();
      expect(headers.get("Origin")).toBeNull();

      return Response.json({ proxiedUrl: url, method: init?.method ?? "GET" });
    });

    const app = new Hono();
    app.route(
      "/api/remote-workspaces",
      createRemoteWorkspacesRoutes(store, fetcher as typeof fetch),
    );

    const createRes = await app.request("/api/remote-workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Mac Mini",
        remoteUrl: "https://relay.ordine.ai/nodes/hellomac-mini/",
        apiKey: "ord_sk_remote_secret_987654",
        remoteWorkspaceId: "default",
        remoteWorkspaceName: "Default",
      }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { binding: { id: string; apiKeyLastFour: string } };
    expect(JSON.stringify(created)).not.toContain("ord_sk_remote_secret_987654");
    expect(created.binding.apiKeyLastFour).toBe("7654");

    const proxyRes = await app.request(
      `/api/remote-workspaces/${created.binding.id}/proxy/api/pipelines?workspaceId=default`,
      {
        headers: {
          "X-Desktop-Token": "local-secret-should-be-stripped",
          Origin: "tauri://localhost",
        },
      },
    );
    expect(proxyRes.status).toBe(200);
    expect(await proxyRes.json()).toEqual({
      proxiedUrl: "https://relay.ordine.ai/nodes/hellomac-mini/api/pipelines?workspaceId=default",
      method: "GET",
    });

    const blockedRes = await app.request(
      `/api/remote-workspaces/${created.binding.id}/proxy/api/api-keys`,
    );
    expect(blockedRes.status).toBe(403);

    const deleteRes = await app.request(`/api/remote-workspaces/${created.binding.id}`, {
      method: "DELETE",
    });
    expect(deleteRes.status).toBe(200);

    const listRes = await app.request("/api/remote-workspaces");
    expect(await listRes.json()).toEqual({ bindings: [] });
  });
});
