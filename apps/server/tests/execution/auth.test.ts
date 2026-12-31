import { Hono } from "hono";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { ExecutionErrorSchema, ExecutionPrincipalSchema } from "@repo/schemas";
import { createExecutionAuthMiddleware, type ExecutionAuthEnv } from "../../src/execution/auth";

const token = "a".repeat(32);
const principal = {
  subjectId: "local-owner",
  workspaceId: "workspace-1",
  scopes: ["execution:read" as const],
};
const agentTrigger = { kind: "agent", label: "test-node", remote: false, viaRelay: false };
const desktopTrigger = { kind: "desktop", label: "test-node", remote: false, viaRelay: false };
const options = {
  ...principal,
  mode: "service" as const,
  token,
  allowedOrigins: ["https://app.example"],
};
const createApp = (
  overrides: Partial<Parameters<typeof createExecutionAuthMiddleware>[0]> &
    Partial<Parameters<typeof createExecutionAuthMiddleware>[0]["credentials"][number]> = {},
) => {
  const app = new Hono<ExecutionAuthEnv>();
  const merged = { ...options, ...overrides };
  app.use(
    "/api/execution/*",
    createExecutionAuthMiddleware({
      mode: merged.mode,
      allowedOrigins: merged.allowedOrigins,
      dependencyTimeoutMs: overrides.dependencyTimeoutMs,
      apiKeyAuth: overrides.apiKeyAuth,
      credentials: overrides.credentials ?? [
        {
          subjectId: merged.subjectId,
          workspaceId: merged.workspaceId,
          scopes: merged.scopes,
          audience: overrides.audience ?? "agent",
          transport: overrides.transport ?? (merged.mode === "desktop" ? "desktop" : "bearer"),
          token: merged.token,
          readToken: overrides.readToken,
        },
      ],
    }),
  );
  app.all("/api/execution/principal", (context) => context.json(context.get("principal")));

  return app;
};
const headers = { Authorization: `Bearer ${token}` };

