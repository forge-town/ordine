import { GlobalAgentControlProvider } from "@repo/views/GlobalAgentControl";
import { Outlet, HeadContent, Scripts, useRouteContext } from "@tanstack/react-router";
import { I18nextProvider, useTranslation } from "react-i18next";
import { themeInitializationScript } from "@/lib/themeInitialization";

export const RootDocument = () => {
  const { session, language } = useRouteContext({ from: "__root__" });
  const { i18n } = useTranslation();
  // A server render must never change the language of another request.
  const instance =
    import.meta.env.SSR && language && language !== i18n.resolvedLanguage
      ? i18n.cloneInstance({ lng: language, initAsync: false })
      : i18n;

  return (
    <html suppressHydrationWarning lang={instance.resolvedLanguage ?? instance.language}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitializationScript }} />
        <HeadContent />
      </head>
      <body>
        <I18nextProvider i18n={instance}>
          <GlobalAgentControlProvider key={session?.user.id ?? "guest"} enabled={Boolean(session)}>
            <Outlet />
          </GlobalAgentControlProvider>
        </I18nextProvider>
        <Scripts />
      </body>
    </html>
  );
};
