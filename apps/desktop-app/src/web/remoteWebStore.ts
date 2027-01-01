import { useSyncExternalStore } from "react";
import { Result } from "neverthrow";
import { z } from "zod";
import type { PlatformCapabilities } from "@repo/views/platform";

export type RemoteWorkspaceBinding = NonNullable<PlatformCapabilities["activeRemoteWorkspace"]>;

const STORAGE_KEY = "ordine.web.remotes.v1";

export const RemoteWebServerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  remoteUrl: z.string().min(1),
  authMode: z.enum(["browser-key", "dev-cli-remote"]).default("browser-key"),
  apiKey: z.string().default(""),
  cliRemoteName: z.string().optional(),
  apiKeyPrefix: z.string().min(1),
  apiKeyLastFour: z.string().min(1),
  remoteWorkspaceId: z.string().min(1).default("default"),
  remoteWorkspaceName: z.string().min(1).default("Default"),
  remoteInstanceId: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RemoteWebServer = z.infer<typeof RemoteWebServerSchema>;

const PersistedRemoteWebStateSchema = z.object({
  activeId: z.string().nullable(),
  servers: z.array(RemoteWebServerSchema),
});

export interface DevCliRemoteSummary {
  name: string;
  remoteUrl: string;
  workspaceId: string;
  apiKeyPrefix: string;
  apiKeyLastFour: string;
  updatedAt: string;
}

export interface DevLocalServerSummary {
  available: boolean;
  instanceId: string | null;
}

export interface RemoteWebSnapshot {
  activeId: string | null;
  servers: RemoteWebServer[];
  devRemotesLoaded: boolean;
  disconnected: boolean;
  localServer: DevLocalServerSummary | null;
}

const normalizeUrl = (url: string): string => url.trim().replace(/\/+$/u, "");

const extractNodeSlug = (remoteUrl: string): string | null => {
  const parsed = Result.fromThrowable(
    () => new URL(remoteUrl),
    () => null,
  )();
  if (parsed.isErr() || !parsed.value) return null;
  const segments = parsed.value.pathname.split("/").filter(Boolean);
  const nodesIdx = segments.indexOf("nodes");
  if (nodesIdx !== -1 && segments[nodesIdx + 1]) {
    return segments[nodesIdx + 1]!;
  }

  return parsed.value.hostname;
};

export const findRemoteServerByQuery = (
  servers: readonly RemoteWebServer[],
  query: string | null | undefined,
): RemoteWebServer | null => {
  const target = query?.trim().toLowerCase();
  if (!target) return null;

  return (
    servers.find((server) => server.id.toLowerCase() === target) ??
    servers.find((server) => server.cliRemoteName?.toLowerCase() === target) ??
    servers.find((server) => server.name.toLowerCase() === target) ??
    servers.find((server) => extractNodeSlug(server.remoteUrl)?.toLowerCase() === target) ??
    null
  );
};

export const toRemoteWorkspaceBinding = (server: RemoteWebServer): RemoteWorkspaceBinding => ({
  id: server.id,
  name: server.name,
  remoteUrl: server.remoteUrl,
  apiKeyPrefix: server.apiKeyPrefix,
  apiKeyLastFour: server.apiKeyLastFour,
  remoteWorkspaceId: server.remoteWorkspaceId,
  remoteWorkspaceName: server.remoteWorkspaceName,
  remoteInstanceId: server.remoteInstanceId,
  createdAt: server.createdAt,
  updatedAt: server.updatedAt,
});

const loadInitialState = (): { activeId: string | null; servers: RemoteWebServer[] } => {
  if (globalThis.localStorage === undefined) {
    return { activeId: null, servers: [] };
  }
  const raw = Result.fromThrowable(
    () => globalThis.localStorage.getItem(STORAGE_KEY),
    () => null,
  )().unwrapOr(null);
  if (!raw) return { activeId: null, servers: [] };
  const parsedJson = Result.fromThrowable(
    () => JSON.parse(raw) as unknown,
    () => null,
  )().unwrapOr(null);
  const validated = PersistedRemoteWebStateSchema.safeParse(parsedJson);
  if (!validated.success) return { activeId: null, servers: [] };

  return {
    activeId: validated.data.activeId,
    servers: validated.data.servers.filter((server) => server.authMode === "browser-key"),
  };
};

const persistState = (state: { activeId: string | null; servers: RemoteWebServer[] }) => {
  if (globalThis.localStorage === undefined) return;
  const persistable = {
    activeId: state.activeId,
    servers: state.servers.filter((server) => server.authMode === "browser-key"),
  };
  Result.fromThrowable(
    () => {
      globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
    },
    () => undefined,
  )();
};

const initial = loadInitialState();
const listeners = new Set<() => void>();
const stateBox: { current: RemoteWebSnapshot } = {
  current: {
    activeId: initial.activeId,
    servers: initial.servers,
    devRemotesLoaded: false,
    disconnected: false,
    localServer: null,
  },
};

