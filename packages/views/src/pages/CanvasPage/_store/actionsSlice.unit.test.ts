import { describe, expect, it, vi } from "vitest";
import type { FinalConnectionState } from "@xyflow/system";
import type { Operation } from "@repo/schemas";
import { decorateEdgesWithPortHandles } from "../NodeCard/nodePorts";
import { createCanvasPageStore } from "./canvasPageStore";
import type { PipelineNode } from "./canvasSlice";

const canvasDataProviderMocks = vi.hoisted(() => ({
  update: vi.fn(async () => ({ data: { id: "pipeline-1" } })),
  custom: vi.fn(async () => ({ data: { jobId: "job-1" } })),
}));

vi.mock("../../../lib/canvasDataProvider", () => ({
  getCanvasDataProvider: () => canvasDataProviderMocks,
}));

const makeNode = (id: string, type: PipelineNode["type"]): PipelineNode =>
  ({
    id,
    type,
    position: { x: 0, y: 0 },
    data: { label: id, nodeType: type },
  }) as PipelineNode;

const makeFileNode = (id: string): PipelineNode =>
  ({
    id,
    type: "file",
    position: { x: 0, y: 0 },
    data: {
      label: "main.ts",
      nodeType: "file",
      filePath: "src/main.ts",
      language: "typescript",
      description: "entry file",
    },
  }) as PipelineNode;

const makeFolderNode = (id: string): PipelineNode =>
  ({
    id,
    type: "folder",
    position: { x: 0, y: 0 },
    data: {
      label: "src",
      nodeType: "folder",
      folderPath: "apps/app/src",
      description: "source folder",
      excludedPaths: [],
    },
  }) as PipelineNode;

const makeOutputLocalPathNode = (id: string): PipelineNode =>
  ({
    id,
    type: "output-local-path",
    position: { x: 0, y: 0 },
    data: {
      label: "report",
      nodeType: "output-local-path",
      localPath: "/tmp/output",
      outputFileName: "report.md",
      outputMode: "overwrite",
      description: "write report locally",
    },
  }) as PipelineNode;

