import { Flag } from "lucide-react";
import type { EndNodeData } from "@repo/schemas";
import { useStore } from "zustand";
import { useShallow } from "zustand/shallow";
import { selectNodePortCounts, selectNodeRunState, useCanvasPageStore } from "../_store";
import { NodeCard, useNodeCardActions } from "../NodeCard";

export interface EndNodeProps {
  id: string;
  data: EndNodeData;
  selected?: boolean;
}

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

  const handleLabelChange = (label: string) => updateNodeData(id, { label });

  return (
    <div className="group relative w-fit overflow-visible">
      <NodeCard
        leftHandle
        actions={nodeCardActions}
        bodyClassName="space-y-1.5"
        compact={nodeCardMode === "compact"}
        description="流程结束"
        detail="终止当前流程"
        dimmed={dimmed}
        icon={Flag}
        label={data.label}
        leftActivePortCount={leftActivePortCount}
        leftActivePortMask={leftActivePortMask}
        leftConnectedPortCount={leftConnectedPortCount}
        leftConnectedPortMask={leftConnectedPortMask}
        leftHandleCount={leftPortCount}
        leftPortIds={["input"]}
        runStatus={runStatus}
        selected={selected}
        theme="indigo"
        variant="terminal"
        onLabelChange={handleLabelChange}
      >
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          {data.description?.trim() || "标记当前分支或整条流水线结束，不执行额外输出。"}
        </p>
      </NodeCard>
    </div>
  );
};
