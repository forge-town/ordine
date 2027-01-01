import { useMemo, useState } from "react";
import { Check, Sparkles, Undo2 } from "lucide-react";
import { type Control, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { MAX_AGENT_SYSTEM_PROMPT_LENGTH, type AgentRuntime } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@repo/ui/form";
import { Input } from "@repo/ui/input";
import { Textarea } from "@repo/ui/textarea";
import { cn } from "@repo/ui/lib/utils";
import { AgentAvatar } from "../../../components/AgentAvatar";
import { useRuntimeCatalog } from "../../../hooks/useRuntimeCatalog";
import { useOptionalPlatform } from "../../../platform";
import { RuntimeIcon } from "../../RuntimesPage/RuntimeIcon";
import type { AgentFormValues } from "../_store";
import { AgentAvatarPicker } from "./AgentAvatarPicker";
import { AgentTagInput } from "./AgentTagInput";
import { buildAutoSystemPrompt } from "./autoSystemPrompt";
import { getRuntimeDisplayMeta } from "./runtimeDisplayMeta";

interface AgentFormFieldsProps {
  control: Control<AgentFormValues>;
}

interface RuntimeOptionItem {
  runtime: AgentRuntime;
  label: string;
  detected: boolean;
  launchable: boolean;
}

const CALM_INPUT_CLASS =
  "rounded-lg border-border/75 bg-background text-[13px] shadow-none transition-colors placeholder:text-muted-foreground/65 focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-foreground/8";

const renderRuntimeChip = (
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
        "relative flex h-9 items-center justify-start gap-2 rounded-lg border px-2.5 text-left transition-all",
        isSelected
          ? "border-foreground/45 bg-foreground/[0.05] text-foreground shadow-none hover:bg-foreground/[0.07]"
          : item.detected
            ? "border-border/75 bg-background text-foreground/90 hover:border-foreground/25 hover:bg-surface-2/55"
            : "border-dashed border-border/75 bg-surface-2/25 text-muted-foreground hover:border-border hover:text-foreground",
      )}
      data-testid={`agent-runtime-option-${item.runtime}`}
      title={item.detected ? (item.launchable ? "已就绪" : "已检测到") : "当前工作区未检测到"}
      type="button"
      variant="ghost"
      onClick={handleClick}
    >
      <RuntimeIcon ariaHidden className="size-4 shrink-0" type={item.runtime} />
      <span className="min-w-0 flex-1 truncate text-xs font-medium">{item.label}</span>
      {isSelected ? (
        <span className="grid size-4 shrink-0 place-items-center rounded-full bg-foreground text-background">
          <Check className="size-2.5 stroke-[2.5]" />
        </span>
      ) : item.detected ? (
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            item.launchable ? "bg-emerald-500" : "bg-amber-500",
          )}
        />
      ) : null}
    </Button>
  );
};

