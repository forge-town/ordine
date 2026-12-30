import { createFileRoute } from "@tanstack/react-router";
import { proxyOrdineApiRequest } from "@/lib/proxyOrdineApiRequest";

export const Route = createFileRoute("/api/api-keys/$")({
  server: {
    handlers: {
      PATCH: ({ request }) => proxyOrdineApiRequest(request),
      DELETE: ({ request }) => proxyOrdineApiRequest(request),
    },
  },
});
