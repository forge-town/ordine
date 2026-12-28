import { useTranslation } from "react-i18next";
import { useOne } from "@refinedev/core";
import { useEffect } from "react";
import type { ExecutionJob, ExecutionEvent, RunRequestReceipt } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { ExecutionApprovalCard } from "./ExecutionApprovalCard";
import { ExecutionJobCard } from "./ExecutionJobCard";

export const ExecutionRequestCard = ({
  requestId,
  onReceipt,
  onJob: handleJob,
  onEvents: handleEvents,
}: {
  requestId: string;
  onReceipt?: (receipt: RunRequestReceipt) => void;
  onJob?: (job: ExecutionJob) => void;
  onEvents?: (events: ExecutionEvent[]) => void;
}) => {
  const { t } = useTranslation();

  const { result: receipt, query } = useOne<RunRequestReceipt>({
    dataProviderName: "execution",
    resource: "run-requests",
    id: requestId,
    queryOptions: {
      retry: false,
      refetchInterval: (current) =>
        current.state.errorUpdateCount > 5
          ? false
          : !current.state.data || current.state.data.data.state === "awaiting_approval"
            ? 2500
            : false,
    },
  });
  useEffect(() => {
    if (receipt) onReceipt?.(receipt);
  }, [onReceipt, receipt]);
  const handleRefresh = () => void query.refetch();
  if (receipt?.state === "accepted")
    return (
      <ExecutionJobCard
        key={receipt.jobId}
        jobId={receipt.jobId}
        onEvents={handleEvents}
        onJob={handleJob}
      />
    );
  if (receipt?.state === "awaiting_approval")
    return <ExecutionApprovalCard approvalId={receipt.approvalId} onDecision={handleRefresh} />;

  return (
    <article
      className="space-y-2 rounded-xl border border-border bg-background p-3 text-xs"
      data-testid="execution-request-card"
    >
      <p className="font-medium">{t("executionUi.runRequest")}</p>
      {query.isLoading && <p role="status">{t("executionUi.checkingSubmission")}</p>}
      {query.error && (
        <p role="alert">
          {query.error.message} {t("executionUi.checkTheOriginalRequestBeforeSubmittingAgain")}
        </p>
      )}
      {receipt?.state === "invalid" && <p role="alert">{receipt.error.message}</p>}
      {receipt?.state === "rejected" && <p>{t("executionUi.youRejectedThisRun")}</p>}
      {receipt?.state === "expired" && <p>{t("executionUi.thisRunRequestHasExpired")}</p>}
      {query.error && (
        <Button size="sm" variant="outline" onClick={handleRefresh}>
          {t("executionUi.checkOriginalRequest")}
        </Button>
      )}
    </article>
  );
};
