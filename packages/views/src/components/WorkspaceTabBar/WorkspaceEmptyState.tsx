import { useNavigate } from "@tanstack/react-router";
import { Activity, Orbit, Settings, Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { OrdineMark } from "@repo/ui/ordine-mark";
import { useWorkspaceScopeKey } from "../../hooks/useWorkspace";
import { makeRouteTabId, workspaceTabsStore } from "../../store/workspaceTabsStore";

const QUICK_LAUNCH_ITEMS = [
  {
    id: "orders" as const,
    icon: Orbit,
    path: "/orders" as const,
    labelKey: "nav.orders",
    defaultLabel: "指令",
  },
  {
    id: "pipelines" as const,
    icon: Workflow,
    path: "/pipelines" as const,
    labelKey: "nav.pipelines",
    defaultLabel: "流水线",
  },
  {
    id: "jobs" as const,
    icon: Activity,
    path: "/pipelines/jobs" as const,
    labelKey: "nav.jobs",
    defaultLabel: "运行记录",
  },
  {
    id: "settings" as const,
    icon: Settings,
    path: "/settings" as const,
    labelKey: "nav.settings",
    defaultLabel: "设置",
  },
] as const;

export const WorkspaceEmptyState = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const tabScopeKey = useWorkspaceScopeKey();

  const handleOpenQuickItem = (item: (typeof QUICK_LAUNCH_ITEMS)[number]) => {
    const label = t(item.labelKey, { defaultValue: item.defaultLabel });
    workspaceTabsStore.getState().openTab(
      tabScopeKey,
      {
        id: makeRouteTabId(item.id),
        kind: item.id,
        path: item.path,
        title: label,
      },
      { preview: false },
    );

    if (item.id === "orders") {
      void navigate({ to: "/orders" });

      return;
    }
    if (item.id === "jobs") {
      void navigate({ to: "/pipelines/jobs" });

      return;
    }
    if (item.id === "settings") {
      void navigate({ to: "/settings" });

      return;
    }
    void navigate({ to: "/pipelines" });
  };

  return (
    <div
      className="flex h-full min-h-[360px] w-full flex-col items-center justify-center px-6 py-12 select-none"
      data-slot="workspace-empty-state"
      data-testid="workspace-empty-state"
    >
      <div className="flex w-full max-w-md flex-col items-center text-center">
        <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-muted/45 text-foreground/85">
          <OrdineMark className="size-11" />
        </div>

        <h2 className="text-sm font-medium tracking-tight text-foreground">
          {t("workspace.emptyTabsTitle", { defaultValue: "没有打开的标签页" })}
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {t("workspace.emptyTabsDescription", {
            defaultValue: "从左侧导航、顶部「+」或下方快捷入口继续工作",
          })}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {QUICK_LAUNCH_ITEMS.map((item) => {
            const Icon = item.icon;
            const label = t(item.labelKey, { defaultValue: item.defaultLabel });

            return (
              <Button
                key={item.id}
                className="h-8 gap-1.5 px-3 text-xs font-medium"
                data-testid={`workspace-empty-open-${item.id}`}
                size="sm"
                type="button"
                variant="outline"
                onClick={() => handleOpenQuickItem(item)}
              >
                <Icon className="size-3.5 text-muted-foreground" />
                <span>{label}</span>
              </Button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
