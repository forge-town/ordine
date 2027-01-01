import { useCallback, useEffect, useMemo, useRef } from "react";
import { Refine } from "@refinedev/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ResultAsync } from "neverthrow";
import { PlatformProvider } from "@repo/views/platform";
import { GlobalAgentControlProvider } from "@repo/views/GlobalAgentControl";
import { createExecutionDataProvider, executionActivityStore } from "@repo/views/execution";
import { PageLoadingState } from "@repo/views/PageLoadingState";
import { sidebarStore, useActiveRemoteWorkspaceBinding } from "@repo/views/store/sidebarStore";
import { createDesktopAuthoringDataProvider } from "../integrations/refine/dataProvider";
import { DesktopWorkspaceContent } from "../components/DesktopWorkspaceContent";
import {
  createLocalDevPlatform,
  createLocalDevRequest,
  createRemoteWebPlatform,
  createRemoteWebRequest,
  getLocalProxyBaseUrl,
} from "./createRemoteWebPlatform";
import { RemoteWebConnectGate } from "./RemoteWebConnectGate";
import {
  findRemoteServerByQuery,
  remoteWebStore,
  toRemoteWorkspaceBinding,
  useRemoteWebSnapshot,
  type DevCliRemoteSummary,
  type DevLocalServerSummary,
  type RemoteWebServer,
} from "./remoteWebStore";

const readRequestedRemote = (): string | null => {
  if (globalThis.window === undefined) return null;

  return new URLSearchParams(globalThis.window.location.search).get("remote");
};

const clearRequestedRemoteFromUrl = () => {
  if (globalThis.window === undefined) return;
  const url = new URL(globalThis.window.location.href);
  if (!url.searchParams.has("remote")) return;
  url.searchParams.delete("remote");
  globalThis.window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
};

const handleRemoteConnected = (server: RemoteWebServer) => {
  clearRequestedRemoteFromUrl();
  remoteWebStore.selectServer(server.id);
  sidebarStore.getState().setActiveRemoteWorkspace(toRemoteWorkspaceBinding(server));
};

const createScopedQueryClient = (_scopeKey: string) => new QueryClient();

