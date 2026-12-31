import { createRouter } from "@tanstack/react-router";
import { RouterErrorFallback, RouterNotFoundFallback } from "@repo/views/AppErrorBoundary";
import { RouterPendingState } from "@repo/views/PageLoadingState";
import { routeTree } from "../routeTree.gen";

const createDesktopRouter = () =>
  createRouter({
    routeTree,
    defaultPreload: "intent",
    defaultErrorComponent: RouterErrorFallback,
    defaultNotFoundComponent: RouterNotFoundFallback,
    defaultPendingComponent: RouterPendingState,
    defaultPendingMs: 220,
    defaultPendingMinMs: 200,
  });

type DesktopRouter = ReturnType<typeof createDesktopRouter>;

const hotData = import.meta.hot?.data as { desktopRouter?: DesktopRouter } | undefined;
const existingRouter = hotData?.desktopRouter;

export const desktopRouter: DesktopRouter = existingRouter
  ? (() => {
      existingRouter.update({ routeTree });

      return existingRouter;
    })()
  : createDesktopRouter();

if (import.meta.hot) {
  import.meta.hot.dispose((data) => {
    data.desktopRouter = desktopRouter;
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof desktopRouter;
  }
}
