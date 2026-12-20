import { createFileRoute } from "@tanstack/react-router";
import { PipelineDetailPage } from "@repo/views/PipelineDetailPage";

const RouteComponent = () => {
  const { pipelineId } = Route.useParams();

  return <PipelineDetailPage pipelineId={pipelineId} />;
};

export const Route = createFileRoute("/pipelines/$pipelineId")({
  component: RouteComponent,
});
