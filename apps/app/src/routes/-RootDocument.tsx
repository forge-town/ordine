import { GlobalAgentControlProvider } from "@repo/views/GlobalAgentControl";
import { Outlet, HeadContent, Scripts, useRouteContext } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { themeInitializationScript } from "@/lib/themeInitialization";

export const RootDocument = () => {
  const { session } = useRouteContext({ from: "__root__" });
  const { i18n } = useTranslation();

  return (
    <html suppressHydrationWarning lang={i18n.resolvedLanguage ?? i18n.language}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitializationScript }} />
        <HeadContent />
      </head>
      <body>
        <GlobalAgentControlProvider key={session?.user.id ?? "guest"} enabled={Boolean(session)}>
          <Outlet />
        </GlobalAgentControlProvider>
        <Scripts />
      </body>
    </html>
  );
};
