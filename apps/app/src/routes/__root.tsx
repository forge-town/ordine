import { createRootRouteWithContext } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import appCss from "../styles.css?url";
import "@/lib/i18n";
import { getServerLanguage } from "@/lib/i18n-server";
import "@/plugins/init";
import { auth } from "@/integrations/better-auth";
import { getServerEnv } from "@/integrations/server-env";
import { RouterErrorFallback } from "@repo/views/AppErrorBoundary";
import { NotFound } from "./-NotFound";
import { RootDocument } from "./-RootDocument";

const fetchSession = createServerFn({ method: "GET" }).handler(async () => {
  const request = getRequest();
  const session = await auth.api.getSession({ headers: request.headers });
  const { ORDINE_LOCAL_MODE } = getServerEnv();

  return { session, isLocalMode: ORDINE_LOCAL_MODE, language: getServerLanguage(request.headers) };
});

export type RouterContext = {
  session: Awaited<ReturnType<typeof fetchSession>>["session"];
  isLocalMode: boolean;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: async () => {
    // In Tauri desktop mode, skip server-side auth (no backend server available)
    const globalWindow = "window" in globalThis ? globalThis.window : undefined;

    if (globalWindow && "__TAURI_INTERNALS__" in globalWindow) {
      return { session: null, isLocalMode: true, language: undefined };
    }

    return fetchSession();
  },
  head: () => ({
    meta: [
      { charSet: "utf8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Ordine" },
      { name: "robots", content: "noindex, nofollow" },
      {
        name: "description",
        content: "Ordine — AI 驱动的 Skill Pipeline 设计平台",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg?v=2", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.ico?v=2", sizes: "any" },
    ],
  }),

  errorComponent: RouterErrorFallback,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});
