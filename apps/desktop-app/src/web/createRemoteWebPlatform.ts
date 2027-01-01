import { Result, ResultAsync } from "neverthrow";
import type { PlatformCapabilities } from "@repo/views/platform";
import { remoteWebStore, toRemoteWorkspaceBinding, type RemoteWebServer } from "./remoteWebStore";

export interface ProbedWorkspaceSummary {
  id: string;
  name: string;
  description: string;
}

export interface RemoteWebProbeResponse {
  ok: true;
  reachable: true;
  remoteUrl: string;
  instanceId: string | null;
  remoteInstanceId: string | null;
  localAgentRuntimeIds: string[];
  workspaces: ProbedWorkspaceSummary[];
}

const REMOTE_PROXY_PREFIX = "/__ordine_remote_proxy";
const LOCAL_PROXY_PREFIX = "/__ordine_local_proxy";

const getLocalProxyBaseUrl = (): string => {
  const origin =
    globalThis.window === undefined ? "http://localhost:9431" : globalThis.window.location.origin;

  return `${origin}${LOCAL_PROXY_PREFIX}`;
};

const normalizeUrlKey = (url: string): string => url.trim().replace(/\/+$/u, "").toLowerCase();

const mergeRemoteWorkspaceBindings = (
  primary: readonly RemoteWorkspaceBinding[],
  secondary: readonly RemoteWorkspaceBinding[],
): RemoteWorkspaceBinding[] => {
  const result = [...primary];
  for (const candidate of secondary) {
    const duplicate = result.some(
      (existing) =>
        existing.id === candidate.id ||
        (normalizeUrlKey(existing.remoteUrl) === normalizeUrlKey(candidate.remoteUrl) &&
          existing.remoteWorkspaceId === candidate.remoteWorkspaceId),
    );
    if (!duplicate) result.push(candidate);
  }

  return result;
};

type RemoteWorkspaceBinding = NonNullable<PlatformCapabilities["activeRemoteWorkspace"]>;

const buildTargetFetch = (
  target: { remoteUrl: string; apiKey?: string; cliRemoteName?: string },
  pathWithQuery: string,
  init?: RequestInit,
): Promise<Response> => {
  const cleanedBase = target.remoteUrl.trim().replace(/\/+$/u, "");
  const normalizedPath = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  const headers = new Headers(init?.headers);

  if (import.meta.env.DEV) {
    if (target.cliRemoteName) {
      headers.set("X-Ordine-Cli-Remote", target.cliRemoteName);
    } else if (target.apiKey) {
      headers.set("Authorization", `Bearer ${target.apiKey}`);
      headers.set("X-Ordine-Api-Key", target.apiKey);
    }
    headers.set("X-Ordine-Target-Base", cleanedBase);

    return globalThis.fetch(`${REMOTE_PROXY_PREFIX}${normalizedPath}`, {
      ...init,
      headers,
    });
  }

  if (target.apiKey) {
    headers.set("Authorization", `Bearer ${target.apiKey}`);
    headers.set("X-Ordine-Api-Key", target.apiKey);
  }

  return globalThis.fetch(`${cleanedBase}${normalizedPath}`, {
    ...init,
    headers,
  });
};

