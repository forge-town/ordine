import { type FormEvent, type KeyboardEvent, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePlatform } from "../../platform";
import { useAgentExecutionChoice } from "../AgentExecutionPicker";
import { useAgentControl } from "./GlobalAgentControlProvider";
import { isCanvasChangeSetVisible } from "./agentPanelStatus";

export const useAgentPanel = () => {
  const { t } = useTranslation();

  const platform = usePlatform();

  const capabilities = useAgentControl((state) => state.capabilities);

  const storedExecutionChoice = useAgentControl((state) => state.executionChoice);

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

  const isRunning = useAgentControl((state) => state.isRunning);

  const isBootstrapping = useAgentControl((state) => state.isBootstrapping);

  const error = useAgentControl((state) => state.error);

  const setDraft = useAgentControl((state) => state.setDraft);

  const setExecutionChoice = useAgentControl((state) => state.setExecutionChoice);

  const selectThread = useAgentControl((state) => state.selectThread);

  const newThread = useAgentControl((state) => state.newThread);

  const submit = useAgentControl((state) => state.submit);

  const stop = useAgentControl((state) => state.stop);

  const applyChangeSet = useAgentControl((state) => state.applyChangeSet);

  const rejectChangeSet = useAgentControl((state) => state.rejectChangeSet);

  const supportedRuntimes = capabilities?.runtimes.filter((runtime) => runtime.supported) ?? [];

  const preferredRuntimeId = supportedRuntimes[0]?.runtimeConfigId ?? null;

  const {
    catalog: executionCatalog,
    choice: executionChoice,
    isLoading: isExecutionChoiceLoading,
    persistChoice,
    selectRuntime,
  } = useAgentExecutionChoice({ requestedRuntimeConfigId: preferredRuntimeId });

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

  const selectableExecutionChoice =
    executionChoice &&
    capabilities?.runtimes.some(
      (runtime) => runtime.runtimeConfigId === executionChoice.runtimeConfigId && runtime.supported,
    )
      ? executionChoice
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
