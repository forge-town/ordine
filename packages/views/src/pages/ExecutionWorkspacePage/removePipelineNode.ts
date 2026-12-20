import type { PipelineDefinition } from "@repo/schemas";

export const removePipelineNode = (
  current: PipelineDefinition,
  nodeId: string,
): PipelineDefinition => ({
  ...current,
  graph: {
    ...current.graph,
    nodes: current.graph.nodes.filter((entry) => entry.id !== nodeId),
    edges: current.graph.edges.filter(
      (edge) =>
        edge.target.nodeId !== nodeId &&
        !(edge.source.kind === "node" && edge.source.nodeId === nodeId),
    ),
    outputs: current.graph.outputs.filter((output) => output.source.nodeId !== nodeId),
  },
  editor: {
    ...current.editor,
    nodePositions: Object.fromEntries(
      Object.entries(current.editor.nodePositions).filter(([id]) => id !== nodeId),
    ),
    groups: current.editor.groups.map((group) => ({
      ...group,
      nodeIds: group.nodeIds.filter((id) => id !== nodeId),
    })),
  },
});
