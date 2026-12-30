import { Flag, Send } from "lucide-react";
import type { EndNodeData } from "@repo/schemas";
import { Badge } from "@repo/ui/badge";
import { useStore } from "zustand";
import { useShallow } from "zustand/shallow";
import { selectNodePortCounts, selectNodeRunState, useCanvasPageStore } from "../_store";
import { formatShortUrl, NodeCard, useNodeCardActions } from "../NodeCard";

export interface EndNodeProps {
  id: string;
  data: EndNodeData;
  selected?: boolean;
}

const DELIVERY_LABELS: Record<EndNodeData["deliveryMode"], string> = {
  return: "返回结果",
  http: "HTTP 推送",
  both: "返回 + HTTP 推送",
};

export const EndNode = ({ id, data, selected }: EndNodeProps) => {
  const store = useCanvasPageStore();
  const nodeCardActions = useNodeCardActions(id);
  const {
    runStatus,
    dimmed,
    nodeCardMode,
    updateNodeData,
    leftActivePortCount,
    leftActivePortMask,
    leftConnectedPortCount,
    leftConnectedPortMask,
    leftPortCount,
  } = useStore(
    store,
    useShallow((s) => ({
      ...selectNodeRunState(id)(s),
      nodeCardMode: s.nodeCardMode,
      updateNodeData: s.updateNodeData,
      ...selectNodePortCounts(id)(s),
    })),
  );

  const deliveryMode = data.deliveryMode ?? "return";
  const isHttp = deliveryMode === "http" || deliveryMode === "both";
  const EndIcon = isHttp ? Send : Flag;
  const httpMethod = data.httpMethod ?? "POST";
  const shortUrl = formatShortUrl(data.httpUrl) || "未配置目标 URL";
  const detailText = isHttp ? `${httpMethod} ${shortUrl}` : "返回最终输出";

  const summary = isHttp ? (
    <div
      className="flex items-center gap-1.5 rounded-lg bg-surface-2/75 px-2 py-1"
      title={data.httpUrl || undefined}
    >
      <span className="shrink-0 rounded bg-indigo-500/12 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold leading-none text-indigo-700 dark:text-indigo-400">
        {httpMethod}
      </span>
      <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground">
        {shortUrl}
      </span>
    </div>
  ) : undefined;

  const handleLabelChange = (label: string) => updateNodeData(id, { label });

  return (
    <div className="group relative w-fit overflow-visible">
      <NodeCard
        leftHandle
        actions={nodeCardActions}
        bodyClassName="space-y-2"
        compact={nodeCardMode === "compact"}
        description={DELIVERY_LABELS[deliveryMode]}
        detail={detailText}
        dimmed={dimmed}
        icon={EndIcon}
        label={data.label}
        leftActivePortCount={leftActivePortCount}
        leftActivePortMask={leftActivePortMask}
        leftConnectedPortCount={leftConnectedPortCount}
        leftConnectedPortMask={leftConnectedPortMask}
        leftHandleCount={leftPortCount}
        leftPortIds={["input"]}
        runStatus={runStatus}
        selected={selected}
        summary={summary}
        theme="indigo"
        variant="terminal"
        onLabelChange={handleLabelChange}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge className="text-[10px]" variant="secondary">
            {DELIVERY_LABELS[deliveryMode]}
          </Badge>
          {isHttp ? (
            <Badge className="font-mono text-[10px]" variant="outline">
              {httpMethod}
            </Badge>
          ) : null}
        </div>
        {isHttp ? (
          <div className="truncate rounded-md bg-surface-2 px-2 py-1 font-mono text-[10px] text-muted-foreground ring-1 ring-border">
            {shortUrl}
          </div>
        ) : null}
      </NodeCard>
    </div>
  );
};
