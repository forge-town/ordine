import { Clock, Play, Webhook } from "lucide-react";
import type { StartNodeData } from "@repo/schemas";
import { Badge } from "@repo/ui/badge";
import { useStore } from "zustand";
import { useShallow } from "zustand/shallow";
import { selectNodePortCounts, selectNodeRunState, useCanvasPageStore } from "../_store";
import { NodeCard, useNodeCardActions } from "../NodeCard";

export interface StartNodeProps {
  id: string;
  data: StartNodeData;
  selected?: boolean;
}

const TRIGGER_LABELS: Record<StartNodeData["triggerType"], string> = {
  manual: "手动触发",
  http: "HTTP Webhook",
  schedule: "定时触发",
};

export const StartNode = ({ id, data, selected }: StartNodeProps) => {
  const store = useCanvasPageStore();
  const nodeCardActions = useNodeCardActions(id);
  const {
    pipelineId,
    runStatus,
    dimmed,
    nodeCardMode,
    updateNodeData,
    rightActivePortCount,
    rightActivePortMask,
    rightConnectedPortCount,
    rightConnectedPortMask,
    rightPortCount,
  } = useStore(
    store,
    useShallow((s) => ({
      pipelineId: s.pipelineId,
      ...selectNodeRunState(id)(s),
      nodeCardMode: s.nodeCardMode,
      updateNodeData: s.updateNodeData,
      ...selectNodePortCounts(id)(s),
    })),
  );

  const triggerType = data.triggerType ?? "manual";
  const TriggerIcon = triggerType === "http" ? Webhook : triggerType === "schedule" ? Clock : Play;
  const httpMethod = data.httpMethod ?? "POST";
  const endpointPath = `/api/triggers/${pipelineId ?? "pipeline"}`;
  const detailText =
    triggerType === "http"
      ? `${httpMethod} ${endpointPath}`
      : triggerType === "schedule"
        ? data.cronExpression?.trim() || "未配置 Cron"
        : "手动启动";

  const summary =
    triggerType === "http" ? (
      <div
        className="flex items-center gap-1.5 rounded-lg bg-surface-2/75 px-2 py-1"
        title={`${httpMethod} ${endpointPath}`}
      >
        <span className="shrink-0 rounded bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold leading-none text-emerald-700 dark:text-emerald-400">
          {httpMethod}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground">
          {endpointPath}
        </span>
      </div>
    ) : triggerType === "schedule" ? (
      <div className="flex items-center gap-1.5 rounded-lg bg-surface-2/75 px-2 py-1">
        <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground">
          {data.cronExpression?.trim() || "未配置 Cron"}
        </span>
      </div>
    ) : undefined;

  const handleLabelChange = (label: string) => updateNodeData(id, { label });

  return (
    <div className="group relative w-fit overflow-visible">
      <NodeCard
        rightHandle
        actions={nodeCardActions}
        bodyClassName="space-y-2"
        compact={nodeCardMode === "compact"}
        description={TRIGGER_LABELS[triggerType]}
        detail={detailText}
        dimmed={dimmed}
        icon={TriggerIcon}
        label={data.label}
        rightActivePortCount={rightActivePortCount}
        rightActivePortMask={rightActivePortMask}
        rightConnectedPortCount={rightConnectedPortCount}
        rightConnectedPortMask={rightConnectedPortMask}
        rightHandleCount={rightPortCount}
        rightPortIds={["output"]}
        runStatus={runStatus}
        selected={selected}
        summary={summary}
        theme="emerald"
        variant="trigger"
        onLabelChange={handleLabelChange}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className="text-[10px]" variant="secondary">
            {TRIGGER_LABELS[triggerType]}
          </Badge>
          {triggerType === "http" ? (
            <Badge className="font-mono text-[10px]" variant="outline">
              {httpMethod} · {(data.payloadFormat ?? "text").toUpperCase()}
            </Badge>
          ) : null}
        </div>
        {triggerType === "http" ? (
          <div className="truncate rounded-md bg-surface-2 px-2 py-1 font-mono text-[10px] text-muted-foreground ring-1 ring-border">
            {endpointPath}
          </div>
        ) : triggerType === "schedule" && data.cronExpression ? (
          <div className="truncate rounded-md bg-surface-2 px-2 py-1 font-mono text-[10px] text-muted-foreground ring-1 ring-border">
            cron: {data.cronExpression}
          </div>
        ) : null}
      </NodeCard>
    </div>
  );
};
