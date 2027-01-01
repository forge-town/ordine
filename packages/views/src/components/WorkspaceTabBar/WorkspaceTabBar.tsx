import { type ReactNode, useEffect, useMemo, useRef } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { SidebarTrigger } from "@repo/ui/sidebar";
import { useWorkspaceScopeKey } from "../../hooks/useWorkspace";
import {
  makeJobTabId,
  makeOrderStepTabId,
  makeOrderTabId,
  makePipelineDetailTabId,
  makePipelineTabId,
  makeRouteTabId,
  workspaceTabsStore,
  type OpenTabInput,
  type WorkspaceTab,
} from "../../store/workspaceTabsStore";
import { NewTabPopover } from "./NewTabPopover";
import { WorkspaceTabItem } from "./WorkspaceTabItem";
import { useWorkspaceExecutionJobs } from "./useWorkspaceExecutionJobs";

const EMPTY_TABS: readonly WorkspaceTab[] = [];

const ORDER_STEP_PATH_REGEX = /^\/orders\/([^/]+)\/steps\/([^/]+)$/;
const ORDER_DETAIL_PATH_REGEX = /^\/orders\/([^/]+)$/;
const JOB_DETAIL_PATH_REGEX = /^\/pipelines\/jobs\/([^/]+)$/;
const PIPELINE_DETAIL_PATH_REGEX =
  /^\/pipelines\/(?!jobs(?:\/|$)|operations(?:\/|$)|objects(?:\/|$))([^/]+)$/;

const SETTINGS_PREFIXES = [
  "/settings",
  "/agents",
  "/runtimes",
  "/skills",
  "/connectors",
  "/components",
  "/distillations",
  "/usage",
] as const;

const isSettingsPath = (pathname: string): boolean =>
  SETTINGS_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

