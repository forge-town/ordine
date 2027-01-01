import { createFileRoute } from "@tanstack/react-router";
import { OrderStepDetailPage } from "@repo/views/OrderStepDetailPage";

const RouteComponent = () => {
  const { orderId, stepId } = Route.useParams();

  return <OrderStepDetailPage orderId={orderId} stepId={stepId} />;
};

export const Route = createFileRoute("/orders/$orderId/steps/$stepId")({
  component: RouteComponent,
});
