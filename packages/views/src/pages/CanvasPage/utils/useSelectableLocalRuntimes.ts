import { useMemo } from "react";
import { useList } from "@refinedev/core";
import type { AgentRuntime, AgentRuntimeConfig } from "@repo/schemas";
import { ResourceName } from "../../../constants";
import { useRuntimeCatalog } from "../../../hooks/useRuntimeCatalog";
import { runtimeCatalogEntryIsSelectable } from "../../../components/AgentExecutionPicker/agentExecutionChoice";

export interface SelectableLocalRuntime {
  id: string;
  name: string;
  runtime: AgentRuntime;
}

export const useSelectableLocalRuntimes = (): SelectableLocalRuntime[] => {
  const { result: runtimesResult } = useList<AgentRuntimeConfig>({
    resource: ResourceName.agentRuntimes,
  });
  const { catalog: catalogEntries } = useRuntimeCatalog();

  const savedRuntimes = runtimesResult.data;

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
