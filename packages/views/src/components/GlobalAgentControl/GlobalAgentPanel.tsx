import "./global-agent-panel.css";
import { useEffect, useRef } from "react";
import { ChoiceSelect } from "@repo/ui/select";
import { AlertCircle, ArrowUp, ExternalLink, Square, Undo2, X } from "lucide-react";
import { Button } from "@repo/ui/button";
import { ScrollArea } from "@repo/ui/scroll-area";
import { Textarea } from "@repo/ui/textarea";
import { cn } from "@repo/ui/lib/utils";
import { AgentExecutionPicker } from "../AgentExecutionPicker";
import { MarkdownContent } from "../MarkdownContent";
import { AgentApprovalCard } from "./AgentApprovalCard";
import { AgentExecutionRequests } from "./AgentExecutionRequests";
import { AgentLiveTurnBubble } from "./AgentLiveTurnBubble";
import { PixelOrdineMark } from "./PixelOrdineMark";
import { resolveCompletedTurnSegments } from "./turnSegments";
import { useAgentPanel } from "./useAgentPanel";

export const GlobalAgentPanel = (props: { className?: string }) => {
  const agentPanel = useAgentPanel();
  const { className } = props;
  const {
    t,
    capabilities,
    threads,
    activeThreadId,
    messages,
    draft,
    streamingText,
    streamingThinking,
    isThinking,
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
    disabled,
    statusLabel,
    handleSubmit,
    handleKeyDown,
  } = agentPanel;

  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const hasLiveTurn = isRunning || liveSegments.length > 0;

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [
    messages.length,
    isRunning,
    isThinking,
    streamingThinking,
    liveSegments.length,
    streamingText,
  ]);

  const handleOpenSuggestedNavigation = () => void openSuggestedNavigation();
  const handleDismissSuggestedNavigation = () => dismissSuggestedNavigation();

  const handleChoiceChange = persistChoice;
  const handleRuntimeChange = selectRuntime;
  const handleThreadChange: NonNullable<
    React.ComponentProps<typeof ChoiceSelect>["onValueChange"]
  > = (id) => {
    if (id) void selectThread(id);
    else newThread();
  };
  const handleDraftChange: NonNullable<React.ComponentProps<typeof Textarea>["onChange"]> = (
    event,
  ) => setDraft(event.target.value);
  const handleStop = () => void stop();

  return (
    <section
      className={cn(
        "ordine-agent-pixel-panel flex h-full min-h-0 flex-col overflow-hidden",
        className,
      )}
      data-testid="global-agent-panel"
    >
      <header className="relative z-10 flex h-11 shrink-0 items-center gap-2 border-b border-border/80 bg-surface/85 pl-3.5 pr-10 backdrop-blur-xs">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-[3px] border border-foreground/20 bg-background text-foreground shadow-[2px_2px_0_rgb(23_25_29/10%)] dark:border-white/20 dark:bg-[#191d26] dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]">
          <PixelOrdineMark className="size-3.5" />
        </span>
        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate font-mono text-xs font-semibold tracking-tight text-foreground">
            {t("agentControl.title")}
          </p>
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 shrink-0 rounded-none",
              error
                ? "bg-destructive"
                : isRunning
                  ? "ordine-pixel-cursor bg-foreground"
                  : "bg-success",
            )}
          />
        </div>
        {threads.length > 0 ? (
          <div className="ml-auto min-w-0 max-w-36">
            <ChoiceSelect
              aria-label={t("agentControl.thread.label")}
              className="h-7 w-full rounded-[3px] border border-foreground/15 bg-background px-2 font-mono text-[11px] outline-none focus:border-foreground/40"
              disabled={isRunning || isBootstrapping}
              options={[
                { value: "", label: t("agentControl.thread.new") },
                ...threads.map((thread) => ({
                  value: thread.id,
                  label:
                    thread.status === "archived"
                      ? thread.title + " · " + t("agentControl.thread.archived")
                      : thread.title,
                })),
              ]}
              value={activeThreadId ?? ""}
              onValueChange={handleThreadChange}
            />
          </div>
        ) : null}
      </header>
      <div aria-hidden="true" className="ordine-pixel-dither-bar relative z-10 shrink-0" />

      <ScrollArea className="relative z-10 min-h-0 flex-1">
        <div className="min-w-0 max-w-full space-y-3 p-3.5">
          {!isBootstrapping && !capabilities?.enabled && (
            <div className="rounded-[4px] border border-foreground/15 bg-background/90 p-2.5 text-xs text-muted-foreground shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:shadow-[2px_2px_0_rgb(0_0_0/40%)]">
              {t("agentControl.disabled")}
            </div>
          )}
          {!isBootstrapping && capabilities?.enabled && supportedRuntimes.length === 0 && (
            <div className="rounded-[4px] border border-warning/40 bg-warning/8 p-2.5 text-xs text-muted-foreground">
              {t("agentControl.unsupported")}
            </div>
          )}
          {error && (
            <div
              className="rounded-[4px] border border-destructive/35 bg-destructive/8 p-2.5"
              data-testid="agent-control-error"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-destructive">
                    {t("agentControl.failure.title")}
                  </p>
                  <p className="mt-1 break-words text-[11px] leading-4 text-muted-foreground">
                    {error}
                  </p>
                </div>
              </div>
            </div>
          )}

          {(messages.length > 0 || hasLiveTurn) && (
            <div aria-label={t("agentControl.conversation.title")} className="space-y-2.5">
              {messages.map((message) => {
                if (message.role === "assistant") {
                  const turnSegments = resolveCompletedTurnSegments(
                    message.runId ? runSegmentsByRunId[message.runId] : undefined,
                    message.content,
                  );
                  if (turnSegments.some((segment) => segment.kind !== "text")) {
                    return (
                      <AgentLiveTurnBubble
                        key={message.id}
                        isRunning={false}
                        isThinking={false}
                        livePhase={null}
                        liveSegments={turnSegments}
                        testId="agent-assistant-turn"
                      />
                    );
                  }

                  return (
                    <article
                      key={message.id}
                      className="mr-auto min-w-0 max-w-[96%] rounded-[4px] border border-foreground/15 bg-background/95 px-3 py-2 text-xs text-foreground shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:border-white/12 dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]"
                      data-testid="agent-assistant-turn"
                    >
                      <MarkdownContent className="text-xs leading-5" content={message.content} />
                    </article>
                  );
                }

                return (
                  <article
                    key={message.id}
                    className={cn(
                      "rounded-[4px] px-3 py-2 text-xs",
                      message.role === "user" &&
                        "ml-auto max-w-[88%] bg-foreground text-background shadow-[2px_2px_0_rgb(23_25_29/18%)] dark:shadow-[2px_2px_0_rgb(0_0_0/55%)]",
                      message.role === "system" &&
                        "w-full border border-warning/30 bg-warning/8 text-foreground",
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words leading-5">{message.content}</p>
                  </article>
                );
              })}
              <AgentLiveTurnBubble
                isRunning={isRunning}
                isThinking={isThinking}
                livePhase={livePhase}
                liveSegments={liveSegments}
              />
            </div>
          )}

          {suggestedNavigationPath && (
            <div
              className="flex min-w-0 items-center gap-1.5 rounded-[4px] border border-foreground/15 bg-background/95 p-1.5 pl-2 text-xs shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:border-white/12 dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]"
              data-testid="agent-navigation-suggestion"
            >
              <Button
                className="h-7 min-w-0 flex-1 shrink justify-start gap-1.5 rounded-[3px] px-1.5 font-mono text-[11px] text-foreground transition-colors"
                size="xs"
                type="button"
                variant="ghost"
                onClick={handleOpenSuggestedNavigation}
              >
                <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                <span className="min-w-0 truncate">打开页面：{suggestedNavigationPath}</span>
              </Button>
              <Button
                aria-label="忽略跳转提示"
                className="size-7 shrink-0 rounded-[3px] text-muted-foreground transition-colors hover:text-foreground"
                size="icon-xs"
                type="button"
                variant="ghost"
                onClick={handleDismissSuggestedNavigation}
              >
                <X className="size-3.5" />
              </Button>
            </div>
          )}

          {pendingApprovals.map((approval) => (
            <AgentApprovalCard key={approval.id} approval={approval} />
          ))}
          <AgentExecutionRequests />

          {visibleChangeSets.map((changeSet) => {
            const handleApplyChanges = () =>
              void applyChangeSet(changeSet.id, changeSet.baseVersion);
            const handleRejectChanges = () => void rejectChangeSet(changeSet.id);

            return (
              <article
                key={changeSet.id}
                className="rounded-[4px] border border-foreground/15 bg-background/95 p-3 shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:border-white/12 dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]"
                data-status={changeSet.status}
                data-testid="agent-change-set"
              >
                <div className="flex items-start gap-2">
                  <Undo2 className="mt-0.5 size-3.5 text-foreground/70" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">{t("agentControl.changeSet.title")}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {t("agentControl.changeSet.summary", {
                        count: changeSet.revision,
                        status: t(`agentControl.changeSet.status.${changeSet.status}`),
                      })}
                    </p>
                    {changeSet.status === "ready" && (
                      <div className="mt-2.5 flex gap-2">
                        <Button
                          className="rounded-[3px] transition-colors"
                          data-testid="agent-change-set-apply"
                          size="sm"
                          onClick={handleApplyChanges}
                        >
                          {t("agentControl.changeSet.apply")}
                        </Button>
                        <Button
                          className="rounded-[3px] transition-colors"
                          data-testid="agent-change-set-reject"
                          size="sm"
                          variant="outline"
                          onClick={handleRejectChanges}
                        >
                          {t("agentControl.changeSet.reject")}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {messages.length === 0 && !hasLiveTurn && capabilities?.enabled && (
            <div className="grid min-h-60 place-items-center px-4 py-8 text-center">
              <div className="flex flex-col items-center gap-3.5">
                <div className="flex size-14 items-center justify-center rounded-[4px] border border-foreground/20 bg-background/95 text-foreground shadow-[3px_3px_0_rgb(23_25_29/12%)] dark:border-white/20 dark:bg-[#191d26] dark:shadow-[3px_3px_0_rgb(0_0_0/55%)]">
                  <PixelOrdineMark className="size-8" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-[13px] font-medium text-foreground">
                    {t("agentControl.empty.title")}
                  </p>
                  <p className="inline-flex items-center gap-1 rounded-[3px] border border-foreground/15 bg-background/85 px-2 py-0.5 font-mono text-[10px] tracking-wider text-muted-foreground dark:border-white/12 dark:bg-[#191d26]/90">
                    <span>&gt; {statusLabel}</span>
                    <span
                      aria-hidden="true"
                      className="ordine-pixel-cursor inline-block h-2.5 w-1.5 bg-foreground/70"
                    />
                  </p>
                </div>
              </div>
            </div>
          )}
          <div ref={bottomAnchorRef} />
        </div>
      </ScrollArea>

      <form
        className="relative z-10 shrink-0 border-t border-border/80 bg-surface/75 p-2.5 backdrop-blur-xs"
        onSubmit={handleSubmit}
      >
        <div className="rounded-[4px] border border-foreground/20 bg-background shadow-[2px_2px_0_rgb(23_25_29/10%)] transition-[border-color,box-shadow] focus-within:border-foreground/45 focus-within:shadow-[3px_3px_0_rgb(23_25_29/16%)] dark:border-white/15 dark:bg-[#181c25] dark:shadow-[2px_2px_0_rgb(0_0_0/45%)] dark:focus-within:border-white/35">
          <Textarea
            aria-label={t("agentControl.composer.label")}
            className="min-h-[56px] max-h-36 resize-none border-none bg-transparent px-3 pt-2.5 pb-1 text-xs shadow-none focus-visible:ring-0"
            data-testid="agent-composer-input"
            disabled={disabled}
            placeholder={t("agentControl.composer.placeholder")}
            value={draft}
            onChange={handleDraftChange}
            onKeyDown={handleKeyDown}
          />
          <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1">
            <div className="min-w-0 flex-1" data-testid="agent-control-execution-picker">
              <AgentExecutionPicker
                compact
                catalog={executionCatalog}
                choice={selectableExecutionChoice}
                disabled={isRunning}
                isLoading={isExecutionChoiceLoading}
                isolationDescription={t("agentControl.runtimeIsolation")}
                runtimeDisabledReasons={runtimeDisabledReasons}
                onChange={handleChoiceChange}
                onRuntimeChange={handleRuntimeChange}
              />
            </div>
            {isRunning ? (
              <Button
                aria-label={t("agentControl.composer.stop")}
                className="size-7 shrink-0 rounded-[3px] border-foreground/20"
                size="icon"
                type="button"
                variant="outline"
                onClick={handleStop}
              >
                <Square className="size-3 fill-current" />
              </Button>
            ) : (
              <Button
                aria-label={t("agentControl.composer.send")}
                className="size-7 shrink-0 rounded-[3px] bg-foreground text-background shadow-[1px_1px_0_rgb(23_25_29/22%)] hover:bg-foreground/90 disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none"
                data-testid="agent-composer-submit"
                disabled={disabled || !draft.trim()}
                size="icon"
                type="submit"
              >
                <ArrowUp className="size-3.5" />
              </Button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
};
