import { createFileRoute } from "@tanstack/react-router";
import { OperationsPage } from "@repo/views/OperationsPage";

export const Route = createFileRoute("/_layout/pipelines/operations/")({
  head: () => ({
    meta: [{ title: "Operations | Ordine" }],
  }),
  component: OperationsPage,
});
