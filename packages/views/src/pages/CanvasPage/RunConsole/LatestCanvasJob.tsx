import { useList } from "@refinedev/core";
import { useTranslation } from "react-i18next";
import type { ExecutionJobSummary } from "@repo/schemas";
import { ExecutionJobCard } from "../../../components/ExecutionRequest/ExecutionJobCard";

export const LatestCanvasJob = ({ pipelineId }: { pipelineId: string }) => {
  const { t } = useTranslation();
  const { query, result } = useList<ExecutionJobSummary>({
    dataProviderName: "execution",
    resource: "job-summaries",
    pagination: { mode: "off" },
    queryOptions: { retry: false },
  });

  if (query.isError) return <p role="alert">{t("canvas.runConsole.historyError")}</p>;
  if (query.isLoading || query.isFetching)
    return <p role="status">{t("canvas.runConsole.loading")}</p>;

  const latest = result.data.reduce<ExecutionJobSummary | null>((previous, job) => {
    if (job.pipelineId !== pipelineId) return previous;

    return !previous || Date.parse(job.createdAt) > Date.parse(previous.createdAt) ? job : previous;
  }, null);
  if (!latest) return <p role="status">{t("canvas.runConsole.empty")}</p>;

  return (
    <>
      <p className="mb-2 text-muted-foreground">
        {t("canvas.runConsole.latest", { revision: latest.pipelineRevision })}
      </p>
      <ExecutionJobCard key={latest.id} jobId={latest.id} />
    </>
  );
};
