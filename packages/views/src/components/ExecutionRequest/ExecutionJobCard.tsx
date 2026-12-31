import { advanceAgentReplay, type AgentReplay } from "./agentReplay";
import { OperationSessions } from "./OperationSessions";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useCreate, useList, useOne } from "@refinedev/core";
import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ResultAsync } from "neverthrow";
import type { ExecutionEvent, ExecutionJob, ExecutionJobResult } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { jobLabels, terminalStates } from "../../pages/ExecutionWorkspacePage/useJobData";
import { JsonOutputView } from "../JsonOutputView";
import { ExecutionArtifactButton } from "./ExecutionArtifactButton";
import { advanceCheckpointProgress, type CheckpointProgress } from "./checkpointProgress";
import type { ExecutionCardSurface } from "./ExecutionRequestCard";

export const ExecutionJobCard = ({
  jobId,
  surface = "default",
  onJob,
  onEvents,
}: {
  jobId: string;
  surface?: ExecutionCardSurface;
  onJob?: (job: ExecutionJob) => void;
  onEvents?: (events: ExecutionEvent[]) => void;
}) => {
  const { t } = useTranslation();
  const job = useOne<ExecutionJob>({
    dataProviderName: "execution",
    resource: "jobs",
    id: jobId,
    queryOptions: {
      retry: false,
      refetchInterval: (query) =>
        terminalStates.includes(query.state.data?.data.state ?? "") ? false : 1500,
    },
  });
  const result = useOne<ExecutionJobResult>({
    dataProviderName: "execution",
    resource: "job-results",
    id: jobId,
    queryOptions: {
      retry: false,
      refetchInterval: (query) =>
        terminalStates.includes(query.state.data?.data.state ?? "") ? false : 1500,
    },
  });
  const { mutateAsync } = useCreate<ExecutionJob>({ mutationOptions: { retry: false } });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controlLock = useRef(false);
  const [progress, setProgress] = useState({
    cursor: 0,
    replies: new Map<string, AgentReplay>(),
    nodes: {} as CheckpointProgress,
  });
  const events = useList<ExecutionEvent>({
    dataProviderName: "execution",
    resource: "job-events",
    meta: { jobId, afterSequence: progress.cursor },
    pagination: { mode: "off" },
    queryOptions: {
      retry: false,
      refetchInterval: terminalStates.includes(job.result?.state ?? "") ? false : 1500,
    },
  });
  useEffect(() => {
    const page = events.result.data.filter((event) => event.jobId === jobId);
    if (page.length === 0) return;
    onEvents?.(page);
    const cursor = Math.max(...page.map((event) => event.sequence));
    setProgress((current) =>
      cursor <= current.cursor
        ? current
        : {
            cursor,
            replies: advanceAgentReplay(current.replies, page, current.cursor),
            nodes: advanceCheckpointProgress(current.nodes, page),
          },
    );
  }, [events.result?.data, jobId, onEvents]);
  useEffect(() => {
    if (job.result?.id === jobId) onJob?.(job.result);
  }, [job.result, jobId, onJob]);
  const refetchEvents = events.query.refetch;
  useEffect(() => {
    if (terminalStates.includes(job.result?.state ?? "")) void refetchEvents();
  }, [job.result?.state, refetchEvents]);
  const handleControl = async (action: "pause" | "resume" | "cancel") => {
    if (controlLock.current) return;
    controlLock.current = true;
    setBusy(true);
    const response = await ResultAsync.fromPromise(
      mutateAsync({
        dataProviderName: "execution",
        resource: "job-control",
        values: { jobId, action },
      }),
      (cause) => (cause instanceof Error ? cause.message : t("executionUi.runControlFailed")),
    );
    setBusy(false);
    controlLock.current = false;
    setError(response.isErr() ? response.error : null);
    void job.query.refetch();
  };
  const state = job.result?.id === jobId ? job.result.state : undefined;
  const handlePause = () => void handleControl("pause");
  const handleResume = () => void handleControl("resume");
  const handleCancel = () => void handleControl("cancel");
  const handleCheckpoint = (event: MouseEvent<HTMLButtonElement>) =>
    void handleAcknowledge(event.currentTarget.value);
  const handleAcknowledge = async (nodeId: string) => {
    if (controlLock.current || state !== "waiting_for_input") return;
    controlLock.current = true;
    setBusy(true);
    const response = await ResultAsync.fromPromise(
      mutateAsync({
        dataProviderName: "execution",
        resource: "checkpoint-ack",
        values: { jobId, nodeId },
      }),
      () => t("executionUi.couldNotConfirmTheResultRefreshThis"),
    );
    controlLock.current = false;
    setBusy(false);
    setError(response.isErr() ? response.error : null);
    if (response.isOk())
      setProgress((current) => ({
        ...current,
        nodes: {
          ...current.nodes,
          [nodeId]: {
            state: current.nodes[nodeId]?.state ?? "waiting_for_input",
            acknowledged: true,
          },
        },
      }));
    void job.query.refetch();
    void events.query.refetch();
  };
  const checkpoints = Object.entries(progress.nodes).filter(
    ([, node]) => node.state === "waiting_for_input" && !node.acknowledged,
  );
  const currentResult =
    result.result?.jobId === jobId && result.result.state === state && !result.query.error
      ? result.result
      : null;
  const artifacts =
    currentResult?.artifacts.filter(
      (artifact) => artifact.jobId === jobId && artifact.state === "published",
    ) ?? [];

  const buttonClass = cn("transition-colors", surface === "agent" && "rounded-[3px]");

  return (
    <article
      className={cn(
        "space-y-2.5 border p-3 text-xs",
        surface === "agent"
          ? "rounded-[4px] border-foreground/15 bg-background/95 shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:border-white/12 dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]"
          : "rounded-xl border-border bg-background",
      )}
      data-testid="execution-job-card"
    >
      <div className="flex items-center gap-1.5">
        {state === "succeeded" ? (
          <CheckCircle2 className="size-3.5 shrink-0 text-success" />
        ) : state === "failed" || state === "cancelled" ? (
          <AlertCircle className="size-3.5 shrink-0 text-destructive" />
        ) : (
          <LoaderCircle className="size-3.5 shrink-0 animate-spin text-muted-foreground motion-reduce:animate-none" />
        )}
        <p className="font-medium text-foreground" role="status">
          {state
            ? t("executionUi.jobState." + state, { defaultValue: jobLabels[state] })
            : t("executionUi.loadingRunStatus")}
        </p>
      </div>
      {(job.query.error || result.query.error || error || job.result?.error) && (
        <p className="text-destructive" role="alert">
          {error ??
            job.query.error?.message ??
            result.query.error?.message ??
            job.result?.error?.message}
        </p>
      )}
      {state && !terminalStates.includes(state) && (
        <div className="flex gap-2">
          {state === "running" && (
            <Button
              className={buttonClass}
              disabled={busy}
              size="sm"
              type="button"
              variant="outline"
              onClick={handlePause}
            >
              {t("executionUi.pause")}
            </Button>
          )}
          {state === "paused" && (
            <Button
              className={buttonClass}
              disabled={busy}
              size="sm"
              type="button"
              variant="outline"
              onClick={handleResume}
            >
              {t("executionUi.continue")}
            </Button>
          )}
          <Button
            className={buttonClass}
            disabled={busy || state === "cancelling"}
            size="sm"
            type="button"
            variant="outline"
            onClick={handleCancel}
          >
            {state === "cancelling" ? t("executionUi.stopping") : t("executionUi.stop")}
          </Button>
        </div>
      )}
      {events.query.error && (
        <p role="alert">{t("executionUi.couldNotLoadNodeProgressRefreshThis")}</p>
      )}
      {state === "waiting_for_input" &&
        checkpoints.map(([nodeId]) => (
          <Button
            key={nodeId}
            className={buttonClass}
            disabled={busy || events.result.data.length >= 1000}
            size="sm"
            type="button"
            value={nodeId}
            variant="outline"
            onClick={handleCheckpoint}
          >
            {t("executionUi.confirmAndContinue")} {nodeId}
          </Button>
        ))}
      {Object.keys(progress.nodes).length > 0 && (
        <details>
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            {t("executionUi.nodeProgress")}
          </summary>
          <ul className="mt-2 space-y-1 font-mono text-[11px] text-muted-foreground">
            {Object.entries(progress.nodes).map(([nodeId, node]) => (
              <li key={nodeId} className="break-all">
                {nodeId} · {node.state}
              </li>
            ))}
          </ul>
        </details>
      )}
      {currentResult?.sessions?.length ? (
        <OperationSessions
          artifacts={artifacts}
          replies={progress.replies}
          sessions={currentResult.sessions}
        />
      ) : null}
      {artifacts.map((artifact) => (
        <ExecutionArtifactButton key={artifact.artifactId} artifact={artifact} surface={surface} />
      ))}
      {state === "succeeded" && !currentResult && !result.query.error && (
        <p role="status">{t("canvas.loadingResults")}</p>
      )}
      {currentResult?.state === "succeeded" && artifacts.length === 0 && (
        <p className="text-muted-foreground">
          {t("executionUi.theRunSucceededWithoutPublishingFiles")}
        </p>
      )}
      {currentResult?.outputs && (
        <details>
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
            {t("executionUi.viewOutput")}
          </summary>
          <div className="mt-2">
            <JsonOutputView compact maxHeightClassName="max-h-56" value={currentResult.outputs} />
          </div>
        </details>
      )}
      <details>
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          {t("executionUi.runId")}
        </summary>
        <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{jobId}</p>
      </details>
    </article>
  );
};
