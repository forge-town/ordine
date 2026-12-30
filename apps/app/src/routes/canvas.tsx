import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod/v4";
import { CanvasPage } from "@repo/views/CanvasPage";
import { PageLoadingState } from "@repo/views/PageLoadingState";
import { AppLayout } from "@/components/AppLayout";
import { useSession } from "@/integrations/better-auth-client";
import { requireAuthenticatedSession } from "./-requireAuthenticatedSession";

const CanvasRouteComponent = () => {
  const navigate = useNavigate();
  const { id, mode } = Route.useSearch();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (!isPending && !session) {
      navigate({ to: "/login" });
    }
  }, [isPending, session, navigate]);

  if (isPending) {
    return (
      <AppLayout canvasMode>
        <PageLoadingState className="h-full" variant="canvas" />
      </AppLayout>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <AppLayout canvasMode>
      <CanvasPage
        embedded
        id={id}
        initialViewMode={mode === "app" ? "app" : "canvas"}
        showCanvasMiniSidebar={false}
      />
    </AppLayout>
  );
};

export const Route = createFileRoute("/canvas")({
  beforeLoad: ({ context }) => requireAuthenticatedSession(context),
  ssr: false,
  head: () => ({
    meta: [{ title: "Canvas | Ordine" }],
  }),
  validateSearch: z.object({
    id: z.string().optional(),
    mode: z.enum(["canvas", "app"]).optional(),
  }),
  component: CanvasRouteComponent,
});
