import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_layout/")({
  head: () => ({
    meta: [{ title: "Ordine Studio" }],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/pipelines", replace: true });
  },
});
