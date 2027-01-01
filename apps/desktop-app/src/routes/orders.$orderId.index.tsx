import { createFileRoute } from "@tanstack/react-router";
import { OrderDetailPage } from "@repo/views/OrderDetailPage";

const RouteComponent = () => {
  const { orderId } = Route.useParams();

  return <OrderDetailPage orderId={orderId} />;
};

export const Route = createFileRoute("/orders/$orderId/")({
  component: RouteComponent,
});