export const probeRemoteWebServer = async (input: {
  remoteUrl: string;
  apiKey: string;
}): Promise<RemoteWebProbeResponse> => {
  const cleanedUrl = input.remoteUrl.trim().replace(/\/+$/u, "");
  const trimmedKey = input.apiKey.trim();
  const [healthRes, workspacesRes, runtimesRes] = await Promise.all([
    buildTargetFetch({ remoteUrl: cleanedUrl, apiKey: trimmedKey }, "/health"),
    buildTargetFetch({ remoteUrl: cleanedUrl, apiKey: trimmedKey }, "/api/workspaces"),
    ResultAsync.fromPromise(
      buildTargetFetch({ remoteUrl: cleanedUrl, apiKey: trimmedKey }, "/api/agent-runtimes"),
      () => null,
    ).unwrapOr(null),
  ]);

  if (!healthRes.ok) {
    throw new Error(`无法连接远程节点（HTTP ${healthRes.status}）`);
  }
  if (!workspacesRes.ok) {
    throw new Error(
      workspacesRes.status === 401 || workspacesRes.status === 403
        ? "API Key 鉴权失败，请检查密钥是否有效"
        : `读取工作区失败（HTTP ${workspacesRes.status}）`,
    );
  }
  const workspaces = (await workspacesRes.json()) as Array<{
    id: string;
    name: string;
    description?: string;
  }>;
  const localAgentRuntimeIds =
    runtimesRes && runtimesRes.ok
      ? await ResultAsync.fromPromise(
          runtimesRes
            .json()
            .then((payload: unknown) =>
              Array.isArray(payload)
                ? payload
                    .map((item) =>
                      item &&
                      typeof item === "object" &&
                      "id" in item &&
                      typeof item.id === "string"
                        ? item.id
                        : null,
                    )
                    .filter((id): id is string => id !== null)
                : [],
            ),
          () => [] as string[],
        ).unwrapOr([])
      : [];

  return {
    ok: true,
    reachable: true,
    remoteUrl: cleanedUrl,
    instanceId: null,
    remoteInstanceId: null,
    localAgentRuntimeIds,
    workspaces: workspaces.map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      description: workspace.description ?? "",
    })),
  };
};

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const handleVirtualRemoteWorkspacesRoute = async (
  pathname: string,
  method: string,
  init?: RequestInit,
): Promise<Response> => {
  if (pathname === "/api/remote-workspaces" && method === "GET") {
    const bindings = remoteWebStore.getState().servers.map(toRemoteWorkspaceBinding);

    return jsonResponse({ bindings });
  }
  if (pathname === "/api/remote-workspaces/probe" && method === "POST") {
    const parsed = Result.fromThrowable(
      () => JSON.parse(String(init?.body ?? "{}")) as { remoteUrl?: string; apiKey?: string },
      () => null,
    )();
    if (parsed.isErr() || !parsed.value?.remoteUrl || !parsed.value?.apiKey) {
      return jsonResponse({ error: "请输入远程地址和 API Key" }, 400);
    }
    const probeResult = await ResultAsync.fromPromise(
      probeRemoteWebServer({
        remoteUrl: parsed.value.remoteUrl,
        apiKey: parsed.value.apiKey,
      }),
      (cause) => (cause instanceof Error ? cause.message : "连接远程 Ordine 失败"),
    );

    return probeResult.match(
      (value) => jsonResponse(value),
      (message) => jsonResponse({ error: message }, 502),
    );
  }
  if (pathname === "/api/remote-workspaces" && method === "POST") {
    const parsed = Result.fromThrowable(
      () =>
        JSON.parse(String(init?.body ?? "{}")) as {
          name?: string;
          remoteUrl?: string;
          apiKey?: string;
          remoteWorkspaceId?: string;
        },
      () => null,
    )();
    if (parsed.isErr() || !parsed.value?.remoteUrl || !parsed.value?.apiKey) {
      return jsonResponse({ error: "缺少远程服务器配置" }, 400);
    }
    const probeResult = await ResultAsync.fromPromise(
      probeRemoteWebServer({
        remoteUrl: parsed.value.remoteUrl,
        apiKey: parsed.value.apiKey,
      }),
      (cause) => (cause instanceof Error ? cause.message : "连接远程 Ordine 失败"),
    );
    if (probeResult.isErr()) {
      return jsonResponse({ error: probeResult.error }, 502);
    }
    const matchedWorkspace =
      probeResult.value.workspaces.find(
        (workspace) => workspace.id === parsed.value?.remoteWorkspaceId,
      ) ?? probeResult.value.workspaces[0];
    const saved = remoteWebStore.addOrUpdateServer({
      name: parsed.value.name?.trim() || parsed.value.remoteUrl,
      remoteUrl: parsed.value.remoteUrl,
      apiKey: parsed.value.apiKey,
      remoteWorkspaceId: matchedWorkspace?.id ?? parsed.value.remoteWorkspaceId ?? "default",
      remoteWorkspaceName: matchedWorkspace?.name ?? "Default",
      remoteInstanceId: probeResult.value.remoteInstanceId,
    });

    return jsonResponse({ binding: toRemoteWorkspaceBinding(saved) }, 201);
  }
  const deleteMatch = /^\/api\/remote-workspaces\/([^/]+)$/u.exec(pathname);
  if (deleteMatch && method === "DELETE") {
    const id = decodeURIComponent(deleteMatch[1]!);
    remoteWebStore.removeServer(id);

    return jsonResponse({ deleted: true, id });
  }

  return jsonResponse({ error: "Not found" }, 404);
};

const fetchMergedLocalRemoteBindings = async (): Promise<Response> => {
  const localRes = await ResultAsync.fromPromise(
    globalThis.fetch(`${LOCAL_PROXY_PREFIX}/api/remote-workspaces`),
    () => null,
  ).unwrapOr(null);
  const localBindings =
    localRes && localRes.ok
      ? await ResultAsync.fromPromise(
          localRes
            .json()
            .then((payload: unknown) =>
              payload &&
              typeof payload === "object" &&
              "bindings" in payload &&
              Array.isArray(payload.bindings)
                ? (payload.bindings as RemoteWorkspaceBinding[])
                : [],
            ),
          () => [] as RemoteWorkspaceBinding[],
        ).unwrapOr([])
      : [];
  const webBindings = remoteWebStore.getState().servers.map(toRemoteWorkspaceBinding);

  return jsonResponse({ bindings: mergeRemoteWorkspaceBindings(localBindings, webBindings) });
};

