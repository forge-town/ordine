import { Skeleton } from "@repo/ui/skeleton";
import { AlertCircle, CheckCircle2, ExternalLink, Plus } from "lucide-react";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { AgentExecutionChoice, AgentRuntimeCatalogEntry } from "@repo/schemas";
import { type MaterializeGeneratedPipeline } from "../../lib/materializeGeneratedPipeline";
import { type PipelineAgentSessionsClient } from "../../lib/pipelineAgentSessionsClient";
import { PipelineCreationMessages } from "./PipelineCreationMessages";
import {
  PipelineCreationComposer,
  type PipelineCreationRuntimeOption,
} from "./PipelineCreationComposer";
import { type WorkspacePresentation } from "./creationTypes";
import { useCreationSession } from "./useCreationSession";
import { useCreationEvents } from "./useCreationEvents";
import { useCreationRequests } from "./useCreationRequests";
import { useCreationReview } from "./useCreationReview";

export interface PipelineCreationWorkspaceProps {
  active: boolean;
  client?: PipelineAgentSessionsClient;
  materializePipeline?: MaterializeGeneratedPipeline;
  presentation?: WorkspacePresentation;
  runtimeConfigured?: boolean;
  runtimeId?: string;
  runtimeLabel?: string;
  runtimeOptions?: PipelineCreationRuntimeOption[];
  executionCatalog?: AgentRuntimeCatalogEntry[];
  executionChoice?: AgentExecutionChoice | null;
  executionLoading?: boolean;
  onRuntimeChange?: (runtimeId: string | null) => void;
  onExecutionChoiceChange?: (choice: AgentExecutionChoice) => void;
  onExecutionRuntimeChange?: (runtimeConfigId: string) => void;
  onOpenRuntimeSettings?: () => void;
  onClose?: () => void;
}
export const PipelineCreationWorkspace = (props: PipelineCreationWorkspaceProps) => {
  const creationSession = useCreationSession(props);
  const creationEvents = useCreationEvents(creationSession);
  const creationRequests = useCreationRequests(props, creationSession, creationEvents);
  const creationReview = useCreationReview(
    props,
    creationSession,
    creationEvents,
    creationRequests,
  );
  const {
    runtimeConfigured,
    runtimeId,
    runtimeLabel,
    runtimeOptions,
    executionCatalog,
    executionChoice,
    executionLoading,
    onRuntimeChange: handleRuntimeChange,
    onExecutionChoiceChange: handleExecutionChoiceChange,
    onExecutionRuntimeChange: handleExecutionRuntimeChange,
    onOpenRuntimeSettings: handleOpenRuntimeSettings,
    onClose: handleClose,
  } = props;
  const {
    t,
    attachments,
    isCancelling,
    isUploading,
    removingAttachmentId,
    createdPipelineId,
    errorMessage,
    inputValue,
    messages,
    phase,
    proposal,
    activityRunId,
    streamingAssistantText,
    runtimeActivity,
    fileInputRef,
    isHome,
    displayName,
    isProposalReadyForApproval,
    hasConversation,
    isRestoring,
  } = creationSession;
  const { handleMessageInputChange } = creationEvents;
  const { handleSend, handleApprove, handleCancel } = creationRequests;
  const {
    handleRevise,
    handleReject,
    handleOpenInCanvas,
    handleUploadClick,
    handleUploadChange,
    handleAttachmentRemoveRequest,
    handleInputKeyDown,
    handleSuggestionClick,
    handleCreateAnotherButtonClick,
  } = creationReview;

  if (isRestoring) {
    return (
      <div className="flex min-h-48 w-full flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <span>{t("newPipelineDialog.restoring")}</span>
      </div>
    );
  }

  if (phase === "success") {
    return (
      <div
        className={cn(
          "flex flex-col items-center gap-5 text-center",
          isHome ? "rounded-2xl border border-border bg-card px-6 py-10 shadow-sm" : "py-6",
        )}
      >
        <div className="flex size-14 items-center justify-center rounded-full bg-success/10">
          <CheckCircle2 className="size-7 text-success" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold tracking-[-0.02em]">
            {t("newPipelineDialog.pipelineReady")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("newPipelineDialog.pipelineCreatedDescription")}
          </p>
          <p className="pt-1 text-sm font-medium text-foreground">{displayName}</p>
          <Badge className="font-mono text-[11px]" variant="secondary">
            {createdPipelineId}
          </Badge>
        </div>
        {errorMessage && (
          <div className="flex w-full items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/8 px-3 py-2 text-left text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">{errorMessage}</span>
          </div>
        )}
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <Button className="flex-1" onClick={handleOpenInCanvas}>
            <ExternalLink className="size-4" />
            {t("newPipelineDialog.openInCanvas")}
          </Button>
        </div>
        <Button variant="ghost" onClick={handleCreateAnotherButtonClick}>
          <Plus className="size-4" />
          {t("newPipelineDialog.createAnother")}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 w-full flex-col gap-3">
      {errorMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/8 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{errorMessage}</span>
        </div>
      )}

      {hasConversation && (
        <PipelineCreationMessages
          activityRunId={activityRunId}
          attachments={attachments}
          canRemoveAttachments={phase === "conversation"}
          isHome={isHome}
          messages={messages}
          proposal={proposal}
          removingAttachmentId={removingAttachmentId}
          runtimeActivity={runtimeActivity}
          streamingAssistantText={streamingAssistantText}
          onRemoveAttachment={handleAttachmentRemoveRequest}
        />
      )}

      <PipelineCreationComposer
        executionCatalog={executionCatalog}
        executionChoice={executionChoice}
        executionLoading={executionLoading}
        fileInputRef={fileInputRef}
        hasConversation={hasConversation}
        inputValue={inputValue}
        isCancelling={isCancelling}
        isHome={isHome}
        isProposalReadyForApproval={isProposalReadyForApproval}
        isUploading={isUploading}
        phase={phase}
        proposalVisible={proposal !== null}
        runtimeConfigured={runtimeConfigured}
        runtimeId={runtimeId}
        runtimeLabel={runtimeLabel}
        runtimeOptions={runtimeOptions}
        onApprove={handleApprove}
        onCancel={handleCancel}
        onClose={handleClose}
        onExecutionChoiceChange={handleExecutionChoiceChange}
        onExecutionRuntimeChange={handleExecutionRuntimeChange}
        onInputChange={handleMessageInputChange}
        onInputKeyDown={handleInputKeyDown}
        onOpenRuntimeSettings={handleOpenRuntimeSettings}
        onReject={handleReject}
        onRevise={handleRevise}
        onRuntimeChange={handleRuntimeChange}
        onSend={handleSend}
        onSuggestion={handleSuggestionClick}
        onUploadChange={handleUploadChange}
        onUploadClick={handleUploadClick}
      />
    </div>
  );
};
