import { Boxes, ChevronRight, FileCode2, PlugZap, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AgentRuntimeCatalogEntry } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { StatusPill, Tag } from "../../components/primitives";
import { RuntimeIcon } from "./RuntimeIcon";

const MAX_VISIBLE_CAPABILITIES = 3;
const MAX_VISIBLE_MODELS = 2;

interface LocalAgentCardProps {
  entry: AgentRuntimeCatalogEntry;
  onConfigure?: (runtimeConfigId: string) => void;
  onConnectionTest?: (runtimeConfigId: string) => void;
}

export const LocalAgentCard = ({
  entry,
  onConfigure: handleConfigure,
  onConnectionTest,
}: LocalAgentCardProps) => {
  const { t } = useTranslation();
  const capabilities = [
    `Stream: ${entry.compatibility.capabilities.textStreaming}`,
    ...(entry.compatibility.capabilities.thinking ? ["Thinking"] : []),
    ...(entry.compatibility.capabilities.toolEvents ? ["Tool events"] : []),
    ...(entry.compatibility.capabilities.usage ? ["Usage"] : []),
    `MCP: ${entry.compatibility.capabilities.mcpInjection}`,
    `Cancel: ${entry.compatibility.capabilities.cancellation}`,
  ];
  const visibleCapabilities = capabilities.slice(0, MAX_VISIBLE_CAPABILITIES);
  const hiddenCapabilitiesCount = capabilities.length - visibleCapabilities.length;
  const visibleModels = entry.models.slice(0, MAX_VISIBLE_MODELS);
  const hiddenModelsCount = entry.models.length - visibleModels.length;
  const versionSummary = entry.version?.split("\n")[0]?.trim() || null;

  const status =
    entry.availability === "launchable"
      ? { label: t("localAgents.launchableStatus"), tone: "ready" as const }
      : entry.availability === "detected"
        ? { label: t("localAgents.detectedOnlyStatus"), tone: "idle" as const }
        : { label: t("localAgents.notDetectedStatus"), tone: "idle" as const };
  const supportsConnectionTest =
    entry.compatibility.supportLevel === "supported" && entry.runtimeConfigId !== null;
  const handleConnectionTestClick = () => {
    if (entry.runtimeConfigId) onConnectionTest?.(entry.runtimeConfigId);
  };
  const handleConfigureClick = () => {
    if (entry.runtimeConfigId) handleConfigure?.(entry.runtimeConfigId);
  };

  return (
    <article
      className={cn(surfaceCardVariants(), "flex h-[212px] flex-col overflow-hidden p-3.5")}
      data-testid={`runtime-card-${entry.runtime}`}
    >
      <div className="flex h-9 shrink-0 items-center gap-2.5">
        <div
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-lg ring-1 transition-colors",
            entry.path
              ? "bg-surface-2/80 ring-border"
              : "bg-surface-2/45 opacity-75 ring-border/70",
          )}
        >
          <RuntimeIcon className="size-4.5" type={entry.runtime} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-nowrap items-center gap-1.5">
            <span className="truncate text-sm font-semibold leading-tight">
              {entry.displayName}
            </span>
            <Tag className="shrink-0 whitespace-nowrap">{entry.compatibility.supportLevel}</Tag>
          </div>
          <div className="mt-0.5 truncate text-[11px] leading-tight text-muted-foreground">
            {entry.authenticationStatus} · models {entry.modelsSource}
          </div>
        </div>
        <StatusPill
          className="shrink-0 whitespace-nowrap"
          label={status.label}
          status={status.tone}
        />
      </div>

      <div
        className="mt-2.5 flex h-[22px] shrink-0 flex-nowrap items-center gap-1 overflow-hidden whitespace-nowrap"
        data-testid={`runtime-card-tags-${entry.runtime}`}
        title={capabilities.join(" · ")}
      >
        {visibleCapabilities.map((capability) => (
          <Tag key={capability} className="shrink-0 whitespace-nowrap">
            {capability}
          </Tag>
        ))}
        {hiddenCapabilitiesCount > 0 && (
          <Tag className="shrink-0 whitespace-nowrap text-muted-foreground">
            +{hiddenCapabilitiesCount}
          </Tag>
        )}
      </div>

      <div
        className="mt-2.5 flex h-8 shrink-0 flex-nowrap items-center gap-2 rounded-lg bg-surface-2/60 px-2.5 ring-1 ring-border/70"
        data-testid={`runtime-card-models-${entry.runtime}`}
        title={entry.models.map((model) => model.displayName).join(", ") || undefined}
      >
        <div className="flex shrink-0 items-center gap-1.5 text-[10.5px] font-medium text-muted-foreground">
          <Boxes className="size-3.5 shrink-0" />
          <span className="whitespace-nowrap">{t("localAgents.models")}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-hidden whitespace-nowrap">
          {visibleModels.length > 0 ? (
            <>
              {visibleModels.map((model) => (
                <Tag key={model.id} className="max-w-[132px] shrink-0 truncate whitespace-nowrap">
                  {model.displayName}
                </Tag>
              ))}
              {hiddenModelsCount > 0 && (
                <span className="shrink-0 whitespace-nowrap text-[10.5px] tabular-nums text-muted-foreground">
                  +{hiddenModelsCount}
                </span>
              )}
            </>
          ) : (
            <span className="truncate whitespace-nowrap text-[11px] text-muted-foreground">
              {t("localAgents.modelsNotDetected")}
            </span>
          )}
        </div>
        <span className="shrink-0 text-[10.5px] tabular-nums text-muted-foreground">
          {entry.models.length}
        </span>
      </div>

      <div
        className="mt-2 flex h-7 shrink-0 flex-nowrap items-center gap-2 rounded-md bg-surface-2/45 px-2.5 ring-1 ring-border/60"
        title={entry.path ?? undefined}
      >
        <FileCode2 className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground">
          {entry.path ?? t("localAgents.notDetectedPath")}
        </span>
        {versionSummary && (
          <span
            className="max-w-[108px] shrink-0 truncate text-[10.5px] text-muted-foreground"
            title={entry.version ?? undefined}
          >
            {versionSummary}
          </span>
        )}
      </div>

      <div className="mt-auto flex h-9 shrink-0 flex-nowrap items-center gap-2 border-t border-border/70 pt-2.5 text-[11px] text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1">
          <ShieldCheck className="size-3 shrink-0" />
          <span className="truncate">
            {entry.runtime === "codex"
              ? t("localAgents.nativeSandbox")
              : t("localAgents.bestEffortPolicy")}
          </span>
        </span>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {supportsConnectionTest && onConnectionTest && entry.runtimeConfigId && (
            <Button
              className="h-7 shrink-0 gap-1 whitespace-nowrap px-2 text-xs"
              size="sm"
              variant="outline"
              onClick={handleConnectionTestClick}
            >
              <PlugZap className="size-3" />
              {t("localAgents.connectionTest")}
            </Button>
          )}
          {entry.runtimeConfigId &&
            (handleConfigure ? (
              <Button
                className="h-7 shrink-0 gap-1 whitespace-nowrap px-2 text-xs"
                data-testid={`runtime-configure-${entry.runtimeConfigId}`}
                size="sm"
                type="button"
                variant="ghost"
                onClick={handleConfigureClick}
              >
                {t("localAgents.configure")}
                <ChevronRight className="size-3" />
              </Button>
            ) : (
              <Button
                className="h-7 shrink-0 gap-1 whitespace-nowrap px-2 text-xs"
                data-testid={`runtime-configure-${entry.runtimeConfigId}`}
                nativeButton={false}
                render={<a href={`/runtimes/${entry.runtimeConfigId}`} />}
                size="sm"
                variant="ghost"
              >
                {t("localAgents.configure")}
                <ChevronRight className="size-3" />
              </Button>
            ))}
        </div>
      </div>
    </article>
  );
};
