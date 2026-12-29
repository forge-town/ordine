import {
  PipelineAppConfigSchema,
  type PipelineAppConfig,
  type PipelineAppField,
  type PipelineAppGate,
} from "@repo/schemas";
import { Result } from "neverthrow";
import type { PipelineEdge, PipelineNode } from "../_store/canvasSlice";

const APP_CONFIG_OPEN = "<!-- ordine:app-config -->";
const APP_CONFIG_CLOSE = "<!-- /ordine:app-config -->";

const parseJsonSafe = Result.fromThrowable(
  (raw: string): unknown => JSON.parse(raw),
  () => "invalid-json" as const,
);

export interface ParsedPipelineAppContext {
  userContext: string;
  appConfig: PipelineAppConfig | null;
}

export const parsePipelineAppConfig = (
  sharedContext: string | null = "",
): ParsedPipelineAppContext => {
  const source = sharedContext === null ? "" : sharedContext;
  const start = source.indexOf(APP_CONFIG_OPEN);
  const end = source.indexOf(APP_CONFIG_CLOSE);

  if (start === -1 || end === -1 || end <= start) {
    return { userContext: source, appConfig: null };
  }

  const jsonSlice = source.slice(start + APP_CONFIG_OPEN.length, end).trim();
  const userContext =
    `${source.slice(0, start)}${source.slice(end + APP_CONFIG_CLOSE.length)}`.trim();

  const decoded = parseJsonSafe(jsonSlice);
  if (decoded.isErr()) {
    return { userContext, appConfig: null };
  }

  const parsed = PipelineAppConfigSchema.safeParse(decoded.value);

  return {
    userContext,
    appConfig: parsed.success ? parsed.data : null,
  };
};

export const serializePipelineAppConfig = (
  sharedContext: string | undefined | null,
  appConfig: PipelineAppConfig | null,
): string => {
  const { userContext } = parsePipelineAppConfig(sharedContext);
  if (!appConfig) {
    return userContext;
  }

  const block = `${APP_CONFIG_OPEN}\n${JSON.stringify(appConfig)}\n${APP_CONFIG_CLOSE}`;

  return userContext ? `${userContext}\n\n${block}` : block;
};

const fieldFromCanvasNode = (node: PipelineNode): PipelineAppField | null => {
  if (node.data.nodeType === "file") {
    return {
      id: `field-${node.id}`,
      label: node.data.label || "输入文件",
      kind: "file",
      hint: node.data.description || "选择或填写文件路径",
      required: true,
      placeholder: node.data.filePath || "path/to/file",
      options: [],
      targetNodeId: node.id,
    };
  }

  if (node.data.nodeType === "folder") {
    return {
      id: `field-${node.id}`,
      label: node.data.label || "素材目录",
      kind: "folder",
      hint: node.data.description || "选择或填写本地文件夹路径",
      required: true,
      placeholder: node.data.folderPath || "path/to/folder",
      options: [],
      targetNodeId: node.id,
    };
  }

  if (node.data.nodeType === "prompt") {
    return {
      id: `field-${node.id}`,
      label: node.data.label || "任务要求",
      kind: "long",
      hint: node.data.description || "补充本次执行的目标、限制或重点说明",
      required: false,
      placeholder: node.data.prompt || "请输入要求...",
      options: [],
      targetNodeId: node.id,
    };
  }

  return null;
};

