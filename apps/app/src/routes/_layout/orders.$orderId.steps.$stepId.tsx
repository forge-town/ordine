import { createFileRoute } from "@tanstack/react-router";
import { OrderStepDetailPage } from "@repo/views/OrderStepDetailPage";

const RouteComponent = () => {
  const { orderId, stepId } = Route.useParams();

  return <OrderStepDetailPage orderId={orderId} stepId={stepId} />;
};

export const Route = createFileRoute("/_layout/orders/$orderId/steps/$stepId")({
  head: () => ({
    meta: [{ title: "执行步骤 | Ordine" }],
  }),
  component: RouteComponent,
});