const emit = (next: RemoteWebSnapshot) => {
  stateBox.current = next;
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const remoteWebStore = {
  getState: (): RemoteWebSnapshot => stateBox.current,
  setDevRemotesLoaded: (loaded: boolean) => {
    if (stateBox.current.devRemotesLoaded === loaded) return;
    emit({ ...stateBox.current, devRemotesLoaded: loaded });
  },
  addOrUpdateServer: (input: {
    id?: string;
    name: string;
    remoteUrl: string;
    apiKey: string;
    remoteWorkspaceId?: string;
    remoteWorkspaceName?: string;
    remoteInstanceId?: string | null;
  }): RemoteWebServer => {
    const now = new Date().toISOString();
    const cleanedUrl = normalizeUrl(input.remoteUrl);
    const trimmedKey = input.apiKey.trim();
    const current = stateBox.current;
    const existing =
      (input.id ? current.servers.find((item) => item.id === input.id) : undefined) ??
      current.servers.find(
        (item) =>
          item.authMode === "browser-key" &&
          item.remoteUrl === cleanedUrl &&
          item.remoteWorkspaceId === (input.remoteWorkspaceId ?? "default"),
      );
    const nextServer: RemoteWebServer = {
      id: existing?.id ?? input.id ?? `remote_${crypto.randomUUID()}`,
      name: input.name.trim(),
      remoteUrl: cleanedUrl,
      authMode: "browser-key",
      apiKey: trimmedKey,
      apiKeyPrefix: trimmedKey.slice(0, Math.min(8, trimmedKey.length)),
      apiKeyLastFour: trimmedKey.slice(-Math.min(4, trimmedKey.length)),
      remoteWorkspaceId: input.remoteWorkspaceId?.trim() || "default",
      remoteWorkspaceName: input.remoteWorkspaceName?.trim() || "Default",
      remoteInstanceId: input.remoteInstanceId ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const nextServers = [
      ...current.servers.filter((item) => item.id !== nextServer.id),
      nextServer,
    ];
    const nextState: RemoteWebSnapshot = {
      ...current,
      activeId: nextServer.id,
      servers: nextServers,
      disconnected: false,
    };
    persistState(nextState);
    emit(nextState);

    return nextServer;
  },
  mergeDevCliRemotes: (
    remotes: readonly DevCliRemoteSummary[],
    activeRemoteName: string | null,
    localServer: DevLocalServerSummary | null = null,
  ) => {
    const current = stateBox.current;
    const browserServers = current.servers.filter((server) => server.authMode === "browser-key");
    const devServers: RemoteWebServer[] = remotes
      .filter(
        (remote) =>
          !browserServers.some(
            (existing) =>
              existing.remoteUrl === normalizeUrl(remote.remoteUrl) &&
              existing.remoteWorkspaceId === remote.workspaceId,
          ),
      )
      .map((remote) => ({
        id: `cli_remote_${remote.name}`,
        name: remote.name,
        remoteUrl: normalizeUrl(remote.remoteUrl),
        authMode: "dev-cli-remote",
        apiKey: "",
        cliRemoteName: remote.name,
        apiKeyPrefix: remote.apiKeyPrefix || "ord_",
        apiKeyLastFour: remote.apiKeyLastFour || "****",
        remoteWorkspaceId: remote.workspaceId || "default",
        remoteWorkspaceName: remote.workspaceId || "Default",
        remoteInstanceId: null,
        createdAt: remote.updatedAt,
        updatedAt: remote.updatedAt,
      }));
    const merged = [...browserServers, ...devServers];
    const currentActiveId = current.activeId;
    const activeValid = Boolean(
      currentActiveId && merged.some((item) => item.id === currentActiveId),
    );
    const defaultCliActive = activeRemoteName
      ? (merged.find((item) => item.cliRemoteName === activeRemoteName)?.id ?? null)
      : null;
    emit({
      servers: merged,
      activeId: current.disconnected
        ? null
        : activeValid
          ? currentActiveId
          : (defaultCliActive ?? merged[0]?.id ?? null),
      devRemotesLoaded: true,
      disconnected: current.disconnected,
      localServer,
    });
  },
  selectServer: (id: string | null) => {
    const nextState: RemoteWebSnapshot = {
      ...stateBox.current,
      activeId: id,
      disconnected: id === null,
    };
    persistState(nextState);
    emit(nextState);
  },
  disconnect: () => {
    const nextState: RemoteWebSnapshot = {
      ...stateBox.current,
      activeId: null,
      disconnected: true,
    };
    persistState(nextState);
    emit(nextState);
  },
  removeServer: (id: string) => {
    const current = stateBox.current;
    const remaining = current.servers.filter((item) => item.id !== id);
    const nextActiveId = current.activeId === id ? (remaining[0]?.id ?? null) : current.activeId;
    const nextState: RemoteWebSnapshot = {
      ...current,
      activeId: nextActiveId,
      servers: remaining,
      disconnected: nextActiveId === null,
    };
    persistState(nextState);
    emit(nextState);
  },
};

export const useRemoteWebSnapshot = (): RemoteWebSnapshot =>
  useSyncExternalStore(subscribe, remoteWebStore.getState, remoteWebStore.getState);
