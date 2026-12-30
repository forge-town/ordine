import { useEffect, useMemo, useRef, useState } from "react";
import { Refine } from "@refinedev/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PlatformProvider } from "@repo/views/platform";
import { GlobalAgentControlProvider } from "@repo/views/GlobalAgentControl";
import { createExecutionDataProvider, executionActivityStore } from "@repo/views/execution";
import { useActiveRemoteWorkspaceBinding } from "@repo/views/store/sidebarStore";
import { useDesktopCredentials } from "../integrations/sidecar/DesktopSessionContext";
import { createDesktopPlatform, createDesktopRequest } from "../integrations/platform";
import { DesktopWorkspaceContent } from "./DesktopWorkspaceContent";
import { createDesktopAuthoringDataProvider } from "../integrations/refine/dataProvider";

export const DesktopWorkspace = () => {
  const credentials = useDesktopCredentials();
  const [queryClient] = useState(() => new QueryClient());
  const activeRemoteWorkspace = useActiveRemoteWorkspaceBinding();

  const localBaseUrl = credentials.baseUrl.replace(/\/+$/, "");
  const activeBaseUrl = activeRemoteWorkspace
    ? `${localBaseUrl}/api/remote-workspaces/${encodeURIComponent(activeRemoteWorkspace.id)}/proxy`
    : localBaseUrl;
  const previousActiveBaseUrlRef = useRef(activeBaseUrl);

  useEffect(() => {
    if (previousActiveBaseUrlRef.current === activeBaseUrl) return;
    previousActiveBaseUrlRef.current = activeBaseUrl;
    executionActivityStore.getState().reset();
    const shouldClearQuery = (query: { queryKey: readonly unknown[] }) => {
      const key = query.queryKey;
      if (key[0] === "remote-workspaces") return false;
      if (JSON.stringify(key).includes('"workspaces"')) return false;

      return true;
    };
    void queryClient.cancelQueries({ predicate: shouldClearQuery });
    queryClient.removeQueries({ predicate: shouldClearQuery });
    void queryClient.invalidateQueries({ predicate: shouldClearQuery });
  }, [activeBaseUrl, queryClient]);

  const provider = useMemo(
    () =>
      createExecutionDataProvider({
        baseUrl: activeBaseUrl,
        fetcher: createDesktopRequest({
          baseUrl: credentials.baseUrl,
          appToken: credentials.appToken,
        }),
        getHeaders: () => ({
          "X-Desktop-Token": credentials.appToken,
        }),
        timeoutMs: activeRemoteWorkspace ? 45_000 : 15_000,
      }),
    [activeBaseUrl, activeRemoteWorkspace, credentials.baseUrl, credentials.appToken],
  );
  const platform = useMemo(
    () =>
      createDesktopPlatform(
        { baseUrl: credentials.baseUrl, appToken: credentials.appToken },
        {
          apiBaseUrl: `${activeBaseUrl}/api`,
          activeRemoteWorkspace,
        },
      ),
    [activeBaseUrl, activeRemoteWorkspace, credentials.baseUrl, credentials.appToken],
  );
  const authoringProvider = useMemo(
    () =>
      createDesktopAuthoringDataProvider({
        baseUrl: activeBaseUrl,
        localBaseUrl,
        request: platform.request,
      }),
    [activeBaseUrl, localBaseUrl, platform.request],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <Refine
        dataProvider={{ default: authoringProvider, execution: provider }}
        options={{ disableTelemetry: true }}
      >
        <PlatformProvider value={platform}>
          <GlobalAgentControlProvider key={activeBaseUrl}>
            <DesktopWorkspaceContent />
          </GlobalAgentControlProvider>
        </PlatformProvider>
      </Refine>
    </QueryClientProvider>
  );
};
