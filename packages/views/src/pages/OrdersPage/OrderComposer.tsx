import { type ChangeEvent, type FormEvent, type KeyboardEvent, useState } from "react";
import { ArrowUp, Bot, Check, Loader2, Plus, Sparkles } from "lucide-react";
import type { OrderPlannerChoice } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/popover";
import { Textarea } from "@repo/ui/textarea";
import { cn } from "@repo/ui/lib/utils";
import { AgentAvatar } from "../../components/AgentAvatar";
import { RuntimeBrandIcon } from "../../components/RuntimeBrandIcon";

export interface RuntimePickerOption {
  id: string;
  name: string;
  type: string;
}

export interface AgentPickerOption {
  id: string;
  name: string;
  avatar?: string | null;
  description?: string | null;
  defaultRuntime?: string | null;
  defaultModel?: string | null;
}

export interface OrderComposerProps {
  agents?: readonly AgentPickerOption[];
  disabled?: boolean;
  isSubmitting: boolean;
  runtimes: readonly RuntimePickerOption[];
  onCreateAgent?: () => void;
  onSubmit: (payload: {
    goal: string;
    plannerChoice?: OrderPlannerChoice | null;
  }) => Promise<void> | void;
}

const AUTO_SELECTION_VALUE = "__auto__";
const AGENT_VALUE_PREFIX = "agent:";
const RUNTIME_VALUE_PREFIX = "runtime:";
const RUNTIME_PRIORITY = ["codex", "pi-agent", "claude-code", "opencode", "zcode"] as const;
const EMPTY_AGENTS: readonly AgentPickerOption[] = [];

const pickDefaultRuntime = (
  runtimes: readonly RuntimePickerOption[],
): RuntimePickerOption | null => {
  for (const preferred of RUNTIME_PRIORITY) {
    const matched = runtimes.find((item) => item.type === preferred);
    if (matched) return matched;
  }

  return runtimes[0] ?? null;
};

interface ResolvedAgentRuntime {
  matched: RuntimePickerOption | null;
  effective: RuntimePickerOption | null;
  unavailablePreferred: string | null;
}

const resolveAgentRuntime = (
  agent: AgentPickerOption,
  runtimes: readonly RuntimePickerOption[],
  defaultRuntime: RuntimePickerOption | null,
): ResolvedAgentRuntime => {
  const preferredType = agent.defaultRuntime?.trim() || null;
  if (!preferredType) {
    return { matched: null, effective: defaultRuntime, unavailablePreferred: null };
  }
  const matched = runtimes.find((item) => item.type === preferredType) ?? null;
  if (matched) {
    return { matched, effective: matched, unavailablePreferred: null };
  }

  return { matched: null, effective: defaultRuntime, unavailablePreferred: preferredType };
};

