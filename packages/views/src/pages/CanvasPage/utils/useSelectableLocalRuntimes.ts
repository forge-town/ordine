import { useMemo } from "react";
import { useCustom, useList } from "@refinedev/core";
import type { AgentRuntime, AgentRuntimeCatalogEntry, AgentRuntimeConfig } from "@repo/schemas";
import { ResourceName } from "../../../constants";
import { useOptionalPlatform } from "../../../platform";
import { runtimeCatalogEntryIsSelectable } from "../../../components/AgentExecutionPicker/agentExecutionChoice";
import {
  getRuntimeCatalogScopeKey,
  readAgentRuntimeCatalogCache,
} from "../../../components/AgentExecutionPicker/agentRuntimeCatalogCache";
import { getAgentRuntimeCatalogData } from "../../../components/AgentExecutionPicker/agentRuntimeCatalogData";

export interface SelectableLocalRuntime {
  id: string;
  name: string;
  runtime: AgentRuntime;
}

export const useSelectableLocalRuntimes = (): SelectableLocalRuntime[] => {
  const platform = useOptionalPlatform();
  const catalogScopeKey = getRuntimeCatalogScopeKey(platform?.activeRemoteWorkspace?.id);
  const { result: runtimesResult } = useList<AgentRuntimeConfig>({
    resource: ResourceName.agentRuntimes,
  });
  const { result: catalogResult } = useCustom<AgentRuntimeCatalogEntry[]>({
    method: "get",
    url: "agentRuntimes/getCatalog",
    queryOptions: { retry: false },
  });

  const savedRuntimes = runtimesResult.data;
  const catalogEntries = useMemo(() => {
    const live = getAgentRuntimeCatalogData(catalogResult?.data);

    return catalogResult?.data === undefined
      ? readAgentRuntimeCatalogCache(undefined, undefined, catalogScopeKey)
      : live;
  }, [catalogResult?.data, catalogScopeKey]);

  return useMemo(() => {
    const byId = new Map<string, SelectableLocalRuntime>();

    for (const entry of catalogEntries) {
      if (!entry.runtimeConfigId || !runtimeCatalogEntryIsSelectable(entry)) continue;
      byId.set(entry.runtimeConfigId, {
        id: entry.runtimeConfigId,
        name: entry.displayName,
        runtime: entry.runtime,
      });
    }

    for (const runtime of savedRuntimes) {
      if (byId.has(runtime.id)) continue;
      byId.set(runtime.id, {
        id: runtime.id,
        name: runtime.name,
        runtime: runtime.type,
      });
    }

    return [...byId.values()];
  }, [catalogEntries, savedRuntimes]);
};