const handleLocalProxyRoute = async (
  localPathname: string,
  search: string,
  method: string,
  init?: RequestInit,
): Promise<Response> => {
  if (localPathname === "/api/remote-workspaces" && method === "GET") {
    return fetchMergedLocalRemoteBindings();
  }
  const deleteMatch = /^\/api\/remote-workspaces\/([^/]+)$/u.exec(localPathname);
  if (deleteMatch && method === "DELETE") {
    const id = decodeURIComponent(deleteMatch[1]!);
    if (remoteWebStore.getState().servers.some((item) => item.id === id)) {
      remoteWebStore.removeServer(id);

      return jsonResponse({ deleted: true, id });
    }
  }

  return globalThis.fetch(`${LOCAL_PROXY_PREFIX}${localPathname}${search}`, init);
};

export const createLocalDevRequest = (): PlatformCapabilities["request"] => {
  const localProxyBase = getLocalProxyBaseUrl();

  return async (input, init) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, localProxyBase);
    const method = (
      init?.method ?? (input instanceof Request ? input.method : "GET")
    ).toUpperCase();
    const localPathname = url.pathname.startsWith(LOCAL_PROXY_PREFIX)
      ? url.pathname.slice(LOCAL_PROXY_PREFIX.length) || "/"
      : url.pathname;

    return handleLocalProxyRoute(localPathname, url.search, method, init);
  };
};

export const createLocalDevPlatform = (
  activeRemoteWorkspace: RemoteWorkspaceBinding | null = null,
): PlatformCapabilities => {
  const localProxyBase = getLocalProxyBaseUrl();
  const activeBase = activeRemoteWorkspace
    ? `${localProxyBase}/api/remote-workspaces/${encodeURIComponent(activeRemoteWorkspace.id)}/proxy`
    : localProxyBase;
  const request = createLocalDevRequest();

  return {
    clientSurface: "web-cloud",
    hasLocalServer: true,
    apiBaseUrl: `${activeBase}/api`,
    localApiBaseUrl: `${localProxyBase}/api`,
    activeRemoteWorkspace,
    request,
    copyText: async (text) => {
      if (!globalThis.navigator?.clipboard?.writeText) {
        throw new Error("Clipboard API is unavailable");
      }
      await globalThis.navigator.clipboard.writeText(text);
    },
    downloadBlob: (blob, filename) => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    },
  };
};

export const createRemoteWebRequest = (
  server: RemoteWebServer,
  options: { hasLocalServer?: boolean } = {},
): PlatformCapabilities["request"] => {
  const virtualOrigin = "https://ordine-web.local";

  return async (input, init) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, virtualOrigin);
    const method = (
      init?.method ?? (input instanceof Request ? input.method : "GET")
    ).toUpperCase();

    if (options.hasLocalServer && url.pathname.startsWith(LOCAL_PROXY_PREFIX)) {
      const localPathname = url.pathname.slice(LOCAL_PROXY_PREFIX.length) || "/";

      return handleLocalProxyRoute(localPathname, url.search, method, init);
    }

    if (
      url.pathname === "/api/remote-workspaces" ||
      url.pathname.startsWith("/api/remote-workspaces/")
    ) {
      if (options.hasLocalServer) {
        return handleLocalProxyRoute(url.pathname, url.search, method, init);
      }

      return handleVirtualRemoteWorkspacesRoute(url.pathname, method, init);
    }

    const basePath = new URL(server.remoteUrl).pathname.replace(/\/+$/u, "");
    const relativePath =
      basePath && url.pathname.startsWith(basePath)
        ? url.pathname.slice(basePath.length) || "/"
        : url.pathname;
    const pathWithQuery = `${relativePath}${url.search}`;

    return buildTargetFetch(
      {
        remoteUrl: server.remoteUrl,
        apiKey: server.apiKey || undefined,
        cliRemoteName: server.cliRemoteName,
      },
      pathWithQuery,
      init,
    );
  };
};

export const createRemoteWebPlatform = (
  server: RemoteWebServer,
  options: { onDisconnect?: () => void; hasLocalServer?: boolean } = {},
): PlatformCapabilities => {
  const cleanedBase = server.remoteUrl.replace(/\/+$/u, "");
  const request = createRemoteWebRequest(server, { hasLocalServer: options.hasLocalServer });
  const localApiBaseUrl = options.hasLocalServer
    ? `${getLocalProxyBaseUrl()}/api`
    : "https://ordine-web.local/api";

  return {
    clientSurface: "web-cloud",
    hasLocalServer: Boolean(options.hasLocalServer),
    disconnectRemoteWorkspace: options.onDisconnect,
    apiBaseUrl: `${cleanedBase}/api`,
    localApiBaseUrl,
    activeRemoteWorkspace: toRemoteWorkspaceBinding(server),
    request,
    copyText: async (text) => {
      if (!globalThis.navigator?.clipboard?.writeText) {
        throw new Error("Clipboard API is unavailable");
      }
      await globalThis.navigator.clipboard.writeText(text);
    },
    downloadBlob: (blob, filename) => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    },
  };
};

export { getLocalProxyBaseUrl };
