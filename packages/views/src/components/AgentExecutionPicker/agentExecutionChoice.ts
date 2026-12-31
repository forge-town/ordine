import type {
  AgentExecutionChoice,
  AgentRuntimeCatalogEntry,
  AgentRuntimePreference,
  Settings,
} from "@repo/schemas";

export const runtimeCatalogEntryIsSelectable = (entry: AgentRuntimeCatalogEntry): boolean =>
  entry.compatibility.supportLevel === "supported" &&
  entry.availability === "launchable" &&
  entry.runtimeConfigId !== null;

export const DEFAULT_FIRST_OUTPUT_TIMEOUT_SECONDS = 180;

const defaultModelId = (entry: AgentRuntimeCatalogEntry): string | undefined =>
  entry.models.find((model) => model.isDefault)?.id ?? entry.models[0]?.id;

const catalogContainsModel = (entry: AgentRuntimeCatalogEntry, model: string): boolean =>
  entry.models.some((candidate) => candidate.id === model);

export const executionChoiceForRuntime = (
  entry: AgentRuntimeCatalogEntry,
  preference?: AgentRuntimePreference,
  legacyDefaultModel?: string,
): AgentExecutionChoice | null => {
  if (!entry.runtimeConfigId) return null;
  const legacyModel = legacyDefaultModel?.trim();
  const model =
    preference?.model ||
    (legacyModel && catalogContainsModel(entry, legacyModel) ? legacyModel : undefined) ||
    defaultModelId(entry);
  const selectedModel = entry.models.find((candidate) => candidate.id === model);
  const reasoningEffort = preference?.reasoningEffort ?? selectedModel?.defaultReasoningEffort;
  const speed = preference?.speed ?? selectedModel?.defaultSpeed;
  const firstOutputTimeoutSeconds =
    preference?.firstOutputTimeoutSeconds ?? DEFAULT_FIRST_OUTPUT_TIMEOUT_SECONDS;

  return {
    runtimeConfigId: entry.runtimeConfigId,
    ...(model ? { model } : {}),
    ...(reasoningEffort ? { reasoningEffort } : {}),
    ...(speed ? { speed } : {}),
    firstOutputTimeoutSeconds,
  };
};

export const resolveAgentExecutionChoice = (
  catalog: AgentRuntimeCatalogEntry[],
  settings: Settings | undefined,
  requestedRuntimeConfigId?: string | null,
  options?: {
    defaultCandidateIds?: readonly string[];
    fallbackRuntimeConfigId?: string | null;
  },
): AgentExecutionChoice | null => {
  const selectable = catalog.filter(runtimeCatalogEntryIsSelectable);
  const candidatePool =
    options?.defaultCandidateIds && options.defaultCandidateIds.length > 0
      ? selectable.filter(
          (candidate) =>
            candidate.runtimeConfigId !== null &&
            options.defaultCandidateIds?.includes(candidate.runtimeConfigId),
        )
      : selectable;
  const pool = candidatePool.length > 0 ? candidatePool : selectable;
  const entry =
    pool.find((candidate) => candidate.runtimeConfigId === requestedRuntimeConfigId) ??
    pool.find((candidate) => candidate.runtimeConfigId === settings?.defaultAgentRuntimeConfigId) ??
    pool.find((candidate) => candidate.runtime === settings?.defaultAgentRuntime) ??
    pool.find((candidate) => candidate.runtimeConfigId === options?.fallbackRuntimeConfigId) ??
    pool[0];
  if (!entry) return null;

  return executionChoiceForRuntime(
    entry,
    settings?.agentRuntimePreferences?.[entry.runtimeConfigId ?? ""],
    settings?.defaultModel,
  );
};

export const changeExecutionRuntime = (
  catalog: AgentRuntimeCatalogEntry[],
  settings: Settings | undefined,
  runtimeConfigId: string,
): AgentExecutionChoice | null => {
  const entry = catalog.find((candidate) => candidate.runtimeConfigId === runtimeConfigId);
  if (!entry || !runtimeCatalogEntryIsSelectable(entry)) return null;

  return executionChoiceForRuntime(
    entry,
    settings?.agentRuntimePreferences?.[runtimeConfigId],
    entry.runtime === settings?.defaultAgentRuntime ? settings.defaultModel : undefined,
  );
};

export const changeExecutionModel = (
  entry: AgentRuntimeCatalogEntry,
  choice: AgentExecutionChoice,
  model: string,
): AgentExecutionChoice => {
  const selectedModel = entry.models.find((candidate) => candidate.id === model);

  return {
    runtimeConfigId: choice.runtimeConfigId,
    model,
    ...(selectedModel?.defaultReasoningEffort
      ? { reasoningEffort: selectedModel.defaultReasoningEffort }
      : {}),
    ...(selectedModel?.defaultSpeed ? { speed: selectedModel.defaultSpeed } : {}),
    ...(choice.firstOutputTimeoutSeconds === undefined
      ? {}
      : { firstOutputTimeoutSeconds: choice.firstOutputTimeoutSeconds }),
  };
};