export const OrderComposer = ({
  agents = EMPTY_AGENTS,
  disabled = false,
  isSubmitting,
  runtimes,
  onCreateAgent,
  onSubmit,
}: OrderComposerProps) => {
  const [goal, setGoal] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [manualSelection, setManualSelection] = useState<string | null>(null);

  const defaultRuntime = pickDefaultRuntime(runtimes);
  const hasAgents = agents.length > 0;
  const defaultAgent = agents[0] ?? null;

  const effectiveSelectionValue = (() => {
    if (manualSelection === AUTO_SELECTION_VALUE) return AUTO_SELECTION_VALUE;
    if (manualSelection?.startsWith(AGENT_VALUE_PREFIX)) {
      const id = manualSelection.slice(AGENT_VALUE_PREFIX.length);
      if (agents.some((item) => item.id === id)) return manualSelection;
    }
    if (manualSelection?.startsWith(RUNTIME_VALUE_PREFIX)) {
      const id = manualSelection.slice(RUNTIME_VALUE_PREFIX.length);
      if (runtimes.some((item) => item.id === id)) return manualSelection;
    }

    return defaultAgent ? `${AGENT_VALUE_PREFIX}${defaultAgent.id}` : AUTO_SELECTION_VALUE;
  })();

  const selectedAgent = effectiveSelectionValue.startsWith(AGENT_VALUE_PREFIX)
    ? (agents.find(
        (item) => item.id === effectiveSelectionValue.slice(AGENT_VALUE_PREFIX.length),
      ) ?? null)
    : null;
  const selectedRuntime = effectiveSelectionValue.startsWith(RUNTIME_VALUE_PREFIX)
    ? (runtimes.find(
        (item) => item.id === effectiveSelectionValue.slice(RUNTIME_VALUE_PREFIX.length),
      ) ?? null)
    : null;

  const selectedAgentResolution = selectedAgent
    ? resolveAgentRuntime(selectedAgent, runtimes, defaultRuntime)
    : null;
  const effectiveRuntime = selectedAgentResolution
    ? selectedAgentResolution.effective
    : (selectedRuntime ?? defaultRuntime);
  const isAutoSelected = !selectedAgent && !selectedRuntime;

  const triggerSubmit = async () => {
    const trimmedGoal = goal.trim();
    if (!trimmedGoal || isSubmitting || disabled) return;

    const plannerChoice: OrderPlannerChoice | null = (() => {
      if (selectedAgent) {
        const resolution = resolveAgentRuntime(selectedAgent, runtimes, defaultRuntime);
        const preferredMatches = !selectedAgent.defaultRuntime || Boolean(resolution.matched);
        const useModel =
          preferredMatches && selectedAgent.defaultModel?.trim()
            ? selectedAgent.defaultModel.trim()
            : undefined;

        return {
          agentId: selectedAgent.id,
          agentName: selectedAgent.name,
          ...(selectedAgent.avatar ? { agentAvatar: selectedAgent.avatar } : {}),
          ...(!resolution.unavailablePreferred && resolution.effective
            ? {
                runtimeConfigId: resolution.effective.id,
                runtimeType: resolution.effective.type,
                runtimeName: resolution.effective.name,
              }
            : {}),
          ...(useModel ? { model: useModel } : {}),
        };
      }
      if (selectedRuntime) {
        return {
          runtimeConfigId: selectedRuntime.id,
          runtimeType: selectedRuntime.type,
          runtimeName: selectedRuntime.name,
        };
      }

      return null;
    })();

    await onSubmit({
      goal: trimmedGoal,
      plannerChoice,
    });
    setGoal("");
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void triggerSubmit();
  };

  const handleGoalChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setGoal(event.target.value);
  };

  const handleGoalKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void triggerSubmit();
    }
  };

  const handlePickerOpenChange = (open: boolean) => {
    setPickerOpen(open);
  };

  const handleSelectValue = (value: string) => () => {
    setManualSelection(value);
    setPickerOpen(false);
  };

  const handleCreateAgentClick = () => {
    setPickerOpen(false);
    onCreateAgent?.();
  };

  const canSubmit = goal.trim().length > 0 && !isSubmitting && !disabled;
  const triggerTooltip = selectedAgent
    ? effectiveRuntime
      ? `主控智能体：${selectedAgent.name}（${effectiveRuntime.name}）`
      : `主控智能体：${selectedAgent.name}`
    : selectedRuntime
      ? `主控运行时：${selectedRuntime.name}`
      : effectiveRuntime
        ? `自动择优：${effectiveRuntime.name}`
        : "选择主控智能体或运行时";

  const showPickerTrigger = hasAgents || runtimes.length > 0 || Boolean(onCreateAgent);

  return (
    <form
      className="rounded-xl border border-border/85 bg-surface shadow-xs transition-[border-color,box-shadow] focus-within:border-foreground/30 focus-within:shadow-soft"
      data-testid="order-composer"
      onSubmit={handleFormSubmit}
    >
      <div className="px-4 pt-3.5 pb-2">
        <Textarea
          aria-label="下达指令目标"
          className="min-h-[72px] max-h-48 resize-none border-none bg-transparent p-0 text-[13px] leading-relaxed shadow-none placeholder:text-muted-foreground/75 focus-visible:border-transparent focus-visible:ring-0"
          data-testid="order-goal-input"
          disabled={isSubmitting || disabled}
          placeholder="输入具体任务，例如：排查接口报错并补齐回归单测…"
          value={goal}
          onChange={handleGoalChange}
          onKeyDown={handleGoalKeyDown}
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/60 px-2.5 py-2">
        <div className="flex items-center gap-1">
          {showPickerTrigger ? (
            <Popover open={pickerOpen} onOpenChange={handlePickerOpenChange}>
              <PopoverTrigger
                render={
                  <Button
                    aria-label={triggerTooltip}
                    className={cn(
                      "relative size-7 rounded-lg text-muted-foreground hover:text-foreground",
                      selectedAgent && "p-0 hover:bg-transparent hover:opacity-90",
                    )}
                    data-testid="order-runtime-select-trigger"
                    size="icon-sm"
                    title={triggerTooltip}
                    type="button"
                    variant="ghost"
                  />
                }
              >
                {selectedAgent ? (
                  <AgentAvatar
                    avatar={selectedAgent.avatar}
                    className="size-7 rounded-lg"
                    name={selectedAgent.name}
                    seed={selectedAgent.id}
                    size="sm"
                  />
                ) : effectiveRuntime ? (
                  <RuntimeBrandIcon className="size-4" runtimeType={effectiveRuntime.type} />
                ) : (
                  <Bot className="size-4" />
                )}
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="w-72 overflow-hidden rounded-xl border-border/80 p-1.5 shadow-lg"
                data-testid="order-runtime-popover"
                side="bottom"
                sideOffset={6}
              >
                {/* Permanent Agents Section (Always First) */}
                <div data-testid="order-picker-agents-section">
                  <div className="flex items-center justify-between gap-2 px-2 py-1">
                    <p className="text-[11px] font-semibold text-foreground">
                      智能体{hasAgents ? `（${agents.length}）` : ""}
                    </p>
                    {onCreateAgent ? (
                      <Button
                        className="h-6 shrink-0 gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                        data-testid="order-picker-create-agent-button"
                        size="xs"
                        type="button"
                        variant="ghost"
                        onClick={handleCreateAgentClick}
                      >
                        <Plus className="size-3" />
                        <span>新建</span>
                      </Button>
                    ) : null}
                  </div>

                  {hasAgents ? (
                    <div className="mt-0.5 max-h-44 space-y-0.5 overflow-y-auto">
                      {agents.map((agent) => {
                        const optionValue = `${AGENT_VALUE_PREFIX}${agent.id}`;
                        const isSelected = effectiveSelectionValue === optionValue;
                        const resolution = resolveAgentRuntime(agent, runtimes, defaultRuntime);
                        const subLabel = resolution.unavailablePreferred
                          ? `${resolution.unavailablePreferred} 不可用 · 回退至 ${resolution.effective?.name ?? "自动"}`
                          : resolution.matched
                            ? [resolution.matched.name, agent.defaultModel]
                                .filter(Boolean)
                                .join(" · ")
                            : resolution.effective
                              ? `自动择优 · ${resolution.effective.name}`
                              : "自动择优";

                        return (
                          <Button
                            key={agent.id}
                            className="h-auto min-h-8 w-full justify-start gap-2 rounded-md px-2 py-1.5 text-xs font-normal"
                            data-testid={`order-agent-option-${agent.id}`}
                            size="sm"
                            type="button"
                            variant="ghost"
                            onClick={handleSelectValue(optionValue)}
                          >
                            <span className="relative inline-flex shrink-0">
                              <AgentAvatar
                                avatar={agent.avatar}
                                name={agent.name}
                                seed={agent.id}
                                size="sm"
                              />
                              {resolution.effective ? (
                                <span className="absolute -right-1 -bottom-1 flex size-3.5 items-center justify-center rounded-full border border-border/80 bg-surface shadow-2xs">
                                  <RuntimeBrandIcon
                                    className="size-2.5 text-foreground/85"
                                    runtimeType={resolution.effective.type}
                                  />
                                </span>
                              ) : null}
                            </span>
                            <span className="min-w-0 flex-1 text-left">
                              <span className="block truncate font-medium text-foreground">
                                {agent.name}
                              </span>
                              <span
                                className={cn(
                                  "block truncate text-[10px]",
                                  resolution.unavailablePreferred
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-muted-foreground",
                                )}
                              >
                                {subLabel}
                              </span>
                            </span>
                            {isSelected ? (
                              <Check className="size-3.5 shrink-0 text-foreground" />
                            ) : null}
                          </Button>
                        );
                      })}
                    </div>
                  ) : (
                    <div
                      className="mt-1 rounded-lg border border-dashed border-border/75 bg-surface-2/45 px-2.5 py-2"
                      data-testid="order-empty-agents-guide"
                    >
                      <p className="text-[11px] font-medium text-foreground/85">暂未配置智能体</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                        可点击右上角新建专属智能体，未配置时将直接使用下方运行时。
                      </p>
                    </div>
                  )}
                </div>

                {/* Fallback Runtime Section */}
                {runtimes.length > 0 ? (
                  <div className="mt-1.5 border-t border-border/60 pt-1.5">
                    <p className="px-2 pb-1 text-[10px] font-medium text-muted-foreground">
                      {hasAgents ? "底层运行时（通用主控）" : "暂用底层运行时"}
                    </p>
                    <div className="max-h-40 space-y-0.5 overflow-y-auto">
                      <Button
                        className="h-7 w-full justify-start gap-2 rounded-md px-2 text-xs font-normal"
                        data-testid="order-runtime-option-auto"
                        size="sm"
                        type="button"
                        variant="ghost"
                        onClick={handleSelectValue(AUTO_SELECTION_VALUE)}
                      >
                        <Sparkles className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate text-left">自动择优</span>
                        {defaultRuntime ? (
                          <span className="text-[10px] text-muted-foreground">
                            {defaultRuntime.name}
                          </span>
                        ) : null}
                        {isAutoSelected ? (
                          <Check className="size-3.5 shrink-0 text-foreground" />
                        ) : null}
                      </Button>
                      {runtimes.map((runtime) => {
                        const optionValue = `${RUNTIME_VALUE_PREFIX}${runtime.id}`;
                        const isSelected = effectiveSelectionValue === optionValue;

                        return (
                          <Button
                            key={runtime.id}
                            className="h-7 w-full justify-start gap-2 rounded-md px-2 text-xs font-normal"
                            data-testid={`order-runtime-option-${runtime.id}`}
                            size="sm"
                            type="button"
                            variant="ghost"
                            onClick={handleSelectValue(optionValue)}
                          >
                            <RuntimeBrandIcon
                              className="size-3.5 shrink-0 text-foreground/85"
                              runtimeType={runtime.type}
                            />
                            <span className="min-w-0 flex-1 truncate text-left">
                              {runtime.name}
                            </span>
                            {isSelected ? (
                              <Check className="size-3.5 shrink-0 text-foreground" />
                            ) : null}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </PopoverContent>
            </Popover>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center">
          <Button
            className="h-7 gap-1.5 rounded-lg px-3 text-xs font-medium"
            data-testid="order-submit-button"
            disabled={!canSubmit}
            size="xs"
            title="下达指令 (⌘↵)"
            type="submit"
          >
            {isSubmitting ? (
              <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
            ) : (
              <ArrowUp className="size-3.5" />
            )}
            <span>下达指令</span>
          </Button>
        </div>
      </div>
    </form>
  );
};
