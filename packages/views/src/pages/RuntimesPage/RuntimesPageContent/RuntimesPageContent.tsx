import { useCustom, useCustomMutation } from "@refinedev/core";
import { ChevronRight, CircleAlert, Cpu, Laptop, Loader2, Radar, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import type { AgentRuntimeCatalogEntry } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { Skeleton } from "@repo/ui/skeleton";
import { useOptionalAgentControlStore } from "../../../components/GlobalAgentControl/GlobalAgentControlProvider";
import { PageHeader } from "../../../components/PageHeader";
import { PageState } from "../../../components/PageState";
import { getAgentRuntimeCatalogData } from "../../../components/AgentExecutionPicker";
import { LocalAgentCard } from "../LocalAgentCard";
import { RuntimeConnectionTestSheet } from "../RuntimeConnectionTestSheet";
import { RuntimeIcon } from "../RuntimeIcon";
import { useRuntimesPageStore } from "../_store";
import { getConnectionTestEntry } from "./getConnectionTestEntry";
import { groupRuntimesCatalog } from "./groupRuntimesCatalog";

const MAX_COLLAPSED_PREVIEW_ICONS = 8;

export const RuntimesPageContent = () => {
  const { t } = useTranslation();
  const store = useRuntimesPageStore();
  const connectionTestRuntimeConfigId = useStore(
    store,
    (state) => state.connectionTestRuntimeConfigId,
  );
  const isNotDetectedExpanded = useStore(store, (state) => state.isNotDetectedExpanded);
  const isScanning = useStore(store, (state) => state.isScanning);
  const scanFailed = useStore(store, (state) => state.scanFailed);
  const handleConnectionTestOpenChange = useStore(
    store,
    (state) => state.handleConnectionTestOpenChange,
  );
  const handleToggleNotDetectedGroup = useStore(
    store,
    (state) => state.handleToggleNotDetectedGroup,
  );
  const control = useOptionalAgentControlStore();
  const handleRescanButtonClick = useStore(store, (state) => state.handleRescanButtonClick);
  const { result, query: catalogQuery } = useCustom<AgentRuntimeCatalogEntry[]>({
    method: "get",
    url: "agentRuntimes/getCatalog",
  });
  const { mutateAsync: rescanCatalog } = useCustomMutation();
  const catalog = getAgentRuntimeCatalogData(result?.data);
  const { detected, notDetected } = groupRuntimesCatalog(catalog);
  const connectionTestEntry = getConnectionTestEntry(catalog, connectionTestRuntimeConfigId);

  const handleScan = () => {
    void handleRescanButtonClick(async () => {
      const response = await rescanCatalog({
        method: "post",
        url: "agentRuntimes/rescanCatalog",
        values: {},
      });
      await Promise.all([catalogQuery.refetch(), control?.getState().bootstrap(true)]);

      return response.data as AgentRuntimeCatalogEntry[];
    });
  };
  const handleCatalogRetry = () => {
    void catalogQuery.refetch();
  };
  const handleConnectionSheetOpenChange = (open: boolean) => {
    if (!open) handleConnectionTestOpenChange(null);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <Button disabled={isScanning} size="sm" variant="outline" onClick={handleScan}>
            {isScanning ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <RefreshCw className="size-3.5" />
            )}
            {isScanning ? t("localAgents.scanning") : t("localAgents.rescan")}
          </Button>
        }
        badge={
          catalogQuery.isLoading ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3 animate-spin" />
              {t("localAgents.scanning")}
            </span>
          ) : (
            <span className="text-xs tabular-nums text-muted-foreground">
              {detected.length}/{catalog.length}
            </span>
          )
        }
        icon={<Cpu className="size-[18px] text-muted-foreground" />}
        title={t("runtimes.title")}
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
        {scanFailed && (
          <div className="mb-4 flex items-center gap-2 rounded-lg bg-destructive/10 px-3.5 py-2.5 text-[11.5px] text-destructive">
            <CircleAlert className="size-3.5 shrink-0" />
            <span>{t("localAgents.scanFailed")}</span>
          </div>
        )}

        {catalogQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-[230px] w-full rounded-lg" />
            ))}
          </div>
        ) : catalogQuery.isError ? (
          <PageState
            action={
              <Button size="sm" variant="outline" onClick={handleCatalogRetry}>
                <RefreshCw className="size-3.5" />
                {t("common.retry")}
              </Button>
            }
            description={t("errors.networkError")}
            icon={<Radar />}
            title={t("common.notFound")}
          />
        ) : catalog.length === 0 ? (
          <PageState
            description={t("localAgents.emptyHint")}
            icon={<Cpu />}
            title={t("localAgents.empty")}
          />
        ) : (
          <div className="space-y-6">
            <section
              aria-label={t("localAgents.detectedGroup", { defaultValue: "On this machine" })}
            >
              <div className="mb-3 flex items-center gap-2">
                <Laptop className="size-3.5 text-muted-foreground" />
                <h2 className="text-xs font-semibold tracking-tight text-foreground">
                  {t("localAgents.detectedGroup", { defaultValue: "On this machine" })}
                </h2>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground ring-1 ring-border/70">
                  {detected.length}
                </span>
              </div>

              {detected.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                  {detected.map((entry) => (
                    <LocalAgentCard
                      key={entry.runtime}
                      entry={entry}
                      onConnectionTest={handleConnectionTestOpenChange}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-xl bg-surface-2/40 px-4 py-6 text-center text-xs text-muted-foreground ring-1 ring-border/80">
                  {t("localAgents.noneDetectedOnMachine", {
                    defaultValue:
                      "No agent runtimes detected on this machine yet. Install a CLI and click Re-scan.",
                  })}
                </div>
              )}
            </section>

            {notDetected.length > 0 && (
              <section
                aria-label={t("localAgents.notDetectedGroup", { defaultValue: "Not detected" })}
              >
                <Button
                  aria-expanded={isNotDetectedExpanded}
                  className="h-auto w-full justify-between rounded-xl bg-surface-2/40 px-3.5 py-2.5 text-left font-normal ring-1 ring-border/80 hover:bg-surface-2/70"
                  variant="ghost"
                  onClick={handleToggleNotDetectedGroup}
                >
                  <span className="flex items-center gap-2">
                    <ChevronRight
                      className={cn(
                        "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                        isNotDetectedExpanded && "rotate-90",
                      )}
                    />
                    <span className="text-xs font-semibold tracking-tight text-foreground">
                      {t("localAgents.notDetectedGroup", { defaultValue: "Not detected" })}
                    </span>
                    <span className="rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground ring-1 ring-border/70">
                      {notDetected.length}
                    </span>
                  </span>

                  {!isNotDetectedExpanded && (
                    <span aria-hidden="true" className="hidden items-center gap-1.5 sm:flex">
                      {notDetected.slice(0, MAX_COLLAPSED_PREVIEW_ICONS).map((entry) => (
                        <span
                          key={entry.runtime}
                          className="grid size-6 place-items-center rounded-md bg-background/80 opacity-75 ring-1 ring-border/60"
                        >
                          <RuntimeIcon className="size-3.5" type={entry.runtime} />
                        </span>
                      ))}
                      {notDetected.length > MAX_COLLAPSED_PREVIEW_ICONS && (
                        <span className="pl-0.5 text-[11px] tabular-nums text-muted-foreground">
                          +{notDetected.length - MAX_COLLAPSED_PREVIEW_ICONS}
                        </span>
                      )}
                    </span>
                  )}
                </Button>

                {isNotDetectedExpanded && (
                  <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
                    {notDetected.map((entry) => (
                      <LocalAgentCard
                        key={entry.runtime}
                        entry={entry}
                        onConnectionTest={handleConnectionTestOpenChange}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>

      <RuntimeConnectionTestSheet
        entry={connectionTestEntry ?? null}
        open={connectionTestEntry !== undefined}
        onOpenChange={handleConnectionSheetOpenChange}
      />
    </div>
  );
};
