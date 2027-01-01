import { createFileRoute } from "@tanstack/react-router";
import { proxyAgentControlApiRequest } from "@/lib/proxyOrdineApiRequest";

export const Route = createFileRoute("/api/orders/$")({
  server: {
    handlers: {
      GET: ({ request }) => proxyAgentControlApiRequest(request),
      POST: ({ request }) => proxyAgentControlApiRequest(request),
      PATCH: ({ request }) => proxyAgentControlApiRequest(request),
      DELETE: ({ request }) => proxyAgentControlApiRequest(request),
    },
  },
});
