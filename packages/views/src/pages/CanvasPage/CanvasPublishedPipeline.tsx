import { useTranslation } from "react-i18next";
import { useOne } from "@refinedev/core";
import { PipelineDefinitionSchema, type PipelineDefinition } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { PageLoadingState } from "../../components/PageLoadingState";
import { PageState } from "../../components/PageState";
import { canvasRequestStatus } from "./canvasAuthoringState";
import { CanvasPublishedPipelineContent } from "./CanvasPublishedPipelineContent";

export const CanvasPublishedPipeline = ({ id }: { id: string }) => {
  const { t } = useTranslation();

  const { result, query } = useOne<PipelineDefinition>({
    dataProviderName: "execution",
    resource: "pipelines",
    id,
    queryOptions: { retry: false, refetchOnWindowFocus: false },
  });
  if (query.isLoading || query.isPending) return <PageLoadingState variant="detail" />;
  const parsed = PipelineDefinitionSchema.safeParse(result);
  const handleRetry = () => void query.refetch();

  if (query.error || !parsed.success || parsed.data.id !== id)
    return (
      <div className="p-4">
        <PageState
          action={
            <Button variant="outline" onClick={handleRetry}>
              {t("executionUi.retryLoading")}
            </Button>
          }
          description={query.error?.message ?? t("executionUi.theServerDidNotReturnAMatching")}
          title={
            canvasRequestStatus(query.error) === 404 || (query.isSuccess && result === null)
              ? t("executionUi.publishedPipelineNotFound")
              : t("executionUi.couldNotReadThePublishedPipeline")
          }
        />
      </div>
    );

  const handleReload = () => void query.refetch();

  return (
    <CanvasPublishedPipelineContent
      key={`${parsed.data.id}:${parsed.data.revision}`}
      pipeline={parsed.data}
      onReload={handleReload}
    />
  );
};
