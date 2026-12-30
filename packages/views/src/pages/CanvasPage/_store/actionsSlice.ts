import { activeWorkspaceId } from "../../../hooks/useWorkspace";
import { sortParentBeforeChildren, type PipelineEdge, type PipelineNode } from "./canvasSlice";
import type { CanvasPageStoreSlice } from "./canvasPageStore";
import {
  NodeExecutionOverridesSchema,
  type Operation,
  type BuiltinNodeType,
  type Skill,
  type OutputMode,
} from "@repo/schemas";
import type { PickedProject } from "../GitHubProjectNode/PickProjectDialog";
import type { ConnectedRepoInfo } from "../GitHubProjectNode/GitHubConnectDialog";
import type { LocalFolderInfo } from "../GitHubProjectNode/PickLocalFolderDialog";
import { makeDefaultNodeData } from "../utils/makeDefaultNodeData";
import { makeOperationNodeData } from "../utils/makeOperationNodeData";
import { ResourceName } from "../../../constants";
import { getCanvasDataProvider } from "../../../lib/canvasDataProvider";
import { toastStore } from "../../../store/toastStore";
import { ResultAsync } from "neverthrow";
import i18n from "i18next";
import type { ReactFlowInstance, OnConnectStartParams, FitViewOptions } from "@xyflow/react";
import type { FinalConnectionState, XYPosition } from "@xyflow/system";
import { CANVAS_FIT_VIEW_OPTIONS } from "../utils/canvasViewport";
import {
  CONNECTION_MENU_NODE_OFFSET,
  NODE_CONTEXT_CONNECT_OFFSET,
  QUICK_ADD_NODE_ORIGIN,
  offsetPosition,
} from "../utils/nodePosition";
import type { ConnectStartState } from "./uiSlice";
import type { CanvasImportPayload } from "../utils/canvasImportJson";

const getConnectStartHandleId = (
  connectionState: FinalConnectionState,
  currentConnectStart: ConnectStartState | null,
  fromNodeId: string,
): string | null =>
  connectionState.fromHandle?.id ??
  (currentConnectStart?.nodeId === fromNodeId ? currentConnectStart.handleId : null);

const getConnectStartHandleType = (
  connectionState: FinalConnectionState,
  currentConnectStart: ConnectStartState | null,
  fromNodeId: string,
): ConnectStartState["handleType"] =>
  connectionState.fromHandle?.type ??
  (currentConnectStart?.nodeId === fromNodeId ? currentConnectStart.handleType : null);

const makeLocalizedDefaultNodeData = (type: BuiltinNodeType) => {
  const fallback = makeDefaultNodeData(type);

  return makeDefaultNodeData(type, {
    label: i18n.t(`canvas.nodeTypes.${type}.label`, { defaultValue: fallback.label }),
  });
};

const COMPOUND_DEFAULT_WIDTH = 360;
const COMPOUND_DEFAULT_HEIGHT = 240;
const DEFAULT_NODE_WIDTH = 236;
const DEFAULT_NODE_HEIGHT = 64;

const getNodeTopLeftAndSize = (node: PipelineNode, overridePosition?: { x: number; y: number }) => {
  const width =
    (typeof node.style?.width === "number" ? node.style.width : undefined) ??
    node.measured?.width ??
    (node.type === "compound" ? COMPOUND_DEFAULT_WIDTH : DEFAULT_NODE_WIDTH);
  const height =
    (typeof node.style?.height === "number" ? node.style.height : undefined) ??
    node.measured?.height ??
    (node.type === "compound" ? COMPOUND_DEFAULT_HEIGHT : DEFAULT_NODE_HEIGHT);
  const pos = overridePosition ?? node.position;
  const originX = node.origin?.[0] ?? 0;
  const originY = node.origin?.[1] ?? 0;

  return {
    left: pos.x - originX * width,
    top: pos.y - originY * height,
    width,
    height,
  };
};

const getDefaultInputHandleForNode = (
  nodeType: string | undefined,
  operation?: Operation,
): string | null => {
  if (nodeType === "operation") {
    const firstInputId = operation?.config.inputs?.find((port) => port.id)?.id ?? "input";

    return `input:${firstInputId}`;
  }

  return null;
};

const getDefaultOutputHandleForNode = (
  nodeType: string | undefined,
  operation?: Operation,
): string | null => {
  if (nodeType === "operation") {
    const firstOutputId = operation?.config.outputs?.find((port) => port.id)?.id ?? "output";

    return `output:${firstOutputId}`;
  }
  if (nodeType === "prompt") {
    return "output:output";
  }

  return null;
};

const ensureStarterOperationPersisted = (operation: Operation) => {
  if (!operation.id.startsWith("starter-")) return;
  const provider = getCanvasDataProvider();
  if (!provider?.create) return;

  void ResultAsync.fromPromise(
    provider.create<Operation>({
      resource: ResourceName.operations,
      variables: { ...operation, workspaceId: activeWorkspaceId() },
    }),
    () => undefined,
  );
};

