import { useOne } from "@refinedev/core";
import { ExternalLink, RotateCcw, Workflow, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import type { ExecutionJobSummary } from "@repo/schemas";
import { Sheet, SheetContent, SheetTitle, SheetClose } from "@repo/ui/sheet";
import { Button } from "@repo/ui/button";
import { ExecutionJobCard } from "../../../components/ExecutionRequest/ExecutionJobCard";
import { terminalStates } from "../../ExecutionWorkspacePage/useJobData";
import { JobStateBadge } from "../JobStateBadge";

export type JobDetailDrawerProps = {
  job: ExecutionJobSummary;
  onClose: () => void;
  onChanged: () => void;
};

export const JobDetailDrawer = ({ job: initialJob, onClose }: JobDetailDrawerProps) => {
  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { result, query } = useOne<ExecutionJobSummary>({
    dataProviderName: "execution",
    resource: "job-summaries",
    id: initialJob.id,
    queryOptions: {
      retry: false,
      refetchInterval: (current) =>
        terminalStates.includes(current.state.data?.data.state ?? "") ? false : 1500,
    },
  });
  const job = result ?? initialJob;
  const handleOpenCanvas = () => {
    if (job.sourceOperationId)
      void navigate({
        to: "/pipelines/operations/$operationId",
        params: { operationId: job.sourceOperationId },
      });
    else void navigate({ to: "/canvas", search: { id: job.pipelineId } });
  };
  const handleRefresh = () => void query.refetch();

  return (
    <Sheet defaultOpen onOpenChange={handleOpenChange}>
      <SheetContent
        className="gap-0 pt-[var(--window-inset,0px)] data-[side=right]:w-full data-[side=right]:sm:max-w-[460px]"
        data-testid="job-detail-drawer"
        showCloseButton={false}
      >
        <div className="flex items-start gap-3 border-b border-border/70 px-5 py-4">
          <div className="flex size-10 items-center justify-center rounded-lg bg-foreground text-background">
            <Workflow className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-[15px] font-semibold">
              <span className="sr-only">{t("jobs.drawer.title")} · </span>
              {job.pipelineName}
            </SheetTitle>
            <div className="break-all font-mono text-[10.5px] text-muted-foreground">
              {job.id} · r{job.pipelineRevision}
            </div>
          </div>
          <JobStateBadge state={job.state} />
          <SheetClose
            aria-label={t("jobs.drawer.close")}
            render={<Button size="icon" variant="ghost" />}
          >
            <X className="size-4" />
          </SheetClose>
        </div>
        <div className="space-y-2 border-b border-border/70 px-5 py-3">
          <p className="break-all font-mono text-[10.5px] text-muted-foreground">
            {t("jobs.drawer.requestId")} · {job.requestId}
          </p>
          {terminalStates.includes(job.state) && (
            <Button data-testid="job-drawer-rerun" size="sm" onClick={handleOpenCanvas}>
              <RotateCcw className="size-3" />
              {t("jobs.table.actions.rerun")}
            </Button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {query.isError && (
            <div className="mb-3 space-y-2 text-xs text-destructive" role="alert">
              <p>{query.error?.message ?? t("executionUi.couldNotReadJob")}</p>
              <Button size="sm" variant="outline" onClick={handleRefresh}>
                {t("executionUi.reload")}
              </Button>
            </div>
          )}
          <ExecutionJobCard key={job.id} jobId={job.id} />
        </div>
        <div className="border-t border-border/70 px-5 py-3">
          <Button
            className="w-full"
            data-testid="job-drawer-open-canvas"
            variant="outline"
            onClick={handleOpenCanvas}
          >
            <Workflow className="size-3.5" />
            {t(
              job.sourceOperationId ? "operationSessions.openOperation" : "jobs.drawer.openCanvas",
            )}
            <ExternalLink className="size-3" />
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
};
