import { createFileRoute } from "@tanstack/react-router";
import { OrdersPage } from "@repo/views/OrdersPage";

export const Route = createFileRoute("/_layout/orders/")({
  head: () => ({
    meta: [{ title: "指令 | Ordine" }],
  }),
  component: OrdersPage,
});
