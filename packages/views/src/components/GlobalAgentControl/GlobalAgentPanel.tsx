import { ChoiceSelect } from "@repo/ui/select";
import { AlertCircle, ArrowUp, CircleDot, MessageSquareText, Square, Undo2 } from "lucide-react";
import Markdown from "react-markdown";
import { Button } from "@repo/ui/button";
import { ScrollArea } from "@repo/ui/scroll-area";
import { Textarea } from "@repo/ui/textarea";
import { cn } from "@repo/ui/lib/utils";
import { AgentExecutionPicker } from "../AgentExecutionPicker";
import { AgentActivitySurface } from "../AgentActivity";
import { AgentApprovalCard } from "./AgentApprovalCard";
import { AgentExecutionRequests } from "./AgentExecutionRequests";
import { useAgentPanel } from "./useAgentPanel";
import { AgentActivityLog } from "./AgentActivityLog";

export const GlobalAgentPanel = (props: { className?: string }) => {
  const agentPanel = useAgentPanel();
  const { className } = props;
  const {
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
    handleSubmit,
    handleKeyDown,
  } = agentPanel;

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
      className={cn("flex h-full min-h-0 flex-col bg-surface", className)}
      data-testid="global-agent-panel"
    >
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border pl-3.5 pr-10">
        <span
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            error ? "bg-destructive" : isRunning ? "animate-pulse bg-foreground" : "bg-success",
          )}
        />
        <p className="truncate text-xs font-semibold text-foreground">{t("agentControl.title")}</p>
        {capabilities?.enabled && threads.length === 0 && (
          <span className="truncate text-xs text-muted-foreground">
            {t("agentControl.toolCount", { count: capabilities.toolCount })}
          </span>
        )}
        {threads.length > 0 ? (
          <div className="ml-auto min-w-0 max-w-36">
            <ChoiceSelect
              aria-label={t("agentControl.thread.label")}
              className="h-7 w-full rounded-md border border-border bg-background px-2 text-[11px] outline-none focus:border-ring"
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

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 p-3.5">
          {!isBootstrapping && !capabilities?.enabled && (
            <div className="rounded-lg border border-border bg-muted/40 p-2.5 text-xs text-muted-foreground">
              {t("agentControl.disabled")}
            </div>
          )}
          {!isBootstrapping && capabilities?.enabled && supportedRuntimes.length === 0 && (
            <div className="rounded-lg border border-warning/35 bg-warning/5 p-2.5 text-xs text-muted-foreground">
              {t("agentControl.unsupported")}
            </div>
          )}
          {error && (
            <div
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5"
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

          {currentRunId && (
            <AgentActivitySurface platform={platform} runId={currentRunId} variant="panel" />
          )}

          {(messages.length > 0 || (streamingText && !currentRunId)) && (
            <div aria-label={t("agentControl.conversation.title")} className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                <MessageSquareText className="size-3" />
                {t("agentControl.conversation.title")}
              </div>
              {messages.map((message) => (
                <article
                  key={message.id}
                  className={cn(
                    "rounded-xl px-3 py-2 text-xs",
                    message.role === "user" &&
                      "ml-auto max-w-[88%] rounded-br-sm bg-foreground text-background",
                    message.role === "assistant" &&
                      "mr-auto max-w-[94%] rounded-bl-sm border border-border bg-background text-foreground",
                    message.role === "system" &&
                      "w-full rounded-lg border border-warning/25 bg-warning/5 text-foreground",
                  )}
                >
                  {message.role === "assistant" ? (
                    <div className="break-words leading-5 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.9em] [&_li]:my-0.5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-2 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5">
                      <Markdown>{message.content}</Markdown>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap break-words leading-5">{message.content}</p>
                  )}
                </article>
              ))}
              {streamingText && !currentRunId && (
                <article className="mr-auto max-w-[94%] rounded-xl rounded-bl-sm border border-border bg-background px-3 py-2 text-xs text-foreground">
                  <p className="whitespace-pre-wrap break-words leading-5">{streamingText}</p>
                </article>
              )}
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
                className="rounded-xl border border-border bg-background p-3"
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
                          data-testid="agent-change-set-apply"
                          size="sm"
                          onClick={handleApplyChanges}
                        >
                          {t("agentControl.changeSet.apply")}
                        </Button>
                        <Button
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

          <AgentActivityLog agentPanel={agentPanel} />
          {messages.length === 0 &&
            recentActions.length === 0 &&
            visibleRuntimeEvents.length === 0 &&
            capabilities?.enabled && (
              <div className="grid min-h-40 place-items-center px-4 text-center">
                <div className="space-y-1.5">
                  <CircleDot className="mx-auto size-5 text-muted-foreground/60" />
                  <p className="text-xs font-medium text-muted-foreground">
                    {t("agentControl.empty.title")}
                  </p>
                </div>
              </div>
            )}
        </div>
      </ScrollArea>

      <form className="shrink-0 border-t border-border p-2.5" onSubmit={handleSubmit}>
        <div className="rounded-xl border border-border bg-background transition-colors focus-within:border-border-strong">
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
                className="size-7 shrink-0 rounded-lg"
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
                className="size-7 shrink-0 rounded-lg"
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
