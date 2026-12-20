import "../src/plugins/init";
import { NotificationStoreProvider } from "@repo/views/store/notificationStore";
import { AutonomyStoreProvider } from "@repo/views/store/autonomyStore";
import { ThemeStoreProvider } from "@repo/views/store/themeStore";
import { SidebarProvider } from "@repo/ui/sidebar";
import { createContext, useContext, useState, type ReactNode } from "react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Refine, type DataProvider } from "@refinedev/core";
import { errAsync } from "neverthrow";
import { AuthProvider, type AuthCapabilities } from "@repo/views/auth";
import { ToastStoreProvider } from "@repo/views/store/toastStore";
import { SidebarStoreProvider } from "@repo/views/store/sidebarStore";
import { PlatformProvider } from "@repo/views/platform";
import { canvasStoryDataProvider } from "../../../packages/views/src/pages/CanvasPage/storybookData";
import { webPlatform } from "../src/integrations/platform";

const StoryContent = createContext<ReactNode>(null);

const previewAuth: AuthCapabilities = {
  useSession: () => ({ data: null, isPending: false }),
  signInWithEmail: () => errAsync({ message: "Authentication is disabled in previews." }),
  signUpWithEmail: () => errAsync({ message: "Registration is disabled in previews." }),
  signInWithGitHub: () => undefined,
  signInWithGoogle: () => undefined,
};

const execution: DataProvider = {
  ...canvasStoryDataProvider,
  getList: async () => ({ data: [], total: 0 }),
};

export const StoryWorkspace = ({
  children,
  workspace,
}: {
  children: ReactNode;
  workspace: boolean;
}) => {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const [router] = useState(() => {
    const root = createRootRoute();
    const route = createRoute({
      getParentRoute: () => root,
      path: "/$operationId/$runtimeId/$objectTypeId/$agentId/$distillationId",
      component: () => useContext(StoryContent),
    });
    return createRouter({
      routeTree: root.addChildren([route]),
      history: createMemoryHistory({
        initialEntries: ["/review-code/local-codex/github-project/story-agent/story-distillation"],
      }),
    });
  });
  return (
    <QueryClientProvider client={client}>
      <Refine
        dataProvider={{ default: workspace ? execution : canvasStoryDataProvider, execution }}
        options={{ disableTelemetry: true }}
      >
        <PlatformProvider
          value={{ ...webPlatform, request: async () => new Response(null, { status: 503 }) }}
        >
          <AuthProvider value={previewAuth}>
            <ThemeStoreProvider>
              <NotificationStoreProvider>
                <AutonomyStoreProvider>
                  <SidebarStoreProvider>
                    <ToastStoreProvider>
                      <SidebarProvider>
                        <div className="h-dvh w-full min-w-0 bg-background text-foreground">
                          <StoryContent.Provider value={children}>
                            <RouterProvider router={router} />
                          </StoryContent.Provider>
                        </div>
                      </SidebarProvider>
                    </ToastStoreProvider>
                  </SidebarStoreProvider>
                </AutonomyStoreProvider>
              </NotificationStoreProvider>
            </ThemeStoreProvider>
          </AuthProvider>
        </PlatformProvider>
      </Refine>
    </QueryClientProvider>
  );
};
