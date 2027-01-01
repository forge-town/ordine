import { useMemo, useState, type ChangeEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useCreate } from "@refinedev/core";
import {
  Activity,
  CalendarClock,
  Loader2,
  Orbit,
  Plus,
  Search,
  Settings,
  Workflow,
} from "lucide-react";
import { ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import type { PipelineData } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/popover";
import { ResourceName } from "../../constants";
import { toastStore } from "../../store/toastStore";
import {
  makePipelineTabId,
  makeRouteTabId,
  workspaceTabsStore,
} from "../../store/workspaceTabsStore";

export interface NewTabPopoverProps {
  pipelines: readonly PipelineData[];
  tabScopeKey?: string;
  workspaceId: string;
}

const QUICK_ROUTES = [
  { id: "orders" as const, label: "指令", path: "/orders", icon: Orbit },
  { id: "pipelines" as const, label: "流水线", path: "/pipelines", icon: Workflow },
  { id: "jobs" as const, label: "运行记录", path: "/pipelines/jobs", icon: Activity },
  { id: "schedule" as const, label: "定时任务", path: "/schedule", icon: CalendarClock },
  { id: "settings" as const, label: "设置", path: "/settings", icon: Settings },
] as const;

export const NewTabPopover = ({ pipelines, tabScopeKey, workspaceId }: NewTabPopoverProps) => {
  const effectiveTabScopeKey = tabScopeKey ?? workspaceId;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const { mutateAsync: createPipelineMutate } = useCreate<PipelineData>();

  const normalizedQuery = query.trim().toLowerCase();

  const filteredPipelines = useMemo(() => {
    if (!normalizedQuery) return pipelines.slice(0, 8);

    return pipelines
      .filter((pipeline) => pipeline.name.toLowerCase().includes(normalizedQuery))
      .slice(0, 8);
  }, [normalizedQuery, pipelines]);

  const filteredQuickRoutes = useMemo(() => {
    if (!normalizedQuery) return QUICK_ROUTES;

    return QUICK_ROUTES.filter((item) => item.label.toLowerCase().includes(normalizedQuery));
  }, [normalizedQuery]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery("");
    }
  };

  const handleQueryChange = (event: ChangeEvent<HTMLInputElement>) => {
    setQuery(event.target.value);
  };

  const handleOpenPipeline = (pipeline: PipelineData) => {
    workspaceTabsStore.getState().openTab(
      effectiveTabScopeKey,
      {
        id: makePipelineTabId(pipeline.id),
        kind: "pipeline",
        entityId: pipeline.id,
        path: `/canvas?id=${encodeURIComponent(pipeline.id)}`,
        title: pipeline.name,
      },
      { preview: false },
    );
    setOpen(false);
    void navigate({ to: "/canvas", search: { id: pipeline.id } });
  };

  const handleOpenQuickRoute = (route: (typeof QUICK_ROUTES)[number]) => {
    workspaceTabsStore.getState().openTab(
      effectiveTabScopeKey,
      {
        id: makeRouteTabId(route.id),
        kind: route.id,
        path: route.path,
        title: route.label,
      },
      { preview: false },
    );
    setOpen(false);
    if (route.id === "orders") {
      void navigate({ to: "/orders" });

      return;
    }
    if (route.id === "jobs") {
      void navigate({ to: "/pipelines/jobs" });

      return;
    }
    if (route.id === "schedule") {
      void navigate({ to: "/schedule" });

      return;
    }
    if (route.id === "settings") {
      void navigate({ to: "/settings" });

      return;
    }
    void navigate({ to: "/pipelines" });
  };

  const handleCreatePipeline = async () => {
    if (creating) return;
    setCreating(true);
    const id = `pipeline-${Date.now()}`;
    const now = new Date();
    const defaultName = t("pipelines.createNew", { defaultValue: "新建流水线" });
    const outcome = await ResultAsync.fromPromise(
      createPipelineMutate({
        resource: ResourceName.pipelines,
        values: {
          id,
          name: defaultName,
          description: "",
          sharedContext: "",
          tags: [],
          createdAt: now,
          updatedAt: now,
          timeoutMs: null,
          workspaceId,
          status: "draft",
          version: 1,
          nodes: [],
          edges: [],
        },
        successNotification: false,
        errorNotification: false,
      }),
      (cause) => (cause instanceof Error ? cause.message : "创建流水线失败"),
    );
    setCreating(false);
    outcome.match(
      (created) => {
        const saved = created.data;
        workspaceTabsStore.getState().openTab(
          effectiveTabScopeKey,
          {
            id: makePipelineTabId(saved.id),
            kind: "pipeline",
            entityId: saved.id,
            path: `/canvas?id=${encodeURIComponent(saved.id)}`,
            title: saved.name || defaultName,
          },
          { preview: false },
        );
        setOpen(false);
        void navigate({ to: "/canvas", search: { id: saved.id } });
      },
      (message) => {
        toastStore.getState().addToast({
          type: "error",
          title: "创建流水线失败",
          description: message,
        });
      },
    );
  };

  const handleCreateClick = () => void handleCreatePipeline();

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            aria-label={t("nav.openPipelineTab", { defaultValue: "新建或打开标签页" })}
            className="size-[26px] shrink-0 rounded-[7px] p-0 text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
            data-testid="workspace-tab-add"
            size="icon-sm"
            title={t("nav.openPipelineTab", { defaultValue: "新建或打开标签页" })}
            type="button"
            variant="ghost"
          />
        }
      >
        <Plus className="size-3.5" />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-72 overflow-hidden rounded-xl border-border/80 p-1.5 shadow-lg"
        data-testid="workspace-tab-add-popover"
        side="bottom"
        sideOffset={6}
      >
        <div className="relative mb-1.5">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            aria-label="搜索流水线或页面"
            className="h-8 pl-8 text-xs"
            data-testid="workspace-tab-add-search"
            placeholder="搜索流水线或页面…"
            value={query}
            onChange={handleQueryChange}
          />
        </div>

        <div className="max-h-[320px] space-y-1.5 overflow-x-hidden overflow-y-auto [scrollbar-gutter:stable]">
          <Button
            className="h-8 w-full justify-start gap-2 rounded-md px-2 text-xs font-medium text-foreground"
            data-testid="workspace-tab-add-new-pipeline"
            disabled={creating}
            size="sm"
            type="button"
            variant="ghost"
            onClick={handleCreateClick}
          >
            {creating ? (
              <Loader2 className="size-3.5 animate-spin text-muted-foreground motion-reduce:animate-none" />
            ) : (
              <Plus className="size-3.5 text-muted-foreground" />
            )}
            <span>新建流水线</span>
          </Button>

          {filteredPipelines.length > 0 ? (
            <div className="border-t border-border/60 pt-1.5">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                流水线
              </div>
              <div className="space-y-0.5">
                {filteredPipelines.map((pipeline) => (
                  <Button
                    key={pipeline.id}
                    className="h-7 w-full justify-start gap-2 rounded-md px-2 text-xs font-normal text-foreground/85 hover:text-foreground"
                    data-testid={`workspace-tab-add-pipeline-${pipeline.id}`}
                    size="sm"
                    type="button"
                    variant="ghost"
                    onClick={() => handleOpenPipeline(pipeline)}
                  >
                    <Workflow className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate text-left">{pipeline.name}</span>
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          {filteredQuickRoutes.length > 0 ? (
            <div className="border-t border-border/60 pt-1.5">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                功能页面
              </div>
              <div className="space-y-0.5">
                {filteredQuickRoutes.map((route) => {
                  const Icon = route.icon;

                  return (
                    <Button
                      key={route.id}
                      className="h-7 w-full justify-start gap-2 rounded-md px-2 text-xs font-normal text-foreground/85 hover:text-foreground"
                      data-testid={`workspace-tab-add-route-${route.id}`}
                      size="sm"
                      type="button"
                      variant="ghost"
                      onClick={() => handleOpenQuickRoute(route)}
                    >
                      <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate text-left">{route.label}</span>
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {filteredPipelines.length === 0 && filteredQuickRoutes.length === 0 ? (
            <div className="px-2 py-4 text-center text-xs text-muted-foreground">
              未找到匹配的流水线或页面
            </div>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
};
