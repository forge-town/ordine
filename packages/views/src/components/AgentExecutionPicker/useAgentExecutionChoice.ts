import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCustom, useOne, useUpdate } from "@refinedev/core";
import type {
  AgentExecutionChoice,
  AgentRuntimeCatalogEntry,
  AgentRuntimePreference,
  AgentRuntimePreferences,
  Settings,
} from "@repo/schemas";
import { ResourceName } from "../../constants";
import { useOptionalPlatform } from "../../platform";
import {
  changeExecutionRuntime,
  resolveAgentExecutionChoice,
  runtimeCatalogEntryIsSelectable,
} from "./agentExecutionChoice";
import {
  getRuntimeCatalogScopeKey,
  readAgentRuntimeCatalogCache,
  writeAgentRuntimeCatalogCache,
} from "./agentRuntimeCatalogCache";
import { getAgentRuntimeCatalogData } from "./agentRuntimeCatalogData";

interface UseAgentExecutionChoiceOptions {
  allowedRuntimeIds?: readonly string[];
  defaultCandidateIds?: readonly string[];
  fallbackRuntimeConfigId?: string | null;
  requestedRuntimeConfigId?: string | null;
}

export const useAgentExecutionChoice = ({
  allowedRuntimeIds,
  defaultCandidateIds,
  fallbackRuntimeConfigId,
  requestedRuntimeConfigId,
}: UseAgentExecutionChoiceOptions = {}) => {
  const platform = useOptionalPlatform();
  const catalogScopeKey = getRuntimeCatalogScopeKey(platform?.activeRemoteWorkspace?.id);
  const { result: catalogResult, query: catalogQuery } = useCustom<AgentRuntimeCatalogEntry[]>({
    method: "get",
    url: "agentRuntimes/getCatalog",
  });
  const { result: settings, query: settingsQuery } = useOne<Settings>({
    id: "default",
    resource: ResourceName.settings,
  });
  const { mutate: updateSettings, mutation: updateMutation } = useUpdate();
  const [localChoice, setLocalChoice] = useState<AgentExecutionChoice | null>(null);
  const cachedCatalog = useMemo(
    () => readAgentRuntimeCatalogCache(undefined, undefined, catalogScopeKey),
    [catalogScopeKey],
  );
  const preferencesRef = useRef<AgentRuntimePreferences>({});
  useEffect(() => {
    setLocalChoice(null);
  }, [catalogScopeKey]);
  const liveCatalog = useMemo(
    () => getAgentRuntimeCatalogData(catalogResult?.data),
    [catalogResult?.data],
  );
  const hasLiveCatalog = catalogResult?.data !== undefined;
  const availableCatalog = hasLiveCatalog ? liveCatalog : cachedCatalog;
  const catalog = useMemo(
    () =>
      allowedRuntimeIds === undefined
        ? availableCatalog
        : availableCatalog.filter(
            (entry) =>
              entry.runtimeConfigId !== null && allowedRuntimeIds.includes(entry.runtimeConfigId),
          ),
    [availableCatalog, allowedRuntimeIds],
  );
  useEffect(() => {
    if (hasLiveCatalog) {
      writeAgentRuntimeCatalogCache(liveCatalog, undefined, undefined, catalogScopeKey);
    }
  }, [catalogScopeKey, hasLiveCatalog, liveCatalog]);
  useEffect(() => {
    if (!updateMutation.isPending) {
      preferencesRef.current = settings?.agentRuntimePreferences ?? {};
    }
  }, [settings?.agentRuntimePreferences, updateMutation.isPending]);
  const persistedChoice = useMemo(
    () =>
      resolveAgentExecutionChoice(catalog, settings, requestedRuntimeConfigId, {
        defaultCandidateIds,
        fallbackRuntimeConfigId,
      }),
    [catalog, defaultCandidateIds, fallbackRuntimeConfigId, requestedRuntimeConfigId, settings],
  );
  const localEntry = catalog.find(
    (entry) => entry.runtimeConfigId === localChoice?.runtimeConfigId,
  );
  const explicitChoice =
    localChoice && localEntry && runtimeCatalogEntryIsSelectable(localEntry) ? localChoice : null;
  const choice = explicitChoice ?? persistedChoice;

  const persistChoice = useCallback(
    (nextChoice: AgentExecutionChoice) => {
      const entry = catalog.find(
        (candidate) => candidate.runtimeConfigId === nextChoice.runtimeConfigId,
      );
      if (!entry || !runtimeCatalogEntryIsSelectable(entry)) return;
      setLocalChoice(nextChoice);
      const preference: AgentRuntimePreference = {
        ...(nextChoice.model ? { model: nextChoice.model } : {}),
        ...(nextChoice.reasoningEffort ? { reasoningEffort: nextChoice.reasoningEffort } : {}),
        ...(nextChoice.speed ? { speed: nextChoice.speed } : {}),
        ...(nextChoice.firstOutputTimeoutSeconds === undefined
          ? {}
          : { firstOutputTimeoutSeconds: nextChoice.firstOutputTimeoutSeconds }),
      };
      const nextPreferences = {
        ...preferencesRef.current,
        [nextChoice.runtimeConfigId]: preference,
      };
      preferencesRef.current = nextPreferences;
      updateSettings(
        {
          errorNotification: false,
          id: "default",
          resource: ResourceName.settings,
          successNotification: false,
          values: {
            defaultAgentRuntime: entry.runtime,
            defaultAgentRuntimeConfigId: nextChoice.runtimeConfigId,
            defaultModel: nextChoice.model ?? settings?.defaultModel ?? "",
            agentRuntimePreferences: nextPreferences,
          },
        },
        {
          onError: () => {
            preferencesRef.current = settings?.agentRuntimePreferences ?? {};
            setLocalChoice(null);
          },
        },
      );
    },
    [catalog, settings, updateSettings],
  );

  const selectRuntime = useCallback(
    (runtimeConfigId: string) => {
      const nextChoice = changeExecutionRuntime(catalog, settings, runtimeConfigId);
      if (nextChoice) persistChoice(nextChoice);
    },
    [catalog, persistChoice, settings],
  );

  return {
    catalog,
    catalogQuery,
    choice,
    explicitChoice,
    isLoading: (catalog.length === 0 && catalogQuery.isLoading) || settingsQuery.isLoading,
    isSaving: updateMutation.isPending,
    persistChoice,
    selectRuntime,
    settings,
  };
};
