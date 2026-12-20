import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

// Canvas is heavy (@xyflow/react); lazy-load it so it stays out of the initial bundle.
const CanvasPage = lazy(() =>
  import("@repo/views/CanvasPage").then((m) => ({ default: m.CanvasPage })),
);

const RouteComponent = () => {
  const { id } = Route.useSearch();
  const navigate = useNavigate();
  const handleGeneratedPipeline = (pipelineId: string) =>
    navigate({ to: "/canvas", search: { id: pipelineId } });

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <p className="text-muted-foreground">Loading...</p>
        </div>
      }
    >
      <CanvasPage
        embedded
        id={id}
        showCanvasMiniSidebar={false}
        onGeneratedPipeline={handleGeneratedPipeline}
      />
    </Suspense>
  );
};

export const Route = createFileRoute("/canvas")({
  validateSearch: (search: Record<string, unknown>): { id?: string } => ({
    id: search.id as string | undefined,
  }),
  component: RouteComponent,
});