describe("canvas connection actions", () => {
  it("keeps one undoable move and preserves a runtime discovered after the drag", () => {
    const node = makeNode("movable", "operation");
    const store = createCanvasPageStore([node], [], null, "");

    store.getState().handleFlowNodeDragStart({} as React.MouseEvent, node, [node]);
    store.getState().handleNodesChange([
      {
        id: node.id,
        type: "position",
        position: { x: 240, y: 96 },
        dragging: true,
      },
    ]);
    const movedNode = store.getState().nodes[0]!;
    store.getState().handleFlowNodeDragStop({} as React.MouseEvent, movedNode, [movedNode]);

    store.getState().initializeOperationRuntime(node.id, "local-runtime");
    const runtime = { executionOverrides: { runtimeConfigId: "local-runtime" } };
    expect(store.getState().nodes[0]?.data).toMatchObject(runtime);
    expect(store.getState().nodes[0]?.position).toEqual({ x: 240, y: 96 });
    expect(store.getState()._history).toHaveLength(1);
    expect(store.getState()._history[0]?.command.type).toBe("MOVE_NODE");

    store.getState().handleUndo();
    expect(store.getState().nodes[0]?.position).toEqual({ x: 0, y: 0 });

    expect(store.getState().nodes[0]?.data).toMatchObject(runtime);
    store.getState().handleRedo();
    expect(store.getState().nodes[0]?.data).toMatchObject(runtime);
    expect(store.getState().nodes[0]?.position).toEqual({ x: 240, y: 96 });
  });

  it("keeps the dragged source handle when creating a connected node", () => {
    const source = makeNode("source", "operation");
    const target = makeNode("target", "output-local-path");
    const store = createCanvasPageStore([source], [], null, "");

    store.getState().handleConnectStart({
      nodeId: source.id,
      handleId: "output:result",
      handleType: "source",
    });

    store.getState().addNodeAndAutoConnect(target);

    expect(store.getState().edges).toEqual([
      expect.objectContaining({
        source: source.id,
        sourceHandle: "output:result",
        target: target.id,
      }),
    ]);
    expect(store.getState().edges[0]?.targetHandle ?? null).toBeNull();
    expect(store.getState().connectStart).toBeNull();
  });

  it("can undo and redo a created connection", () => {
    const source = makeNode("source", "file");
    const target = makeNode("target", "operation");
    const store = createCanvasPageStore([source, target], [], null, "");

    store.getState().handleConnect({
      source: source.id,
      sourceHandle: null,
      target: target.id,
      targetHandle: null,
    });

    expect(store.getState().edges).toHaveLength(1);
    expect(() => store.getState().handleUndo()).not.toThrow();
    expect(store.getState().edges).toEqual([]);
    expect(() => store.getState().handleRedo()).not.toThrow();
    expect(store.getState().edges).toEqual([
      expect.objectContaining({
        source: source.id,
        target: target.id,
      }),
    ]);
  });

  it("keeps the dragged target handle when creating a connected upstream node", () => {
    const source = makeNode("source", "folder");
    const target = makeNode("target", "operation");
    const store = createCanvasPageStore([target], [], null, "");

    store.getState().handleConnectStart({
      nodeId: target.id,
      handleId: "left-port-1",
      handleType: "target",
    });

    store.getState().addNodeAndAutoConnect(source);

    expect(store.getState().edges).toEqual([
      expect.objectContaining({
        source: source.id,
        target: target.id,
        targetHandle: "left-port-1",
      }),
    ]);
    expect(store.getState().edges[0]?.sourceHandle ?? null).toBeNull();
    expect(store.getState().connectStart).toBeNull();
  });

  it("falls back to the original connect start handle when connect end omits handle id", () => {
    const source = makeNode("source", "operation");
    const store = createCanvasPageStore([source], [], null, "");

    store.getState().handleConnectStart({
      nodeId: source.id,
      handleId: "right-port-2",
      handleType: "source",
    });

    store.getState().handleFlowConnectEnd(
      { clientX: 100, clientY: 200 } as MouseEvent,
      {
        isValid: null,
        fromNode: { id: source.id },
        fromHandle: { id: null, type: "source" },
      } as FinalConnectionState,
    );

    expect(store.getState().connectStart).toEqual({
      nodeId: source.id,
      handleId: "right-port-2",
      handleType: "source",
    });
    expect(store.getState().connectionMenu).toEqual({
      screenX: 100,
      screenY: 200,
      flowX: 100,
      flowY: 200,
    });
  });

  it("clears connect start instead of opening the connection menu without a handle type", () => {
    const source = makeNode("source", "operation");
    const store = createCanvasPageStore([source], [], null, "");

    store.getState().handleConnectStart({
      nodeId: source.id,
      handleId: "right-port-0",
      handleType: null,
    });

    store.getState().handleFlowConnectEnd(
      { clientX: 100, clientY: 200 } as MouseEvent,
      {
        isValid: null,
        fromNode: { id: source.id },
        fromHandle: { id: "right-port-0", type: null },
      } as unknown as FinalConnectionState,
    );

    expect(store.getState().connectStart).toBeNull();
    expect(store.getState().connectionMenu).toBeNull();
  });

  it("auto-connects a dragged folder port to an operation input handle and preserves it", () => {
    const folder = makeFolderNode("folder-1");
    const store = createCanvasPageStore([folder], [], null, "");
    const operation: Operation = {
      id: "op-general",
      name: "AI Process",
      description: "General operation",
      acceptedObjectTypes: ["folder", "file", "prompt"],
      config: { inputs: [], outputs: [] },
    };

    store.getState().handleConnectStart({
      nodeId: folder.id,
      handleId: "right-port-0",
      handleType: "source",
    });
    store.getState().openConnectionMenu({
      screenX: 300,
      screenY: 200,
      flowX: 300,
      flowY: 200,
    });
    store.getState().connectOperationNode(operation);

    const { nodes, edges } = store.getState();
    expect(nodes).toHaveLength(2);
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({
      source: folder.id,
      sourceHandle: "right-port-0",
      target: nodes[1]?.id,
      targetHandle: "input:input",
    });

    const decorated = decorateEdgesWithPortHandles(nodes, edges);
    expect(decorated[0]).toMatchObject({
      sourceHandle: "right-port-0",
      targetHandle: "input:input",
    });
  });

  it("auto-connects a dragged prompt port to an operation with an explicit semantic handoff", () => {
    const prompt = makeNode("prompt-1", "prompt");
    const store = createCanvasPageStore([prompt], [], null, "");
    const operation: Operation = {
      id: "op-custom",
      name: "Custom Op",
      description: "Operation with named input port",
      acceptedObjectTypes: ["prompt"],
      config: {
        inputs: [{ id: "brief", name: "Brief", kind: "prompt", required: true }],
        outputs: [{ id: "result", name: "Result", contentType: "text", templateIds: [] }],
      },
    };

    store.getState().handleConnectStart({
      nodeId: prompt.id,
      handleId: "output:output",
      handleType: "source",
    });
    store.getState().openConnectionMenu({
      screenX: 300,
      screenY: 200,
      flowX: 300,
      flowY: 200,
    });
    store.getState().connectOperationNode(operation);

    const { nodes, edges } = store.getState();
    expect(edges).toHaveLength(1);
    expect(edges[0]).toMatchObject({
      source: prompt.id,
      sourceHandle: "output:output",
      target: nodes[1]?.id,
      targetHandle: "input:brief",
      data: {
        handoff: { kind: "handoff", sourcePortId: "output", targetPortId: "brief" },
      },
    });
  });
});

