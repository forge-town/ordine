import { ResultAsync } from "neverthrow";
import { sidebarStore as sharedSidebarStore } from "../../store/sidebarStore";
import { createPipelineDraft } from "./createPipelineDraft";
import { savePendingPipelinePrompt } from "../../lib/pendingPipelinePrompt";
import { type PipelineCreationWorkspaceProps } from "./PipelineCreationWorkspace";
import { type useCreationSession } from "./useCreationSession";
import { type useCreationEvents } from "./useCreationEvents";

export const useCreationRequests = (
  props: PipelineCreationWorkspaceProps,
  creationSession: ReturnType<typeof useCreationSession>,
  creationEvents: ReturnType<typeof useCreationEvents>,
) => {
  const { runtimeConfigured, runtimeId, executionChoice } = props;
  const {
    t,
    navigate,
    getDataProvider,
    client,
    materializePipeline,
    attachments,
    setIsCancelling,
    setCreatedPipelineId,
    setErrorMessage,
    inputValue,
    setInputValue,
    messages,
    setMessages,
    phase,
    setPhase,
    setProposal,
    proposalId,
    setProposalId,
    setActivityRunId,
    setStreamingAssistantText,
    setRuntimeActivity,
    draftInFlight,
    sessionIdRef,
    activeRequestRef,
    isHome,
    handlePipelineAgentError,
  } = creationSession;
  const { ensureSession, handleEvent } = creationEvents;

  const handleSend = async () => {
    const text = inputValue.trim();
    if (!text) {
      return;
    }
    if (isHome && runtimeConfigured !== true) {
      if (runtimeConfigured === false) {
        setErrorMessage(t("pipelineAgentErrors.runtimeNotFound"));
      }

      return;
    }

    // 首页首条消息先创建可持久化的空 Pipeline，再把 prompt/runtime 一次性交给画布 AgentPanel。
    // 画布编辑会话必须有 pipelineId；直接跳无 id 的 /canvas 会丢消息并触发“Pipeline 尚未保存”。
    if (isHome && !sessionIdRef.current && messages.length === 0 && attachments.length === 0) {
      if (draftInFlight.current) return;
      draftInFlight.current = true;
      setErrorMessage(null);
      setPhase("planning");
      const createResult = await createPipelineDraft({
        provider: getDataProvider(),
        name: t("pipelines.createNew"),
        description: text,
        workspaceId: sharedSidebarStore.getState().currentWorkspaceId,
      });
      if (createResult.isErr()) {
        draftInFlight.current = false;
        handlePipelineAgentError(createResult.error);
        setPhase("conversation");

        return;
      }

      savePendingPipelinePrompt(
        text,
        executionChoice ?? (runtimeId ? { runtimeConfigId: runtimeId } : null),
        createResult.value,
      );
      setInputValue("");
      void navigate({ to: "/canvas", search: { id: createResult.value } });

      return;
    }

    setErrorMessage(null);
    setMessages((currentMessages) => [
      ...currentMessages,
      { id: `user-${Date.now()}`, role: "user", content: text },
    ]);
    setInputValue("");
    const previousProposalId = proposalId;
    setProposal(null);
    setProposalId(null);
    setActivityRunId(null);
    setStreamingAssistantText("");
    setRuntimeActivity([]);
    setPhase("planning");
    const controller = new AbortController();
    activeRequestRef.current?.abort();
    activeRequestRef.current = controller;

    const sendResult = await ResultAsync.fromPromise(
      (async () => {
        const sessionId = await ensureSession(controller.signal);
        await client.appendMessage(
          sessionId,
          {
            role: "user",
            kind: "text",
            content: text,
          },
          { signal: controller.signal },
        );
        const streamedTerminalEvent = { current: false };
        await client.planSessionStream(sessionId, {
          runtimeId,
          ...(executionChoice?.model ? { model: executionChoice.model } : {}),
          ...(executionChoice?.reasoningEffort
            ? { reasoningEffort: executionChoice.reasoningEffort }
            : {}),
          ...(executionChoice?.speed ? { speed: executionChoice.speed } : {}),
          ...(executionChoice?.firstOutputTimeoutSeconds === undefined
            ? {}
            : { firstOutputTimeoutSeconds: executionChoice.firstOutputTimeoutSeconds }),
          signal: controller.signal,
          onRunId: setActivityRunId,
          useSharedActivity: true,
          onEvent: (event) => {
            if (
              event.type === "question" ||
              event.type === "error" ||
              (event.type === "proposal_ready" && event.proposal.mode === "generate")
            ) {
              streamedTerminalEvent.current = true;
            }
            handleEvent(event);
          },
        });
        if (!streamedTerminalEvent.current) {
          const latestProposal = await client.getLatestReadyProposal(sessionId, "generate", {
            excludeProposalId: previousProposalId,
            signal: controller.signal,
          });
          if (latestProposal && latestProposal.proposal.mode === "generate") {
            handleEvent({
              type: "proposal_ready",
              proposal: latestProposal.proposal,
              proposalId: latestProposal.proposalId,
            });

            return;
          }

          const latestQuestion = await client.getLatestAssistantQuestion(sessionId, {
            signal: controller.signal,
          });
          if (latestQuestion) {
            handleEvent({
              type: "question",
              question: latestQuestion.question,
            });
          }
        }
      })(),
      (error) => (error instanceof Error ? error : new Error(String(error))),
    );
    if (activeRequestRef.current === controller) {
      activeRequestRef.current = null;
    }
    if (controller.signal.aborted) {
      return;
    }
    if (sendResult.isErr()) {
      setStreamingAssistantText("");
      handlePipelineAgentError(sendResult.error);
      setPhase("conversation");
    }
  };

  const handleApprove = async () => {
    if (!sessionIdRef.current || !proposalId) {
      return;
    }

    setErrorMessage(null);
    setPhase("generating");
    const controller = new AbortController();
    activeRequestRef.current?.abort();
    activeRequestRef.current = controller;
    const generationResult = await ResultAsync.fromPromise(
      (async () => {
        const sessionId = sessionIdRef.current!;
        await client.approveProposal(sessionId, proposalId, { signal: controller.signal });
        const generated = await ResultAsync.fromPromise(
          client.generatePipelineFromApprovedProposal(sessionId, {
            runtimeId,
            signal: controller.signal,
          }),
          (error) => (error instanceof Error ? error : new Error(String(error))),
        );
        if (generated.isOk()) {
          return generated.value;
        }
        if (typeof (generated.error as Error & { status?: number }).status === "number") {
          throw generated.error;
        }

        const polled = await ResultAsync.fromPromise(
          client.waitForCreatedPipeline(sessionId, {
            signal: controller.signal,
          }),
          (error) => (error instanceof Error ? error : new Error(String(error))),
        );
        if (polled.isOk()) {
          return polled.value;
        }

        throw generated.error;
      })(),
      (error) => (error instanceof Error ? error : new Error(String(error))),
    );
    if (controller.signal.aborted) {
      return;
    }
    if (generationResult.isErr()) {
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null;
      }
      handlePipelineAgentError(generationResult.error);
      setPhase("proposal_ready");

      return;
    }

    const materializationResult = await ResultAsync.fromPromise(
      materializePipeline(
        generationResult.value.pipelineId,
        sharedSidebarStore.getState().currentWorkspaceId,
      ),
      (error) => (error instanceof Error ? error : new Error(String(error))),
    );
    if (activeRequestRef.current === controller) {
      activeRequestRef.current = null;
    }
    if (controller.signal.aborted) {
      return;
    }
    if (materializationResult.isErr()) {
      handlePipelineAgentError(materializationResult.error);
      setPhase("proposal_ready");

      return;
    }

    setCreatedPipelineId(materializationResult.value);
    setPhase("success");
  };

  const handleCancel = async () => {
    const sessionId = sessionIdRef.current;
    const cancelledPhase = phase;
    activeRequestRef.current?.abort();
    activeRequestRef.current = null;
    setErrorMessage(null);
    if (!sessionId) {
      setPhase(cancelledPhase === "generating" ? "proposal_ready" : "conversation");

      return;
    }

    setIsCancelling(true);
    const cancelResult = await ResultAsync.fromPromise(client.cancelSession(sessionId), (error) =>
      error instanceof Error ? error : new Error(String(error)),
    );
    setIsCancelling(false);
    if (cancelResult.isErr()) {
      handlePipelineAgentError(cancelResult.error);

      return;
    }

    setStreamingAssistantText("");
    setPhase(cancelledPhase === "generating" ? "proposal_ready" : "conversation");
  };

  return { handleSend, handleApprove, handleCancel };
};
