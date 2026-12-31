import { useEffect, useMemo, useRef, useState } from "react";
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
import { createRemoteWebPlatform, createRemoteWebRequest } from "./createRemoteWebPlatform";
import { RemoteWebConnectGate } from "./RemoteWebConnectGate";
import {
  findRemoteServerByQuery,
  remoteWebStore,
  toRemoteWorkspaceBinding,
  useRemoteWebSnapshot,
  type DevCliRemoteSummary,
  type RemoteWebServer,
} from "./remoteWebStore";

const readRequestedRemote = (): string | null => {
  if (globalThis.window === undefined) return null;

  return new URLSearchParams(globalThis.window.location.search).get("remote");
};

const handleRemoteConnected = (server: RemoteWebServer) => {
  sidebarStore.getState().setActiveRemoteWorkspace(toRemoteWorkspaceBinding(server));
};

export const RemoteWebShell = () => {
  const [queryClient] = useState(() => new QueryClient());
  const requestedRemote = useMemo(readRequestedRemote, []);
  const { activeId, devRemotesLoaded, servers } = useRemoteWebSnapshot();
  const sidebarActiveRemote = useActiveRemoteWorkspaceBinding();

  useEffect(() => {
    if (!import.meta.env.DEV) {
      remoteWebStore.setDevRemotesLoaded(true);

      return;
    }
    void ResultAsync.fromPromise(
      globalThis.fetch("/__ordine_dev_remotes").then(async (response) => {
        if (!response.ok) return { activeRemote: null, remotes: [] as DevCliRemoteSummary[] };

        return (await response.json()) as {
          activeRemote: string | null;
          remotes: DevCliRemoteSummary[];
        };
      }),
      () => ({ activeRemote: null, remotes: [] as DevCliRemoteSummary[] }),
    ).then((result) => {
      const payload = result.unwrapOr({ activeRemote: null, remotes: [] });
      remoteWebStore.mergeDevCliRemotes(payload.remotes, payload.activeRemote);
    });
  }, []);

  const deepLinkedServer = useMemo(
    () => findRemoteServerByQuery(servers, requestedRemote),
    [requestedRemote, servers],
  );

  const activeServer: RemoteWebServer | null = useMemo(() => {
    if (deepLinkedServer) return deepLinkedServer;
    if (activeId) {
      const matched = servers.find((item) => item.id === activeId);
      if (matched) return matched;
    }

    return servers[0] ?? null;
  }, [activeId, deepLinkedServer, servers]);

  // Keep remoteWebStore and sidebarStore synchronized when switching servers from the sidebar or deep link.
  useEffect(() => {
    if (!activeServer) return;
    if (remoteWebStore.getState().activeId !== activeServer.id) {
      remoteWebStore.selectServer(activeServer.id);
    }
    const currentBinding = sidebarStore.getState().activeRemoteWorkspace;
    if (currentBinding?.id !== activeServer.id) {
      sidebarStore.getState().setActiveRemoteWorkspace(toRemoteWorkspaceBinding(activeServer));
    }
  }, [activeServer]);

  useEffect(() => {
    if (!sidebarActiveRemote) return;
    if (
      sidebarActiveRemote.id !== activeId &&
      servers.some((item) => item.id === sidebarActiveRemote.id)
    ) {
      remoteWebStore.selectServer(sidebarActiveRemote.id);
    }
  }, [activeId, servers, sidebarActiveRemote]);

  const previousServerIdRef = useRef<string | null>(activeServer?.id ?? null);
  useEffect(() => {
    const nextId = activeServer?.id ?? null;
    if (previousServerIdRef.current === nextId) return;
    previousServerIdRef.current = nextId;
    executionActivityStore.getState().reset();
    void queryClient.cancelQueries();
    queryClient.clear();
  }, [activeServer?.id, queryClient]);

  const workspaceRuntime = useMemo(() => {
    if (!activeServer) return null;
    const baseUrl = activeServer.remoteUrl.replace(/\/+$/u, "");
    const request = createRemoteWebRequest(activeServer);
    const platform = createRemoteWebPlatform(activeServer);
    const executionProvider = createExecutionDataProvider({
      baseUrl,
      fetcher: request,
      getHeaders: (): Record<string, string> =>
        activeServer.apiKey
          ? {
              Authorization: `Bearer ${activeServer.apiKey}`,
              "X-Ordine-Api-Key": activeServer.apiKey,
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
  }, [activeServer]);

  if (import.meta.env.DEV && !devRemotesLoaded && !activeServer) {
    return (
      <div className="h-dvh w-full bg-background">
        <PageLoadingState className="h-full" variant="pipelines" />
      </div>
    );
  }

  if (!activeServer || !workspaceRuntime) {
    return (
      <RemoteWebConnectGate
        requestedRemote={requestedRemote}
        servers={servers}
        onConnected={handleRemoteConnected}
      />
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <Refine
        key={activeServer.id}
        dataProvider={{
          default: workspaceRuntime.authoringProvider,
          execution: workspaceRuntime.executionProvider,
        }}
        options={{ disableTelemetry: true }}
      >
        <PlatformProvider value={workspaceRuntime.platform}>
          <GlobalAgentControlProvider key={activeServer.id}>
            <DesktopWorkspaceContent />
          </GlobalAgentControlProvider>
        </PlatformProvider>
      </Refine>
    </QueryClientProvider>
  );
};
