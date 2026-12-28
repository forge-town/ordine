import { type ChangeEvent, type KeyboardEvent } from "react";
import { ResultAsync } from "neverthrow";
import { type PipelineCreationWorkspaceProps } from "./PipelineCreationWorkspace";
import { type useCreationSession } from "./useCreationSession";
import { type useCreationEvents } from "./useCreationEvents";
import { type useCreationRequests } from "./useCreationRequests";

export const useCreationReview = (
  props: PipelineCreationWorkspaceProps,
  creationSession: ReturnType<typeof useCreationSession>,
  creationEvents: ReturnType<typeof useCreationEvents>,
  creationRequests: ReturnType<typeof useCreationRequests>,
) => {
  const { runtimeId, onClose: handleClose } = props;
  const {
    t,
    navigate,
    client,
    setAttachments,
    setIsUploading,
    setRemovingAttachmentId,
    createdPipelineId,
    setErrorMessage,
    setInputValue,
    setMessages,
    phase,
    setPhase,
    setProposal,
    proposalId,
    setProposalId,
    sessionIdRef,
    fileInputRef,
    handlePipelineAgentError,
    rememberSessionId,
    resetWorkspace,
  } = creationSession;
  const { ensureSession } = creationEvents;
  const { handleSend } = creationRequests;

  const supersedeActiveProposal = async () => {
    if (!sessionIdRef.current || !proposalId) {
      return true;
    }

    const supersedeResult = await ResultAsync.fromPromise(
      client.supersedeProposal(sessionIdRef.current, proposalId),
      (error) => (error instanceof Error ? error : new Error(String(error))),
    );
    if (supersedeResult.isErr()) {
      handlePipelineAgentError(supersedeResult.error);

      return false;
    }

    return true;
  };

  const handleRevise = async () => {
    setErrorMessage(null);
    const superseded = await supersedeActiveProposal();
    if (!superseded) {
      return;
    }

    setProposal(null);
    setProposalId(null);
    setPhase("conversation");
  };

  const handleReject = async () => {
    setErrorMessage(null);
    const superseded = await supersedeActiveProposal();
    if (!superseded) {
      return;
    }

    setProposal(null);
    setProposalId(null);
    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: `system-reject-${Date.now()}`,
        role: "system",
        content: t("newPipelineDialog.rejected"),
      },
    ]);
    setPhase("conversation");
  };

  const handleOpenInCanvas = () => {
    if (!createdPipelineId) {
      return;
    }

    rememberSessionId(null);
    handleClose?.();
    void navigate({ to: "/canvas", search: { id: createdPipelineId } });
  };

  const handleUploadClick = async () => {
    setErrorMessage(null);
    const sessionResult = await ResultAsync.fromPromise(ensureSession(), (error) =>
      error instanceof Error ? error : new Error(String(error)),
    );
    if (sessionResult.isErr()) {
      handlePipelineAgentError(sessionResult.error);

      return;
    }

    fileInputRef.current?.click();
  };

  const handleUploadChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    event.target.value = "";

    setErrorMessage(null);
    setIsUploading(true);
    const uploadResult = await ResultAsync.fromPromise(
      (async () => {
        const sessionId = await ensureSession();

        return runtimeId
          ? client.uploadAttachment(sessionId, file, { runtimeId })
          : client.uploadAttachment(sessionId, file);
      })(),
      (error) => (error instanceof Error ? error : new Error(String(error))),
    );
    setIsUploading(false);
    if (uploadResult.isErr()) {
      handlePipelineAgentError(uploadResult.error);

      return;
    }

    const attachment = uploadResult.value.attachment;
    if (attachment) {
      setAttachments((currentAttachments) => [
        ...currentAttachments,
        {
          id: attachment.id,
          filename: attachment.filename,
          parseError: attachment.parseError,
          parseStatus: attachment.parseStatus ?? "parsed",
        },
      ]);
    }
  };

  const handleAttachmentRemove = async (attachmentId: string) => {
    const sessionId = sessionIdRef.current;
    if (!sessionId || phase !== "conversation") {
      return;
    }

    setErrorMessage(null);
    setRemovingAttachmentId(attachmentId);
    const removeResult = await ResultAsync.fromPromise(
      client.removeAttachment(sessionId, attachmentId),
      (error) => (error instanceof Error ? error : new Error(String(error))),
    );
    setRemovingAttachmentId(null);
    if (removeResult.isErr()) {
      handlePipelineAgentError(removeResult.error);

      return;
    }

    setAttachments((currentAttachments) =>
      currentAttachments.filter((attachment) => attachment.id !== attachmentId),
    );
  };

  const handleAttachmentRemoveRequest = (attachmentId: string) => {
    void handleAttachmentRemove(attachmentId);
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      void handleSend();
    }
  };

  const handleSuggestionClick = (prompt: string) => {
    setInputValue(prompt);
  };

  const handleCreateAnotherButtonClick = () => {
    resetWorkspace();
  };

  return {
    handleRevise,
    handleReject,
    handleOpenInCanvas,
    handleUploadClick,
    handleUploadChange,
    handleAttachmentRemoveRequest,
    handleInputKeyDown,
    handleSuggestionClick,
    handleCreateAnotherButtonClick,
  };
};
