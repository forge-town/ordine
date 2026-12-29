import { createFileRoute } from "@tanstack/react-router";
import { JobDetailPage } from "@repo/views/JobDetailPage";

const RouteComponent = () => {
  const { jobId } = Route.useParams();

  return <JobDetailPage jobId={jobId} />;
};

export const Route = createFileRoute("/pipelines/jobs/$jobId")({
  component: RouteComponent,
});
