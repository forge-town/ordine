import type { AgentReplay } from "./agentReplay";
import { useTranslation } from "react-i18next";
import type { OperationSession, ExecutionArtifact } from "@repo/schemas";
import { HtmlPreviewFrame, parseHtmlReply } from "../HtmlPreviewFrame";
import { MarkdownContent } from "../MarkdownContent";

export const OperationSessions = ({
  replies,
  sessions,
  artifacts,
}: {
  replies: ReadonlyMap<string, AgentReplay>;
  sessions: OperationSession[];
  artifacts: ExecutionArtifact[];
}) => {
  const { t, i18n } = useTranslation();
  const files = new Map(artifacts.map((file) => [file.artifactId, file.name]));
  const stateLabel = (state: string) =>
    state === "skipped"
      ? t("operationSessions.skipped")
      : t("executionUi.jobState." + state, { defaultValue: state });

  return (
    <section className="min-w-0 space-y-2" data-testid="operation-sessions">
      <h3 className="text-sm font-medium">{t("operationSessions.title")}</h3>
      {sessions.map((session) => {
        const latest = session.attempts.at(-1);
        if (!latest) return null;

        return (
          <details
            key={session.id}
            className="rounded-lg border border-border/70 p-3"
            data-session-id={session.id}
          >
            <summary className="cursor-pointer break-words text-sm">
              <span className="font-medium">{session.operationName}</span>
              <span className="ml-2 text-xs text-muted-foreground">{stateLabel(latest.state)}</span>
              <span className="mt-1 block break-all text-xs text-muted-foreground">
                {session.nodeId} · {t("operationSessions.iteration", { count: session.iteration })}{" "}
                · {t("operationSessions." + session.executor)} · v{session.operationRevision}
              </span>
            </summary>
            {session.purpose && (
              <p className="mt-3 whitespace-pre-wrap break-words text-xs">
                {t("operationSessions.purpose")} · {session.purpose}
              </p>
            )}
            {session.requiredOutputs.length > 0 && (
              <p className="mt-1 break-all text-xs text-muted-foreground">
                {t("operationSessions.requiredOutputs")} · {session.requiredOutputs.join(", ")}
              </p>
            )}
            {session.attempts.map((attempt) => {
              const reply = session.executor === "agent" ? replies.get(attempt.id) : undefined;
              const names = attempt.artifactIds.map((id) => files.get(id)).filter(Boolean);

              return (
                <div
                  key={attempt.id}
                  className="mt-3 space-y-1 border-t border-border/60 pt-2 text-xs break-words"
                >
                  <p>
                    {t("operationSessions.attempt", { count: attempt.number })} ·{" "}
                    {stateLabel(attempt.state)}
                  </p>
                  {attempt.startedAt && (
                    <p className="text-muted-foreground">
                      {new Date(attempt.startedAt).toLocaleString(
                        i18n.resolvedLanguage || i18n.language,
                      )}
                      {attempt.finishedAt && (
                        <>
                          {" "}
                          · {t("operationSessions.duration")}{" "}
                          {Date.parse(attempt.finishedAt) - Date.parse(attempt.startedAt)} ms
                        </>
                      )}
                    </p>
                  )}
                  {attempt.nativeSessionId && (
                    <p className="break-all">
                      {t("operationSessions.nativeSession")} ·{" "}
                      <code>{attempt.nativeSessionId}</code>
                    </p>
                  )}
                  {(attempt.verificationMs !== undefined || attempt.processMs !== undefined) && (
                    <dl className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                      {attempt.verificationMs !== undefined && (
                        <div className="flex gap-1">
                          <dt className="text-muted-foreground">{t("operationSessions.verify")}</dt>
                          <dd>{attempt.verificationMs} ms</dd>
                        </div>
                      )}
                      {attempt.processMs !== undefined && (
                        <div className="flex gap-1">
                          <dt className="text-muted-foreground">
                            {t("operationSessions.process")}
                          </dt>
                          <dd>{attempt.processMs} ms</dd>
                        </div>
                      )}
                    </dl>
                  )}
                  {reply?.nodeId === session.nodeId && (
                    <>
                      {reply.usage && (
                        <p className="text-muted-foreground tabular-nums">
                          {t("operationSessions.usage", reply.usage)}
                        </p>
                      )}
                      {reply.messages.length > 0 &&
                        (() => {
                          const joined = reply.messages.join("\n\n");
                          const parsedHtml = parseHtmlReply(joined);

                          return (
                            <details className="mt-2">
                              <summary className="cursor-pointer">
                                {t("operationSessions.reply")}
                              </summary>
                              {parsedHtml ? (
                                <div className="mt-2 overflow-hidden rounded-md border border-border bg-background">
                                  {parsedHtml.preamble ? (
                                    <div className="border-b border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                                      <MarkdownContent
                                        className="text-xs text-muted-foreground"
                                        content={parsedHtml.preamble}
                                      />
                                    </div>
                                  ) : null}
                                  <HtmlPreviewFrame
                                    className="h-80"
                                    html={parsedHtml.html}
                                    title={session.operationName}
                                  />
                                </div>
                              ) : (
                                <div className="mt-2 max-h-72 overflow-auto rounded-md bg-muted/60 p-3 [overflow-wrap:anywhere]">
                                  <MarkdownContent className="text-xs" content={joined} />
                                </div>
                              )}
                            </details>
                          );
                        })()}
                    </>
                  )}
                  {attempt.inputPorts.length > 0 && (
                    <p>
                      {t("operationSessions.inputs")} · {attempt.inputPorts.join(", ")}
                    </p>
                  )}
                  {attempt.outputPorts.length > 0 && (
                    <p>
                      {t("operationSessions.outputs")} · {attempt.outputPorts.join(", ")}
                    </p>
                  )}
                  {names.length > 0 && (
                    <p>
                      {t("operationSessions.artifacts")} · {names.join(", ")}
                    </p>
                  )}
                  {attempt.error && <p className="text-destructive">{attempt.error.message}</p>}
                </div>
              );
            })}
          </details>
        );
      })}
    </section>
  );
};
