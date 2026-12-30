import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRelayConfigStore } from "../../src/lib/relayConfigStore";
import { createRelayTunnelClient, type RelaySocketLike } from "../../src/lib/relayTunnelClient";
import { createRelayRoutes } from "../../src/routes/relay";

const createIdleSocket = (): RelaySocketLike => ({
  readyState: 1,
  send: () => undefined,
  close: () => undefined,
  addEventListener: () => undefined,
});

describe("relayRoutes", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("reads, updates, disconnects, and probes Relay without exposing raw nodeSecret", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ordine-relay-routes-"));
    tempDirs.push(dir);
    const store = createRelayConfigStore(join(dir, "relay-config.json"));
    const client = createRelayTunnelClient({
      store,
      createWebSocket: createIdleSocket,
    });
    const fetcher = vi.fn(async () =>
      Response.json({ status: "ok", onlineNodes: ["hellomac-mini", "studio-node"] }),
    ) as unknown as typeof fetch;
    const routes = createRelayRoutes(client, fetcher);

    const initialRes = await routes.request("/");
    expect(initialRes.status).toBe(200);
    const initialBody = (await initialRes.json()) as {
      config: Record<string, unknown>;
      status: Record<string, unknown>;
    };
    expect(initialBody.config.enabled).toBe(false);
    expect(initialBody.config.relayUrl).toBe("https://relay.ordine.ai");
    expect("nodeSecret" in initialBody.config).toBe(false);

    const updateRes = await routes.request("/", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: true,
        relayUrl: "https://relay.ordine.ai/",
        nodeId: "hellomac-mini",
        nodeSecret: "node-secret-abcdef9999",
      }),
    });
    expect(updateRes.status).toBe(200);
    const updatedBody = (await updateRes.json()) as {
      config: Record<string, unknown>;
      status: Record<string, unknown>;
    };
    expect(updatedBody.config.enabled).toBe(true);
    expect(updatedBody.config.relayUrl).toBe("https://relay.ordine.ai");
    expect(updatedBody.config.nodeId).toBe("hellomac-mini");
    expect(updatedBody.config.hasSecret).toBe(true);
    expect(updatedBody.config.secretLastFour).toBe("9999");
    expect("nodeSecret" in updatedBody.config).toBe(false);

    const probeRes = await routes.request("/probe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        relayUrl: "https://relay.ordine.ai",
        nodeId: "hellomac-mini",
      }),
    });
    expect(probeRes.status).toBe(200);
    expect(await probeRes.json()).toEqual({
      ok: true,
      relayUrl: "https://relay.ordine.ai",
      onlineNodes: ["hellomac-mini", "studio-node"],
      nodeOnline: true,
    });

    const disconnectRes = await routes.request("/disconnect", { method: "POST" });
    expect(disconnectRes.status).toBe(200);
    const disconnectedBody = (await disconnectRes.json()) as {
      config: Record<string, unknown>;
      status: Record<string, unknown>;
    };
    expect(disconnectedBody.config.enabled).toBe(false);
    expect(disconnectedBody.status.state).toBe("disabled");

    client.stop();
  });
});