const skillBackedOperationId = (skill: Skill) => `skill-operation-${skill.id}`;

const isSkillBackedOperation = (operation: Operation, skill: Skill) => {
  const executor = operation.config.executor;

  return (
    executor?.type === "agent" && executor.agentMode === "skill" && executor.skillId === skill.id
  );
};

const makeSkillBackedOperation = (skill: Skill): Operation => ({
  id: skillBackedOperationId(skill),
  name: skill.label || skill.name,
  description: skill.description,
  acceptedObjectTypes: ["file", "folder", "github-project", "prompt"],
  config: {
    executor: {
      type: "agent",
      agentMode: "skill",
      skillId: skill.id,
    },
    inputs: [
      {
        id: "input",
        name: "Input",
        kind: "prompt",
        accepts: ["text/plain"],
        required: false,
        cardinality: "one",
      },
    ],
    outputs: [
      {
        id: "output",
        name: "Output",
        contentType: "text",
        cardinality: "one",
        required: true,
        templateIds: [],
      },
    ],
  },
});

export interface ActionsSlice {
  _nodeDragStartPositions: Map<string, XYPosition>;
  exportCanvas: () => void;
  importCanvas: (data: CanvasImportPayload) => void;
  fitView: (options?: FitViewOptions<PipelineNode>) => void;
  screenToFlowPosition: (pos: XYPosition) => XYPosition;
  handleFitView: () => void;
  handleZoomIn: () => void;
  handleZoomOut: () => void;

  // React Flow integration — signatures match React Flow callbacks exactly
  handleFlowInit: (instance: ReactFlowInstance<PipelineNode, PipelineEdge>) => void;
  handleFlowConnectStart: (event: MouseEvent | TouchEvent, params: OnConnectStartParams) => void;
  handleFlowConnectEnd: (
    event: MouseEvent | TouchEvent,
    connectionState: FinalConnectionState,
  ) => void;
  handleFlowNodeClick: (event: React.MouseEvent, node: PipelineNode) => void;
  handleFlowNodeContextMenu: (event: React.MouseEvent, node: PipelineNode) => void;
  handleFlowEdgeClick: (event: React.MouseEvent, edge: PipelineEdge) => void;
  handleFlowPaneClick: (event: React.MouseEvent) => void;
  handleFlowPaneContextMenu: (event: React.MouseEvent | MouseEvent) => void;
  handleFlowNodeDragStart: (
    event: React.MouseEvent,
    node: PipelineNode,
    nodes: PipelineNode[],
  ) => void;
  handleFlowNodeDrag: (event: React.MouseEvent, node: PipelineNode, nodes: PipelineNode[]) => void;
  handleFlowNodeDragStop: (
    event: React.MouseEvent,
    node: PipelineNode,
    nodes: PipelineNode[],
  ) => void;

  // Cross-slice semantic actions
  focusNode: (nodeId: string) => void;
  openNodeProperties: (nodeId: string) => void;
  focusEdge: (edgeId: string) => void;
  clearSelection: () => void;
  handleDeleteSelected: () => void;
  dropNodeOntoCompound: (nodeId: string) => void;
  handleDragOverCompound: (draggedNodeId: string, position: { x: number; y: number }) => void;
  handleDragEndOnCompound: (draggedNodeId: string, isCompound: boolean) => void;

  addNodeAndAutoConnect: (node: PipelineNode, operation?: Operation) => void;
  createObjectNode: (type: BuiltinNodeType) => void;
  createOperationNode: (operation: Operation) => void;
  handleCreateObjectNode: (type: BuiltinNodeType, screenPosition: XYPosition) => void;
  handleCreateOperationNode: (operation: Operation, screenPosition: XYPosition) => void;
  handleCreateSkillOperationNode: (skill: Skill, screenPosition: XYPosition) => Promise<void>;
  dismissContextMenu: () => void;
  handleContextMenuOpenChange: (open: boolean) => void;
  connectObjectNode: (type: BuiltinNodeType) => void;
  connectOperationNode: (operation: Operation) => void;
  dismissConnectionMenu: () => void;
  handleConnectionMenuOpenChange: (open: boolean) => void;

  // Node context menu actions
  handleNodeContextMenuOpenChange: (open: boolean) => void;
  nodeContextDuplicate: () => void;
  nodeContextDelete: () => void;
  nodeContextUngroup: () => void;
  nodeContextDetach: () => void;
  nodeContextGroupSelected: () => void;
  nodeContextAddObject: (type: BuiltinNodeType) => void;
  nodeContextAddOperation: (operation: Operation) => void;

  // Node data actions
  handleGitHubProjectPick: (nodeId: string, picked: PickedProject) => void;
  handleGitHubProjectConnect: (nodeId: string, info: ConnectedRepoInfo) => void;
  handleGitHubProjectLocalFolder: (nodeId: string, info: LocalFolderInfo) => void;
  handleNodeAddExcludedPath: (nodeId: string, path: string) => void;
  handleNodeRemoveExcludedPath: (nodeId: string, path: string) => void;

