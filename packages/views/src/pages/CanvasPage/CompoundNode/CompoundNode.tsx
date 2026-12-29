import { Input } from "@repo/ui/input";
import { Group } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@repo/ui/lib/utils";
import { useStore } from "zustand";
import { useCanvasPageStore } from "../_store";
import { NodeCardPorts } from "../NodeCard/NodeCardPorts";
import type { CompoundNodeData } from "@repo/schemas";

export interface CompoundNodeProps {
  id: string;
  data: CompoundNodeData;
  selected?: boolean;
}

const handleMouseDown = (e: React.MouseEvent) => {
  e.stopPropagation();
};

export const CompoundNode = ({ id, data, selected }: CompoundNodeProps) => {
  const { t } = useTranslation();
  const store = useCanvasPageStore();
  const hoveredCompoundId = useStore(store, (s) => s.hoveredCompoundId);
  const updateNodeData = useStore(store, (s) => s.updateNodeData);

  const isHovered = hoveredCompoundId === id;
  const childCount = data.childNodeIds.length;

  const handleLabelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    updateNodeData(id, { label: e.target.value });
  };

  return (
    <div
      className={cn(
        "relative flex size-full min-h-[220px] min-w-[320px] flex-col rounded-2xl border border-dashed border-border-strong/75 bg-surface-2/35 transition-colors duration-150",
        selected && "border-solid border-foreground/45 bg-surface-2/45",
        isHovered && "border-solid border-primary/65 bg-primary/[0.04] ring-2 ring-primary/15",
      )}
      data-testid="canvas-v2-node-shell-root"
    >
      <div className="flex shrink-0 items-center gap-2 px-3 py-2.5">
        <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
          <Group className="size-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <Input
            unstyled
            aria-label={t("canvas.nodeLabel")}
            className="nodrag nopan w-full min-w-0 truncate border-0 bg-transparent p-0 text-xs font-semibold leading-tight text-foreground focus:outline-none"
            value={data.label}
            onChange={handleLabelChange}
            onMouseDown={handleMouseDown}
          />
        </div>
        <span className="shrink-0 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground ring-1 ring-border/70">
          {t("canvas.compoundNode.childCount", { count: childCount })}
        </span>
      </div>

      {childCount === 0 && (
        <div className="pointer-events-none flex flex-1 items-center justify-center px-6 pb-6 text-center text-[11px] text-muted-foreground/65">
          {t("canvas.compoundNode.dropHint", { defaultValue: "Drag nodes into this group" })}
        </div>
      )}

      {childCount > 0 && (
        <NodeCardPorts leftHandle rightHandle leftHandleCount={1} rightHandleCount={1} />
      )}
    </div>
  );
};
