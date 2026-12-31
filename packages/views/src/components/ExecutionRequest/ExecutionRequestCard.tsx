import { useTranslation } from "react-i18next";
import { useOne } from "@refinedev/core";
import { useEffect, useState } from "react";
import type { ExecutionJob, ExecutionEvent, RunRequestReceipt } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { ExecutionApprovalCard } from "./ExecutionApprovalCard";
import { ExecutionJobCard } from "./ExecutionJobCard";

export type ExecutionCardSurface = "default" | "agent";

export const ExecutionRequestCard = ({
  requestId,
  surface = "default",
  onReceipt,
  onJob: handleJob,
  onEvents: handleEvents,
}: {
  requestId: string;
  surface?: ExecutionCardSurface;
  onReceipt?: (receipt: RunRequestReceipt) => void;
  onJob?: (job: ExecutionJob) => void;
  onEvents?: (events: ExecutionEvent[]) => void;
}) => {
  const { t } = useTranslation();
  const [resolvedReceipt, setResolvedReceipt] = useState<RunRequestReceipt | null>(null);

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

  const effectiveReceipt =
    receipt && receipt.state !== "awaiting_approval" ? receipt : (resolvedReceipt ?? receipt);

  useEffect(() => {
    if (effectiveReceipt) onReceipt?.(effectiveReceipt);
  }, [effectiveReceipt, onReceipt]);

  const handleRefresh = () => void query.refetch();
  const handleDecision = (nextReceipt?: RunRequestReceipt) => {
    if (nextReceipt && nextReceipt.requestId === requestId) {
      setResolvedReceipt(nextReceipt);
    }
    void query.refetch();
  };

  if (effectiveReceipt?.state === "accepted")
    return (
      <ExecutionJobCard
        key={effectiveReceipt.jobId}
        jobId={effectiveReceipt.jobId}
        surface={surface}
        onEvents={handleEvents}
        onJob={handleJob}
      />
    );
  if (effectiveReceipt?.state === "awaiting_approval")
    return (
      <ExecutionApprovalCard
        approvalId={effectiveReceipt.approvalId}
        surface={surface}
        onDecision={handleDecision}
      />
    );

  return (
    <article
      className={cn(
        "space-y-2 border p-3 text-xs",
        surface === "agent"
          ? "rounded-[4px] border-foreground/15 bg-background/95 shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:border-white/12 dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]"
          : "rounded-xl border-border bg-background",
      )}
      data-testid="execution-request-card"
    >
      <p className="font-medium">{t("executionUi.runRequest")}</p>
      {query.isLoading && <p role="status">{t("executionUi.checkingSubmission")}</p>}
      {query.error && (
        <p role="alert">
          {query.error.message} {t("executionUi.checkTheOriginalRequestBeforeSubmittingAgain")}
        </p>
      )}
      {effectiveReceipt?.state === "invalid" && (
        <p role="alert">{effectiveReceipt.error.message}</p>
      )}
      {effectiveReceipt?.state === "rejected" && <p>{t("executionUi.youRejectedThisRun")}</p>}
      {effectiveReceipt?.state === "expired" && <p>{t("executionUi.thisRunRequestHasExpired")}</p>}
      {query.error && (
        <Button
          className={cn("transition-colors", surface === "agent" && "rounded-[3px]")}
          size="sm"
          variant="outline"
          onClick={handleRefresh}
        >
          {t("executionUi.checkOriginalRequest")}
        </Button>
      )}
    </article>
  );
};
