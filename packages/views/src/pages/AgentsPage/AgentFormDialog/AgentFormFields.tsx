import { useMemo } from "react";
import { useCustom } from "@refinedev/core";
import { Check } from "lucide-react";
import type { Control } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { AgentRuntime, AgentRuntimeCatalogEntry } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@repo/ui/form";
import { Input } from "@repo/ui/input";
import { Textarea } from "@repo/ui/textarea";
import { cn } from "@repo/ui/lib/utils";
import { getAgentRuntimeCatalogData } from "../../../components/AgentExecutionPicker";
import { useOptionalPlatform } from "../../../platform";
import { RuntimeIcon } from "../../RuntimesPage/RuntimeIcon";
import type { AgentFormValues } from "../_store";
import { getRuntimeDisplayMeta } from "./runtimeDisplayMeta";

interface AgentFormFieldsProps {
  control: Control<AgentFormValues>;
}

interface RuntimeOptionItem {
  runtime: AgentRuntime;
  label: string;
  description: string;
  detected: boolean;
  launchable: boolean;
}

const renderRuntimeCard = (
  item: RuntimeOptionItem,
  selectedValue: string,
  onSelect: (runtime: string) => void,
) => {
  const isSelected = selectedValue === item.runtime;
  const handleClick = () => onSelect(item.runtime);

  return (
    <Button
      key={item.runtime}
      aria-pressed={isSelected}
      className={cn(
        "relative flex h-auto items-center justify-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all",
        isSelected
          ? "border-foreground/35 bg-surface-2/85 text-foreground shadow-xs ring-1 ring-foreground/12 hover:bg-surface-2"
          : item.detected
            ? "border-border/80 bg-background text-foreground hover:border-foreground/20 hover:bg-surface-2/45"
            : "border-dashed border-border/80 bg-surface-2/25 text-muted-foreground hover:border-border hover:bg-surface-2/50 hover:text-foreground",
      )}
      data-testid={`agent-runtime-option-${item.runtime}`}
      type="button"
      variant="ghost"
      onClick={handleClick}
    >
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg ring-1 transition-colors",
          isSelected
            ? "bg-background ring-border"
            : item.detected
              ? "bg-surface-2/85 ring-border/75"
              : "bg-background/60 opacity-75 ring-border/60",
        )}
      >
        <RuntimeIcon ariaHidden className="size-4" type={item.runtime} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold leading-tight text-foreground">
            {item.label}
          </span>
          {item.detected ? (
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                item.launchable ? "bg-emerald-500" : "bg-amber-500",
              )}
              title={item.launchable ? "已就绪" : "已检测到"}
            />
          ) : null}
        </span>
        <span className="mt-0.5 block truncate text-[11px] leading-tight text-muted-foreground">
          {item.detected ? item.description : "当前工作区未检测到"}
        </span>
      </span>

      {isSelected ? (
        <span className="grid size-4 shrink-0 place-items-center rounded-full bg-foreground text-background">
          <Check className="size-2.5 stroke-[2.5]" />
        </span>
      ) : null}
    </Button>
  );
};

export const AgentFormFields = ({ control }: AgentFormFieldsProps) => {
  const { t } = useTranslation();
  const platform = useOptionalPlatform();
  const remoteWorkspace = platform?.activeRemoteWorkspace ?? null;
  const { result: catalogResult, query: catalogQuery } = useCustom<AgentRuntimeCatalogEntry[]>({
    method: "get",
    url: "agentRuntimes/getCatalog",
    queryOptions: { retry: false },
  });

  const detectedRuntimes = useMemo<RuntimeOptionItem[]>(() => {
    const catalog = getAgentRuntimeCatalogData(catalogResult?.data);

    return catalog
      .filter((entry) => entry.availability !== "unavailable")
      .map((entry) => {
        const fallbackMeta = getRuntimeDisplayMeta(entry.runtime);

        return {
          runtime: entry.runtime,
          label: entry.displayName || fallbackMeta.label,
          description: fallbackMeta.description,
          detected: true,
          launchable: entry.availability === "launchable",
        };
      });
  }, [catalogResult?.data]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          control={control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-medium text-foreground/80">
                {t("agents.form.name")}
              </FormLabel>
              <FormControl>
                <Input
                  className="h-9 rounded-lg"
                  placeholder={t("agents.form.namePlaceholder")}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="tags"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-medium text-foreground/80">
                {t("agents.form.tags")}
              </FormLabel>
              <FormControl>
                <Input
                  className="h-9 rounded-lg"
                  placeholder={t("agents.form.tagsPlaceholder")}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="text-xs font-medium text-foreground/80">
              {t("agents.form.description")}
            </FormLabel>
            <FormControl>
              <Textarea
                className="min-h-[68px] resize-none rounded-lg"
                placeholder={t("agents.form.descriptionPlaceholder")}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="defaultRuntime"
        render={({ field }) => {
          const handleRuntimeSelect = (value: string) => {
            field.onChange(field.value === value ? "" : value);
          };
          const selectedUnavailableItem: RuntimeOptionItem | null =
            field.value && !detectedRuntimes.some((item) => item.runtime === field.value)
              ? {
                  runtime: field.value as AgentRuntime,
                  ...getRuntimeDisplayMeta(field.value),
                  detected: false,
                  launchable: false,
                }
              : null;
          const visibleRuntimes = selectedUnavailableItem
            ? [...detectedRuntimes, selectedUnavailableItem]
            : detectedRuntimes;
          const workspaceLabel = remoteWorkspace
            ? `远程节点「${remoteWorkspace.name}」`
            : "当前工作区";

          return (
            <FormItem>
              <div className="flex items-center justify-between gap-2">
                <FormLabel className="text-xs font-medium text-foreground/80">
                  {t("agents.form.defaultRuntime")}
                </FormLabel>
                <span className="text-[11px] text-muted-foreground">
                  {catalogQuery?.isLoading
                    ? `正在读取${workspaceLabel}可用运行时…`
                    : `${workspaceLabel}可用 ${detectedRuntimes.length} 个`}
                </span>
              </div>
              <FormControl>
                {visibleRuntimes.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {visibleRuntimes.map((item) =>
                      renderRuntimeCard(item, field.value, handleRuntimeSelect),
                    )}
                  </div>
                ) : (
                  <div
                    className="rounded-xl border border-dashed border-border/80 bg-surface-2/30 px-4 py-4 text-xs text-muted-foreground"
                    data-testid="agent-runtime-empty"
                  >
                    {workspaceLabel}暂未检测到可用运行时，请先在该工作区的「运行时」页面扫描或安装。
                  </div>
                )}
              </FormControl>
              <FormMessage />
            </FormItem>
          );
        }}
      />

      <FormField
        control={control}
        name="systemPrompt"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="text-xs font-medium text-foreground/80">
              {t("agents.form.systemPrompt")}
            </FormLabel>
            <FormControl>
              <Textarea
                className="min-h-[128px] resize-y rounded-lg font-mono text-xs leading-relaxed"
                placeholder={t("agents.form.systemPromptPlaceholder")}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};
