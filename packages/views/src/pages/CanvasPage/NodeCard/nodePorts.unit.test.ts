import { describe, expect, it } from "vitest";
import type { PipelineEdge, PipelineNode } from "../_store/canvasSlice";
import {
  decorateEdgesWithPortHandles,
  getNodePortCount,
  getNodePortCounts,
  getNodePortOffsets,
  getNodePortVisualCounts,
  makeNodePortId,
} from "./nodePorts";

const makeNode = (id: string, y: number): PipelineNode =>
  ({
    id,
    type: "folder",
    position: { x: 0, y },
    measured: { width: 236, height: 120 },
    data: { label: id },
  }) as PipelineNode;

const makeEdge = (id: string, source: string, target: string): PipelineEdge =>
  ({
    id,
    source,
    target,
    type: "default",
    animated: true,
    data: {},
  }) as PipelineEdge;

describe("node port helpers", () => {
  it("keeps a single center port slot per side regardless of connection count", () => {
    const edges = [
      makeEdge("edge-1", "source", "target-1"),
      makeEdge("edge-2", "source", "target-2"),
    ];

    expect(getNodePortCount([], "node-a", "right")).toBe(1);
    expect(getNodePortCount(edges, "source", "right")).toBe(1);
    expect(
      getNodePortCount(edges, "source", "right", {
        nodeId: "source",
        handleId: "right-port-0",
        handleType: "source",
      }),
    ).toBe(1);
    expect(getNodePortCounts(edges, "source")).toEqual({ leftPortCount: 1, rightPortCount: 1 });
    expect(getNodePortOffsets(1)).toEqual([0]);
  });

  it("tracks connected and active states on the single shared port", () => {
    const edges = [
      makeEdge("edge-in", "upstream", "node"),
      makeEdge("edge-out-1", "node", "downstream-1"),
      makeEdge("edge-out-2", "node", "downstream-2"),
    ];

    expect(
      getNodePortVisualCounts(
        [
          makeNode("upstream", 0),
          makeNode("node", 120),
          makeNode("downstream-1", 240),
          makeNode("downstream-2", 360),
        ],
        edges,
        "node",
        {
          nodeId: "node",
          handleId: "right-port-0",
          handleType: "source",
        },
      ),
    ).toEqual({
      leftActivePortCount: 0,
      leftActivePortMask: 0,
      leftConnectedPortCount: 1,
      leftConnectedPortMask: 1,
      leftPortCount: 1,
      rightActivePortCount: 1,
      rightActivePortMask: 1,
      rightConnectedPortCount: 2,
      rightConnectedPortMask: 1,
      rightPortCount: 1,
    });
  });

  it("creates predictable multi-port offsets for semantic multi-port nodes", () => {
    expect(getNodePortOffsets(2)).toEqual([-28, 28]);
    expect(getNodePortOffsets(3)).toEqual([-36, 0, 36]);
    expect(getNodePortOffsets(4)).toEqual([-42, -14, 14, 42]);
    expect(getNodePortOffsets(5)).toEqual([-56, -28, 0, 28, 56]);
    expect(getNodePortOffsets(6, 60)).toEqual([-60, -36, -12, 12, 36, 60]);
    expect(makeNodePortId("left", 2)).toBe("left-port-2");
  });

  it("routes multiple geometric edges through the single center port on each side", () => {
    const nodes = [makeNode("source", 100), makeNode("low", 240), makeNode("high", 0)];
    const edges = [makeEdge("edge-low", "source", "low"), makeEdge("edge-high", "source", "high")];

    expect(decorateEdgesWithPortHandles(nodes, edges)).toEqual([
      expect.objectContaining({
        id: "edge-low",
        sourceHandle: "right-port-0",
        targetHandle: "left-port-0",
      }),
      expect.objectContaining({
        id: "edge-high",
        sourceHandle: "right-port-0",
        targetHandle: "left-port-0",
      }),
    ]);
  });

  it("preserves semantic input and output handles when routing edges", () => {
    const nodes = [makeNode("folder", 0), makeNode("op", 120)];
    const edge: PipelineEdge = {
      ...makeEdge("edge-folder-op", "folder", "op"),
      sourceHandle: "right-port-0",
      targetHandle: "input:input",
    };

    const decorated = decorateEdgesWithPortHandles(nodes, [edge]);
    expect(decorated[0]).toBe(edge);
    expect(decorated[0]).toMatchObject({
      sourceHandle: "right-port-0",
      targetHandle: "input:input",
    });
  });
});