export const RemoteWebShell = () => {
  const requestedRemote = useMemo(readRequestedRemote, []);
  const deepLinkAppliedRef = useRef(false);
  const { activeId, devRemotesLoaded, disconnected, localServer, servers } = useRemoteWebSnapshot();
  const sidebarActiveRemote = useActiveRemoteWorkspaceBinding();
  const hasLocalServer = localServer?.available === true;

  const refreshDevRemotes = useCallback(() => {
    if (!import.meta.env.DEV) {
      remoteWebStore.setDevRemotesLoaded(true);

      return;
    }
    void ResultAsync.fromPromise(
      globalThis.fetch("/__ordine_dev_remotes").then(async (response) => {
        if (!response.ok) {
          return {
            activeRemote: null,
            remotes: [] as DevCliRemoteSummary[],
            localServer: null as DevLocalServerSummary | null,
          };
        }

        return (await response.json()) as {
          activeRemote: string | null;
          remotes: DevCliRemoteSummary[];
          localServer?: DevLocalServerSummary | null;
        };
      }),
      () => ({
        activeRemote: null,
        remotes: [] as DevCliRemoteSummary[],
        localServer: null as DevLocalServerSummary | null,
      }),
    ).then((result) => {
      const payload = result.unwrapOr({
        activeRemote: null,
        remotes: [] as DevCliRemoteSummary[],
        localServer: null,
      });
      remoteWebStore.mergeDevCliRemotes(
        payload.remotes,
        payload.activeRemote,
        payload.localServer ?? null,
      );
    });
  }, []);

  useEffect(() => {
    refreshDevRemotes();
    if (!import.meta.env.DEV || globalThis.window === undefined) return;
    const handleFocus = () => refreshDevRemotes();
    const handleVisibilityChange = () => {
      if (globalThis.document?.visibilityState === "visible") {
        refreshDevRemotes();
      }
    };
    globalThis.window.addEventListener("focus", handleFocus);
    globalThis.document?.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      globalThis.window.removeEventListener("focus", handleFocus);
      globalThis.document?.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [refreshDevRemotes]);

  // If the local desktop server was still starting or its DB briefly restarted, re-probe until discovered.
  useEffect(() => {
    if (!import.meta.env.DEV || hasLocalServer) return;
    const timer = globalThis.setInterval(refreshDevRemotes, 8000);

    return () => globalThis.clearInterval(timer);
  }, [hasLocalServer, refreshDevRemotes]);

  const deepLinkedServer = useMemo(
    () => findRemoteServerByQuery(servers, requestedRemote),
    [requestedRemote, servers],
  );

  // Apply ?remote=<slug> deep link at most once so explicit switching is never overridden.
  useEffect(() => {
    if (deepLinkAppliedRef.current || !deepLinkedServer) return;
    deepLinkAppliedRef.current = true;
    remoteWebStore.selectServer(deepLinkedServer.id);
    sidebarStore.getState().setActiveRemoteWorkspace(toRemoteWorkspaceBinding(deepLinkedServer));
  }, [deepLinkedServer]);

  // When a local desktop server is auto-discovered, sidebarActiveRemote is the single source of truth
  // (null = local workspace; non-null = selected remote server).
  const activeRemoteStoreServer: RemoteWebServer | null = useMemo(() => {
    if (hasLocalServer) {
      if (!sidebarActiveRemote) return null;

      return servers.find((item) => item.id === sidebarActiveRemote.id) ?? null;
    }
    if (disconnected) return null;
    if (activeId) {
      const matched = servers.find((item) => item.id === activeId);
      if (matched) return matched;
    }
    if (!deepLinkAppliedRef.current && deepLinkedServer) return deepLinkedServer;

    return servers[0] ?? null;
  }, [activeId, deepLinkedServer, disconnected, hasLocalServer, servers, sidebarActiveRemote]);

  // Keep remoteWebStore and sidebarStore synchronized in pure remote-only mode (no local server).
  useEffect(() => {
    if (hasLocalServer || !activeRemoteStoreServer) return;
    if (remoteWebStore.getState().activeId !== activeRemoteStoreServer.id) {
      remoteWebStore.selectServer(activeRemoteStoreServer.id);
    }
    const currentBinding = sidebarStore.getState().activeRemoteWorkspace;
    if (currentBinding?.id !== activeRemoteStoreServer.id) {
      sidebarStore
        .getState()
        .setActiveRemoteWorkspace(toRemoteWorkspaceBinding(activeRemoteStoreServer));
    }
  }, [activeRemoteStoreServer, hasLocalServer]);

  useEffect(() => {
    if (hasLocalServer || !sidebarActiveRemote) return;
    if (
      sidebarActiveRemote.id !== activeId &&
      servers.some((item) => item.id === sidebarActiveRemote.id)
    ) {
      clearRequestedRemoteFromUrl();
      remoteWebStore.selectServer(sidebarActiveRemote.id);
    }
  }, [activeId, hasLocalServer, servers, sidebarActiveRemote]);

  const activeTargetKey = hasLocalServer
    ? sidebarActiveRemote
      ? `remote:${sidebarActiveRemote.id}`
      : "local"
    : activeRemoteStoreServer
      ? `remote:${activeRemoteStoreServer.id}`
      : "none";

  // Dedicated QueryClient per target avoids post-mount cancelQueries/removeQueries races
  // that previously aborted freshly mounted /api/pipelines fetches after workspace switches.
  const queryClient = useMemo(() => createScopedQueryClient(activeTargetKey), [activeTargetKey]);

  const previousTargetKeyRef = useRef<string>(activeTargetKey);
  useEffect(() => {
    if (previousTargetKeyRef.current !== activeTargetKey) {
      previousTargetKeyRef.current = activeTargetKey;
      clearRequestedRemoteFromUrl();
      executionActivityStore.getState().reset();
    }

    return () => {
      void queryClient.cancelQueries();
      queryClient.clear();
    };
  }, [activeTargetKey, queryClient]);

  const workspaceRuntime = useMemo(() => {
    if (hasLocalServer) {
      const localProxyBase = getLocalProxyBaseUrl();

      // Case 1: Local workspace active
      if (!sidebarActiveRemote) {
        const request = createLocalDevRequest();
        const platform = createLocalDevPlatform(null);
        const executionProvider = createExecutionDataProvider({
          baseUrl: localProxyBase,
          fetcher: request,
          getHeaders: () => ({}),
          timeoutMs: 15_000,
        });
        const authoringProvider = createDesktopAuthoringDataProvider({
          baseUrl: localProxyBase,
          localBaseUrl: localProxyBase,
          request,
        });

        return { platform, executionProvider, authoringProvider };
      }

      // Case 2: Remote workspace from CLI / browser store while local server is also available
      if (activeRemoteStoreServer) {
        const baseUrl = activeRemoteStoreServer.remoteUrl.replace(/\/+$/u, "");
        const request = createRemoteWebRequest(activeRemoteStoreServer, { hasLocalServer: true });
        const platform = createRemoteWebPlatform(activeRemoteStoreServer, { hasLocalServer: true });
        const executionProvider = createExecutionDataProvider({
          baseUrl,
          fetcher: request,
          getHeaders: (): Record<string, string> =>
            activeRemoteStoreServer.apiKey
              ? {
                  Authorization: `Bearer ${activeRemoteStoreServer.apiKey}`,
                  "X-Ordine-Api-Key": activeRemoteStoreServer.apiKey,
                }
              : {},
          timeoutMs: 45_000,
        });
        const authoringProvider = createDesktopAuthoringDataProvider({
          baseUrl,
          localBaseUrl: localProxyBase,
          request,
        });

        return { platform, executionProvider, authoringProvider };
      }

      // Case 3: Remote workspace stored in the local server's own DB (proxy via local server)
      const activeBaseUrl = `${localProxyBase}/api/remote-workspaces/${encodeURIComponent(sidebarActiveRemote.id)}/proxy`;
      const request = createLocalDevRequest();
      const platform = createLocalDevPlatform(sidebarActiveRemote);
      const executionProvider = createExecutionDataProvider({
        baseUrl: activeBaseUrl,
        fetcher: request,
        getHeaders: () => ({}),
        timeoutMs: 45_000,
      });
      const authoringProvider = createDesktopAuthoringDataProvider({
        baseUrl: activeBaseUrl,
        localBaseUrl: localProxyBase,
        request,
      });

      return { platform, executionProvider, authoringProvider };
    }

    // Pure remote-only web client (no local server discovered)
    if (!activeRemoteStoreServer) return null;
    const baseUrl = activeRemoteStoreServer.remoteUrl.replace(/\/+$/u, "");
    const request = createRemoteWebRequest(activeRemoteStoreServer);
    const platform = createRemoteWebPlatform(activeRemoteStoreServer, {
      onDisconnect: () => {
        clearRequestedRemoteFromUrl();
        sidebarStore.getState().setActiveRemoteWorkspace(null);
        remoteWebStore.disconnect();
      },
    });
    const executionProvider = createExecutionDataProvider({
      baseUrl,
      fetcher: request,
      getHeaders: (): Record<string, string> =>
        activeRemoteStoreServer.apiKey
          ? {
              Authorization: `Bearer ${activeRemoteStoreServer.apiKey}`,
              "X-Ordine-Api-Key": activeRemoteStoreServer.apiKey,
            }
          : {},
      timeoutMs: 45_000,
    });
    const authoringProvider = createDesktopAuthoringDataProvider({
      baseUrl,
      localBaseUrl: baseUrl,
      request,
    });

    return { platform, executionProvider, authoringProvider };
  }, [activeRemoteStoreServer, hasLocalServer, sidebarActiveRemote]);

  if (import.meta.env.DEV && !devRemotesLoaded) {
    return (
      <div className="h-dvh w-full bg-background">
        <PageLoadingState className="h-full" variant="pipelines" />
      </div>
    );
  }

  if (!workspaceRuntime) {
    return (
      <RemoteWebConnectGate
        requestedRemote={requestedRemote}
        servers={servers}
        onConnected={handleRemoteConnected}
      />
    );
  }

  return (
    <QueryClientProvider key={activeTargetKey} client={queryClient}>
      <Refine
        key={activeTargetKey}
        dataProvider={{
          default: workspaceRuntime.authoringProvider,
          execution: workspaceRuntime.executionProvider,
        }}
        options={{ disableTelemetry: true }}
      >
        <PlatformProvider value={workspaceRuntime.platform}>
          <GlobalAgentControlProvider key={activeTargetKey}>
            <DesktopWorkspaceContent />
          </GlobalAgentControlProvider>
        </PlatformProvider>
      </Refine>
    </QueryClientProvider>
  );
};