export const deriveDefaultAppConfig = ({
  pipelineName,
  nodes,
  existing,
}: {
  pipelineName: string;
  nodes: PipelineNode[];
  existing?: PipelineAppConfig | null;
}): PipelineAppConfig => {
  const derivedFields = nodes.flatMap((node) => {
    const field = fieldFromCanvasNode(node);

    return field ? [field] : [];
  });

  const checkpointNodes = nodes.filter(
    (node) => node.data.nodeType === "operation" && node.data.checkpoint,
  );
  const existingGateByNode = new Map((existing?.gates ?? []).map((gate) => [gate.nodeId, gate]));
  const derivedGates: PipelineAppGate[] = checkpointNodes.map((node, index) => {
    const prev = existingGateByNode.get(node.id);
    if (prev) return prev;

    return {
      nodeId: node.id,
      title: node.data.label || `确认门 ${index + 1}`,
      hint:
        (node.data.nodeType === "operation" ? node.data.notes : undefined) ||
        "请核对当前阶段产物，确认无误后继续后续步骤。",
      confirmLabel: "确认并继续",
      allowRevision: true,
    };
  });

  const entries =
    existing && existing.entries.length > 0
      ? existing.entries
      : [
          {
            id: "default",
            label: "默认入口",
            hint: "",
            actionLabel: existing?.actionLabel || "开始运行",
            fields:
              derivedFields.length > 0
                ? derivedFields
                : [
                    {
                      id: "field-input",
                      label: "输入内容",
                      kind: "long" as const,
                      hint: "填写本次需要处理的材料或说明",
                      required: true,
                      placeholder: "请输入内容...",
                      options: [],
                    },
                  ],
          },
        ];

  return {
    enabled: existing?.enabled ?? false,
    title: existing?.title || pipelineName || "未命名应用",
    summary:
      existing?.summary ||
      "将画布中的多个技能封装为一个面向使用者的表单应用，自动串联执行并在关键节点停下确认。",
    actionLabel: existing?.actionLabel || entries[0]?.actionLabel || "开始运行",
    entries,
    gates: derivedGates,
  };
};

export interface PackagedWorkflowStep {
  nodeId: string;
  label: string;
  operationId: string;
  isGate: boolean;
  gate: PipelineAppGate | null;
}

const compareNodesByPosition = (a: PipelineNode, b: PipelineNode) =>
  a.position.x === b.position.x ? a.position.y - b.position.y : a.position.x - b.position.x;

export const extractAppWorkflowSteps = (
  nodes: PipelineNode[],
  edges: PipelineEdge[],
  appConfig: PipelineAppConfig | null,
): PackagedWorkflowStep[] => {
  const operationNodes = nodes.filter((node) => node.data.nodeType === "operation");
  const nodeIds = new Set(operationNodes.map((node) => node.id));
  const inDegree = new Map<string, number>(operationNodes.map((node) => [node.id, 0]));
  const adjacency = new Map<string, string[]>(operationNodes.map((node) => [node.id, []]));

  for (const edge of edges) {
    if (nodeIds.has(edge.source) && nodeIds.has(edge.target) && edge.source !== edge.target) {
      adjacency.get(edge.source)?.push(edge.target);
      inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
    }
  }

  const nodeById = new Map(operationNodes.map((node) => [node.id, node]));
  const queue = operationNodes
    .filter((node) => (inDegree.get(node.id) ?? 0) === 0)
    .sort(compareNodesByPosition)
    .map((node) => node.id);
  const ordered: PipelineNode[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const node = nodeById.get(currentId);
    if (node) ordered.push(node);

    const neighbors = adjacency.get(currentId) ?? [];
    for (const nextId of neighbors) {
      const nextDegree = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, nextDegree);
      if (nextDegree === 0) {
        queue.push(nextId);
      }
    }
  }

  for (const node of operationNodes.sort(compareNodesByPosition)) {
    if (!visited.has(node.id)) {
      ordered.push(node);
    }
  }

  const gateByNodeId = new Map((appConfig?.gates ?? []).map((gate) => [gate.nodeId, gate]));

  return ordered.map((node, index) => {
    const data = node.data;
    const isCheckpoint = data.nodeType === "operation" && Boolean(data.checkpoint);
    const configuredGate = gateByNodeId.get(node.id) ?? null;
    const isGate = isCheckpoint || configuredGate !== null;

    return {
      nodeId: node.id,
      label: data.label || `步骤 ${index + 1}`,
      operationId: data.nodeType === "operation" ? data.operationId : "",
      isGate,
      gate: isGate
        ? (configuredGate ?? {
            nodeId: node.id,
            title: data.label || `确认门 ${index + 1}`,
            hint:
              (data.nodeType === "operation" ? data.notes : undefined) ||
              "请核对当前阶段产物，确认无误后继续。",
            confirmLabel: "确认并继续",
            allowRevision: true,
          })
        : null,
    };
  });
};
