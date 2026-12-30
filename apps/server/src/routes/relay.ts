import { Hono } from "hono";
import { ResultAsync } from "neverthrow";
import {
  ProbeRelayRequestSchema,
  UpdateRelayConfigInputSchema,
  type ProbeRelayResponse,
} from "@repo/schemas";
import { relayTunnelClient, type RelayTunnelClient } from "../lib/relayTunnelClient";
import { validateJson, validationErrorJson } from "./result";

const PROBE_TIMEOUT_MS = 10_000;

export const createRelayRoutes = (
  client: RelayTunnelClient = relayTunnelClient,
  fetcher: typeof fetch = globalThis.fetch,
) => {
  const router = new Hono();

  router.get("/", async (c) => {
    const snapshot = await client.getStatus();

    return c.json(snapshot);
  });

  router.put("/", async (c) => {
    const parsed = await validateJson(c, UpdateRelayConfigInputSchema);
    if (!parsed.success) return validationErrorJson(c);

    const snapshot = await client.updateConfig(parsed.data);

    return c.json(snapshot);
  });

  router.post("/connect", async (c) => {
    const snapshot = await client.connect();

    return c.json(snapshot);
  });

  router.post("/disconnect", async (c) => {
    const snapshot = await client.disconnect();

    return c.json(snapshot);
  });

  router.post("/probe", async (c) => {
    const parsed = await validateJson(c, ProbeRelayRequestSchema);
    if (!parsed.success) return validationErrorJson(c);

    const { relayUrl, nodeId } = parsed.data;
    const outcome = await ResultAsync.fromPromise(
      fetcher(`${relayUrl}/health`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      }),
      () => "network-error" as const,
    );

    if (outcome.isErr()) {
      return c.json({ error: "无法连接到 Relay 服务，请确认地址正确且网络可达。" }, 502);
    }

    const response = outcome.value;
    if (!response.ok) {
      return c.json({ error: `Relay 健康检查失败（HTTP ${response.status}）。` }, 502);
    }

    const jsonOutcome = await ResultAsync.fromPromise(
      response.json() as Promise<unknown>,
      () => null,
    );
    const body =
      jsonOutcome.isOk() && jsonOutcome.value && typeof jsonOutcome.value === "object"
        ? (jsonOutcome.value as Record<string, unknown>)
        : null;
    if (!body || body.status !== "ok") {
      return c.json({ error: "目标地址返回的不是有效的 Ordine Relay 响应。" }, 502);
    }

    const onlineNodes = Array.isArray(body.onlineNodes)
      ? body.onlineNodes.filter((item): item is string => typeof item === "string")
      : [];
    const trimmedNodeId = nodeId?.trim() ?? "";

    const payload: ProbeRelayResponse = {
      ok: true,
      relayUrl,
      onlineNodes,
      nodeOnline: trimmedNodeId ? onlineNodes.includes(trimmedNodeId) : false,
    };

    return c.json(payload);
  });

  return router;
};

export const relayRoutes = createRelayRoutes();
