import { useInvalidate } from "@refinedev/core";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { Bot } from "lucide-react";
import { Button } from "@repo/ui/button";
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from "@repo/ui/sheet";
import { GlobalAgentPanel } from "./GlobalAgentPanel";
import { ResourceName } from "../../constants";
import { useSidebarStore } from "../../store/sidebarStore";
import { useAgentControl } from "./GlobalAgentControlProvider";

export const GlobalAgentSurfaceContent = () => {
  const { t } = useTranslation();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const router = useRouter();
  const invalidate = useInvalidate();
  const sidebarStore = useSidebarStore();
  const workspaceId = useStore(sidebarStore, (state) => state.currentWorkspaceId);
  const capabilities = useAgentControl((state) => state.capabilities);
  const drawerOpen = useAgentControl((state) => state.isDrawerOpen);
  const setDrawerOpen = useAgentControl((state) => state.setDrawerOpen);
  const updateContext = useAgentControl((state) => state.updateContext);
  const registerInvalidator = useAgentControl((state) => state.registerInvalidator);
  const registerNavigator = useAgentControl((state) => state.registerNavigator);

  useEffect(() => {
    updateContext({
      route: { pathname },
      workspaceId,
    });
  }, [pathname, workspaceId, updateContext]);

  useEffect(() => {
    const resourceNames: Partial<Record<string, string>> = {
      agent: ResourceName.agents,
      connector: ResourceName.connectors,
      distillation: ResourceName.distillations,
      job: ResourceName.jobs,
      operation: ResourceName.operations,
      pipeline: ResourceName.pipelines,
      "pipeline-asset": ResourceName.pipelineAssets,
      workspace: ResourceName.workspaces,
      routine: ResourceName.routines,
      skill: ResourceName.skills,
    };
    registerInvalidator(async (resources) => {
      await Promise.all(
        resources.map((resource) => {
          const resourceName = resourceNames[resource.type];
          if (!resourceName) return Promise.resolve();

          return invalidate({
            resource: resourceName,
            id: resource.id,
            invalidates: ["list", "many", "detail"],
          });
        }),
      );
    });
    registerNavigator((nextPath) => router.history.push(nextPath));

    return () => {
      registerInvalidator(null);
      registerNavigator(null);
    };
  }, [invalidate, registerInvalidator, registerNavigator, router]);

  if (!capabilities?.enabled || pathname === "/canvas") return null;

  const handleDrawerChange = setDrawerOpen;

  return (
    <Sheet open={drawerOpen} onOpenChange={handleDrawerChange}>
      <SheetTrigger
        render={
          <Button
            aria-label={t("agentControl.surface.openActivity")}
            data-testid="agent-surface-open"
            size="icon-sm"
            type="button"
            variant="ghost"
          />
        }
      >
        <Bot className="size-4" />
      </SheetTrigger>
      <SheetContent
        className="max-w-none gap-0 p-0"
        side="right"
        style={{ width: "min(100vw, 30rem)", maxWidth: "100vw" }}
      >
        <SheetHeader className="sr-only">
          <SheetTitle>{t("agentControl.surface.title")}</SheetTitle>
        </SheetHeader>
        <GlobalAgentPanel />
      </SheetContent>
    </Sheet>
  );
};