// v2 submission and cancellation coverage lives in executionSlice.unit.test.ts.

describe("semantic node field actions", () => {
  it("updates file, folder, and local output fields from plain values", () => {
    const fileNode = makeFileNode("file-1");
    const folderNode = makeFolderNode("folder-1");
    const outputNode = makeOutputLocalPathNode("output-1");
    const store = createCanvasPageStore([fileNode, folderNode, outputNode], [], null, "");
    const state = store.getState();

    expect(() =>
      state.handleFilePathInputChange(fileNode.id, "src/next.tsx" as never),
    ).not.toThrow();
    expect(() =>
      state.handleFolderPathInputChange(folderNode.id, "apps/app/components" as never),
    ).not.toThrow();
    expect(() =>
      state.handleOutputLocalPathInputChange(outputNode.id, "/workspace/reports" as never),
    ).not.toThrow();
    expect(() =>
      state.handleOutputLocalPathFileNameInputChange(outputNode.id, "summary.md" as never),
    ).not.toThrow();
    expect(() =>
      state.handleOutputLocalPathModeChange(outputNode.id, "auto_rename" as never),
    ).not.toThrow();
    expect(() =>
      state.handleOutputLocalPathDescriptionInputChange(
        outputNode.id,
        "store action takes plain values" as never,
      ),
    ).not.toThrow();

    const nextState = store.getState();
    const updatedFileNode = nextState.nodes.find((node) => node.id === fileNode.id);
    const updatedFolderNode = nextState.nodes.find((node) => node.id === folderNode.id);
    const updatedOutputNode = nextState.nodes.find((node) => node.id === outputNode.id);

    expect(updatedFileNode?.data).toEqual(expect.objectContaining({ filePath: "src/next.tsx" }));
    expect(updatedFolderNode?.data).toEqual(
      expect.objectContaining({ folderPath: "apps/app/components" }),
    );
    expect(updatedOutputNode?.data).toEqual(
      expect.objectContaining({
        localPath: "/workspace/reports",
        outputFileName: "summary.md",
        outputMode: "auto_rename",
        description: "store action takes plain values",
      }),
    );
  });
});
