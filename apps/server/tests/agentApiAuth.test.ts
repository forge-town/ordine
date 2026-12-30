import { Hono } from "hono";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  agentApiAuthMiddleware,
  isValidAgentApiToken,
} from "../src/integrations/auth/agentApiAuth";
import { apiKeysStore } from "../src/lib/apiKeysStore";

describe("isValidAgentApiToken", () => {
  const expectedToken = "a".repeat(32);

  it("accepts an exact bearer token", () => {
    expect(isValidAgentApiToken(`Bearer ${expectedToken}`, expectedToken)).toBe(true);
  });

  it.each([
    undefined,
    expectedToken,
    "Basic credentials",
    `Bearer ${"b".repeat(32)}`,
    `Bearer ${expectedToken}extra`,
  ])("rejects invalid authorization value %s", (authorization) => {
    expect(isValidAgentApiToken(authorization, expectedToken)).toBe(false);
  });
});

describe("agentApiAuthMiddleware", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("accepts a verified X-Ordine-Api-Key in standalone mode", async () => {
    vi.spyOn(apiKeysStore, "verifyKey").mockResolvedValue({
      id: "key-1",
      name: "Remote workspace",
      prefix: "ord_test",
      lastFour: "1234",
      enabled: true,
      createdAt: "2026-12-30T00:00:00.000Z",
      lastUsedAt: null,
    });

    const app = new Hono();
    app.use("*", agentApiAuthMiddleware);
    app.get("/api/connectors", (c) => c.json({ ok: true }));

    const response = await app.request("/api/connectors", {
      headers: { "X-Ordine-Api-Key": "ord_test_secret_key" },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });
});
