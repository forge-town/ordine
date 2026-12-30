import { useTranslation } from "react-i18next";
import { useOne } from "@refinedev/core";
import type { PipelineData } from "@repo/schemas";
import { CanvasLayout } from "../../components/CanvasLayout";
import { PageLoadingState } from "../../components/PageLoadingState";
import { ResourceName } from "../../constants";
import { CanvasPageStoreProvider } from "./_store";
import { CanvasPageContent } from "./CanvasPageContent";
import { CanvasAgentControlBridge } from "./AgentControlBridge";
import { PageState } from "../../components/PageState";
import { Button } from "@repo/ui/button";
import { CanvasPublishedPipeline } from "./CanvasPublishedPipeline";
import { isAuthoringPipelineMissing } from "./canvasAuthoringState";

interface CanvasPageProps {
  // Pipeline id to load, read from the route's search params by each app.
  id?: string;
  initialViewMode?: "canvas" | "app";
  embedded?: boolean;
  showCanvasMiniSidebar?: boolean;
  onGeneratedPipeline?: (pipelineId: string) => Promise<void> | void;
}

export const CanvasPage = ({
  embedded = false,
  id,
  initialViewMode = "canvas",
  onGeneratedPipeline: handleGeneratedPipeline,
  showCanvasMiniSidebar = true,
}: CanvasPageProps) => {
  const { t } = useTranslation();

  const { result: pipelineResult, query: pipelineQuery } = useOne<PipelineData>({
    resource: ResourceName.pipelines,
    id: id ?? "",
    queryOptions: { enabled: !!id, retry: false },
  });
  const pipeline = id ? (pipelineResult ?? null) : null;

  if (id && (pipelineQuery?.isLoading || pipelineQuery?.isPending)) {
    return (
      <CanvasLayout embedded={embedded}>
        <PageLoadingState variant="canvas" />
      </CanvasLayout>
    );
  }

  if (
    id &&
    isAuthoringPipelineMissing({
      error: pipelineQuery?.error,
      isSuccess: pipelineQuery?.isSuccess,
      result: pipelineResult,
      responseData: pipelineQuery?.data?.data,
    })
  )
    return (
      <CanvasLayout embedded={embedded}>
        <CanvasPublishedPipeline id={id} />
      </CanvasLayout>
    );
  const handleRetry = () => void pipelineQuery.refetch();

  if (id && (!pipeline || pipelineQuery?.error))
    return (
      <CanvasLayout embedded={embedded}>
        <div className="p-4">
          <PageState
            action={
              <Button variant="outline" onClick={handleRetry}>
                {t("executionUi.retryLoading")}
              </Button>
            }
            description={
              pipelineQuery?.error?.message ?? t("executionUi.theServerDidNotReturnADraft")
            }
            title={t("executionUi.couldNotLoadTheDraft")}
          />
        </div>
      </CanvasLayout>
    );

  return (
    <CanvasLayout embedded={embedded}>
      <CanvasPageStoreProvider initialViewMode={initialViewMode} pipeline={pipeline}>
        <CanvasAgentControlBridge />
        <CanvasPageContent
          key={pipeline?.id ?? "draft"}
          showCanvasMiniSidebar={showCanvasMiniSidebar}
          onGeneratedPipeline={handleGeneratedPipeline}
        />
      </CanvasPageStoreProvider>
    </CanvasLayout>
  );
};
