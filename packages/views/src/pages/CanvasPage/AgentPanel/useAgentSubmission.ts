import { ResultAsync } from "neverthrow";
import { useCallback, useEffect } from "react";
import type { AgentExecutionChoice } from "@repo/schemas";
import { changeExecutionRuntime } from "../../../components/AgentExecutionPicker";
import type { MessageTurnSubmitInput } from "./messages/MessageTurn";
import { type ComposerSubmitInput } from "./Composer";
import {
  hasPendingPipelinePrompt,
  takePendingPipelinePrompt,
} from "../../../lib/pendingPipelinePrompt";
import { loadGenerateSessionId } from "./generateSessionStorage";
import { type useAgentPanelState } from "./useAgentPanelState";

export const useAgentSubmission = (agentPanelState: ReturnType<typeof useAgentPanelState>) => {
  const {
    t,
    navigate,
    agentPanel,
    pipelineId,
    setComposerDraft,
    setIsPreparingSend,
    isPreparingUpload,
    setNeedsRuntimeSetup,
    catalog,
    executionChoice,
    isLoadingRuntimes,
    handleExecutionChoiceChange,
    selectRuntime,
    settings,
    addMessage,
    ensureSession,
    isHistoryLoading,
    submitMessage,
    pendingPromptConsumedRef,
    generateSessionRestoreRef,
    sendInFlightRef,
    isSending,
    scrollToBottom,
  } = agentPanelState;

  const send = useCallback(
    async (input: Parameters<typeof submitMessage>[0]) => {
      if (sendInFlightRef.current) return false;
      sendInFlightRef.current = true;
      setIsPreparingSend(true);
      const result = await ResultAsync.fromPromise(submitMessage(input), () =>
        t("canvas.agentPanel.errorTitle"),
      );
      sendInFlightRef.current = false;
      setIsPreparingSend(false);
      if (result.isErr()) {
        addMessage({
          id: "assistant-" + crypto.randomUUID(),
          role: "assistant",
          content: result.error,
        });
        setComposerDraft(input.content);

        return false;
      }

      return result.value;
    },
    [submitMessage, setIsPreparingSend, sendInFlightRef, t, addMessage, setComposerDraft],
  );

  const handleMessageSubmit = useCallback(
    ({ content, metadata, runtimeId }: MessageTurnSubmitInput) => {
      const trimmedContent = content.trim();
      if (
        !runtimeId ||
        !trimmedContent ||
        isHistoryLoading ||
        isPreparingUpload ||
        isSending ||
        agentPanel.isLoading ||
        sendInFlightRef.current
      ) {
        return;
      }

      void send({
        content: trimmedContent,
        metadata,
        runtimeId,
        ...(executionChoice?.runtimeConfigId === runtimeId && executionChoice.model
          ? { model: executionChoice.model }
          : {}),
        ...(executionChoice?.runtimeConfigId === runtimeId && executionChoice.reasoningEffort
          ? { reasoningEffort: executionChoice.reasoningEffort }
          : {}),
        ...(executionChoice?.runtimeConfigId === runtimeId && executionChoice.speed
          ? { speed: executionChoice.speed }
          : {}),
        ...(executionChoice?.runtimeConfigId === runtimeId &&
        executionChoice.firstOutputTimeoutSeconds !== undefined
          ? { firstOutputTimeoutSeconds: executionChoice.firstOutputTimeoutSeconds }
          : {}),
      });
    },
    [
      sendInFlightRef,
      agentPanel.isLoading,
      executionChoice,
      isHistoryLoading,
      isPreparingUpload,
      isSending,
      send,
    ],
  );

  const handleOpenRuntimeSettings = useCallback(() => {
    void navigate({ to: "/runtimes" });
  }, [navigate]);

  const handleRuntimeValueChange = useCallback(
    (runtimeId: string) => {
      selectRuntime(runtimeId);
      setNeedsRuntimeSetup(false);
    },
    [selectRuntime, setNeedsRuntimeSetup],
  );

  const handleComposerSubmit = useCallback(
    async ({ content, metadata }: ComposerSubmitInput) => {
      if (
        isHistoryLoading ||
        isPreparingUpload ||
        isSending ||
        agentPanel.isLoading ||
        sendInFlightRef.current
      ) {
        return false;
      }

      if (!executionChoice) {
        setNeedsRuntimeSetup(true);
        addMessage({
          content: t("canvas.agentPanel.runtimeNotConfigured"),
          id: `assistant-${Date.now()}`,
          role: "assistant",
        });
        scrollToBottom();

        return false;
      }

      setNeedsRuntimeSetup(false);

      return send({
        content,
        metadata,
        runtimeId: executionChoice.runtimeConfigId,
        ...(executionChoice.model ? { model: executionChoice.model } : {}),
        ...(executionChoice.reasoningEffort
          ? { reasoningEffort: executionChoice.reasoningEffort }
          : {}),
        ...(executionChoice.speed ? { speed: executionChoice.speed } : {}),
        ...(executionChoice.firstOutputTimeoutSeconds === undefined
          ? {}
          : { firstOutputTimeoutSeconds: executionChoice.firstOutputTimeoutSeconds }),
      });
    },
    [
      agentPanel.isLoading,
      addMessage,
      executionChoice,
      isHistoryLoading,
      isPreparingUpload,
      isSending,
      scrollToBottom,
      sendInFlightRef,
      setNeedsRuntimeSetup,
      send,
      t,
    ],
  );

  useEffect(() => {
    if (
      pendingPromptConsumedRef.current ||
      isHistoryLoading ||
      isLoadingRuntimes ||
      catalog.length === 0 ||
      isSending ||
      agentPanel.isLoading ||
      sendInFlightRef.current
    ) {
      return;
    }

    const pending = takePendingPipelinePrompt(pipelineId);
    if (!pending) {
      return;
    }
    pendingPromptConsumedRef.current = true;

    const pendingBaseChoice = pending.runtimeId
      ? changeExecutionRuntime(catalog, settings, pending.runtimeId)
      : executionChoice;
    const pendingChoice: AgentExecutionChoice | null = pendingBaseChoice
      ? {
          ...pendingBaseChoice,
          ...(pending.model ? { model: pending.model } : {}),
          ...(pending.reasoningEffort ? { reasoningEffort: pending.reasoningEffort } : {}),
          ...(pending.speed ? { speed: pending.speed } : {}),
          ...(pending.firstOutputTimeoutSeconds === undefined
            ? {}
            : { firstOutputTimeoutSeconds: pending.firstOutputTimeoutSeconds }),
        }
      : null;
    if (!pendingChoice) {
      setComposerDraft(pending.prompt);

      return;
    }

    handleExecutionChoiceChange(pendingChoice);
    void send({
      content: pending.prompt,
      runtimeId: pendingChoice.runtimeConfigId,
      ...(pendingChoice.model ? { model: pendingChoice.model } : {}),
      ...(pendingChoice.reasoningEffort ? { reasoningEffort: pendingChoice.reasoningEffort } : {}),
      ...(pendingChoice.speed ? { speed: pendingChoice.speed } : {}),
      ...(pendingChoice.firstOutputTimeoutSeconds === undefined
        ? {}
        : { firstOutputTimeoutSeconds: pendingChoice.firstOutputTimeoutSeconds }),
    }).then((sent) => {
      if (!sent) setComposerDraft(pending.prompt);
    });
  }, [
    agentPanel.isLoading,
    isHistoryLoading,
    isLoadingRuntimes,
    pendingPromptConsumedRef,
    sendInFlightRef,
    setComposerDraft,
    isSending,
    catalog,
    executionChoice,
    handleExecutionChoiceChange,
    pipelineId,
    settings,
    send,
  ]);

  useEffect(() => {
    if (
      generateSessionRestoreRef.current ||
      pendingPromptConsumedRef.current ||
      hasPendingPipelinePrompt() ||
      !loadGenerateSessionId() ||
      isHistoryLoading ||
      isLoadingRuntimes ||
      isSending ||
      agentPanel.isLoading
    ) {
      return;
    }

    generateSessionRestoreRef.current = true;
    void ResultAsync.fromPromise(ensureSession(), () => t("canvas.agentPanel.errorTitle")).mapErr(
      (content) => {
        generateSessionRestoreRef.current = false;
        addMessage({ id: "assistant-" + crypto.randomUUID(), role: "assistant", content });
      },
    );
  }, [
    agentPanel.isLoading,
    ensureSession,
    isHistoryLoading,
    isLoadingRuntimes,
    isSending,
    addMessage,
    t,
    generateSessionRestoreRef,
    pendingPromptConsumedRef,
  ]);

  return {
    handleMessageSubmit,
    handleOpenRuntimeSettings,
    handleRuntimeValueChange,
    handleComposerSubmit,
  };
};
