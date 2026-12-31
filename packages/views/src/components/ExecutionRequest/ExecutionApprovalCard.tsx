import { useTranslation } from "react-i18next";
import { useRef, useState } from "react";
import { useCreate, useOne } from "@refinedev/core";
import { LoaderCircle } from "lucide-react";
import { ResultAsync } from "neverthrow";
import type { ExecutionApproval, RunRequestReceipt } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { ExecutionCardSurface } from "./ExecutionRequestCard";

export const ExecutionApprovalCard = ({
  approvalId,
  surface = "default",
  onDecision,
}: {
  approvalId: string;
  surface?: ExecutionCardSurface;
  onDecision: (receipt?: RunRequestReceipt) => void;
}) => {
  const { t } = useTranslation();

  const { result: approval, query } = useOne<ExecutionApproval>({
    dataProviderName: "execution",
    resource: "approvals",
    id: approvalId,
    queryOptions: { retry: false, refetchInterval: 5000 },
  });
  const { mutateAsync } = useCreate<RunRequestReceipt>({ mutationOptions: { retry: false } });
  const lock = useRef(false);
  const [submittedAction, setSubmittedAction] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handleDecide = async (action: "approve" | "reject") => {
    if (
      lock.current ||
      submittedAction !== null ||
      !approval ||
      approval.state !== "pending" ||
      Date.parse(approval.expiresAt) <= Date.now()
    )
      return;
    lock.current = true;
    setSubmittedAction(action);
    setError(null);
    const response = await ResultAsync.fromPromise(
      mutateAsync({
        dataProviderName: "execution",
        resource: "approval-actions",
        values: { approvalId, action },
      }),
      (cause) =>
        cause instanceof Error
          ? cause.message
          : t("executionUi.couldNotConfirmApprovalCheckTheOriginal"),
    );
    lock.current = false;
    if (response.isErr()) {
      setSubmittedAction(null);
      setError(response.error);
      onDecision();
      void query.refetch();

      return;
    }
    onDecision(response.value.data);
    void query.refetch();
  };
  const pending = approval?.state === "pending" && Date.parse(approval.expiresAt) > Date.now();
  const isSubmitting = submittedAction !== null;
  const handleRetry = () => void query.refetch();
  const handleApprove = () => void handleDecide("approve");
  const handleReject = () => void handleDecide("reject");

  return (
    <article
      className={cn(
        "space-y-3 border p-3 text-xs",
        surface === "agent"
          ? "rounded-[4px] border-warning/40 bg-warning/8 shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]"
          : "rounded-xl border-warning/35 bg-warning/5",
      )}
      data-testid="execution-approval-card"
    >
      <p className="font-medium">{t("executionUi.reviewThisRun")}</p>
      {query.isLoading && <p role="status">{t("executionUi.loadingThePreparedRun")}</p>}
      {query.error && <p role="alert">{query.error.message}</p>}
      {approval && (
        <>
          <p>
            {approval.prepared.pipeline.name} {t("executionUi.revision")}{" "}
            {approval.prepared.pipeline.revision}
          </p>
          <p className="text-muted-foreground">
            {t("executionUi.approvalAppliesToThisSnapshotOnlySubmit")}
          </p>
          {approval.prepared.operations.map((operation) => (
            <details key={`${operation.id}:${operation.revision}`}>
              <summary className="cursor-pointer font-medium">
                {operation.name} {t("executionUi.revision")} {operation.revision}
              </summary>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words">
                {operation.executor.kind === "agent"
                  ? operation.executor.instruction
                  : operation.executor.kind === "script"
                    ? operation.executor.source
                    : operation.executor.name}
              </pre>
            </details>
          ))}
          <details>
            <summary className="cursor-pointer">
              {t("executionUi.parametersAndInputSources")}
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words">
              {JSON.stringify(
                {
                  inputs: approval.prepared.inputs,
                  inputArtifacts: approval.prepared.inputArtifacts,
                  execution: approval.prepared.resolvedNodes,
                },
                null,
                2,
              )}
            </pre>
          </details>
          {approval.prepared.risk.reasons.map((reason) => (
            <p key={reason} className="text-muted-foreground">
              {reason}
            </p>
          ))}
          <p className="text-muted-foreground">
            {t("executionUi.expires")} {new Date(approval.expiresAt).toLocaleTimeString()}
          </p>
        </>
      )}
      {error && (
        <p className="text-destructive" role="alert">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        <Button
          className={cn(
            "min-w-[5.25rem] transition-colors",
            surface === "agent" && "rounded-[3px]",
          )}
          disabled={!pending || isSubmitting}
          size="sm"
          type="button"
          onClick={handleApprove}
        >
          {submittedAction === "approve" ? (
            <>
              <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" />
              <span>{t("executionUi.confirming")}</span>
            </>
          ) : (
            t("executionUi.confirmRun")
          )}
        </Button>
        <Button
          className={cn("transition-colors", surface === "agent" && "rounded-[3px]")}
          disabled={!pending || isSubmitting}
          size="sm"
          type="button"
          variant="outline"
          onClick={handleReject}
        >
          {t("executionUi.reject")}
        </Button>
        {query.error && (
          <Button
            className={cn("transition-colors", surface === "agent" && "rounded-[3px]")}
            size="sm"
            type="button"
            variant="ghost"
            onClick={handleRetry}
          >
            {t("executionUi.retry")}
          </Button>
        )}
      </div>
    </article>
  );
};
