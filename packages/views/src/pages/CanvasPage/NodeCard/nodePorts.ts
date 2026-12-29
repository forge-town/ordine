import type { PipelineEdge, PipelineNode } from "../_store/canvasSlice";

export type NodePortSide = "left" | "right";

export interface PendingNodePortConnection {
  nodeId: string;
  handleId?: string | null;
  handleType?: "source" | "target" | null;
}

export interface NodePortVisualCounts {
  leftPortCount: number;
  rightPortCount: number;
  leftConnectedPortCount: number;
  rightConnectedPortCount: number;
  leftActivePortCount: number;
  rightActivePortCount: number;
  leftConnectedPortMask: number;
  rightConnectedPortMask: number;
  leftActivePortMask: number;
  rightActivePortMask: number;
}

const MAX_PORT_SPREAD = 42;
const MIN_PORT_SPREAD = 28;
const PORT_SPREAD_STEP = 8;
const EXTENDED_PORT_GAP = 28;
const EXTENDED_PORT_THRESHOLD = 4;

export const makeNodePortId = (side: NodePortSide, index: number) => `${side}-port-${index}`;

const getPendingPortSide = (
  pendingConnection: PendingNodePortConnection | null | undefined,
  nodeId: string,
): NodePortSide | null => {
  if (!pendingConnection || pendingConnection.nodeId !== nodeId) {
    return null;
  }

  if (pendingConnection.handleType === "source") {
    return "right";
  }

  return pendingConnection.handleType === "target" ? "left" : null;
};

const clampPortSpread = (spread: number, maxSpread?: number): number => {
  if (!Number.isFinite(maxSpread) || maxSpread === undefined || maxSpread < 0) {
    return spread;
  }

  return Math.min(spread, maxSpread);
};

export const getNodePortOffsets = (count: number, maxSpread?: number): number[] => {
  const safeCount = Math.max(1, count);

  if (safeCount === 1) {
    return [0];
  }

  const spread =
    safeCount > EXTENDED_PORT_THRESHOLD
      ? ((safeCount - 1) * EXTENDED_PORT_GAP) / 2
      : Math.min(MAX_PORT_SPREAD, MIN_PORT_SPREAD + (safeCount - 2) * PORT_SPREAD_STEP);
  const clampedSpread = clampPortSpread(spread, maxSpread);

  return Array.from({ length: safeCount }, (_item, index) =>
    Math.round(-clampedSpread + (clampedSpread * 2 * index) / (safeCount - 1)),
  );
};

export const getNodePortCount = (
  _edges: PipelineEdge[],
  _nodeId: string,
  _side: NodePortSide,
  _pendingConnection?: PendingNodePortConnection | null,
): number => 1;

export const getNodePortCounts = (
  _edges: PipelineEdge[],
  _nodeId: string,
  _pendingConnection?: PendingNodePortConnection | null,
) => ({
  leftPortCount: 1,
  rightPortCount: 1,
});

export const decorateEdgesWithPortHandles = (
  _nodes: PipelineNode[],
  edges: PipelineEdge[],
  _pendingConnection?: PendingNodePortConnection | null,
): PipelineEdge[] =>
  edges.map((edge) => {
    if (edge.data?.handoff) {
      return {
        ...edge,
        sourceHandle: `output:${edge.data.handoff.sourcePortId}`,
        targetHandle: `input:${edge.data.handoff.targetPortId}`,
      };
    }

    const sourceHandle = edge.sourceHandle?.startsWith("output:")
      ? edge.sourceHandle
      : makeNodePortId("right", 0);
    const targetHandle = edge.targetHandle?.startsWith("input:")
      ? edge.targetHandle
      : makeNodePortId("left", 0);

    if (edge.sourceHandle === sourceHandle && edge.targetHandle === targetHandle) {
      return edge;
    }

    return {
      ...edge,
      sourceHandle,
      targetHandle,
    };
  });

export const getNodePortVisualCounts = (
  nodes: PipelineNode[],
  edges: PipelineEdge[],
  nodeId: string,
  pendingConnection?: PendingNodePortConnection | null,
  decoratedEdgesOverride?: PipelineEdge[],
): NodePortVisualCounts => {
  const decoratedEdges =
    decoratedEdgesOverride ?? decorateEdgesWithPortHandles(nodes, edges, pendingConnection);
  const pendingSide = getPendingPortSide(pendingConnection, nodeId);
  const { leftConnectedPortCount, rightConnectedPortCount } = decoratedEdges.reduce(
    (acc, edge) => ({
      leftConnectedPortCount: acc.leftConnectedPortCount + (edge.target === nodeId ? 1 : 0),
      rightConnectedPortCount: acc.rightConnectedPortCount + (edge.source === nodeId ? 1 : 0),
    }),
    { leftConnectedPortCount: 0, rightConnectedPortCount: 0 },
  );

  return {
    leftPortCount: 1,
    rightPortCount: 1,
    leftConnectedPortCount,
    rightConnectedPortCount,
    leftActivePortCount: pendingSide === "left" ? 1 : 0,
    rightActivePortCount: pendingSide === "right" ? 1 : 0,
    leftConnectedPortMask: leftConnectedPortCount > 0 ? 1 : 0,
    rightConnectedPortMask: rightConnectedPortCount > 0 ? 1 : 0,
    leftActivePortMask: pendingSide === "left" ? 1 : 0,
    rightActivePortMask: pendingSide === "right" ? 1 : 0,
  };
};