export const WorkspaceTabBar = ({ children }: { children?: ReactNode }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const activeCanvasId = useRouterState({
    select: (state) => {
      const search = state.location.search as Record<string, unknown> | undefined;

      return typeof search?.id === "string" ? search.id : null;
    },
  });

  const { workspaceId, activeJobs, jobById, nowMs, pipelines, pipelineNameById } =
    useWorkspaceExecutionJobs();
  const tabScopeKey = useWorkspaceScopeKey();
  const prevTabScopeKeyRef = useRef<string | null>(null);
  const prevRouteIdRef = useRef<string | null>(null);
  const prevRouteScopeKeyRef = useRef<string | null>(null);

  const tabs = useStore(
    workspaceTabsStore,
    (state) => state.tabsByWorkspace[tabScopeKey] ?? EMPTY_TABS,
  );
  const isEmpty = useStore(workspaceTabsStore, (state) =>
    Boolean(state.emptyByWorkspace[tabScopeKey]),
  );

  useEffect(() => {
    const previous = prevTabScopeKeyRef.current;
    prevTabScopeKeyRef.current = tabScopeKey;
    if (previous !== null && previous !== tabScopeKey) {
      workspaceTabsStore.getState().clearWorkspaceTabs(previous);
      workspaceTabsStore.getState().clearWorkspaceTabs(tabScopeKey);

      return;
    }
    workspaceTabsStore.getState().hydrateWorkspace(tabScopeKey);
  }, [tabScopeKey]);

  useEffect(() => {
    if (activeJobs.length === 0) return;
    workspaceTabsStore.getState().syncActiveJobs(
      tabScopeKey,
      activeJobs.map((job) => ({
        id: job.id,
        pipelineId: job.pipelineId,
        pipelineName: job.pipelineName,
      })),
    );
  }, [activeJobs, tabScopeKey]);

  useEffect(() => {
    if (pipelineNameById.size === 0) return;
    workspaceTabsStore.getState().syncPipelineTitles(tabScopeKey, pipelineNameById);
  }, [pipelineNameById, tabScopeKey]);

  const currentRouteTab = useMemo<OpenTabInput | null>(() => {
    if (pathname === "/canvas" && activeCanvasId) {
      return {
        id: makePipelineTabId(activeCanvasId),
        kind: "pipeline",
        entityId: activeCanvasId,
        path: `/canvas?id=${encodeURIComponent(activeCanvasId)}`,
        title:
          pipelineNameById.get(activeCanvasId) ??
          t("pipelines.untitled", { defaultValue: "未命名流水线" }),
      };
    }

    const orderStepMatch = ORDER_STEP_PATH_REGEX.exec(pathname);
    if (orderStepMatch?.[1] && orderStepMatch[2]) {
      const orderId = decodeURIComponent(orderStepMatch[1]);
      const stepId = decodeURIComponent(orderStepMatch[2]);

      return {
        id: makeOrderStepTabId(orderId, stepId),
        kind: "orderStep",
        entityId: stepId,
        orderId,
        path: `/orders/${orderId}/steps/${stepId}`,
        title: `步骤 ${stepId.slice(0, 8)}`,
      };
    }

    const orderMatch = ORDER_DETAIL_PATH_REGEX.exec(pathname);
    if (orderMatch?.[1]) {
      const orderId = decodeURIComponent(orderMatch[1]);

      return {
        id: makeOrderTabId(orderId),
        kind: "order",
        entityId: orderId,
        path: `/orders/${orderId}`,
        title: `指令 ${orderId.slice(0, 8)}`,
      };
    }

    if (pathname === "/orders") {
      return {
        id: makeRouteTabId("orders"),
        kind: "orders",
        path: "/orders",
        title: t("nav.orders", { defaultValue: "指令" }),
      };
    }

    const jobMatch = JOB_DETAIL_PATH_REGEX.exec(pathname);
    if (jobMatch?.[1]) {
      const jobId = decodeURIComponent(jobMatch[1]);
      const job = jobById.get(jobId);

      return {
        id: makeJobTabId(jobId),
        kind: "job",
        entityId: jobId,
        path: `/pipelines/jobs/${jobId}`,
        title: job?.pipelineName ?? `运行 ${jobId.slice(0, 8)}`,
        pipelineId: job?.pipelineId,
      };
    }

    const pipelineDetailMatch = PIPELINE_DETAIL_PATH_REGEX.exec(pathname);
    if (pipelineDetailMatch?.[1]) {
      const pipelineId = decodeURIComponent(pipelineDetailMatch[1]);

      return {
        id: makePipelineDetailTabId(pipelineId),
        kind: "pipelineDetail",
        entityId: pipelineId,
        path: `/pipelines/${pipelineId}`,
        title:
          pipelineNameById.get(pipelineId) ??
          t("pipelines.untitled", { defaultValue: "流水线详情" }),
      };
    }

    if (pathname === "/pipelines/jobs") {
      return {
        id: makeRouteTabId("jobs"),
        kind: "jobs",
        path: "/pipelines/jobs",
        title: t("nav.jobs", { defaultValue: "运行记录" }),
      };
    }

    if (pathname === "/schedule" || pathname.startsWith("/schedule/")) {
      return {
        id: makeRouteTabId("schedule"),
        kind: "schedule",
        path: "/schedule",
        title: t("nav.schedule", { defaultValue: "定时任务" }),
      };
    }

    if (isSettingsPath(pathname)) {
      return {
        id: makeRouteTabId("settings"),
        kind: "settings",
        path: "/settings",
        title: t("nav.settings", { defaultValue: "设置" }),
      };
    }

    if (pathname === "/" || pathname === "/pipelines" || pathname.startsWith("/pipelines/")) {
      return {
        id: makeRouteTabId("pipelines"),
        kind: "pipelines",
        path: "/pipelines",
        title: t("nav.pipelines", { defaultValue: "流水线" }),
      };
    }

    return null;
  }, [activeCanvasId, jobById, pathname, pipelineNameById, t]);

  useEffect(() => {
    const nextRouteId = currentRouteTab?.id ?? null;
    const scopeChanged = prevRouteScopeKeyRef.current !== tabScopeKey;
    const routeChanged = prevRouteIdRef.current !== nextRouteId;
    prevRouteScopeKeyRef.current = tabScopeKey;
    prevRouteIdRef.current = nextRouteId;

    if (!currentRouteTab) return;
    if (isEmpty && !routeChanged && !scopeChanged) return;
    workspaceTabsStore.getState().openTab(tabScopeKey, currentRouteTab, { preview: true });
  }, [currentRouteTab, isEmpty, tabScopeKey]);

  const activeTabId = isEmpty ? null : (currentRouteTab?.id ?? null);

  const navigateToTab = (target: WorkspaceTab | null) => {
    if (!target) return;
    if (target.kind === "orderStep" && target.orderId && target.entityId) {
      void navigate({
        to: "/orders/$orderId/steps/$stepId",
        params: { orderId: target.orderId, stepId: target.entityId },
      });

      return;
    }
    if (target.kind === "order" && target.entityId) {
      void navigate({ to: "/orders/$orderId", params: { orderId: target.entityId } });

      return;
    }
    if (target.kind === "orders") {
      void navigate({ to: "/orders" });

      return;
    }
    if (target.kind === "pipeline" && target.entityId) {
      void navigate({ to: "/canvas", search: { id: target.entityId } });

      return;
    }
    if (target.kind === "pipelineDetail" && target.entityId) {
      void navigate({ to: "/pipelines/$pipelineId", params: { pipelineId: target.entityId } });

      return;
    }
    if (target.kind === "job" && target.entityId) {
      void navigate({ to: "/pipelines/jobs/$jobId", params: { jobId: target.entityId } });

      return;
    }
    if (target.kind === "jobs") {
      void navigate({ to: "/pipelines/jobs" });

      return;
    }
    if (target.kind === "schedule") {
      void navigate({ to: "/schedule" });

      return;
    }
    if (target.kind === "settings") {
      void navigate({ to: "/settings" });

      return;
    }
    void navigate({ to: "/pipelines" });
  };

  const handleCloseTab = (tabId: string) => {
    const fallback = workspaceTabsStore.getState().closeTab(tabScopeKey, tabId);
    if (tabId !== activeTabId || !fallback) return;
    navigateToTab(fallback);
  };

  const handleCloseOtherTabs = (tabId: string) => {
    const kept = workspaceTabsStore.getState().closeOtherTabs(tabScopeKey, tabId);
    if (tabId !== activeTabId) {
      navigateToTab(kept);
    }
  };

  const handleCloseRightTabs = (tabId: string) => {
    const kept = workspaceTabsStore.getState().closeTabsToRight(tabScopeKey, tabId);
    const remaining = workspaceTabsStore.getState().tabsByWorkspace[tabScopeKey] ?? EMPTY_TABS;
    if (activeTabId && !remaining.some((item) => item.id === activeTabId)) {
      navigateToTab(kept);
    }
  };

  const handlePinTab = (tabId: string) => {
    workspaceTabsStore.getState().pinTab(tabScopeKey, tabId);
  };

  return (
    <div
      className="flex h-[38px] shrink-0 items-center gap-1.5 border-b border-border/70 bg-background px-3"
      data-slot="workspace-tab-bar"
      data-tauri-drag-region=""
      data-testid="workspace-tab-bar"
    >
      <SidebarTrigger className="size-7 shrink-0 md:hidden" />

      <div
        aria-label={t("nav.workspaces")}
        className="flex h-full min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        data-testid="workspace-tab-strip"
        role="navigation"
      >
        {tabs.map((tab, index) => (
          <WorkspaceTabItem
            key={tab.id}
            canCloseOthers={tabs.length > 1}
            canCloseRight={index < tabs.length - 1}
            isActive={tab.id === activeTabId}
            job={tab.kind === "job" && tab.entityId ? jobById.get(tab.entityId) : undefined}
            nowMs={nowMs}
            tab={tab}
            onClose={handleCloseTab}
            onCloseOthers={handleCloseOtherTabs}
            onCloseRight={handleCloseRightTabs}
            onPin={handlePinTab}
          />
        ))}

        <NewTabPopover pipelines={pipelines} tabScopeKey={tabScopeKey} workspaceId={workspaceId} />
      </div>

      <div aria-hidden="true" className="min-w-8 flex-1 self-stretch" data-tauri-drag-region="" />
      {children}
    </div>
  );
};