beforeEach(() => {
  vi.stubEnv("ORDINE_NODE_NAME", "test-node");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("execution authentication boundary", () => {
  it("clears credential timers on success, rejection and timeout, and consumes late rejection", async () => {
    vi.useFakeTimers();
    const delayed: { reject?: (reason: unknown) => void } = {};
    const lateCredential = new Promise<string>((_resolve, reject) => {
      delayed.reject = reject;
    });
    for (const readToken of [
      () => Promise.resolve(token),
      () => Promise.reject(new Error("reader failed")),
      () => lateCredential,
    ]) {
      const pending = createApp({ token: undefined, readToken, dependencyTimeoutMs: 10 }).request(
        "/api/execution/principal",
        { headers },
      );
      await vi.runAllTimersAsync();
      await pending;
      expect(vi.getTimerCount()).toBe(0);
    }
    delayed.reject?.(new Error("late credential failure"));
    await vi.runAllTimersAsync();
    expect(vi.getTimerCount()).toBe(0);
  });
  it.each(["service", "desktop"] as const)(
    "authenticates %s without requiring the other identity",
    async (mode) => {
      const response = await createApp({ mode }).request("/api/execution/principal", {
        headers:
          mode === "service" ? { Authorization: `Bearer ${token}` } : { "X-Desktop-Token": token },
      });
      expect(response.status).toBe(200);
      expect(ExecutionPrincipalSchema.parse(await response.json())).toEqual({
        ...principal,
        triggeredBy: agentTrigger,
      });
      expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
      const withOtherIdentity = await createApp({ mode }).request("/api/execution/principal", {
        headers: {
          Authorization: mode === "service" ? `Bearer ${token}` : "Bearer invalid",
          "X-Desktop-Token": mode === "desktop" ? token : "invalid",
        },
      });
      expect(withOtherIdentity.status).toBe(200);
    },
  );

  it.each(["service", "desktop"] as const)(
    "does not fall back to the other header in %s mode",
    async (mode) => {
      const response = await createApp({ mode }).request("/api/execution/principal", {
        headers:
          mode === "service" ? { "X-Desktop-Token": token } : { Authorization: `Bearer ${token}` },
      });
      expect(response.status).toBe(401);
      expect(ExecutionErrorSchema.parse((await response.json()).error).code).toBe(
        "EXECUTION_UNAUTHORIZED",
      );
    },
  );

  it.each([
    "",
    "Basic credentials",
    "Bearer short",
    `Bearer ${"b".repeat(32)}`,
    `Bearer ${token}extra`,
  ])("rejects a missing or invalid token", async (authorization) => {
    const response = await createApp().request("/api/execution/principal", {
      headers: { ...headers, Authorization: authorization },
    });
    expect(response.status).toBe(401);
    expect(await response.text()).not.toContain(token);
  });

  it("allows trusted origins and rejects arbitrary or null origins before reading credentials", async () => {
    const readToken = vi.fn(async () => token);
    const app = createApp({ token: undefined, readToken });
    for (const origin of ["https://evil.example", "null", "https://app.example.evil.example"]) {
      const denied = await app.request("/api/execution/principal", {
        headers: { ...headers, Origin: origin },
      });
      expect(denied.status).toBe(403);
      expect(ExecutionErrorSchema.parse((await denied.json()).error).code).toBe(
        "EXECUTION_ORIGIN_DENIED",
      );
    }
    expect(readToken).not.toHaveBeenCalled();
    const allowed = await app.request("/api/execution/principal", {
      headers: { ...headers, Origin: "https://app.example" },
    });
    expect(allowed.status).toBe(200);
  });

  it("constructs principal exclusively from trusted configuration", async () => {
    const response = await createApp().request("/api/execution/principal", {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "X-Subject-Id": "attacker",
        "X-Scopes": "execution:approve",
      },
      body: JSON.stringify({
        subjectId: "attacker",
        workspaceId: "other",
        scopes: ["execution:approve"],
        approved: true,
      }),
    });
    expect(await response.json()).toEqual({ ...principal, triggeredBy: agentTrigger });
  });

  it("fails closed for absent, conflicting or invalid trusted configuration", async () => {
    for (const invalid of [
      { token: undefined },
      { token: "short" },
      { readToken: async () => token },
      { subjectId: "bad identifier" },
      { allowedOrigins: ["*"] },
    ]) {
      expect(() => createApp(invalid)).toThrow(
        "Execution authentication configuration is invalid.",
      );
    }
  });

  it("rereads a rotating token and bounds credential read errors and timeout", async () => {
    const readToken = vi
      .fn()
      .mockResolvedValueOnce(token)
      .mockResolvedValueOnce("b".repeat(32))
      .mockRejectedValueOnce(new Error(token));
    const app = createApp({ token: undefined, readToken });
    expect((await app.request("/api/execution/principal", { headers })).status).toBe(200);
    expect((await app.request("/api/execution/principal", { headers })).status).toBe(401);
    const failed = await app.request("/api/execution/principal", { headers });
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain(token);
    const timedOut = await createApp({
      token: undefined,
      readToken: () => new Promise(() => {}),
      dependencyTimeoutMs: 10,
    }).request("/api/execution/principal", { headers });
    expect(timedOut.status).toBe(503);
    expect(ExecutionErrorSchema.parse((await timedOut.json()).error).code).toBe(
      "EXECUTION_AUTH_UNAVAILABLE",
    );
  });
  it("rejects duplicate static credentials and agent approval scopes at construction", () => {
    const slot = { ...principal, audience: "agent" as const, transport: "bearer" as const, token };
    for (const credentials of [
      [],
      Array.from({ length: 17 }, () => slot),
      [slot, { ...slot, audience: "app" as const, scopes: ["execution:approve" as const] }],
      [{ ...slot, scopes: ["execution:approve" as const] }],
    ]) {
      expect(() => createApp({ credentials })).toThrow(
        "Execution authentication configuration is invalid.",
      );
    }
  });
  it("isolates App and Agent scopes on the same transport without trusting Origin", async () => {
    const appToken = "b".repeat(32);
    const app = createApp({
      credentials: [
        { ...principal, audience: "agent", transport: "desktop", token },
        {
          ...principal,
          audience: "app",
          transport: "desktop",
          token: appToken,
          scopes: ["execution:read", "execution:approve"],
        },
      ],
    });
    for (const [credential, scopes] of [
      [token, ["execution:read"]],
      [appToken, ["execution:read", "execution:approve"]],
    ] as const) {
      const response = await app.request("/api/execution/principal", {
        headers: {
          "X-Desktop-Token": credential,
          Origin: "https://app.example",
          "X-Scopes": "execution:approve",
        },
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        ...principal,
        scopes,
        ...(credential === appToken ? { includeWorkspaceSubjects: true } : {}),
        triggeredBy: credential === appToken ? desktopTrigger : agentTrigger,
      });
    }
  });
  it("fails closed when independently rotating credentials become identical", async () => {
    const readApp = vi.fn().mockResolvedValueOnce("b".repeat(32)).mockResolvedValueOnce(token);
    const app = createApp({
      credentials: [
        { ...principal, audience: "agent", transport: "bearer", token },
        {
          ...principal,
          audience: "app",
          transport: "desktop",
          readToken: readApp,
          scopes: ["execution:approve"],
        },
      ],
    });
    expect((await app.request("/api/execution/principal", { headers })).status).toBe(200);
    const response = await app.request("/api/execution/principal", { headers });
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("EXECUTION_AUTH_CONFIG_INVALID");
  });
});

describe("native desktop origin", () => {
  const origin = "tauri://localhost";
  it("accepts the exact native origin only with a desktop credential", async () => {
    const app = createApp({ mode: "desktop", audience: "app", allowedOrigins: [origin] });
    const originHeaders = { Origin: origin };
    const desktopHeaders = { ...originHeaders, "X-Desktop-Token": token };
    const endpoint = "/api/execution/principal";
    expect((await app.request(endpoint, { headers: desktopHeaders })).status).toBe(200);
    expect((await app.request(endpoint, { headers: originHeaders })).status).toBe(401);
    expect(
      (await app.request(endpoint, { headers: { ...desktopHeaders, Origin: "tauri://other" } }))
        .status,
    ).toBe(403);
  });
  it("keeps native origins out of service mode and rejects other custom origins", () => {
    expect(() => createApp({ allowedOrigins: [origin] })).toThrow();
    expect(() => createApp({ mode: "desktop", allowedOrigins: ["tauri://other"] })).toThrow();
  });
});

describe("execution apiKeyAuth", () => {
  it("trusts one configured key ID, never its name, client label or caller headers", async () => {
    const id = "key_738c9b61-bbec-48f4-ad2b-c098bb915e17";
    const valid = "ord_sk_valid_remote_workspace_key";
    const other = "ord_sk_other_remote_workspace_key";
    for (const directApiKeyId of [id, undefined]) {
      const app = createApp({
        apiKeyAuth: {
          directApiKeyId,
          principal: { ...principal, scopes: ["execution:submit", "execution:approve"] },
          audience: "app",
          verify: (key) => ({ id: key === valid ? id : "other", name: "Same display name" }),
        },
      });
      for (const key of [valid, other]) {
        const res = await app.request("/api/execution/principal", {
          headers: {
            Authorization: "Bearer " + key,
            "X-Ordine-Trigger-Actor": id,
            "X-Ordine-Caller-Client": "ordine-desktop",
            "X-Ordine-Caller-Host": "client",
          },
        });
        expect(res.status).toBe(200);
        const identity = ExecutionPrincipalSchema.parse(await res.json());
        expect(identity.directPipelineRun).toBe(
          directApiKeyId === id && key === valid ? true : undefined,
        );
      }
    }
  });

  it("authenticates valid settings API keys with full app scopes and rejects invalid keys", async () => {
    const app = createApp({
      apiKeyAuth: {
        principal: { ...principal, scopes: ["execution:read", "execution:approve"] },
        audience: "app",
        verify: (key) => key === "ord_sk_valid_remote_workspace_key",
      },
    });
    const okResponse = await app.request("/api/execution/principal", {
      headers: { Authorization: "Bearer ord_sk_valid_remote_workspace_key" },
    });
    expect(okResponse.status).toBe(200);
    expect(await okResponse.json()).toEqual({
      includeWorkspaceSubjects: true,
      triggeredBy: { kind: "api_key", label: "API 密钥", remote: true, viaRelay: false },
      ...principal,
      scopes: ["execution:read", "execution:approve"],
    });

    const badResponse = await app.request("/api/execution/principal", {
      headers: { Authorization: "Bearer ord_sk_invalid_key" },
    });
    expect(badResponse.status).toBe(401);
  });
});
