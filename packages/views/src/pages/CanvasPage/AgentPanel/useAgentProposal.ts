import { useCallback, useMemo } from "react";
import { ResultAsync } from "neverthrow";
import type { ProposeAttachment, WorkspaceCanvasRef } from "@repo/schemas";
import { toastStore } from "../../../store/toastStore";
import { buildProposalItems } from "./proposalView";
import { type useAgentPanelState } from "./useAgentPanelState";
import { type useAgentSubmission } from "./useAgentSubmission";

export const useAgentProposal = (
  agentPanelState: ReturnType<typeof useAgentPanelState>,
  agentSubmission: ReturnType<typeof useAgentSubmission>,
) => {
  const {
    t,
    pipelineAgentSessionsClient,
    agentPanel,
    setComposerDraft,
    setIsPreparingUpload,
    selectedRuntimeId,
    generateProposal,
    applyProposal,
    discardProposal,
    ensureSession,
    attachmentGraphSignatureRef,
    isSending,
    isUploadBlocked,
    selectedNodeId,
    selectedEdgeId,
    selectNode,
    selectEdge,
    focusNode,
    focusEdge,
    graphSignature,
  } = agentPanelState;
  const { handleMessageSubmit, handleComposerSubmit } = agentSubmission;

  const handleComposerAttach = useCallback(
    async (files: File[]): Promise<ProposeAttachment[]> => {
      if (isUploadBlocked) {
        return [];
      }

      setIsPreparingUpload(true);
      const upload = async () => {
        const sessionResult = await ResultAsync.fromPromise(ensureSession(), (error) =>
          error instanceof Error ? error : new Error(String(error)),
        );
        if (sessionResult.isErr()) {
          toastStore.getState().addToast({
            type: "error",
            title: t("canvas.agentPanel.errorTitle"),
            description: sessionResult.error.message,
          });

          return [];
        }

        const uploaded: ProposeAttachment[] = [];
        for (const file of files) {
          const uploadResult = await ResultAsync.fromPromise(
            pipelineAgentSessionsClient.uploadAttachment(
              sessionResult.value,
              file,
              selectedRuntimeId ? { runtimeId: selectedRuntimeId } : undefined,
            ),
            (error) => (error instanceof Error ? error : new Error(String(error))),
          );
          if (uploadResult.isErr()) {
            toastStore.getState().addToast({
              type: "error",
              title: t("canvas.agentPanel.errorTitle"),
              description: uploadResult.error.message,
            });
            continue;
          }

          const attachment = uploadResult.value.attachment;
          if (attachment) {
            uploaded.push({
              name: file.webkitRelativePath || attachment.filename,
              size: file.size,
              type: file.type || undefined,
            });
          }
        }
        if (uploaded.length > 0) {
          attachmentGraphSignatureRef.current = graphSignature;
        }

        return uploaded;
      };
      const result = await ResultAsync.fromPromise(upload(), () =>
        t("canvas.agentPanel.errorTitle"),
      );
      setIsPreparingUpload(false);
      if (result.isErr()) {
        toastStore.getState().addToast({ type: "error", title: result.error });

        return [];
      }

      return result.value;
    },
    [
      ensureSession,
      setIsPreparingUpload,
      attachmentGraphSignatureRef,
      graphSignature,
      isUploadBlocked,
      pipelineAgentSessionsClient,
      selectedRuntimeId,
      t,
    ],
  );

  const handleRemoveRef = useCallback(
    (id: string) => {
      if (selectedNodeId === id) {
        selectNode(null);
      }
      if (selectedEdgeId === id) {
        selectEdge(null);
      }
    },
    [selectEdge, selectNode, selectedEdgeId, selectedNodeId],
  );

  const handleFocusRef = useCallback(
    (ref: WorkspaceCanvasRef) => {
      if (ref.type === "edge") {
        focusEdge(ref.baseId);
      } else {
        focusNode(ref.baseId);
      }
    },
    [focusEdge, focusNode],
  );

  const hasBlockingDiagnostics =
    agentPanel.diagnostics?.some((diagnostic) => diagnostic.severity === "error") ?? false;

  const activeProposal = agentPanel.pendingProposal;

  const activeDiagnostics = agentPanel.diagnostics;

  const proposalNeedsAnswer =
    (activeProposal?.readiness !== undefined &&
      activeProposal.readiness !== "ready_for_generation") ||
    (activeProposal?.openQuestions?.some((question) => question.trim().length > 0) ?? false) ||
    (generateProposal !== null && generateProposal.readiness !== "ready_for_generation") ||
    (generateProposal?.openQuestions.some((question) => question.trim().length > 0) ?? false);

  const handleApply = useCallback(() => {
    if ((!activeProposal && !generateProposal) || hasBlockingDiagnostics || proposalNeedsAnswer) {
      return;
    }
    void applyProposal(selectedRuntimeId);
  }, [
    activeProposal,
    applyProposal,
    generateProposal,
    hasBlockingDiagnostics,
    proposalNeedsAnswer,
    selectedRuntimeId,
  ]);

  const handleDiscard = useCallback(() => {
    void discardProposal();
  }, [discardProposal]);

  const proposal = activeProposal;

  const hasProposal = proposal !== null || generateProposal !== null;

  const proposalItems = useMemo(() => {
    const openQuestionItems = (proposal?.openQuestions ?? generateProposal?.openQuestions ?? [])
      .map((question) => question.trim())
      .filter(Boolean)
      .map((detail) => ({
        detail,
        title: t("canvas.agentPanel.proposalDetails.openQuestion"),
      }));

    if (proposal) {
      return [...buildProposalItems(proposal, [], t), ...openQuestionItems];
    }

    if (!generateProposal) {
      return [];
    }

    return [
      ...generateProposal.inputs.map((detail) => ({ detail, title: "Input" })),
      ...generateProposal.outputs.map((detail) => ({ detail, title: "Output" })),
      ...generateProposal.majorOperations.map((detail) => ({ detail, title: "Operation" })),
      ...generateProposal.executionFlow.map((detail) => ({ detail, title: "Flow" })),
      ...openQuestionItems,
    ];
  }, [generateProposal, proposal, t]);

  const handleAskFix = useCallback(() => {
    if (selectedRuntimeId) {
      handleMessageSubmit({
        content: t("canvas.agentPanel.proposalDetails.fixDiagnostics"),
        runtimeId: selectedRuntimeId,
      });
    }
  }, [handleMessageSubmit, selectedRuntimeId, t]);

  const handleRevise = useCallback(() => {
    setComposerDraft(t("canvas.agentPanel.proposalDetails.revisePrompt"));
  }, [t, setComposerDraft]);

  const handleEmptySuggestion = useCallback(
    (content: string, submit: boolean) => {
      if (submit) {
        void handleComposerSubmit({
          content,
          metadata: { attachments: [], referencedNodeIds: [] },
        });

        return;
      }

      setComposerDraft(content);
    },
    [handleComposerSubmit, setComposerDraft],
  );

  const isConversationActive = isSending || agentPanel.isLoading;

  const handleEditDraft = useCallback(
    (draft: string) => setComposerDraft(draft),
    [setComposerDraft],
  );

  const handleDraftConsumed = useCallback(() => setComposerDraft(null), [setComposerDraft]);

  const handleProposalAskFix = hasBlockingDiagnostics ? handleAskFix : undefined;

  return {
    handleComposerAttach,
    handleRemoveRef,
    handleFocusRef,
    activeDiagnostics,
    proposalNeedsAnswer,
    handleApply,
    handleDiscard,
    proposal,
    hasProposal,
    proposalItems,
    handleRevise,
    handleEmptySuggestion,
    isConversationActive,
    handleEditDraft,
    handleDraftConsumed,
    handleProposalAskFix,
  };
};