export const AgentFormFields = ({ control }: AgentFormFieldsProps) => {
  const { t } = useTranslation();
  const platform = useOptionalPlatform();
  const remoteWorkspace = platform?.activeRemoteWorkspace ?? null;
  const watchedAvatar = useWatch({ control, name: "avatar" });
  const watchedName = useWatch({ control, name: "name" });
  const watchedDescription = useWatch({ control, name: "description" });
  const watchedTags = useWatch({ control, name: "tags" });
  const [previousPrompt, setPreviousPrompt] = useState<string | null>(null);
  const { catalog, isLoading: catalogLoading } = useRuntimeCatalog();
  const canAutoGeneratePrompt = Boolean(watchedName?.trim() || watchedDescription?.trim());

  const detectedRuntimes = useMemo<RuntimeOptionItem[]>(() => {
    return catalog
      .filter((entry) => entry.availability !== "unavailable")
      .map((entry) => {
        const fallbackMeta = getRuntimeDisplayMeta(entry.runtime);

        return {
          runtime: entry.runtime,
          label: entry.displayName || fallbackMeta.label,
          detected: true,
          launchable: entry.availability === "launchable",
        };
      });
  }, [catalog]);

  return (
    <div className="space-y-4">
      {/* Section 1: Identity Hero (Live Avatar + Name + 1-line Description + Avatar Strip) */}
      <div className="space-y-3 rounded-xl border border-border/75 bg-surface-2/35 p-3.5">
        <div className="flex items-start gap-3.5">
          <div className="pt-0.5">
            <AgentAvatar
              avatar={watchedAvatar}
              className="shadow-xs"
              name={watchedName}
              size="xl"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <FormField
              control={control}
              name="name"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <FormLabel className="sr-only">{t("agents.form.name")}</FormLabel>
                  <FormControl>
                    <Input
                      className={cn(CALM_INPUT_CLASS, "h-9 font-medium")}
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
              name="description"
              render={({ field }) => (
                <FormItem className="space-y-1">
                  <FormLabel className="sr-only">{t("agents.form.description")}</FormLabel>
                  <FormControl>
                    <Input
                      className={cn(CALM_INPUT_CLASS, "h-8 bg-background/85 text-xs")}
                      placeholder={t("agents.form.descriptionPlaceholder")}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        <div className="border-t border-border/60 pt-3">
          <FormField
            control={control}
            name="avatar"
            render={({ field }) => {
              const handleAvatarChange = field.onChange;

              return (
                <FormItem className="space-y-0">
                  <FormControl>
                    <AgentAvatarPicker value={field.value} onChange={handleAvatarChange} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              );
            }}
          />
        </div>
      </div>

      {/* Section 2: Compact Runtime Selector */}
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
                  label: getRuntimeDisplayMeta(field.value).label,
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
            <FormItem className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <FormLabel className="text-xs font-medium text-foreground/85">
                  {t("agents.form.defaultRuntime")}
                </FormLabel>
                <span className="text-[11px] text-muted-foreground">
                  {catalogLoading
                    ? `正在检测${workspaceLabel}…`
                    : field.value
                      ? "再次点击可恢复自动择优"
                      : `留空将自动择优 · ${detectedRuntimes.length} 个可用`}
                </span>
              </div>
              <FormControl>
                {visibleRuntimes.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {visibleRuntimes.map((item) =>
                      renderRuntimeChip(item, field.value, handleRuntimeSelect),
                    )}
                  </div>
                ) : (
                  <div
                    className="rounded-xl border border-dashed border-border/80 bg-surface-2/30 px-3.5 py-3 text-xs text-muted-foreground"
                    data-testid="agent-runtime-empty"
                  >
                    {workspaceLabel}暂未检测到可用运行时，请先在「设置 → 运行时」中检测或安装。
                  </div>
                )}
              </FormControl>
              <FormMessage />
            </FormItem>
          );
        }}
      />

      {/* Section 3: Studio System Prompt Editor */}
      <FormField
        control={control}
        name="systemPrompt"
        render={({ field }) => {
          const handleAutoGeneratePrompt = () => {
            const generated = buildAutoSystemPrompt({
              name: watchedName,
              description: watchedDescription,
              tags: watchedTags,
            });
            if (!generated) return;
            setPreviousPrompt(field.value);
            field.onChange(generated);
          };

          const handleUndoPrompt = () => {
            if (previousPrompt === null) return;
            field.onChange(previousPrompt);
            setPreviousPrompt(null);
          };

          return (
            <FormItem className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <FormLabel className="text-xs font-medium text-foreground/85">
                  {t("agents.form.systemPrompt")}
                </FormLabel>
                <div className="flex items-center gap-1.5">
                  {previousPrompt === null ? null : (
                    <Button
                      className="h-6 gap-1 rounded-md px-1.5 text-[11px] font-normal text-muted-foreground hover:text-foreground"
                      data-testid="agent-undo-prompt-button"
                      size="xs"
                      type="button"
                      variant="ghost"
                      onClick={handleUndoPrompt}
                    >
                      <Undo2 className="size-3" />
                      <span>撤销</span>
                    </Button>
                  )}
                  <Button
                    className="h-6 gap-1 rounded-md px-2 text-[11px] font-medium text-foreground/80 hover:bg-surface-2 hover:text-foreground disabled:opacity-45"
                    data-testid="agent-generate-prompt-button"
                    disabled={!canAutoGeneratePrompt}
                    size="xs"
                    title={
                      canAutoGeneratePrompt
                        ? "根据名称与描述自动生成系统提示词"
                        : "请先填写智能体名称或描述"
                    }
                    type="button"
                    variant="ghost"
                    onClick={handleAutoGeneratePrompt}
                  >
                    <Sparkles className="size-3 text-cobalt" />
                    <span>{field.value.trim() ? "重新生成" : "自动生成"}</span>
                  </Button>
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground/80">
                    {field.value.length.toLocaleString()} /{" "}
                    {MAX_AGENT_SYSTEM_PROMPT_LENGTH.toLocaleString()}
                  </span>
                </div>
              </div>
              <FormControl>
                <div className="overflow-hidden rounded-xl border border-border/75 bg-surface-2/25 transition-all focus-within:border-foreground/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-foreground/8">
                  <Textarea
                    className="min-h-[116px] max-h-[220px] resize-none border-none bg-transparent px-3.5 py-2.5 font-mono text-xs leading-relaxed shadow-none placeholder:text-muted-foreground/65 focus-visible:ring-0"
                    placeholder={t("agents.form.systemPromptPlaceholder")}
                    {...field}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          );
        }}
      />

      {/* Section 4: Interactive Tags Metadata */}
      <FormField
        control={control}
        name="tags"
        render={({ field }) => {
          const handleTagsChange = field.onChange;

          return (
            <FormItem className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <FormLabel className="text-xs font-medium text-foreground/85">
                  {t("agents.form.tags")}
                </FormLabel>
                <span className="text-[11px] text-muted-foreground">选填 · 回车或逗号添加</span>
              </div>
              <FormControl>
                <AgentTagInput
                  placeholder={t("agents.form.tagsPlaceholder")}
                  value={field.value}
                  onChange={handleTagsChange}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          );
        }}
      />
    </div>
  );
};
