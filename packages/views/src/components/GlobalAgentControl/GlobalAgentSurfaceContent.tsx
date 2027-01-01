import { useInvalidate } from "@refinedev/core";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { Button } from "@repo/ui/button";
import { OrdineMark } from "@repo/ui/ordine-mark";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../constants";
import { useOptionalPlatform } from "../../platform";
import { useSidebarStore } from "../../store/sidebarStore";
import { useAgentControl } from "./GlobalAgentControlProvider";

export const GlobalAgentSurfaceContent = () => {
  const { t } = useTranslation();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const router = useRouter();
  const invalidate = useInvalidate();
  const platform = useOptionalPlatform();
  const sidebarStore = useSidebarStore();
  const workspaceId = useStore(sidebarStore, (state) => state.currentWorkspaceId);
  const effectiveWorkspaceId = platform?.activeRemoteWorkspace?.remoteWorkspaceId ?? workspaceId;
  const capabilities = useAgentControl((state) => state.capabilities);
  const drawerOpen = useAgentControl((state) => state.isDrawerOpen);
  const setDrawerOpen = useAgentControl((state) => state.setDrawerOpen);
  const updateContext = useAgentControl((state) => state.updateContext);
  const registerInvalidator = useAgentControl((state) => state.registerInvalidator);
  const registerNavigator = useAgentControl((state) => state.registerNavigator);

  useEffect(() => {
    updateContext({
      route: { pathname },
      workspaceId: effectiveWorkspaceId,
    });
  }, [pathname, effectiveWorkspaceId, updateContext]);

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

  if (capabilities?.enabled === false || pathname === "/canvas") return null;

  const handleToggleDrawer = () => {
    setDrawerOpen(!drawerOpen);
  };

  return (
    <Button
      aria-expanded={drawerOpen}
      aria-label={t("agentControl.surface.openActivity")}
      aria-pressed={drawerOpen}
      className={cn(
        "relative transition-colors",
        drawerOpen
          ? "bg-surface-3 text-foreground ring-1 ring-border-strong/70 hover:bg-surface-3"
          : "text-foreground/75 hover:bg-surface-2 hover:text-foreground",
      )}
      data-state={drawerOpen ? "open" : "closed"}
      data-testid="agent-surface-open"
      size="icon-sm"
      type="button"
      variant="ghost"
      onClick={handleToggleDrawer}
    >
      <OrdineMark className="size-4" />
    </Button>
  );
};
