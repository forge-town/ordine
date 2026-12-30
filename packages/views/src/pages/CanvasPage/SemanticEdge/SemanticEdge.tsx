import { RotateCcw, ShieldCheck } from "lucide-react";
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from "@xyflow/react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { cn } from "@repo/ui/lib/utils";
import type { PipelineEdgeData } from "@repo/schemas";
import { useCanvasPageStore } from "../_store";

type SemanticEdgeState = "idle" | "pending" | "flow" | "done" | "selected";

const edgeStateClass: Record<SemanticEdgeState, string> = {
  idle: "stroke-[1.5px] stroke-muted-foreground/40",
  pending: "stroke-[1.5px] stroke-muted-foreground/35 opacity-60",
  flow: "stroke-[2px] stroke-foreground edge-flow",
  done: "stroke-[2px] stroke-success",
  selected: "stroke-[2px] stroke-foreground",
};

const edgeLabelClass: Record<SemanticEdgeState, string> = {
  idle: "bg-surface/95 text-muted-foreground ring-border/80",
  pending: "bg-surface/95 text-muted-foreground ring-border opacity-70",
  flow: "bg-foreground text-primary-foreground ring-foreground",
  done: "bg-success/10 text-success ring-success/20",
  selected: "bg-foreground text-primary-foreground ring-foreground",
};

const GENERIC_EDGE_LABELS = new Set(["data", "数据", "output", "input"]);

const getSemanticEdgeState = (
  selected: boolean | undefined,
  phase: string,
  sourceStatus?: string,
  targetStatus?: string,
): SemanticEdgeState => {
  if (selected) return "selected";
  if (phase === "proposal") return "pending";
  if (sourceStatus === "done" && targetStatus === "running") return "flow";
  if (sourceStatus === "done" && targetStatus === "done") return "done";

  return "idle";
};

export const SemanticEdge = ({
  data,
  id,
  selected,
  source,
  sourceX,
  sourceY,
  sourcePosition,
  target,
  targetX,
  targetY,
  targetPosition,
}: EdgeProps) => {
  const { t } = useTranslation();
  const store = useCanvasPageStore();
  const edgeData = data as PipelineEdgeData | undefined;
  const selectedEdgeId = useStore(store, (state) => state.selectedEdgeId);
  const pendingProposal = useStore(store, (state) => state.agentPanel.pendingProposal);
  const sourceStatus = useStore(store, (state) => state.nodeRunStatuses[source]);
  const targetStatus = useStore(store, (state) => state.nodeRunStatuses[target]);
  const agentEffect = useStore(store, (state) => state.agentEdgeEffects[id]);
  const [edgePath, labelX, labelY] = getBezierPath({
    sourcePosition,
    sourceX,
    sourceY,
    targetPosition,
    targetX,
    targetY,
  });
  const semanticState = getSemanticEdgeState(
    selected || selectedEdgeId === id,
    pendingProposal ? "proposal" : "applied",
    sourceStatus,
    targetStatus,
  );
  const defaultLabel = t("workspace.canvas.edges.defaultLabel");
  const rawLabel = edgeData?.label?.trim() ?? "";
  const label = rawLabel || defaultLabel;
  const isLoopEdge = Boolean(edgeData?.condition);
  const hasQualityGate = Boolean(edgeData?.qualityGate);
  const hasMeaningfulLabel =
    Boolean(rawLabel) &&
    rawLabel !== defaultLabel &&
    !GENERIC_EDGE_LABELS.has(rawLabel.toLowerCase());
  const showLabel =
    hasMeaningfulLabel ||
    isLoopEdge ||
    hasQualityGate ||
    semanticState === "selected" ||
    semanticState === "flow";
  const BadgeIcon = hasQualityGate ? ShieldCheck : isLoopEdge ? RotateCcw : null;

  return (
    <>
      <BaseEdge
        className={cn(
          edgeStateClass[semanticState],
          isLoopEdge && "stroke-warning [stroke-dasharray:6_4]",
          agentEffect === "enter" && "agent-canvas-edge-enter",
          agentEffect === "exit" && "agent-canvas-edge-exit",
        )}
        id={id}
        path={edgePath}
      />
      {showLabel ? (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute top-0 left-0"
            data-testid="canvas-v2-semantic-edge-label-wrapper"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            <div
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9.5px] font-medium leading-none ring-1 transition-all",
                edgeLabelClass[semanticState],
                isLoopEdge && "bg-warning/10 text-foreground ring-warning/30",
              )}
              data-testid="canvas-v2-semantic-edge-label"
            >
              {BadgeIcon ? <BadgeIcon className="h-2.5 w-2.5 shrink-0" /> : null}
              <span className="max-w-28 truncate font-mono leading-tight">{label}</span>
            </div>
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  );
};
