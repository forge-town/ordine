import { Hono } from "hono";
import { Result, ResultAsync } from "neverthrow";
import {
  CreateRemoteWorkspaceBindingSchema,
  ProbeRemoteWorkspaceRequestSchema,
  RemoteWorkspaceCandidateSchema,
  UpdateRemoteWorkspaceBindingSchema,
  type ProbeRemoteWorkspaceResponse,
} from "@repo/schemas";
import {
  remoteWorkspacesStore,
  type createRemoteWorkspacesStore,
} from "../lib/remoteWorkspacesStore";
import { resolveLocalNodeDisplayName } from "../lib/nodeIdentity";
import { validateJson, validationErrorJson } from "./result";

type RemoteWorkspacesStore = ReturnType<typeof createRemoteWorkspacesStore>;

const PROBE_TIMEOUT_MS = 10_000;

const BLOCKED_PROXY_REQUEST_HEADERS = new Set([
  "host",
  "origin",
  "referer",
  "cookie",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "content-length",
  "accept-encoding",
  "authorization",
  "x-desktop-token",
  "x-ordine-api-key",
  "x-ordine-caller-client",
  "x-ordine-caller-host",
]);

const FORWARDED_RESPONSE_HEADER_ALLOWLIST = new Set([
  "content-type",
  "cache-control",
  "content-disposition",
  "etag",
  "last-modified",
  "x-ordine-readiness-diagnostics",
]);

const isAllowedProxyPath = (proxyPath: string): boolean => {
  if (proxyPath.includes("..") || proxyPath.includes("\\")) return false;
  if (proxyPath === "/health") return true;
  if (!(proxyPath === "/api" || proxyPath.startsWith("/api/"))) return false;
  if (proxyPath === "/api/api-keys" || proxyPath.startsWith("/api/api-keys/")) return false;
  if (proxyPath === "/api/remote-workspaces" || proxyPath.startsWith("/api/remote-workspaces/")) {
    return false;
  }
  if (proxyPath === "/api/relay" || proxyPath.startsWith("/api/relay/")) {
    return false;
  }

  return true;
};

const extractProxySuffix = (rawUrl: string, bindingId: string): string | null => {
  const parsed = Result.fromThrowable(
    () => new URL(rawUrl),
    () => null,
  )();
  if (parsed.isErr() || !parsed.value) return null;

  const marker = `/${encodeURIComponent(bindingId)}/proxy`;
  const rawMarker = `/${bindingId}/proxy`;
  const pathname = parsed.value.pathname;
  const markerIndex = pathname.includes(marker)
    ? pathname.indexOf(marker) + marker.length
    : pathname.includes(rawMarker)
      ? pathname.indexOf(rawMarker) + rawMarker.length
      : -1;
  if (markerIndex === -1) return null;

  const rest = pathname.slice(markerIndex) || "/";

  return `${rest}${parsed.value.search}`;
};

