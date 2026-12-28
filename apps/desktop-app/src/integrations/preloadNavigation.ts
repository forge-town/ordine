import { ResultAsync } from "neverthrow";
import type { desktopRouter } from "./router";

type DesktopRouter = typeof desktopRouter;

const navigationRoutes = [
  "/pipelines",
  "/pipelines/",
  "/schedule",
  "/plugins",
  "/agents/",
  "/assistant",
  "/settings",
] as const;

// Load one view at a time without running route loaders or fetching workspace data.
export const preloadNavigation = (router: DesktopRouter) => {
  const pending: { cancel?: () => void; stopped: boolean } = { stopped: false };
  const routes = navigationRoutes.values();

  const schedule = () => {
    const next = routes.next();
    if (pending.stopped || next.done) return;

    const load = () => {
      const route = router.routesById[next.value];
      void ResultAsync.fromPromise(
        Promise.resolve().then(() => router.loadRouteChunk(route)),
        (error) => error,
      ).match(schedule, schedule);
    };

    if (typeof globalThis.requestIdleCallback === "function") {
      const id = globalThis.requestIdleCallback(load, { timeout: 800 });
      pending.cancel = () => globalThis.cancelIdleCallback(id);
    } else {
      const id = globalThis.setTimeout(load, 80);
      pending.cancel = () => globalThis.clearTimeout(id);
    }
  };

  schedule();

  return () => {
    pending.stopped = true;
    pending.cancel?.();
  };
};
