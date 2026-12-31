import { Result, ResultAsync } from "neverthrow";
import type { PlatformCapabilities } from "@repo/views/platform";
import { remoteWebStore, toRemoteWorkspaceBinding, type RemoteWebServer } from "./remoteWebStore";

export interface ProbedWorkspaceSummary {
  id: string;
  name: string;
  description: string;
}

export interface RemoteWebProbeResponse {
  reachable: true;
  remoteUrl: string;
  remoteInstanceId: string | null;
  workspaces: ProbedWorkspaceSummary[];
}

const REMOTE_PROXY_PREFIX = "/__ordine_remote_proxy";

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
  const [healthRes, workspacesRes] = await Promise.all([
    buildTargetFetch({ remoteUrl: cleanedUrl, apiKey: trimmedKey }, "/health"),
    buildTargetFetch({ remoteUrl: cleanedUrl, apiKey: trimmedKey }, "/api/workspaces"),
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

  return {
    reachable: true,
    remoteUrl: cleanedUrl,
    remoteInstanceId: null,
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

export const createRemoteWebRequest = (
  server: RemoteWebServer,
): PlatformCapabilities["request"] => {
  const virtualOrigin = "https://ordine-web.local";

  return async (input, init) => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(raw, virtualOrigin);
    const method = (
      init?.method ?? (input instanceof Request ? input.method : "GET")
    ).toUpperCase();

    if (
      url.pathname === "/api/remote-workspaces" ||
      url.pathname.startsWith("/api/remote-workspaces/")
    ) {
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

export const createRemoteWebPlatform = (server: RemoteWebServer): PlatformCapabilities => {
  const cleanedBase = server.remoteUrl.replace(/\/+$/u, "");
  const request = createRemoteWebRequest(server);

  return {
    apiBaseUrl: `${cleanedBase}/api`,
    localApiBaseUrl: "https://ordine-web.local/api",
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
