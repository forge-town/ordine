import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Suspense, lazy } from "react";
import { PageLoadingState } from "@repo/views/PageLoadingState";

// Canvas is heavy (@xyflow/react); lazy-load it so it stays out of the initial bundle.
const CanvasPage = lazy(() =>
  import("@repo/views/CanvasPage").then((m) => ({ default: m.CanvasPage })),
);

const RouteComponent = () => {
  const { id, mode } = Route.useSearch();
  const navigate = useNavigate();
  const handleGeneratedPipeline = (pipelineId: string) =>
    navigate({ to: "/canvas", search: { id: pipelineId } });

  return (
    <Suspense fallback={<PageLoadingState className="h-full" variant="canvas" />}>
      <CanvasPage
        embedded
        id={id}
        initialViewMode={mode === "app" ? "app" : "canvas"}
        showCanvasMiniSidebar={false}
        onGeneratedPipeline={handleGeneratedPipeline}
      />
    </Suspense>
  );
};

export const Route = createFileRoute("/canvas")({
  validateSearch: (search: Record<string, unknown>): { id?: string; mode?: "canvas" | "app" } => ({
    id: search.id as string | undefined,
    mode: search.mode === "app" ? "app" : undefined,
  }),
  component: RouteComponent,
});
