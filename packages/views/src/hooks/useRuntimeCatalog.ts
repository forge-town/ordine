import { useEffect, useMemo } from "react";
import { useCustom } from "@refinedev/core";
import type { AgentRuntimeCatalogEntry } from "@repo/schemas";
import {
  getRuntimeCatalogScopeKey,
  readAgentRuntimeCatalogCache,
  writeAgentRuntimeCatalogCache,
} from "../components/AgentExecutionPicker/agentRuntimeCatalogCache";
import { getAgentRuntimeCatalogData } from "../components/AgentExecutionPicker/agentRuntimeCatalogData";
import { useOptionalPlatform } from "../platform";

const GLOBAL_RUNTIME_CATALOG_QUERY_OPTIONS = {
  staleTime: Number.POSITIVE_INFINITY,
  gcTime: Number.POSITIVE_INFINITY,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
  refetchOnMount: false,
  retry: false,
} as const;

export const useRuntimeCatalog = () => {
  const platform = useOptionalPlatform();
  const scopeKey = getRuntimeCatalogScopeKey(platform?.activeRemoteWorkspace?.id);
  const { result, query } = useCustom<AgentRuntimeCatalogEntry[]>({
    method: "get",
    url: "agentRuntimes/getCatalog",
    queryOptions: GLOBAL_RUNTIME_CATALOG_QUERY_OPTIONS,
  });

  const cachedCatalog = useMemo(
    () => readAgentRuntimeCatalogCache(undefined, undefined, scopeKey),
    [scopeKey],
  );
  const hasLiveCatalog = result?.data !== undefined;
  const liveCatalog = useMemo(() => getAgentRuntimeCatalogData(result?.data), [result?.data]);

  useEffect(() => {
    if (hasLiveCatalog) {
      writeAgentRuntimeCatalogCache(liveCatalog, undefined, undefined, scopeKey);
    }
  }, [hasLiveCatalog, liveCatalog, scopeKey]);

  const catalog = hasLiveCatalog ? liveCatalog : cachedCatalog;
  const isLoading = Boolean(query?.isLoading) && catalog.length === 0;

  return {
    catalog,
    hasLiveCatalog,
    isLoading,
    query,
    refetch: () => query?.refetch?.(),
    scopeKey,
  };
};
