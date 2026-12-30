import { Input } from "@repo/ui/input";
import { Textarea } from "@repo/ui/textarea";
import { Button } from "@repo/ui/button";
import { Zap, Bot, Brain, Repeat, ShieldCheck } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
} from "@repo/ui/select";
import type { OperationNodeData } from "@repo/schemas";
import { AgentActivitySurface } from "../../../components/AgentActivity";
import { getRuntimeDisplayMeta } from "../../AgentsPage/AgentFormDialog/runtimeDisplayMeta";
import { RuntimeIcon } from "../../RuntimesPage/RuntimeIcon";
import { NodeCard } from "../NodeCard";
import { semanticConnectedMask } from "../NodeCard/semanticPorts";
import { useOperationNode } from "./useOperationNode";

export interface OperationNodeProps {
  id: string;
  data: OperationNodeData;
  selected?: boolean;
}
export const OperationNode = (props: OperationNodeProps) => {
  const operationNode = useOperationNode(props);
  const { id, data, selected } = props;
  const {
    t,
    platform,
    nodeCardActions,
    nodeRunStatus,
    dimmed,
    nodeCardMode,
    runtimes,
    agents,
    handleOperationMaxLoopChange,
    handleOperationConditionChange,
    leftActivePortCount,
    leftActivePortMask,
    leftConnectedPortCount,
    leftPortCount,
    rightActivePortCount,
    rightActivePortMask,
    rightConnectedPortCount,
    rightPortCount,
    agentOpen,
    effectiveStatus,
    StatusIcon,
    color,
    statusLabel,
    operation,
    semanticEdges,
    inputPortIds,
    outputPortIds,
    hasLegacyRuntime,
    hasMissingAgent,
    selectedAgent,
    selectedExecutorValue,
    selectedRuntimeId,
    selectedRuntime,
    selectedRuntimeLabel,
    hasLlmContent,
    activeRunId,
    canInspect,
    objectTypeLabels,
    canvasInteractionHandlers,
    handleCardClick,
    handleLabelChange,
    handleAgentDropdownChange,
    handleAgentValueChange,
    handleLoopButtonClick,
  } = operationNode;

  const showHeaderStatus = effectiveStatus !== "idle" && effectiveStatus !== "queued";

  const summary = (
    <div className="flex items-center justify-between gap-1.5 rounded-lg bg-surface-2/75 px-2 py-1.5">
      <span className="flex min-w-0 items-center gap-1.5">
        {selectedAgent ? (
          <Bot className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
        ) : selectedRuntime ? (
          <RuntimeIcon ariaHidden className="size-3.5 shrink-0" type={selectedRuntime.runtime} />
        ) : (
          <Brain className="size-3.5 shrink-0 text-muted-foreground" />
        )}
        <span className="truncate text-[11px] font-medium text-foreground/85">
          {selectedAgent
            ? selectedAgent.name
            : selectedRuntime
              ? selectedRuntime.name
              : selectedRuntimeLabel}
        </span>
        {selectedAgent?.defaultRuntime ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-background/85 px-1 py-0.5 text-[9.5px] text-muted-foreground ring-1 ring-border/70">
            <RuntimeIcon
              ariaHidden
              className="size-2.5 shrink-0"
              type={selectedAgent.defaultRuntime}
            />
            <span>{getRuntimeDisplayMeta(selectedAgent.defaultRuntime).label}</span>
          </span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {data.loopEnabled ? (
          <span className="inline-flex items-center gap-0.5 rounded bg-background/90 px-1.5 py-0.5 text-[9.5px] font-medium tabular-nums text-muted-foreground ring-1 ring-border/70">
            <Repeat className="size-2.5" />×{data.maxLoopCount ?? 3}
          </span>
        ) : null}
        {data.failurePolicy === "best_effort" ? (
          <span className="rounded bg-background/90 px-1.5 py-0.5 text-[9.5px] font-medium text-muted-foreground ring-1 ring-border/70">
            跳过失败
          </span>
        ) : data.gateCriteria?.trim() ? (
          <span
            className="inline-flex items-center gap-0.5 rounded bg-violet-500/10 px-1.5 py-0.5 text-[9.5px] font-medium text-violet-700 dark:text-violet-300"
            title={data.gateCriteria}
          >
            <ShieldCheck className="size-2.5" />
            门禁
          </span>
        ) : null}
      </span>
    </div>
  );

  return (
    <div
      className={cn("group relative w-fit overflow-visible", canInspect && "cursor-pointer")}
      onClick={handleCardClick}
    >
      <NodeCard
        leftHandle
        rightHandle
        actions={nodeCardActions}
        bodyClassName="space-y-2"
        compact={nodeCardMode === "compact"}
        description={operation?.description}
        detail={selectedRuntimeLabel}
        dimmed={dimmed}
        headerRight={
          showHeaderStatus ? (
            <div
              className={cn(
                "flex min-w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-0.5 ring-1",
                effectiveStatus === "done" && "bg-emerald-500/10 ring-emerald-500/20",
                effectiveStatus === "failed" && "bg-red-500/10 ring-red-500/20",
                (effectiveStatus === "running" || effectiveStatus === "retrying") &&
                  "bg-blue-500/10 ring-blue-500/20",
                (effectiveStatus === "waitingForUser" || effectiveStatus === "cancelled") &&
                  "bg-amber-500/10 ring-amber-500/20",
                effectiveStatus === "skipped" && "bg-surface-2 ring-border",
              )}
            >
              <StatusIcon className={cn("h-3 w-3 shrink-0", color)} />
              <span className={cn("text-[10px] font-medium", color)}>{statusLabel}</span>
            </div>
          ) : undefined
        }
        icon={Zap}
        label={data.label || data.operationName}
        leftActivePortCount={leftActivePortCount}
        leftActivePortMask={leftActivePortMask}
        leftConnectedPortCount={leftConnectedPortCount}
        leftConnectedPortMask={semanticConnectedMask(semanticEdges, id, inputPortIds, "input")}
        leftHandleCount={leftPortCount}
        leftPortIds={inputPortIds}
        rightActivePortCount={rightActivePortCount}
        rightActivePortMask={rightActivePortMask}
        rightConnectedPortCount={rightConnectedPortCount}
        rightConnectedPortMask={semanticConnectedMask(semanticEdges, id, outputPortIds, "output")}
        rightHandleCount={rightPortCount}
        rightPortIds={outputPortIds}
        runStatus={nodeRunStatus}
        selected={selected}
        summary={summary}
        theme="violet"
        variant="operation"
        onLabelChange={handleLabelChange}
      >
        {data.config && Object.keys(data.config).length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("nodes.operation.config")}
            </p>
            <div className="rounded bg-surface-2 px-2 py-1.5 ring-1 ring-border">
              <pre className="overflow-hidden text-ellipsis text-[9px] text-muted-foreground">
                {JSON.stringify(data.config, null, 2).slice(0, 100)}
                {JSON.stringify(data.config).length > 100 ? "..." : ""}
              </pre>
            </div>
          </div>
        )}

        {operation?.acceptedObjectTypes && (
          <div className="space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("nodes.operation.acceptedObjectTypes")}
            </p>
            <div className="flex flex-wrap gap-1">
              {operation.acceptedObjectTypes.map((type) => (
                <span
                  key={type}
                  className="rounded bg-surface-2 px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground ring-1 ring-border"
                >
                  {objectTypeLabels[type] ?? type}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="nodrag nopan space-y-1.5" {...canvasInteractionHandlers}>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <Brain className="mr-1 inline-block h-3 w-3" />
            {t("executionUi.runtime")}
          </p>
          <Select
            open={agentOpen}
            value={selectedExecutorValue}
            onOpenChange={handleAgentDropdownChange}
            onValueChange={handleAgentValueChange}
          >
            <SelectTrigger
              aria-label={t("executionUi.runtime")}
              className="nodrag nopan h-8 w-full min-w-0 px-2.5 text-xs"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {selectedAgent ? (
                  <Bot className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                ) : selectedRuntime ? (
                  <RuntimeIcon
                    ariaHidden
                    className="size-3.5 shrink-0"
                    type={selectedRuntime.runtime}
                  />
                ) : null}
                <span className="truncate">{selectedRuntimeLabel}</span>
              </span>
            </SelectTrigger>
            <SelectContent
              align="start"
              alignItemWithTrigger={false}
              className="nodrag nopan min-w-52"
              sideOffset={6}
            >
              {agents.length > 0 || hasMissingAgent ? (
                <>
                  <SelectGroup>
                    <SelectLabel>智能体</SelectLabel>
                    {hasMissingAgent && data.agentId ? (
                      <SelectItem disabled value={`agent:${data.agentId}`}>
                        {data.agentId}（智能体未找到）
                      </SelectItem>
                    ) : null}
                    {agents.map((agent) => (
                      <SelectItem key={agent.id} value={`agent:${agent.id}`}>
                        <span className="flex min-w-0 items-center gap-1.5">
                          <Bot className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                          <span className="truncate">{agent.name}</span>
                          {agent.defaultRuntime ? (
                            <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
                              <RuntimeIcon
                                ariaHidden
                                className="size-3 shrink-0"
                                type={agent.defaultRuntime}
                              />
                              <span>{getRuntimeDisplayMeta(agent.defaultRuntime).label}</span>
                            </span>
                          ) : null}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectGroup>
                  <SelectSeparator />
                </>
              ) : null}
              <SelectGroup>
                <SelectLabel>原版运行时</SelectLabel>
                {hasLegacyRuntime && (
                  <SelectItem disabled value="__legacy__">
                    {t("executionUi.selectARuntimeToReplaceTheLegacy")}
                  </SelectItem>
                )}
                {!data.agentId && !hasLegacyRuntime && selectedRuntimeId && !selectedRuntime && (
                  <SelectItem disabled value={`runtime:${selectedRuntimeId}`}>
                    {selectedRuntimeId}
                    {t("executionUi.notFound")}
                  </SelectItem>
                )}
                {runtimes.map((runtime) => (
                  <SelectItem key={runtime.id} value={`runtime:${runtime.id}`}>
                    <span className="flex items-center gap-1.5">
                      <RuntimeIcon
                        ariaHidden
                        className="size-3.5 shrink-0"
                        type={runtime.runtime}
                      />
                      <span>{runtime.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        {hasLlmContent && (
          <div className="flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-[10px] text-muted-foreground">
            <Brain className="h-3 w-3 shrink-0" />
            <span>{t("nodes.operation.inspectLlmOutput")}</span>
          </div>
        )}

        {activeRunId && (
          <AgentActivitySurface
            className="font-sans"
            platform={platform}
            runId={activeRunId}
            variant="inline"
          />
        )}

        <div className="nodrag nopan space-y-1.5" {...canvasInteractionHandlers}>
          <Button
            unstyled
            className={cn(
              "nodrag nopan flex h-8 w-full items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors",
              data.loopEnabled
                ? "border-border bg-surface-2 text-foreground ring-1 ring-ring"
                : "border-border bg-surface-2 text-muted-foreground hover:bg-muted",
            )}
            type="button"
            onClick={handleLoopButtonClick}
          >
            <Repeat className="h-3 w-3 shrink-0" />
            {data.loopEnabled ? t("nodes.operation.loopEnabled") : t("nodes.operation.enableLoop")}
          </Button>

          {data.loopEnabled && (
            <div className="space-y-2 rounded-md border border-border bg-surface-2 p-2.5">
              <div className="flex items-center gap-2">
                <span className="whitespace-nowrap text-[11px] font-medium text-muted-foreground">
                  {t("nodes.operation.maxLoopCount")}
                </span>
                <Input
                  unstyled
                  aria-label={t("nodes.operation.maxLoopCountAria")}
                  className="nodrag nopan h-7 w-16 rounded border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  max={20}
                  min={1}
                  name={`${id}-maxLoopCount`}
                  type="number"
                  value={data.maxLoopCount ?? 3}
                  onChange={(e) =>
                    handleOperationMaxLoopChange(id, Number.parseInt(e.target.value, 10))
                  }
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {t("nodes.operation.acceptanceCondition")}
                </span>
                <Textarea
                  unstyled
                  aria-label={t("nodes.operation.loopConditionAria")}
                  className="nodrag nopan min-h-16 w-full rounded border border-border bg-background px-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                  name={`${id}-loopCondition`}
                  placeholder={t("nodes.operation.loopConditionPlaceholder")}
                  rows={2}
                  value={data.loopConditionPrompt ?? ""}
                  onChange={(e) => handleOperationConditionChange(id, e.target.value)}
                />
              </div>
            </div>
          )}
        </div>
      </NodeCard>
    </div>
  );
};
