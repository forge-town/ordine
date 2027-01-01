import { createFileRoute } from "@tanstack/react-router";
import { OrdersPage } from "@repo/views/OrdersPage";

export const Route = createFileRoute("/orders/")({
  component: OrdersPage,
});
