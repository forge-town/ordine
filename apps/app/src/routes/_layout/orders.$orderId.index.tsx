import { createFileRoute } from "@tanstack/react-router";
import { OrderDetailPage } from "@repo/views/OrderDetailPage";

const RouteComponent = () => {
  const { orderId } = Route.useParams();

  return <OrderDetailPage orderId={orderId} />;
};

export const Route = createFileRoute("/_layout/orders/$orderId/")({
  head: () => ({
    meta: [{ title: "指令 | Ordine" }],
  }),
  component: RouteComponent,
});
