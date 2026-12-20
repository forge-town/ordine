import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import type { RunRequestReceipt } from "@repo/schemas";
import type { SubmissionState } from "../../execution/submission";
import { ExecutionRequestCard } from "./ExecutionRequestCard";

export const PublishedRunStatus = ({
  submission,
  error,
  busy,
  onReset: handleReset,
  onReceipt: handleReceipt,
}: {
  submission: SubmissionState;
  error: string | null;
  busy: boolean;
  onReset: () => void;
  onReceipt: (receipt: RunRequestReceipt) => void;
}) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-3">
      {(error || submission.error) && (
        <p className="text-sm text-destructive" role="alert">
          {error || submission.error}
        </p>
      )}
      {submission.request && (
        <>
          <p className="break-all text-xs text-muted-foreground">
            requestId：{submission.request.requestId} · Pipeline r
            {submission.request.expectedRevision}
          </p>
          {submission.phase === "uncertain" && (
            <p className="text-sm">{t("executionUi.theResultIsUnknownCheckTheOriginal")}</p>
          )}
          {submission.phase === "submitting" && (
            <p role="status">{t("executionUi.submittingRunRequest")}</p>
          )}
          {submission.phase !== "submitting" &&
            !(submission.phase === "invalid" && !submission.receipt) && (
              <ExecutionRequestCard
                key={submission.request.requestId}
                requestId={submission.request.requestId}
                onReceipt={handleReceipt}
              />
            )}
        </>
      )}
      {["accepted", "rejected", "expired", "invalid"].includes(submission.phase) && (
        <Button disabled={busy} size="sm" variant="outline" onClick={handleReset}>
          {t("executionUi.configureAnotherRun")}
        </Button>
      )}
    </div>
  );
};
