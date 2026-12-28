import { AlertCircle, CheckCircle2, Clock3, LoaderCircle } from "lucide-react";
import { type useAgentPanel } from "./useAgentPanel";

export const AgentActivityLog = ({
  agentPanel,
}: {
  agentPanel: NonNullable<ReturnType<typeof useAgentPanel>>;
}) => {
  const { t, recentActions, visibleRuntimeEvents } = agentPanel;

  return (
    <>
      {(visibleRuntimeEvents.length > 0 || recentActions.length > 0) && (
        <div className="space-y-1.5 border-t border-border pt-3" data-testid="agent-activity">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            <Clock3 className="size-3" />
            {t("agentControl.activity.title")}
          </p>
          {visibleRuntimeEvents.map((envelope) => {
            const runtimeEvent = envelope.event;
            if (runtimeEvent.type !== "diagnostic" && runtimeEvent.type !== "terminal") {
              return null;
            }
            const failed =
              runtimeEvent.type === "diagnostic"
                ? runtimeEvent.level === "error"
                : runtimeEvent.status !== "completed" && runtimeEvent.status !== "cancelled";

            return (
              <div
                key={`${envelope.runId}:${envelope.sequence}`}
                className="grid grid-cols-[1rem_minmax(0,1fr)] gap-2 rounded-lg bg-muted/35 px-2 py-2 text-xs"
              >
                {failed ? (
                  <AlertCircle className="mt-0.5 size-3.5 text-destructive" />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-3.5 text-success" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium">
                    {runtimeEvent.type === "diagnostic"
                      ? runtimeEvent.code
                      : t(`agentControl.status.${runtimeEvent.status}`)}
                  </p>
                  {runtimeEvent.type === "diagnostic" && (
                    <p className="mt-0.5 break-words text-[10px] leading-4 text-muted-foreground">
                      {runtimeEvent.message}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
          {recentActions.map((action) => (
            <div
              key={action.id}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs"
              data-status={action.status}
              data-testid="agent-action"
            >
              {action.status === "succeeded" || action.status === "replayed" ? (
                <CheckCircle2 className="size-3.5 text-success" />
              ) : action.status === "failed" ? (
                <AlertCircle className="size-3.5 text-destructive" />
              ) : (
                <LoaderCircle className="size-3.5 animate-spin text-primary motion-reduce:animate-none" />
              )}
              <span className="min-w-0 flex-1 truncate font-mono text-[11px]">
                {action.toolName}
                {action.status === "failed" &&
                  action.result?.retry != null &&
                  typeof action.result.retry === "object" &&
                  "message" in action.result.retry &&
                  typeof action.result.retry.message === "string" && (
                    <span className="block whitespace-normal break-words text-destructive">
                      {action.result.retry.message}
                    </span>
                  )}
              </span>
              <span className="text-[10px] text-muted-foreground">
                {t(`agentControl.actionStatus.${action.status}`)}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
};
