import { createRouter } from "@tanstack/react-router";
import { RouterErrorFallback, RouterNotFoundFallback } from "@repo/views/AppErrorBoundary";
import { RouterPendingState } from "@repo/views/PageLoadingState";
import { routeTree } from "../routeTree.gen";

export const desktopRouter = createRouter({
  routeTree,
  defaultPreload: "intent",
  defaultErrorComponent: RouterErrorFallback,
  defaultNotFoundComponent: RouterNotFoundFallback,
  defaultPendingComponent: RouterPendingState,
  defaultPendingMs: 220,
  defaultPendingMinMs: 200,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof desktopRouter;
  }
}
