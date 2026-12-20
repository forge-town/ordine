import { ChevronsRight, AlertCircle, AlertTriangle } from "lucide-react";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { AgentExecutionPicker } from "../../../components/AgentExecutionPicker";
import { AgentActivitySurface } from "../../../components/AgentActivity";
import { AgentActivityFeed } from "../../../components/AgentActivityFeed";
import { Assistant, MessageTurn, ProposalCard, SuggestionList } from "./messages";
import { Composer } from "./Composer";
import { type AgentPanelProps } from "./agentPanelTypes";
import { useAgentPanelState } from "./useAgentPanelState";
import { useAgentSubmission } from "./useAgentSubmission";
import { useAgentProposal } from "./useAgentProposal";

export const AgentPanel = (props: AgentPanelProps) => {
  const agentPanelState = useAgentPanelState(props);
  const agentSubmission = useAgentSubmission(agentPanelState);
  const agentProposal = useAgentProposal(agentPanelState, agentSubmission);
  const {
    t,
    platform,
    agentPanel,
    handleToggleAgentPanel,
    composerDraft,
    isPreparingUpload,
    needsRuntimeSetup,
    catalog,
    executionChoice,
    isLoadingRuntimes,
    handleExecutionChoiceChange,
    selectedRuntimeId,
    generateProposal,
    activeRunId,
    agentContext,
    isHistoryLoading,
    isConversationStopping,
    messages,
    streamingAssistantText,
    streamingActivities,
    streamingProgress,
    stopConversation,
    messagesEndRef,
    isSending,
    graphSignature,
    canvasRefs,
    selectedRefs,
  } = agentPanelState;
  const {
    handleMessageSubmit,
    handleOpenRuntimeSettings,
    handleRuntimeValueChange,
    handleComposerSubmit,
  } = agentSubmission;
  const {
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
  } = agentProposal;

  const handleStopConversation = stopConversation;

  return (
    <aside className="flex h-full w-full flex-col bg-surface" data-testid="canvas-agent-panel">
      <header
        className="flex shrink-0 items-center justify-between px-3.5 pb-2 pt-3"
        data-testid="canvas-agent-panel-header"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              isConversationActive
                ? "animate-pulse bg-foreground"
                : selectedRuntimeId
                  ? "bg-success"
                  : "bg-muted-foreground/45",
            )}
            data-testid="canvas-agent-panel-status-dot"
          />
          <span className="truncate text-[12px] font-semibold">{t("canvas.agentPanel.title")}</span>
          <span className="truncate text-[10.5px] text-muted-foreground">·</span>
          <span className="sr-only">{t("canvas.agentPanel.runtimeLabel")}</span>
          <AgentExecutionPicker
            compact
            catalog={catalog}
            choice={executionChoice}
            isLoading={isLoadingRuntimes}
            onChange={handleExecutionChoiceChange}
            onOpenSettings={handleOpenRuntimeSettings}
            onRuntimeChange={handleRuntimeValueChange}
          />
        </div>
        <Button
          aria-label={t("canvas.agentPanel.close")}
          className="h-7 w-7 shrink-0"
          data-testid="canvas-agent-panel-collapse"
          size="icon"
          title={t("canvas.agentPanel.close")}
          variant="ghost"
          onClick={handleToggleAgentPanel}
        >
          <ChevronsRight className="size-3.5" />
        </Button>
      </header>

      <div
        className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-3"
        data-testid="canvas-agent-panel-messages"
      >
        {messages.length === 0 && (
          <div data-testid="agent-empty-state">
            <Assistant>{t("canvas.agentPanel.empty.intro")}</Assistant>
            <SuggestionList
              items={[
                {
                  id: "quiz",
                  label: t("canvas.agentPanel.empty.suggestQuiz"),
                  onSelect: () =>
                    handleEmptySuggestion(t("canvas.agentPanel.empty.suggestQuiz"), true),
                },
                {
                  id: "changelog",
                  label: t("canvas.agentPanel.empty.suggestChangelog"),
                  onSelect: () =>
                    handleEmptySuggestion(t("canvas.agentPanel.empty.suggestChangelog"), true),
                },
                {
                  id: "reverse",
                  label: t("canvas.agentPanel.empty.suggestReverse"),
                  onSelect: () =>
                    handleEmptySuggestion(t("canvas.agentPanel.empty.suggestReverse"), false),
                  reverse: true,
                },
              ]}
            />
          </div>
        )}
        {messages.map((msg, index) => (
          <MessageTurn
            key={msg.id}
            isLast={index === messages.length - 1}
            isSending={isSending || isPreparingUpload || isHistoryLoading || agentPanel.isLoading}
            message={msg}
            refs={canvasRefs}
            runtimeId={selectedRuntimeId}
            visibleMessages={messages}
            onEditDraft={handleEditDraft}
            onOpenSettings={handleOpenRuntimeSettings}
            onSubmit={handleMessageSubmit}
          />
        ))}
        {activeRunId ? (
          <AgentActivitySurface platform={platform} runId={activeRunId} variant="panel" />
        ) : (
          <>
            {streamingAssistantText && (
              <Assistant className="whitespace-pre-wrap">{streamingAssistantText}</Assistant>
            )}
            <AgentActivityFeed active={isConversationActive} entries={streamingActivities} />
            {isConversationActive && streamingActivities.length === 0 && (
              <Assistant isThinking>
                {streamingProgress ?? t("canvas.agentPanel.thinking")}
              </Assistant>
            )}
          </>
        )}
        <div ref={messagesEndRef} />

        {/* Diagnostics */}
        {activeDiagnostics && activeDiagnostics.length > 0 && (
          <div className="border-t">
            <div className="flex flex-col gap-2 p-3">
              <span className="text-xs font-medium text-muted-foreground">
                {t("canvas.agentPanel.diagnostics")}
              </span>
              {activeDiagnostics.map((d, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex items-start gap-2 rounded-md px-2.5 py-2 text-xs",
                    d.severity === "error"
                      ? "border border-red-500/20 bg-red-500/10 text-red-700 dark:text-red-300"
                      : "border border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-300",
                  )}
                >
                  {d.severity === "error" ? (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{d.message}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Proposal */}
        {hasProposal && (
          <div className="border-t">
            <div className="flex flex-col gap-2 p-3">
              <span className="text-xs font-medium text-muted-foreground">
                {t("canvas.agentPanel.proposal")}
              </span>
              <ProposalCard
                applyDisabled={proposalNeedsAnswer}
                disabled={
                  isSending || isPreparingUpload || isHistoryLoading || agentPanel.isLoading
                }
                items={proposalItems}
                subtitle={t(
                  proposalNeedsAnswer
                    ? "canvas.agentPanel.proposalDetails.needsAnswer"
                    : "canvas.agentPanel.proposalDetails.review",
                )}
                title={proposal?.summary ?? generateProposal?.purpose ?? ""}
                onApply={handleApply}
                onAskFix={handleProposalAskFix}
                onReject={handleDiscard}
                onRevise={handleRevise}
              />
            </div>
          </div>
        )}
      </div>

      {needsRuntimeSetup && (
        <div className="border-t bg-amber-500/10">
          <div className="flex items-center gap-2 p-3 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{t("canvas.agentPanel.runtimeNotConfigured")}</span>
            <a className="font-medium underline underline-offset-2" href="/runtimes">
              {t("canvas.agentPanel.goToRuntimeSettings")}
            </a>
          </div>
        </div>
      )}

      <div className="shrink-0 border-t border-border/70">
        <Composer
          agentContext={agentContext}
          canRemoveAttachments={false}
          clearAttachmentsOnSubmit={false}
          disabled={
            isHistoryLoading || isLoadingRuntimes || isPreparingUpload || agentPanel.isLoading
          }
          draft={composerDraft}
          isSending={isSending}
          isStopping={isConversationStopping}
          refs={selectedRefs}
          resetKey={graphSignature}
          runtimeId={selectedRuntimeId}
          onAttach={handleComposerAttach}
          onDraftConsumed={handleDraftConsumed}
          onFocusRef={handleFocusRef}
          onRemoveRef={handleRemoveRef}
          onStop={handleStopConversation}
          onSubmit={handleComposerSubmit}
        />
      </div>
    </aside>
  );
};