  // Operation node actions
  handleOperationLabelChange: (nodeId: string, label: string) => void;
  initializeOperationRuntime: (nodeId: string, runtimeConfigId: string) => void;
  handleOperationRuntimeChange: (nodeId: string, runtimeConfigId: string | null) => void;
  handleOperationAgentChange: (
    nodeId: string,
    agentId: string,
    runtimeConfigId?: string | null,
  ) => void;
  handleOperationLoopToggle: (nodeId: string) => void;
  handleOperationMaxLoopChange: (nodeId: string, value: number) => void;
  handleOperationConditionChange: (nodeId: string, prompt: string) => void;
  handleOperationCardClick: (nodeId: string) => void;
  handleOperationAgentDropdownOpen: (nodeId: string) => void;
  handleOperationAgentDropdownClose: () => void;
  handleOperationAgentDropdownToggle: (nodeId: string) => void;
  handleOperationAgentDropdownOpenChange: (nodeId: string, open: boolean) => void;

  // File node actions
  handleFileLabelChange: (nodeId: string, label: string) => void;
  handleFilePathChange: (nodeId: string, filePath: string) => void;
  handleFilePathInputChange: (nodeId: string, filePath: string) => void;
  handleFileLanguageInputChange: (nodeId: string, language: string) => void;
  handleFileDescriptionInputChange: (nodeId: string, description: string) => void;

  // Folder node actions
  handleFolderLabelChange: (nodeId: string, label: string) => void;
  handleFolderPathChange: (nodeId: string, folderPath: string) => void;
  handleFolderPathInputChange: (nodeId: string, folderPath: string) => void;
  handleFolderDescriptionInputChange: (nodeId: string, description: string) => void;

  // Output local path node actions
  handleOutputLocalPathLabelChange: (nodeId: string, label: string) => void;
  handleOutputLocalPathChange: (nodeId: string, localPath: string) => void;
  handleOutputLocalPathInputChange: (nodeId: string, localPath: string) => void;
  handleOutputLocalPathFileNameInputChange: (nodeId: string, outputFileName: string) => void;
  handleOutputLocalPathModeChange: (nodeId: string, outputMode: OutputMode) => void;
  handleOutputLocalPathDescriptionInputChange: (nodeId: string, description: string) => void;
}

