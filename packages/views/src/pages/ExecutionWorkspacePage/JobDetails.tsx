import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useCreate, useList } from "@refinedev/core";
import { Card } from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import type { ExecutionEvent, ExecutionJob } from "@repo/schemas";
import { useJobData, jobLabels, terminalStates } from "./useJobData";
import { useWorkspaceData } from "./useWorkspaceData";
import { ArtifactList } from "./ArtifactList";
import { ChoiceField } from "./ChoiceField";
import { mergeExecutionEvents } from "../../execution/events";
export const JobDetails = () => {
  const { t } = useTranslation();

  const { jobId, job, result, live } = useJobData();
  const { act, busy } = useWorkspaceData();
  const { mutateAsync } = useCreate<ExecutionJob>({ mutationOptions: { retry: false } });
  const [cursor, setCursor] = useState(0);
  const [previousEvents, setPreviousEvents] = useState<ExecutionEvent[]>([]);
  const [checkpoint, setCheckpoint] = useState("none");
  const eventsQuery = useList<ExecutionEvent>({
    resource: "job-events",
    meta: { jobId, afterSequence: cursor, revision: job.result?.revision },
    pagination: { mode: "off" },
    queryOptions: { enabled: Boolean(jobId), retry: false, refetchInterval: live ? 1500 : false },
  });
  const events = mergeExecutionEvents(jobId, previousEvents, eventsQuery.result.data);
  const nodeStates = new Map<string, string>();
  const attempts = new Map<string, ExecutionEvent>();
  for (const event of events) {
    if (event.nodeId && typeof event.payload.state === "string")
      nodeStates.set(event.nodeId, event.payload.state);
    if (event.attemptId) attempts.set(event.attemptId, event);
  }
  const waiting = [...nodeStates]
    .filter(([, state]) => state === "waiting_for_input")
    .map(([id]) => id);
  const refresh = () => {
    void job.query.refetch();
    void result.query.refetch();
    void eventsQuery.query.refetch();
  };
  if (job.query.isLoading)
    return (
      <Card className="p-5" role="status" variant="surface">
        {t("executionUi.loadingJob")}
      </Card>
    );
  const handleRetry: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = refresh;
  if (job.query.error || !job.result)
    return (
      <Card className="p-5" variant="surface">
        <p className="text-destructive" role="alert">
          {job.query.error?.message ?? t("executionUi.jobUnavailable")}
        </p>
        <Button variant="outline" onClick={handleRetry}>
          {t("executionUi.retry")}
        </Button>
      </Card>
    );
  const current = job.result;
  const handlePause: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void act(
      t("executionUi.pauseJob"),
      () => mutateAsync({ resource: "job-control", values: { jobId, action: "pause" } }),
      refresh,
    );
  const handleResume: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void act(
      t("executionUi.resumeJob"),
      () => mutateAsync({ resource: "job-control", values: { jobId, action: "resume" } }),
      refresh,
    );
  const handleCancel: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void act(
      t("executionUi.cancelJob"),
      () => mutateAsync({ resource: "job-control", values: { jobId, action: "cancel" } }),
      refresh,
    );
  const handleRefresh: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = refresh;
  const handleCheckpointChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> =
    setCheckpoint;
  const handleConfirmCheckpoint: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void act(
      t("executionUi.confirmCheckpoint"),
      () =>
        mutateAsync({
          resource: "checkpoint-ack",
          values: { jobId, nodeId: checkpoint },
        }),
      refresh,
    );
  const handleLoadMore: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => {
    setPreviousEvents(events);
    setCursor(events.at(-1)?.sequence ?? cursor);
  };

  return (
    <div className="space-y-5">
      <Card className="space-y-4 p-5" variant="surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">
              {t("executionUi.jobState." + current.state, {
                defaultValue: jobLabels[current.state],
              })}
            </h2>
            <p className="break-all text-xs text-muted-foreground">
              Job {current.id} · revision {current.revision}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy || !["queued", "running"].includes(current.state)}
              size="sm"
              variant="outline"
              onClick={handlePause}
            >
              {t("executionUi.pause")}
            </Button>
            <Button
              disabled={busy || current.state !== "paused"}
              size="sm"
              variant="outline"
              onClick={handleResume}
            >
              {t("executionUi.resume")}
            </Button>
            <Button
              disabled={
                busy || terminalStates.includes(current.state) || current.state === "cancelling"
              }
              size="sm"
              variant="outline"
              onClick={handleCancel}
            >
              {t("executionUi.cancel")}
            </Button>
            <Button size="sm" variant="ghost" onClick={handleRefresh}>
              {t("executionUi.refresh")}
            </Button>
          </div>
        </div>
        <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
          <p>
            {t("executionUi.created")} {new Date(current.createdAt).toLocaleString()}
          </p>
          <p>
            {t("executionUi.started")}{" "}
            {current.startedAt
              ? new Date(current.startedAt).toLocaleString()
              : t("executionUi.notStarted")}
          </p>
          <p>
            {t("executionUi.finished")}{" "}
            {current.finishedAt
              ? new Date(current.finishedAt).toLocaleString()
              : t("executionUi.notFinished")}
          </p>
        </div>
        {current.error && (
          <div className="rounded-lg bg-surface-2 p-3 text-sm text-destructive" role="alert">
            <strong>{current.error.code}</strong>
            <p>{current.error.message}</p>
            <p className="text-xs">
              {current.error.stage} · {current.error.nodeId ?? "Job"}
            </p>
          </div>
        )}
        {[...current.warnings, ...(result.result?.warnings ?? [])]
          .filter((warning, index, all) => all.indexOf(warning) === index)
          .map((warning, index) => (
            <p key={index} className="text-sm text-muted-foreground">
              {t("executionUi.warning")}
              {warning}
            </p>
          ))}
        {current.state === "waiting_for_input" && (
          <div className="space-y-3 rounded-lg bg-surface-2 p-3">
            <h3 className="font-medium">{t("executionUi.waitingForCheckpointConfirmation")}</h3>
            <p className="text-xs text-muted-foreground">
              {t("executionUi.thisCheckpointRequiresConfirmationDuringExecutionSeparate")}
            </p>
            <ChoiceField
              label={t("executionUi.nodesAwaitingConfirmation")}
              options={[
                {
                  value: "none",
                  label:
                    waiting.length > 0
                      ? t("executionUi.selectCheckpointNode")
                      : t("executionUi.waitingForNodeEventsRefreshToCheck"),
                },
                ...waiting.map((id) => ({ value: id, label: id })),
              ]}
              value={checkpoint}
              onChange={handleCheckpointChange}
            />
            <Button
              disabled={busy || !waiting.includes(checkpoint)}
              onClick={handleConfirmCheckpoint}
            >
              {t("executionUi.confirmThisCheckpoint")}
            </Button>
          </div>
        )}
      </Card>
      <Card className="space-y-3 p-5" variant="surface">
        <h3 className="font-semibold">{t("executionUi.actualOutput")}</h3>
        {result.query.error && (
          <p className="text-sm text-destructive" role="alert">
            {t("executionUi.couldNotReadResult")}
            {result.query.error.message}
          </p>
        )}
        {!result.result?.outputs && (
          <p className="text-sm text-muted-foreground">{t("executionUi.noFinalOutputYet")}</p>
        )}
        {Object.entries(result.result?.outputs ?? {}).map(([port, values]) => (
          <div key={port} className="space-y-2 rounded-lg bg-surface-2 p-3">
            <p className="font-medium">{port}</p>
            {values.map((value, index) => (
              <pre
                key={index}
                className="max-h-72 overflow-auto whitespace-pre-wrap break-words text-sm"
              >
                {value.kind === "text"
                  ? value.value
                  : value.kind === "artifact"
                    ? `Artifact ${value.artifactId}`
                    : JSON.stringify(value.value, null, 2)}
              </pre>
            ))}
          </div>
        ))}
      </Card>
      <ArtifactList />
      <Card className="space-y-4 p-5" variant="surface">
        <h3 className="font-semibold">{t("executionUi.nodeAttemptsAndRuntimeEvents")}</h3>
        <div className="flex flex-wrap gap-2">
          {[...attempts].map(([id, event]) => (
            <span key={id} className="rounded-lg bg-surface-2 px-3 py-2 text-xs">
              {event.nodeId} · Attempt {id.slice(0, 12)}… · {event.type}
            </span>
          ))}
        </div>
        {eventsQuery.query.error && (
          <p className="text-sm text-destructive" role="alert">
            {t("executionUi.couldNotReadEvents")}
            {eventsQuery.query.error.message}
          </p>
        )}
        {events.length === 0 && (
          <p className="text-sm text-muted-foreground">{t("executionUi.noPersistedEventsYet")}</p>
        )}
        <div className="max-h-96 space-y-2 overflow-auto">
          {events.map((event) => (
            <details key={event.sequence} className="rounded-lg bg-surface-2 p-3">
              <summary className="cursor-pointer break-all text-xs">
                #{event.sequence} · {new Date(event.createdAt).toLocaleTimeString()} · {event.type}{" "}
                · {event.nodeId ?? "Job"}
              </summary>
              <pre className="mt-2 overflow-auto whitespace-pre-wrap break-words text-xs">
                {JSON.stringify(event.payload, null, 2)}
              </pre>
            </details>
          ))}
        </div>
        {eventsQuery.result.data.length >= 1000 && (
          <Button variant="outline" onClick={handleLoadMore}>
            {t("executionUi.loadMoreEvents")}
          </Button>
        )}
      </Card>
    </div>
  );
};