export const createRemoteWorkspacesRoutes = (
  store: RemoteWorkspacesStore = remoteWorkspacesStore,
  fetcher: typeof fetch = globalThis.fetch,
) => {
  const router = new Hono();

  router.get("/", async (c) => {
    const result = await store.listBindings();

    return c.json(result);
  });

  router.post("/probe", async (c) => {
    const parsed = await validateJson(c, ProbeRemoteWorkspaceRequestSchema);
    if (!parsed.success) return validationErrorJson(c);

    const { remoteUrl, apiKey } = parsed.data;
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    };

    const readinessOutcome = await ResultAsync.fromPromise(
      fetcher(`${remoteUrl}/api/execution/readiness`, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      }),
      () => "network-error" as const,
    );
    if (readinessOutcome.isErr()) {
      return c.json(
        {
          error: "无法连接到远程 Ordine，请确认地址、端口以及 Tailscale 网络已连通。",
        },
        502,
      );
    }

    const readinessResponse = readinessOutcome.value;
    if (readinessResponse.status === 401 || readinessResponse.status === 403) {
      return c.json(
        { error: "远程 Ordine 拒绝了该 API 密钥，请确认密钥正确且处于启用状态。" },
        401,
      );
    }
    if (!readinessResponse.ok) {
      return c.json(
        { error: `远程 Ordine 就绪检查失败（HTTP ${readinessResponse.status}）。` },
        502,
      );
    }

    const readinessJson = await ResultAsync.fromPromise(
      readinessResponse.json() as Promise<unknown>,
      () => null,
    );
    const readinessRecord =
      readinessJson.isOk() && readinessJson.value && typeof readinessJson.value === "object"
        ? (readinessJson.value as Record<string, unknown>)
        : null;
    if (!readinessRecord || typeof readinessRecord.status !== "string") {
      return c.json({ error: "目标地址返回的不是有效的 Ordine 服务响应。" }, 502);
    }

    const workspacesOutcome = await ResultAsync.fromPromise(
      fetcher(`${remoteUrl}/api/workspaces`, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      }),
      () => "network-error" as const,
    );
    if (workspacesOutcome.isErr()) {
      return c.json({ error: "拉取远程工作区列表失败，请稍后重试。" }, 502);
    }
    if (workspacesOutcome.value.status === 401 || workspacesOutcome.value.status === 403) {
      return c.json(
        { error: "远程 Ordine 拒绝了该 API 密钥，请确认密钥正确且处于启用状态。" },
        401,
      );
    }
    if (!workspacesOutcome.value.ok) {
      return c.json(
        { error: `拉取远程工作区列表失败（HTTP ${workspacesOutcome.value.status}）。` },
        502,
      );
    }

    const workspacesJson = await ResultAsync.fromPromise(
      workspacesOutcome.value.json() as Promise<unknown>,
      () => null,
    );
    const rawList =
      workspacesJson.isOk() && Array.isArray(workspacesJson.value) ? workspacesJson.value : [];
    const workspaces = rawList.flatMap((entry) => {
      const candidate = RemoteWorkspaceCandidateSchema.safeParse(entry);

      return candidate.success ? [candidate.data] : [];
    });

    const capabilities =
      readinessRecord.capabilities && typeof readinessRecord.capabilities === "object"
        ? (readinessRecord.capabilities as Record<string, unknown>)
        : null;
    const localAgentRuntimeIds = Array.isArray(capabilities?.localAgentRuntimeIds)
      ? capabilities.localAgentRuntimeIds.filter((item): item is string => typeof item === "string")
      : [];

    const payload: ProbeRemoteWorkspaceResponse = {
      ok: true,
      remoteUrl,
      instanceId:
        typeof readinessRecord.instanceId === "string" ? readinessRecord.instanceId : null,
      localAgentRuntimeIds,
      workspaces:
        workspaces.length > 0 ? workspaces : [{ id: "default", name: "Default", description: "" }],
    };

    return c.json(payload);
  });

  router.post("/", async (c) => {
    const parsed = await validateJson(c, CreateRemoteWorkspaceBindingSchema);
    if (!parsed.success) return validationErrorJson(c);

    const binding = await store.createBinding(parsed.data);

    return c.json({ binding }, 201);
  });

  router.patch("/:id", async (c) => {
    const id = c.req.param("id")?.trim();
    if (!id) return c.json({ error: "缺少远程工作区 ID。" }, 400);

    const parsed = await validateJson(c, UpdateRemoteWorkspaceBindingSchema);
    if (!parsed.success) return validationErrorJson(c);

    const binding = await store.updateBinding(id, parsed.data);
    if (!binding) return c.json({ error: "未找到对应的远程工作区绑定。" }, 404);

    return c.json({ binding });
  });

  router.delete("/:id", async (c) => {
    const id = c.req.param("id")?.trim();
    if (!id) return c.json({ error: "缺少远程工作区 ID。" }, 400);

    const deleted = await store.deleteBinding(id);
    if (!deleted) return c.json({ error: "未找到对应的远程工作区绑定。" }, 404);

    return c.json({ deleted: true, id });
  });

  router.all("/:id/proxy/*", async (c) => {
    const id = c.req.param("id")?.trim();
    if (!id) return c.json({ error: "缺少远程工作区 ID。" }, 400);

    const binding = await store.getBindingWithSecret(id);
    if (!binding) return c.json({ error: "未找到对应的远程工作区绑定。" }, 404);

    const suffixWithSearch = extractProxySuffix(c.req.url, id);
    if (!suffixWithSearch) return c.json({ error: "无效的代理路径。" }, 400);

    const pathOnly = suffixWithSearch.split("?")[0] ?? "/";
    if (!isAllowedProxyPath(pathOnly)) {
      return c.json({ error: "该接口不允许通过远程工作区代理访问。" }, 403);
    }

    const targetUrl = `${binding.remoteUrl}${suffixWithSearch}`;
    const outgoingHeaders = new Headers();
    c.req.raw.headers.forEach((value, key) => {
      if (!BLOCKED_PROXY_REQUEST_HEADERS.has(key.toLowerCase())) {
        outgoingHeaders.set(key, value);
      }
    });
    outgoingHeaders.set("Authorization", `Bearer ${binding.apiKey}`);
    outgoingHeaders.set("X-Ordine-Caller-Client", "ordine-desktop");
    outgoingHeaders.set("X-Ordine-Caller-Host", encodeURIComponent(resolveLocalNodeDisplayName()));
    outgoingHeaders.set("Connection", "close");

    const method = c.req.method.toUpperCase();
    const hasBody = method !== "GET" && method !== "HEAD";
    const upstreamOutcome = await ResultAsync.fromPromise(
      fetcher(targetUrl, {
        method,
        headers: outgoingHeaders,
        body: hasBody ? c.req.raw.body : undefined,
        ...(hasBody ? { duplex: "half" as const } : {}),
        redirect: "manual",
        signal: c.req.raw.signal,
      } as RequestInit),
      (cause) => (cause instanceof Error ? cause.message : "upstream-error"),
    );

    if (upstreamOutcome.isErr()) {
      return c.json(
        {
          error: "无法连接到远程 Ordine，请检查远端服务状态或网络连接。",
        },
        502,
      );
    }

    const upstream = upstreamOutcome.value;
    const responseHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (FORWARDED_RESPONSE_HEADER_ALLOWLIST.has(lower) || lower.startsWith("x-ordine-")) {
        responseHeaders.set(key, value);
      }
    });

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  });

  return router;
};

export const remoteWorkspacesRoutes = createRemoteWorkspacesRoutes();