export const createActionsSlice = (
  set: Parameters<CanvasPageStoreSlice>[0],
  get: Parameters<CanvasPageStoreSlice>[1],
): ActionsSlice => ({
  _nodeDragStartPositions: new Map(),
  exportCanvas: () => {
    const state = get();
    const exportData = {
      name: state.pipelineName || "untitled",
      sharedContext: state.pipelineSharedContext,
      nodes: state.nodes,
      edges: state.edges,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeName = (state.pipelineName || "pipeline").replaceAll(/[<>:"/|?*]/g, "_");
    a.download = `${safeName}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  importCanvas: ({ name, title, sharedContext, nodes, edges }) => {
    if (get().isAgentStructureLocked) return;
    const pipelineName =
      typeof name === "string" ? name : typeof title === "string" ? title : undefined;
    const pipelineSharedContext = typeof sharedContext === "string" ? sharedContext : undefined;
    const sortedNodes = [...nodes];
    sortParentBeforeChildren(sortedNodes);
    get().clearHistory();

    set({
      nodes: sortedNodes,
      edges,
      selectedNodeId: null,
      selectedEdgeId: null,
      ...(pipelineName === undefined ? {} : { pipelineName }),
      ...(pipelineSharedContext === undefined ? {} : { pipelineSharedContext }),
    });
  },
  fitView: () => {},
  screenToFlowPosition: (pos) => pos,
  handleFitView: () => {
    get().fitView(CANVAS_FIT_VIEW_OPTIONS);
  },
  // TODO: Imp
  handleZoomIn: () => {},
  // TODO: Imp
  handleZoomOut: () => {},

  focusNode: (nodeId) => {
    set({
      selectedNodeId: nodeId,
      selectedEdgeId: null,
      contextMenu: null,
      connectionMenu: null,
      nodeContextMenu: null,
      connectStart: null,
      isQuickAddOpen: false,
    });
  },

  openNodeProperties: (nodeId) => {
    set({
      selectedNodeId: nodeId,
      selectedEdgeId: null,
      isPropertiesPanelOpen: true,
      contextMenu: null,
      connectionMenu: null,
      nodeContextMenu: null,
      connectStart: null,
      isQuickAddOpen: false,
    });
  },

  focusEdge: (edgeId) => {
    set({
      selectedEdgeId: edgeId,
      selectedNodeId: null,
      isPropertiesPanelOpen: false,
      contextMenu: null,
      connectionMenu: null,
      nodeContextMenu: null,
      connectStart: null,
      isQuickAddOpen: false,
    });
  },

  clearSelection: () => {
    set({
      selectedNodeId: null,
      selectedEdgeId: null,
      isPropertiesPanelOpen: false,
      contextMenu: null,
      connectionMenu: null,
      nodeContextMenu: null,
      connectStart: null,
      isQuickAddOpen: false,
    });
  },

  handleDeleteSelected: () => {
    const { selectedNodeId } = get();
    if (selectedNodeId) {
      get().removeNode(selectedNodeId);
    }
  },

  dropNodeOntoCompound: (nodeId) => {
    const { hoveredCompoundId } = get();
    if (hoveredCompoundId && nodeId !== hoveredCompoundId) {
      get().addNodeToCompound(nodeId, hoveredCompoundId);
    }
    set({ hoveredCompoundId: null });
  },

  handleDragOverCompound: (draggedNodeId, position) => {
    const { nodes } = get();
    const draggedNode = nodes.find((n) => n.id === draggedNodeId);
    if (!draggedNode || draggedNode.parentId) {
      set({ hoveredCompoundId: null });

      return;
    }

    const draggedBounds = getNodeTopLeftAndSize(draggedNode, position);
    const centerX = draggedBounds.left + draggedBounds.width / 2;
    const centerY = draggedBounds.top + draggedBounds.height / 2;
    const compoundNodes = nodes.filter((n) => n.type === "compound" && n.id !== draggedNodeId);

    const foundCompound = compoundNodes.find((cn) => {
      const bounds = getNodeTopLeftAndSize(cn);

      return (
        centerX >= bounds.left &&
        centerX <= bounds.left + bounds.width &&
        centerY >= bounds.top &&
        centerY <= bounds.top + bounds.height
      );
    });
    set({ hoveredCompoundId: foundCompound?.id ?? null });
  },

  handleDragEndOnCompound: (draggedNodeId, isCompound) => {
    if (isCompound) {
      set({ hoveredCompoundId: null });
    } else {
      get().dropNodeOntoCompound(draggedNodeId);
    }
  },

  // ── React Flow integration ─────────────────────────────────────────────

  handleFlowInit: (instance) => {
    set({
      fitView: (options?: FitViewOptions<PipelineNode>) => instance.fitView(options),
      screenToFlowPosition: (pos) => instance.screenToFlowPosition(pos),
      handleZoomIn: () => instance.zoomIn(),
      handleZoomOut: () => instance.zoomOut(),
    });
  },

  handleFlowConnectStart: (_event, params) => {
    if (!params.nodeId || !params.handleType) return;
    get().handleConnectStart({
      nodeId: params.nodeId,
      handleId: params.handleId ?? null,
      handleType: params.handleType,
    });
  },

  handleFlowConnectEnd: (event, connectionState) => {
    if (connectionState.isValid === true) {
      get().handleConnectStart(null);

      return;
    }

    const fromNodeId = connectionState.fromNode?.id ?? null;
    const currentConnectStart = get().connectStart;

    if (fromNodeId) {
      const handleType = getConnectStartHandleType(
        connectionState,
        currentConnectStart,
        fromNodeId,
      );
      if (!handleType) {
        get().handleConnectStart(null);

        return;
      }

      get().handleConnectStart({
        nodeId: fromNodeId,
        handleId: getConnectStartHandleId(connectionState, currentConnectStart, fromNodeId),
        handleType,
      });

      const { clientX, clientY } =
        "changedTouches" in event ? (event as TouchEvent).changedTouches[0] : (event as MouseEvent);
      const flowPos = get().screenToFlowPosition({ x: clientX, y: clientY });

      get().openConnectionMenu({
        screenX: clientX,
        screenY: clientY,
        flowX: flowPos.x,
        flowY: flowPos.y,
      });

      set({ shouldIgnorePaneClick: true });
      setTimeout(() => {
        set({ shouldIgnorePaneClick: false });
      }, 100);

      return;
    }

    get().handleConnectStart(null);
  },

  handleFlowNodeClick: (_event, node) => {
    get().focusNode(node.id);
  },

  handleFlowNodeContextMenu: (event, node) => {
    event.preventDefault();
    if (!node.selected) {
      get().focusNode(node.id);
    }
    get().showNodeContextMenu(node.id, event.clientX, event.clientY);
  },

  handleFlowEdgeClick: (_event, edge) => {
    get().focusEdge(edge.id);
  },

  handleFlowPaneClick: () => {
    if (get().shouldIgnorePaneClick) return;
    get().clearSelection();
  },

  handleFlowPaneContextMenu: (event) => {
    event.preventDefault();
    const clientX = "clientX" in event ? event.clientX : 0;
    const clientY = "clientY" in event ? event.clientY : 0;
    const flowPos = get().screenToFlowPosition({ x: clientX, y: clientY });
    get().showPaneContextMenu({
      screenX: clientX,
      screenY: clientY,
      flowX: flowPos.x,
      flowY: flowPos.y,
    });
  },

  handleFlowNodeDragStart: (_event, node, draggedNodes) => {
    const draggedNodeIds = new Set(
      (draggedNodes.length > 0 ? draggedNodes : [node]).map((draggedNode) => draggedNode.id),
    );
    set({
      _nodeDragStartPositions: new Map(
        get()
          .nodes.filter((currentNode) => draggedNodeIds.has(currentNode.id))
          .map((currentNode) => [currentNode.id, { ...currentNode.position }]),
      ),
    });
  },

  handleFlowNodeDrag: (_event, node) => {
    if (node.type === "compound") return;
    get().handleDragOverCompound(node.id, node.position);
  },

  handleFlowNodeDragStop: (_event, node) => {
    const nodeDragStartPositions = get()._nodeDragStartPositions;
    if (nodeDragStartPositions.size > 0) {
      get().recordNodeMove({
        type: "MOVE_NODE",
        label: i18n.t("canvas.history.moveNode", { label: node.data.label }),
        payload: { nodeIds: [...nodeDragStartPositions.keys()] },
      });
      set({ _nodeDragStartPositions: new Map() });
    }
    get().handleDragEndOnCompound(node.id, node.type === "compound");
  },

  addNodeAndAutoConnect: (node, operation) => {
    const connectStart = get().connectStart;
    get().addNode(node);

    if (connectStart) {
      const state = get();
      const sourceNode = state.nodes.find((n) => n.id === connectStart.nodeId);
      if (sourceNode) {
        const defaultTargetHandle = getDefaultInputHandleForNode(node.type, operation);
        const defaultSourceHandle = getDefaultOutputHandleForNode(node.type, operation);
        if (connectStart.handleType === "source") {
          state.handleConnect({
            source: connectStart.nodeId,
            sourceHandle: connectStart.handleId ?? getDefaultOutputHandleForNode(sourceNode.type),
            target: node.id,
            targetHandle: defaultTargetHandle,
          });
        } else if (connectStart.handleType === "target") {
          state.handleConnect({
            source: node.id,
            sourceHandle: defaultSourceHandle,
            target: connectStart.nodeId,
            targetHandle: connectStart.handleId ?? getDefaultInputHandleForNode(sourceNode.type),
          });
        }
      }
    }

    set({ connectStart: null, contextMenu: null, connectionMenu: null });
  },

  createObjectNode: (type) => {
    const { contextMenu } = get();
    if (!contextMenu) return;
    if (type === "compound") {
      get().addNodeAndAutoConnect({
        id: `${type}-${Date.now()}`,
        type,
        position: { x: contextMenu.flowX, y: contextMenu.flowY },
        style: { width: COMPOUND_DEFAULT_WIDTH, height: COMPOUND_DEFAULT_HEIGHT },
        zIndex: -1,
        data: makeLocalizedDefaultNodeData(type as BuiltinNodeType),
      });

      return;
    }
    get().addNodeAndAutoConnect({
      id: `${type}-${Date.now()}`,
      type,
      position: { x: contextMenu.flowX, y: contextMenu.flowY },
      data: makeLocalizedDefaultNodeData(type as BuiltinNodeType),
    });
  },

  createOperationNode: (operation) => {
    const { contextMenu } = get();
    if (!contextMenu) return;
    ensureStarterOperationPersisted(operation);
    get().addNodeAndAutoConnect(
      {
        id: `op-${operation.id}-${Date.now()}`,
        type: "operation",
        position: { x: contextMenu.flowX, y: contextMenu.flowY },
        data: makeOperationNodeData(operation),
      },
      operation,
    );
  },

  handleCreateObjectNode: (type, screenPosition) => {
    const position = get().screenToFlowPosition(screenPosition);
    if (type === "compound") {
      get().addNodeAndAutoConnect({
        id: `${type}-${Date.now()}`,
        type,
        position: {
          x: position.x - COMPOUND_DEFAULT_WIDTH / 2,
          y: position.y - COMPOUND_DEFAULT_HEIGHT / 2,
        },
        style: { width: COMPOUND_DEFAULT_WIDTH, height: COMPOUND_DEFAULT_HEIGHT },
        zIndex: -1,
        data: makeLocalizedDefaultNodeData(type as BuiltinNodeType),
      });
      set({ isQuickAddOpen: false, quickAddQuery: "" });

      return;
    }
    get().addNodeAndAutoConnect({
      id: `${type}-${Date.now()}`,
      type,
      origin: QUICK_ADD_NODE_ORIGIN,
      position,
      data: makeLocalizedDefaultNodeData(type as BuiltinNodeType),
    });
    set({ isQuickAddOpen: false, quickAddQuery: "" });
  },

  handleCreateOperationNode: (operation, screenPosition) => {
    ensureStarterOperationPersisted(operation);
    const position = get().screenToFlowPosition(screenPosition);
    get().addNodeAndAutoConnect(
      {
        id: `op-${operation.id}-${Date.now()}`,
        type: "operation",
        origin: QUICK_ADD_NODE_ORIGIN,
        position,
        data: makeOperationNodeData(operation),
      },
      operation,
    );
    set({ isQuickAddOpen: false, quickAddQuery: "" });
  },

  handleCreateSkillOperationNode: async (skill, screenPosition) => {
    const result = await ResultAsync.fromPromise(
      (async () => {
        const listResult = await getCanvasDataProvider().getList!<Operation>({
          resource: ResourceName.operations,
        });
        const existing = listResult.data.find((operation) =>
          isSkillBackedOperation(operation, skill),
        );

        if (existing) {
          return existing;
        }

        const createResult = await getCanvasDataProvider().create!<Operation>({
          resource: ResourceName.operations,
          variables: { ...makeSkillBackedOperation(skill), workspaceId: activeWorkspaceId() },
        });

        return createResult.data;
      })(),
      () => "create-skill-operation-failed" as const,
    );

    result.match(
      (operation) => {
        const position = get().screenToFlowPosition(screenPosition);
        get().addNodeAndAutoConnect(
          {
            id: `op-${operation.id}-${Date.now()}`,
            type: "operation",
            origin: QUICK_ADD_NODE_ORIGIN,
            position,
            data: makeOperationNodeData(operation),
          },
          operation,
        );
        set({ isQuickAddOpen: false, quickAddQuery: "" });
      },
      () => {
        const t = i18n.t.bind(i18n);
        toastStore.getState().addToast({
          type: "error",
          title: t("canvas.skillOperationCreateFailed", {
            defaultValue: "Failed to add skill",
          }),
          description: t("canvas.skillOperationCreateFailedDescription", {
            defaultValue: "Could not prepare a Skill Operation for this Canvas node.",
          }),
        });
      },
    );
  },

  // TODO: Find if it should be use
  dismissContextMenu: () => {
    set({ connectStart: null, contextMenu: null });
  },

  handleContextMenuOpenChange: (open) => {
    if (!open) {
      set({ connectStart: null, contextMenu: null });
    }
  },

  connectObjectNode: (type) => {
    const { connectionMenu } = get();
    if (!connectionMenu) return;
    get().addNodeAndAutoConnect({
      id: `${type}-${Date.now()}`,
      type,
      position: offsetPosition(
        { x: connectionMenu.flowX, y: connectionMenu.flowY },
        CONNECTION_MENU_NODE_OFFSET,
      ),
      data: makeLocalizedDefaultNodeData(type as BuiltinNodeType),
    });
  },

  connectOperationNode: (operation) => {
    const { connectionMenu } = get();
    if (!connectionMenu) return;
    ensureStarterOperationPersisted(operation);
    get().addNodeAndAutoConnect(
      {
        id: `op-${operation.id}-${Date.now()}`,
        type: "operation",
        position: offsetPosition(
          { x: connectionMenu.flowX, y: connectionMenu.flowY },
          CONNECTION_MENU_NODE_OFFSET,
        ),
        data: makeOperationNodeData(operation),
      },
      operation,
    );
  },

  dismissConnectionMenu: () => {
    set({ connectStart: null, connectionMenu: null });
  },

  handleConnectionMenuOpenChange: (open) => {
    if (!open) {
      set({ connectStart: null, connectionMenu: null });
    }
  },

  // ── Node context menu actions ──────────────────────────────────────────

  handleNodeContextMenuOpenChange: (open) => {
    if (!open) {
      set({ nodeContextMenu: null });
    }
  },

  nodeContextDuplicate: () => {
    const { nodeContextMenu } = get();
    if (!nodeContextMenu) return;
    get().duplicateNode(nodeContextMenu.nodeId);
    set({ nodeContextMenu: null });
  },

  nodeContextDelete: () => {
    const { nodeContextMenu } = get();
    if (!nodeContextMenu) return;
    get().removeNode(nodeContextMenu.nodeId);
    set({ nodeContextMenu: null });
  },

  nodeContextUngroup: () => {
    const { nodeContextMenu, ungroupCompound } = get();

    if (!nodeContextMenu) return;

    ungroupCompound(nodeContextMenu.nodeId);

    set({ nodeContextMenu: null });
  },

  nodeContextDetach: () => {
    const { nodeContextMenu, nodes } = get();
    if (!nodeContextMenu) return;
    const node = nodes.find((n) => n.id === nodeContextMenu.nodeId);
    if (node?.parentId) {
      get().removeNodeFromCompound(nodeContextMenu.nodeId, node.parentId);
    }
    set({ nodeContextMenu: null });
  },

  nodeContextGroupSelected: () => {
    const { nodes } = get();
    const selectedIds = nodes.filter((n) => n.selected && n.type !== "compound").map((n) => n.id);
    get().groupSelectedNodes(selectedIds);
    set({ nodeContextMenu: null });
  },

  nodeContextAddObject: (type) => {
    const { nodeContextMenu, nodes } = get();
    if (!nodeContextMenu) return;
    const node = nodes.find((n) => n.id === nodeContextMenu.nodeId);
    if (!node) return;
    const newId = `${type}-${Date.now()}`;
    get().addNode({
      id: newId,
      type,
      position: offsetPosition(node.position, NODE_CONTEXT_CONNECT_OFFSET),
      data: makeLocalizedDefaultNodeData(type as BuiltinNodeType),
    });
    get().handleConnect({
      source: nodeContextMenu.nodeId,
      sourceHandle: getDefaultOutputHandleForNode(node.type),
      target: newId,
      targetHandle: getDefaultInputHandleForNode(type),
    });
    set({ nodeContextMenu: null });
  },

  nodeContextAddOperation: (operation) => {
    const { nodeContextMenu, nodes } = get();
    if (!nodeContextMenu) return;
    const node = nodes.find((n) => n.id === nodeContextMenu.nodeId);
    if (!node) return;
    ensureStarterOperationPersisted(operation);
    const newId = `op-${operation.id}-${Date.now()}`;
    get().addNode({
      id: newId,
      type: "operation",
      position: offsetPosition(node.position, NODE_CONTEXT_CONNECT_OFFSET),
      data: makeOperationNodeData(operation),
    });
    get().handleConnect({
      source: nodeContextMenu.nodeId,
      sourceHandle: getDefaultOutputHandleForNode(node.type),
      target: newId,
      targetHandle: getDefaultInputHandleForNode("operation", operation),
    });
    set({ nodeContextMenu: null });
  },

  // ── Node data actions ──────────────────────────────────────────────────

  handleGitHubProjectPick: (nodeId, picked) => {
    get().updateNodeData(nodeId, {
      sourceType: "github",
      label: picked.label,
      owner: picked.owner,
      repo: picked.repo,
      branch: picked.branch,
      description: picked.description,
      isPrivate: picked.isPrivate,
      githubProjectId: picked.githubProjectId,
      localPath: undefined,
    });
  },

  handleGitHubProjectConnect: (nodeId, info) => {
    get().updateNodeData(nodeId, {
      sourceType: "github",
      label: info.label,
      owner: info.owner,
      repo: info.repo,
      branch: info.branch,
      description: info.description,
      githubProjectId: undefined,
      localPath: undefined,
    });
  },

  handleGitHubProjectLocalFolder: (nodeId, info) => {
    get().updateNodeData(nodeId, {
      sourceType: "local",
      label: info.label,
      localPath: info.localPath,
      owner: "",
      repo: "",
      branch: undefined,
      githubProjectId: undefined,
    });
  },

  handleNodeAddExcludedPath: (nodeId, path) => {
    const node = get().nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const data = node.data as Record<string, unknown>;
    const current = Array.isArray(data.excludedPaths) ? (data.excludedPaths as string[]) : [];
    if (!current.includes(path)) {
      get().updateNodeData(nodeId, { excludedPaths: [...current, path] });
    }
  },

  handleNodeRemoveExcludedPath: (nodeId, path) => {
    const node = get().nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const data = node.data as Record<string, unknown>;
    const current = Array.isArray(data.excludedPaths) ? (data.excludedPaths as string[]) : [];
    get().updateNodeData(nodeId, {
      excludedPaths: current.filter((p) => p !== path),
    });
  },

  handleOperationLabelChange: (nodeId, label) => {
    get().updateNodeData(nodeId, { label, operationName: label });
  },

  initializeOperationRuntime: (nodeId, runtimeConfigId) => {
    const { nodes, isAgentStructureLocked } = get();
    const node = nodes.find((item) => item.id === nodeId);
    if (
      isAgentStructureLocked ||
      node?.data.nodeType !== "operation" ||
      node.data.agentId ||
      node.data.agentRuntime ||
      node.data.executionOverrides?.runtimeConfigId
    )
      return;

    const parsed = NodeExecutionOverridesSchema.safeParse({
      ...node.data.executionOverrides,
      runtimeConfigId,
    });
    if (!parsed.success) return;
    // Discovery can finish after a user edit. It must not consume Undo or clear Redo.
    const data = { ...node.data, executionOverrides: parsed.data };
    set({ nodes: nodes.map((item) => (item === node ? { ...item, data } : item)) });
  },

  handleOperationRuntimeChange: (nodeId, runtimeConfigId) => {
    if (!runtimeConfigId || runtimeConfigId === "__default__") return;
    const node = get().nodes.find((item) => item.id === nodeId);
    if (!node || node.data.nodeType !== "operation") return;
    const { runtimeConfigId: _previousRuntime, ...otherOverrides } =
      node.data.executionOverrides ?? {};
    const parsed = NodeExecutionOverridesSchema.safeParse({
      ...otherOverrides,
      runtimeConfigId,
    });
    if (!parsed.success) return;
    get().updateNodeData(nodeId, {
      agentId: undefined,
      agentRuntime: undefined,
      executionOverrides: parsed.data,
    });
    set({ operationAgentDropdownNodeId: null });
  },

  handleOperationAgentChange: (nodeId, agentId, runtimeConfigId) => {
    const trimmedAgentId = agentId.trim();
    if (!trimmedAgentId) return;
    const node = get().nodes.find((item) => item.id === nodeId);
    if (!node || node.data.nodeType !== "operation") return;
    const { runtimeConfigId: _previousRuntime, ...otherOverrides } =
      node.data.executionOverrides ?? {};
    const nextOverridesInput = runtimeConfigId
      ? { ...otherOverrides, runtimeConfigId }
      : otherOverrides;
    const hasOverrides = Object.keys(nextOverridesInput).length > 0;
    const parsed = hasOverrides ? NodeExecutionOverridesSchema.safeParse(nextOverridesInput) : null;
    if (parsed && !parsed.success) return;
    get().updateNodeData(nodeId, {
      agentId: trimmedAgentId,
      agentRuntime: undefined,
      executionOverrides: parsed?.success ? parsed.data : undefined,
    });
    set({ operationAgentDropdownNodeId: null });
  },

  handleOperationLoopToggle: (nodeId) => {
    const node = get().nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const data = node.data as Record<string, unknown>;
    get().updateNodeData(nodeId, { loopEnabled: !data.loopEnabled });
  },

  handleOperationMaxLoopChange: (nodeId, value) => {
    if (value >= 1 && value <= 20) {
      get().updateNodeData(nodeId, { maxLoopCount: value });
    }
  },

  handleOperationConditionChange: (nodeId, prompt) => {
    get().updateNodeData(nodeId, { loopConditionPrompt: prompt });
  },

  handleOperationCardClick: (nodeId) => {
    const { isTestRunning, nodeAgentActivities, nodeAgentRunIds, nodeLlmContent } = get();
    if (
      isTestRunning ||
      nodeLlmContent[nodeId] ||
      nodeAgentActivities[nodeId]?.length ||
      nodeAgentRunIds[nodeId]?.length
    ) {
      set({ inspectingNodeId: nodeId });
    }
  },

  handleOperationAgentDropdownOpen: (nodeId) => {
    set({ operationAgentDropdownNodeId: nodeId });
  },

  handleOperationAgentDropdownClose: () => {
    set({ operationAgentDropdownNodeId: null });
  },

  handleOperationAgentDropdownToggle: (nodeId) => {
    const current = get().operationAgentDropdownNodeId;
    set({ operationAgentDropdownNodeId: current === nodeId ? null : nodeId });
  },

  handleOperationAgentDropdownOpenChange: (nodeId, open) => {
    set({ operationAgentDropdownNodeId: open ? nodeId : null });
  },

  // ── File node actions ──────────────────────────────────────────────────

  handleFileLabelChange: (nodeId, label) => {
    get().updateNodeData(nodeId, { label });
  },

  handleFilePathChange: (nodeId, filePath) => {
    get().updateNodeData(nodeId, { filePath });
  },

  handleFilePathInputChange: (nodeId, filePath) => {
    get().updateNodeData(nodeId, { filePath });
  },

  handleFileLanguageInputChange: (nodeId, language) => {
    get().updateNodeData(nodeId, { language });
  },

  handleFileDescriptionInputChange: (nodeId, description) => {
    get().updateNodeData(nodeId, { description });
  },

  // ── Folder node actions ────────────────────────────────────────────────

  handleFolderLabelChange: (nodeId, label) => {
    get().updateNodeData(nodeId, { label });
  },

  handleFolderPathChange: (nodeId, folderPath) => {
    get().updateNodeData(nodeId, { folderPath });
  },

  handleFolderPathInputChange: (nodeId, folderPath) => {
    get().updateNodeData(nodeId, { folderPath });
  },

  handleFolderDescriptionInputChange: (nodeId, description) => {
    get().updateNodeData(nodeId, { description });
  },

  // ── Output local path node actions ─────────────────────────────────────

  handleOutputLocalPathLabelChange: (nodeId, label) => {
    get().updateNodeData(nodeId, { label });
  },

  handleOutputLocalPathChange: (nodeId, localPath) => {
    get().updateNodeData(nodeId, { localPath });
  },

  handleOutputLocalPathInputChange: (nodeId, localPath) => {
    get().updateNodeData(nodeId, { localPath });
  },

  handleOutputLocalPathFileNameInputChange: (nodeId, outputFileName) => {
    get().updateNodeData(nodeId, { outputFileName });
  },

  handleOutputLocalPathModeChange: (nodeId, outputMode) => {
    get().updateNodeData(nodeId, { outputMode });
  },

  handleOutputLocalPathDescriptionInputChange: (nodeId, description) => {
    get().updateNodeData(nodeId, { description });
  },
});
