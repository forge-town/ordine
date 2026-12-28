import { useTranslation } from "react-i18next";
import { useRef, useState } from "react";
import { useCreate, useOne } from "@refinedev/core";
import { ResultAsync } from "neverthrow";
import type { ExecutionApproval, RunRequestReceipt } from "@repo/schemas";
import { Button } from "@repo/ui/button";

export const ExecutionApprovalCard = ({
  approvalId,
  onDecision,
}: {
  approvalId: string;
  onDecision: () => void;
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleDecide = async (action: "approve" | "reject") => {
    if (
      lock.current ||
      !approval ||
      approval.state !== "pending" ||
      Date.parse(approval.expiresAt) <= Date.now()
    )
      return;
    lock.current = true;
    setBusy(true);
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
    setBusy(false);
    if (response.isErr()) setError(response.error);
    onDecision();
    void query.refetch();
  };
  const pending = approval?.state === "pending" && Date.parse(approval.expiresAt) > Date.now();
  const handleRetry = () => void query.refetch();
  const handleApprove = () => void handleDecide("approve");
  const handleReject = () => void handleDecide("reject");

  return (
    <article
      className="space-y-3 rounded-xl border border-warning/35 bg-warning/5 p-3 text-xs"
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
      <div className="flex gap-2">
        <Button disabled={!pending || busy} size="sm" onClick={handleApprove}>
          {busy ? t("executionUi.confirming") : t("executionUi.confirmRun")}
        </Button>
        <Button disabled={!pending || busy} size="sm" variant="outline" onClick={handleReject}>
          {t("executionUi.reject")}
        </Button>
        {query.error && (
          <Button size="sm" variant="ghost" onClick={handleRetry}>
            {t("executionUi.retry")}
          </Button>
        )}
      </div>
    </article>
  );
};
