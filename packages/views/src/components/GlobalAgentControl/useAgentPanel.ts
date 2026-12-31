import { type FormEvent, type KeyboardEvent, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePlatform } from "../../platform";
import { changeExecutionRuntime, useAgentExecutionChoice } from "../AgentExecutionPicker";
import { useAgentControl } from "./GlobalAgentControlProvider";
import { isCanvasChangeSetVisible } from "./agentPanelStatus";

export const useAgentPanel = () => {
  const { t } = useTranslation();

  const platform = usePlatform();

  const capabilities = useAgentControl((state) => state.capabilities);

  const isDrawerOpen = useAgentControl((state) => state.isDrawerOpen);

  const storedExecutionChoice = useAgentControl((state) => state.executionChoice);

  const sessionExecutionChoice = useAgentControl((state) => state.sessionExecutionChoice);

  const threads = useAgentControl((state) => state.threads);

  const activeThreadId = useAgentControl((state) => state.activeThreadId);

  const currentRunId = useAgentControl((state) => state.currentRunId);

  const messages = useAgentControl((state) => state.messages);

  const events = useAgentControl((state) => state.events);

  const actions = useAgentControl((state) => state.actions);

  const approvals = useAgentControl((state) => state.approvals);

  const changeSets = useAgentControl((state) => state.changeSets);

  const draft = useAgentControl((state) => state.draft);

  const streamingText = useAgentControl((state) => state.streamingText);

  const streamingThinking = useAgentControl((state) => state.streamingThinking);

  const isThinking = useAgentControl((state) => state.isThinking);

  const liveTools = useAgentControl((state) => state.liveTools);

  const liveSegments = useAgentControl((state) => state.liveSegments);

  const runSegmentsByRunId = useAgentControl((state) => state.runSegmentsByRunId);

  const livePhase = useAgentControl((state) => state.livePhase);

  const suggestedNavigationPath = useAgentControl((state) => state.suggestedNavigationPath);

  const openSuggestedNavigation = useAgentControl((state) => state.openSuggestedNavigation);

  const dismissSuggestedNavigation = useAgentControl((state) => state.dismissSuggestedNavigation);

  const isRunning = useAgentControl((state) => state.isRunning);

  const isBootstrapping = useAgentControl((state) => state.isBootstrapping);

  const error = useAgentControl((state) => state.error);

  const setDraft = useAgentControl((state) => state.setDraft);

  const setExecutionChoice = useAgentControl((state) => state.setExecutionChoice);

  const setSessionExecutionChoice = useAgentControl((state) => state.setSessionExecutionChoice);

  const selectThread = useAgentControl((state) => state.selectThread);

  const newThread = useAgentControl((state) => state.newThread);

  const submit = useAgentControl((state) => state.submit);

  const stop = useAgentControl((state) => state.stop);

  const applyChangeSet = useAgentControl((state) => state.applyChangeSet);

  const rejectChangeSet = useAgentControl((state) => state.rejectChangeSet);

  const supportedRuntimes = useMemo(
    () => capabilities?.runtimes.filter((runtime) => runtime.supported) ?? [],
    [capabilities?.runtimes],
  );

  const supportedRuntimeIds = useMemo(
    () => supportedRuntimes.map((runtime) => runtime.runtimeConfigId),
    [supportedRuntimes],
  );

  const fallbackRuntimeId =
    supportedRuntimes.find((runtime) => runtime.runtime === "codex")?.runtimeConfigId ??
    supportedRuntimes.find((runtime) => runtime.runtime === "pi-agent")?.runtimeConfigId ??
    supportedRuntimes[0]?.runtimeConfigId ??
    null;

  const sessionRuntimeSupported =
    sessionExecutionChoice !== null &&
    supportedRuntimes.some(
      (runtime) => runtime.runtimeConfigId === sessionExecutionChoice.runtimeConfigId,
    );

  const {
    catalog: executionCatalog,
    catalogQuery,
    choice: executionChoice,
    isLoading: isExecutionChoiceLoading,
    persistChoice: rawPersistChoice,
    selectRuntime: rawSelectRuntime,
    settings,
  } = useAgentExecutionChoice({
    defaultCandidateIds: supportedRuntimeIds,
    fallbackRuntimeConfigId: fallbackRuntimeId,
    requestedRuntimeConfigId: sessionRuntimeSupported
      ? sessionExecutionChoice.runtimeConfigId
      : null,
  });

  const persistChoice = (
    nextChoice: NonNullable<typeof executionChoice>,
    changedFields?: Array<keyof NonNullable<typeof executionChoice>>,
  ) => {
    setSessionExecutionChoice(nextChoice);
    rawPersistChoice(nextChoice);
    void changedFields;
  };

  const selectRuntime = (runtimeConfigId: string) => {
    const next = changeExecutionRuntime(executionCatalog, settings, runtimeConfigId);
    if (next) {
      setSessionExecutionChoice(next);
      rawPersistChoice(next);

      return;
    }
    setSessionExecutionChoice(null);
    rawSelectRuntime(runtimeConfigId);
  };

  useEffect(() => {
    if (!isDrawerOpen) return;
    void catalogQuery.refetch();
  }, [catalogQuery, isDrawerOpen]);

  const runtimeDisabledReasons = useMemo(
    () =>
      Object.fromEntries(
        executionCatalog.flatMap((entry) => {
          if (!entry.runtimeConfigId) return [];
          const capability = capabilities?.runtimes.find(
            (runtime) => runtime.runtimeConfigId === entry.runtimeConfigId,
          );

          return capability?.supported
            ? []
            : [
                [
                  entry.runtimeConfigId,
                  capability?.reason ?? t("agentControl.runtimeUnavailable"),
                ] as const,
              ];
        }),
      ),
    [capabilities?.runtimes, executionCatalog, t],
  );

  const mergedExecutionChoice = useMemo(() => {
    if (!executionChoice) return storedExecutionChoice;
    if (
      sessionRuntimeSupported &&
      sessionExecutionChoice &&
      executionChoice.runtimeConfigId === sessionExecutionChoice.runtimeConfigId
    ) {
      return {
        ...executionChoice,
        ...(sessionExecutionChoice.model ? { model: sessionExecutionChoice.model } : {}),
        ...(sessionExecutionChoice.reasoningEffort
          ? { reasoningEffort: sessionExecutionChoice.reasoningEffort }
          : {}),
        ...(sessionExecutionChoice.speed ? { speed: sessionExecutionChoice.speed } : {}),
      };
    }

    return executionChoice;
  }, [executionChoice, sessionExecutionChoice, sessionRuntimeSupported, storedExecutionChoice]);

  const selectableExecutionChoice =
    mergedExecutionChoice &&
    capabilities?.runtimes.some(
      (runtime) =>
        runtime.runtimeConfigId === mergedExecutionChoice.runtimeConfigId && runtime.supported,
    )
      ? mergedExecutionChoice
      : storedExecutionChoice;

  const pendingApprovals = approvals.filter((approval) => approval.status === "pending");

  const visibleChangeSets = changeSets.filter((changeSet) =>
    isCanvasChangeSetVisible(changeSet.status),
  );

  const recentActions = useMemo(() => [...actions].slice(-12).reverse(), [actions]);

  const recentRuntimeEvents = useMemo(
    () =>
      events
        .filter(({ event }) => event.type === "diagnostic" || event.type === "terminal")
        .slice(-6)
        .reverse(),
    [events],
  );

  const visibleRuntimeEvents = currentRunId ? [] : recentRuntimeEvents;

  const latestTerminalStatus = useMemo(() => {
    const latest = [...events].reverse().find(({ event }) => event.type === "terminal")?.event;

    return latest?.type === "terminal" ? latest.status : null;
  }, [events]);

  const disabled = !capabilities?.enabled || supportedRuntimes.length === 0;

  const statusLabel = error
    ? t("agentControl.status.failed")
    : isRunning
      ? t("agentControl.status.working")
      : latestTerminalStatus
        ? t(`agentControl.status.${latestTerminalStatus}`)
        : t("agentControl.status.ready");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit();
  };

  useEffect(() => {
    if (!selectableExecutionChoice) return;
    const isSameChoice =
      storedExecutionChoice !== null &&
      storedExecutionChoice.runtimeConfigId === selectableExecutionChoice.runtimeConfigId &&
      storedExecutionChoice.model === selectableExecutionChoice.model &&
      storedExecutionChoice.reasoningEffort === selectableExecutionChoice.reasoningEffort &&
      storedExecutionChoice.speed === selectableExecutionChoice.speed &&
      storedExecutionChoice.firstOutputTimeoutSeconds ===
        selectableExecutionChoice.firstOutputTimeoutSeconds;
    if (!isSameChoice) {
      setExecutionChoice(selectableExecutionChoice);
    }
  }, [selectableExecutionChoice, setExecutionChoice, storedExecutionChoice]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void submit();
    }
  };

  return {
    t,
    platform,
    capabilities,
    threads,
    activeThreadId,
    currentRunId,
    messages,
    draft,
    streamingText,
    streamingThinking,
    isThinking,
    liveTools,
    liveSegments,
    runSegmentsByRunId,
    livePhase,
    suggestedNavigationPath,
    openSuggestedNavigation,
    dismissSuggestedNavigation,
    isRunning,
    isBootstrapping,
    error,
    setDraft,
    selectThread,
    newThread,
    stop,
    applyChangeSet,
    rejectChangeSet,
    supportedRuntimes,
    executionCatalog,
    isExecutionChoiceLoading,
    persistChoice,
    selectRuntime,
    runtimeDisabledReasons,
    selectableExecutionChoice,
    pendingApprovals,
    visibleChangeSets,
    recentActions,
    visibleRuntimeEvents,
    disabled,
    statusLabel,
    handleSubmit,
    handleKeyDown,
  };
};
