import { createFileRoute } from "@tanstack/react-router";
import { JobDetailPage } from "@repo/views/JobDetailPage";

const RouteComponent = () => {
  const { jobId } = Route.useParams();

  return <JobDetailPage jobId={jobId} />;
};

export const Route = createFileRoute("/_layout/pipelines/jobs/$jobId")({
  head: () => ({
    meta: [{ title: "Run Detail | Ordine" }],
  }),
  component: RouteComponent,
});
