import { createFileRoute } from "@tanstack/react-router";
import { proxyOrdineApiRequest } from "@/lib/proxyOrdineApiRequest";

export const Route = createFileRoute("/api/remote-workspaces/$")({
  server: {
    handlers: {
      POST: ({ request }) => proxyOrdineApiRequest(request),
      DELETE: ({ request }) => proxyOrdineApiRequest(request),
    },
  },
});
