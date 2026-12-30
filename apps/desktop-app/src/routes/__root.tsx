import { createRootRoute, Outlet } from "@tanstack/react-router";
import { RouterErrorFallback, RouterNotFoundFallback } from "@repo/views/AppErrorBoundary";
import { AppLayout } from "@repo/views/AppLayout";

export const Route = createRootRoute({
  component: () => (
    <AppLayout>
      <Outlet />
    </AppLayout>
  ),
  errorComponent: RouterErrorFallback,
  notFoundComponent: RouterNotFoundFallback,
});
