import { createRouter } from "@tanstack/react-router";
import { PageLoadingState } from "@repo/views/PageLoadingState";
import { routeTree } from "../routeTree.gen";

export const desktopRouter = createRouter({
  routeTree,
  defaultPreload: "intent",
  defaultPendingComponent: PageLoadingState,
  defaultPendingMs: 100,
  defaultPendingMinMs: 0,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof desktopRouter;
  }
}
