import { z } from "zod/v4";
import { CanvasExecutionNodeSchema, CanvasExecutionEdgeSchema } from "./canvasAuthoringSchema";
import { Result } from "neverthrow";
import {
  EndNodeDataSchema,
  ExecutionArtifactNameSchema,
  ExecutionPortDefinitionSchema,
  ExecutionPortValuesSchema,
  PromptObjectNodeDataSchema,
  LocalPathOutputNodeDataSchema,
  OperationRevisionSchema,
  PipelineDefinitionContentSchema,
  PipelineSchema,
  StartNodeDataSchema,
  type Operation,
  type PipelineData,
  type RuntimeEdge,
  type ExecutionPortDefinition,
} from "@repo/schemas";
import {
  canvasOutputMimeTypes,
  convertCanvasDraftToExecution,
  type CanvasExecutionConversion,
  type CanvasExecutionDiagnostic,
} from "./convertCanvasDraftToExecution";

const isManagedOutput = (node: PipelineData["nodes"][number]) =>
  node.data.nodeType === "output-local-path" && node.data.storage === "artifact";
const isHttpOutput = (node: PipelineData["nodes"][number]) =>
  node.data.nodeType === "output-local-path" && node.data.storage === "http";
const isCompiledOutput = (node: PipelineData["nodes"][number]) =>
  isManagedOutput(node) || isHttpOutput(node);
const isStartNode = (node: PipelineData["nodes"][number]) => node.data.nodeType === "start";
const isEndNode = (node: PipelineData["nodes"][number]) => node.data.nodeType === "end";
const outputOperationId = (nodeId: string) => `output:${nodeId}`;
const promptPortId = (nodeId: string) => `input-${nodeId}`;

const TEXT_OUTPUT_EXTENSION_MIME_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".htm": "text/html",
  ".md": "text/markdown",
  ".markdown": "text/markdown",
  ".csv": "text/csv",
  ".css": "text/css",
  ".xml": "application/xml",
  ".yaml": "application/yaml",
  ".yml": "application/yaml",
};

const inferTextOutputMimeType = (fileName: string): string | undefined => {
  const dotIndex = fileName.lastIndexOf(".");
  if (dotIndex < 0) return undefined;

  return TEXT_OUTPUT_EXTENSION_MIME_TYPES[fileName.slice(dotIndex).toLowerCase()];
};

export const getCanvasExecutionInputs = (pipeline: PipelineData) =>
  ExecutionPortValuesSchema.parse(
    Object.fromEntries(
      pipeline.nodes.flatMap((node) => {
        if (node.data.nodeType === "prompt") {
          const value =
            node.data.valueType === "json"
              ? { kind: "json", value: JSON.parse(node.data.prompt) as unknown }
              : { kind: "text", value: node.data.prompt };

          return [[promptPortId(node.id), [value]]];
        }
        if (node.data.nodeType === "start") {
          const format = node.data.payloadFormat ?? "text";
          const raw = node.data.defaultPayload ?? "";
          const value =
            format === "json"
              ? { kind: "json", value: JSON.parse(raw.trim() ? raw : "{}") as unknown }
              : { kind: "text", value: raw };

          return [[promptPortId(node.id), [value]]];
        }

        return [];
      }),
    ),
  );

export const getCanvasExecutionOperationIds = (pipeline: PipelineData) => [
  ...new Set(
    pipeline.nodes.flatMap((node) =>
      node.data.nodeType === "operation"
        ? [node.data.operationId]
        : isCompiledOutput(node)
          ? [outputOperationId(node.id)]
          : [],
    ),
  ),
];

const StartInputSchema = CanvasExecutionNodeSchema.extend({
  type: z.literal("start"),
  parentId: z.never().optional(),
  data: StartNodeDataSchema.strict(),
});
const EndTerminatorSchema = CanvasExecutionNodeSchema.extend({
  type: z.literal("end"),
  parentId: z.never().optional(),
  data: EndNodeDataSchema.strict(),
});

const ManagedOutputSchema = CanvasExecutionNodeSchema.extend({
  type: z.literal("output-local-path"),
  parentId: z.never().optional(),
  data: LocalPathOutputNodeDataSchema.strict().extend({
    storage: z.literal("artifact"),
    localPath: z.literal(""),
    outputFileName: ExecutionArtifactNameSchema,
    outputMode: z.never().optional(),
  }),
});
const HttpOutputSchema = CanvasExecutionNodeSchema.extend({
  type: z.literal("output-local-path"),
  parentId: z.never().optional(),
  data: LocalPathOutputNodeDataSchema.strict().extend({
    storage: z.literal("http"),
    httpUrl: z.string().trim().min(1),
  }),
});
const OutputEdgeSchema = CanvasExecutionEdgeSchema.extend({
  data: z.strictObject({
    label: z.string().optional(),
    handoff: z.strictObject({
      kind: z.literal("handoff"),
      sourcePortId: z.string().min(1),
      targetPortId: z.literal("input"),
    }),
  }),
});
const PromptInputSchema = CanvasExecutionNodeSchema.extend({
  type: z.literal("prompt"),
  parentId: z.never().optional(),
  data: PromptObjectNodeDataSchema.strict(),
});
const PromptEdgeSchema = CanvasExecutionEdgeSchema.extend({
  data: z.strictObject({
    label: z.string().optional(),
    handoff: z.strictObject({
      kind: z.literal("handoff"),
      sourcePortId: z.literal("output"),
      targetPortId: z.string().min(1),
    }),
  }),
});

/** An explicit managed-file output becomes a normal immutable write_artifact step. */
export const compileCanvasExecution = (input: {
  pipeline: PipelineData;
  operations: readonly Operation[];
  operationRevisions: Readonly<Record<string, number>>;
}): CanvasExecutionConversion => {
  const { pipeline, operations, operationRevisions } = input;
  if (!PipelineSchema.strict().safeParse(pipeline).success || pipeline.timeoutMs !== null)
    return {
      success: false,
      diagnostics: [
        {
          code: "unsupported_contract",
          path: ["pipeline"],
          message: "流程字段无效，或运行时限尚未显式转交到运行请求。",
        },
      ],
    };
  const managed = pipeline.nodes.filter(isManagedOutput);
  const httpOutputs = pipeline.nodes.filter(isHttpOutput);
  const prompts = pipeline.nodes.filter((node) => node.data.nodeType === "prompt");
  const starts = pipeline.nodes.filter(isStartNode);
  const ends = pipeline.nodes.filter(isEndNode);
  if (
    managed.length === 0 &&
    httpOutputs.length === 0 &&
    prompts.length === 0 &&
    starts.length === 0 &&
    ends.length === 0
  )
    return convertCanvasDraftToExecution(input);
  const diagnostics: CanvasExecutionDiagnostic[] = [];
  if (new Set(pipeline.nodes.map((node) => node.id)).size !== pipeline.nodes.length)
    return {
      success: false,
      diagnostics: [
        {
          code: "invalid_definition",
          message: "Node identifiers must be unique.",
          path: ["pipeline", "nodes"],
        },
      ],
    };
  const outputIds = new Set([...managed, ...httpOutputs].map((node) => node.id));
  const promptIds = new Set(prompts.map((node) => node.id));
  const startIds = new Set(starts.map((node) => node.id));
  const endIds = new Set(ends.map((node) => node.id));
  const externalPorts: ExecutionPortDefinition[] = [];
  const externalEdges: RuntimeEdge[] = [];
  for (const node of starts) {
    const parsed = StartInputSchema.safeParse(node);
    if (!parsed.success) {
      diagnostics.push({
        code: "invalid_definition",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node)],
        message: "开始节点配置无效。",
      });
      continue;
    }
    const port = ExecutionPortDefinitionSchema.safeParse({
      id: promptPortId(node.id),
      valueType: parsed.data.data.payloadFormat ?? "text",
      cardinality: "one",
      required: false,
      allowEmpty: true,
    });
    if (!port.success) {
      diagnostics.push({
        code: "invalid_definition",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node), "id"],
        message: "开始节点 ID 不能形成稳定的执行端口。",
      });
      continue;
    }
    externalPorts.push(port.data);
    for (const edge of pipeline.edges.filter(
      (edge) => edge.source === node.id && !outputIds.has(edge.target) && !endIds.has(edge.target),
    )) {
      const binding = PromptEdgeSchema.safeParse(edge);
      if (!binding.success) {
        diagnostics.push({
          code: "invalid_binding",
          nodeId: node.id,
          path: ["pipeline", "edges", pipeline.edges.indexOf(edge)],
          message: "开始节点必须明确连接 output 到目标端口。",
        });
        continue;
      }
      externalEdges.push({
        id: edge.id,
        source: { kind: "input", portId: port.data.id },
        target: { nodeId: edge.target, portId: binding.data.data.handoff.targetPortId },
        order: 0,
      });
    }
  }
  for (const node of prompts) {
    const parsed = PromptInputSchema.safeParse(node);
    if (!parsed.success) {
      diagnostics.push({
        code: "invalid_definition",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node)],
        message: "文本输入包含不支持的字段或分组语义。",
      });
      continue;
    }
    const port = ExecutionPortDefinitionSchema.safeParse({
      id: promptPortId(node.id),
      valueType: parsed.data.data.valueType ?? "text",
      cardinality: "one",
      required: true,
    });
    if (!port.success) {
      diagnostics.push({
        code: "invalid_definition",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node), "id"],
        message: "输入节点 ID 不能形成稳定的执行端口。",
      });
      continue;
    }
    externalPorts.push(port.data);
    for (const edge of pipeline.edges.filter(
      (edge) => edge.source === node.id && !outputIds.has(edge.target) && !endIds.has(edge.target),
    )) {
      const binding = PromptEdgeSchema.safeParse(edge);
      if (!binding.success) {
        diagnostics.push({
          code: "invalid_binding",
          nodeId: node.id,
          path: ["pipeline", "edges", pipeline.edges.indexOf(edge)],
          message: "文本输入必须明确连接 output 到目标端口。",
        });
        continue;
      }
      externalEdges.push({
        id: edge.id,
        source: { kind: "input", portId: port.data.id },
        target: { nodeId: edge.target, portId: binding.data.data.handoff.targetPortId },
        order: 0,
      });
    }
  }
  const values = Result.fromThrowable(
    () => getCanvasExecutionInputs(pipeline),
    () => new Error("输入内容不符合 text/json 契约，请检查 JSON 格式和大小。"),
  )();
  if (values.isErr())
    diagnostics.push({
      code: "invalid_definition",
      path: ["pipeline", "nodes"],
      message: values.error.message,
    });
  if (diagnostics.length > 0) return { success: false, diagnostics };
  const baseNodes = pipeline.nodes.filter(
    (node) =>
      !isCompiledOutput(node) &&
      !promptIds.has(node.id) &&
      !startIds.has(node.id) &&
      !endIds.has(node.id),
  );
  const baseEdges = pipeline.edges.filter(
    (edge) =>
      !outputIds.has(edge.target) &&
      !outputIds.has(edge.source) &&
      !promptIds.has(edge.source) &&
      !startIds.has(edge.source) &&
      !endIds.has(edge.target) &&
      !endIds.has(edge.source),
  );
  const base: CanvasExecutionConversion =
    baseNodes.length === 0 &&
    baseEdges.length === 0 &&
    externalEdges.length === 0 &&
    (managed.length > 0 || httpOutputs.length > 0)
      ? {
          success: true,
          operations: [],
          diagnostics: [],
          definition: {
            name: pipeline.name,
            description: pipeline.description,
            sharedContext: pipeline.sharedContext,
            graph: { schemaVersion: 2, inputs: externalPorts, nodes: [], edges: [], outputs: [] },
            editor: {
              schemaVersion: 2,
              nodePositions: {},
              groups: [],
              viewport: { x: 0, y: 0, zoom: 1 },
            },
          },
        }
      : convertCanvasDraftToExecution({
          ...input,
          pipeline: { ...pipeline, nodes: baseNodes, edges: baseEdges },
          externalInputs: { ports: externalPorts, edges: externalEdges },
        });
  if (!base.success) return base;
  const definition = structuredClone(base.definition);
  const compiledOperations = [...base.operations];
  for (const [index, node] of managed.entries()) {
    const parsed = ManagedOutputSchema.safeParse(node);
    const incoming = pipeline.edges.filter((edge) => edge.target === node.id);
    const edge = OutputEdgeSchema.safeParse(incoming[0]);
    const revision = Object.hasOwn(operationRevisions, outputOperationId(node.id))
      ? operationRevisions[outputOperationId(node.id)]
      : undefined;
    if (
      !parsed.success ||
      incoming.length !== 1 ||
      !edge.success ||
      !Number.isSafeInteger(revision) ||
      revision! < 1
    ) {
      diagnostics.push({
        code: "invalid_binding",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node)],
        message:
          "运行产物需要文件名、一个明确连接到 input 的输入，以及固定修订；不能携带目录写入策略。",
      });
      continue;
    }
    const sourceNode = pipeline.nodes.find((candidate) => candidate.id === edge.data.source);
    const sourceOperationId =
      sourceNode?.data.nodeType === "operation" ? sourceNode.data.operationId : undefined;
    const sourceOperation = base.operations.find((operation) => operation.id === sourceOperationId);
    const sourcePort =
      (sourceNode?.data.nodeType === "prompt" || sourceNode?.data.nodeType === "start") &&
      edge.data.data.handoff.sourcePortId === "output"
        ? externalPorts.find((port) => port.id === promptPortId(sourceNode.id))
        : sourceOperation?.outputPorts.find(
            (port) => port.id === edge.data.data.handoff.sourcePortId,
          );
    const sourceDraft = operations.find((operation) => operation.id === sourceOperation?.id);
    const sourceOutput = sourceDraft?.config.outputs.find((port) => port.id === sourcePort?.id);
    if (
      !sourcePort ||
      sourcePort.cardinality !== "one" ||
      (!sourceOutput &&
        sourceNode?.data.nodeType !== "prompt" &&
        sourceNode?.data.nodeType !== "start") ||
      compiledOperations.some((operation) => operation.id === outputOperationId(node.id))
    ) {
      diagnostics.push({
        code: "invalid_binding",
        nodeId: node.id,
        path: ["pipeline", "edges", pipeline.edges.indexOf(incoming[0]!)],
        message:
          "运行产物必须明确连接一个单值输出（text/json/artifact），且输出步骤 ID 不能与 Operation 重复。",
      });
      continue;
    }
    const declaredMimeType = sourceOutput
      ? (sourceOutput.produces?.[0] ?? canvasOutputMimeTypes[sourceOutput.contentType][0]!)
      : sourcePort.valueType === "json"
        ? "application/json"
        : "text/plain";
    const mimeType =
      sourceOutput && declaredMimeType === "text/plain"
        ? (inferTextOutputMimeType(parsed.data.data.outputFileName) ?? declaredMimeType)
        : declaredMimeType;
    const writer = OperationRevisionSchema.safeParse({
      apiVersion: 2,
      id: outputOperationId(node.id),
      revision,
      name: node.data.label,
      inputPorts: [
        {
          id: "input",
          valueType: sourcePort.valueType,
          cardinality: "one",
          required: true,
          ...(sourcePort.valueType === "artifact" && sourcePort.mimeTypes?.length
            ? { mimeTypes: sourcePort.mimeTypes }
            : {}),
        },
      ],
      outputPorts: [
        {
          id: "file",
          valueType: "artifact",
          cardinality: "one",
          required: true,
          mimeTypes: [mimeType],
        },
      ],
      executor: {
        kind: "builtin",
        name: "write_artifact",
        config: { name: parsed.data.data.outputFileName, mimeType },
      },
    });
    if (!writer.success) {
      diagnostics.push({
        code: "invalid_definition",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node)],
        message: writer.error.message,
      });
      continue;
    }
    compiledOperations.push(writer.data);
    definition.graph.nodes.push({
      id: node.id,
      operation: { operationId: writer.data.id, revision: writer.data.revision },
      executionOverrides: {},
      failurePolicy: "required",
      retry: { maxAttempts: 1, retryableCodes: [] },
      checkpoint: false,
    });
    definition.graph.edges.push({
      id: edge.data.id,
      source:
        sourceNode?.data.nodeType === "prompt" || sourceNode?.data.nodeType === "start"
          ? { kind: "input", portId: sourcePort.id }
          : { kind: "node", nodeId: edge.data.source, portId: sourcePort.id },
      target: { nodeId: node.id, portId: "input" },
      order: 0,
    });
    definition.graph.outputs.push({
      port: { ...writer.data.outputPorts[0]!, id: `file_${index + 1}` },
      source: { nodeId: node.id, portId: "file" },
    });
    definition.editor.nodePositions[node.id] = node.position;
  }
  for (const [index, node] of httpOutputs.entries()) {
    const parsed = HttpOutputSchema.safeParse(node);
    const incoming = pipeline.edges.filter((edge) => edge.target === node.id);
    const edge = OutputEdgeSchema.safeParse(incoming[0]);
    const revision = Object.hasOwn(operationRevisions, outputOperationId(node.id))
      ? operationRevisions[outputOperationId(node.id)]
      : undefined;
    if (!parsed.success) {
      diagnostics.push({
        code: "invalid_definition",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node), "data", "httpUrl"],
        message: "HTTP 输出节点必须填写目标 URL。",
      });
      continue;
    }
    if (
      incoming.length !== 1 ||
      !edge.success ||
      !Number.isSafeInteger(revision) ||
      revision! < 1
    ) {
      diagnostics.push({
        code: "invalid_binding",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node)],
        message: "HTTP 输出节点需要一个明确连接到 input 的上游输出，以及固定修订。",
      });
      continue;
    }
    const sourceNode = pipeline.nodes.find((candidate) => candidate.id === edge.data.source);
    const sourceOperationId =
      sourceNode?.data.nodeType === "operation"
        ? sourceNode.data.operationId
        : sourceNode && isManagedOutput(sourceNode)
          ? outputOperationId(sourceNode.id)
          : undefined;
    const sourceOperation = compiledOperations.find(
      (operation) => operation.id === sourceOperationId,
    );
    const sourcePort =
      (sourceNode?.data.nodeType === "prompt" || sourceNode?.data.nodeType === "start") &&
      edge.data.data.handoff.sourcePortId === "output"
        ? externalPorts.find((port) => port.id === promptPortId(sourceNode.id))
        : sourceOperation?.outputPorts.find(
            (port) => port.id === edge.data.data.handoff.sourcePortId,
          );
    if (
      !sourcePort ||
      sourcePort.cardinality !== "one" ||
      compiledOperations.some((operation) => operation.id === outputOperationId(node.id))
    ) {
      diagnostics.push({
        code: "invalid_binding",
        nodeId: node.id,
        path: ["pipeline", "edges", pipeline.edges.indexOf(incoming[0]!)],
        message: "HTTP 输出节点必须连接一个有效的上游输出端口。",
      });
      continue;
    }
    const delivery = OperationRevisionSchema.safeParse({
      apiVersion: 2,
      id: outputOperationId(node.id),
      revision,
      name: node.data.label,
      inputPorts: [
        {
          id: "input",
          valueType: sourcePort.valueType,
          cardinality: "one",
          required: true,
          allowEmpty: sourcePort.allowEmpty,
          ...(sourcePort.mimeTypes ? { mimeTypes: sourcePort.mimeTypes } : {}),
        },
      ],
      outputPorts: [
        {
          id: "result",
          valueType: "json",
          cardinality: "one",
          required: true,
        },
      ],
      executor: {
        kind: "builtin",
        name: "http_delivery",
        config: {
          deliveryMode: "http",
          httpUrl: parsed.data.data.httpUrl,
          httpMethod: parsed.data.data.httpMethod ?? "POST",
          httpHeaders: parsed.data.data.httpHeaders ?? {},
          httpBodyMode: parsed.data.data.httpBodyMode ?? "json_envelope",
          httpTimeoutMs: parsed.data.data.httpTimeoutMs ?? 15_000,
        },
      },
    });
    if (!delivery.success) {
      diagnostics.push({
        code: "invalid_definition",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node)],
        message: delivery.error.message,
      });
      continue;
    }
    compiledOperations.push(delivery.data);
    definition.graph.nodes.push({
      id: node.id,
      operation: { operationId: delivery.data.id, revision: delivery.data.revision },
      executionOverrides: {},
      failurePolicy: parsed.data.data.failurePolicy ?? "required",
      retry: { maxAttempts: 1, retryableCodes: [] },
      checkpoint: false,
    });
    definition.graph.edges.push({
      id: edge.data.id,
      source:
        sourceNode?.data.nodeType === "prompt" || sourceNode?.data.nodeType === "start"
          ? { kind: "input", portId: sourcePort.id }
          : { kind: "node", nodeId: edge.data.source, portId: sourcePort.id },
      target: { nodeId: node.id, portId: "input" },
      order: 0,
    });
    definition.graph.outputs.push({
      port: { ...delivery.data.outputPorts[0]!, id: `http_${index + 1}` },
      source: { nodeId: node.id, portId: "result" },
    });
    definition.editor.nodePositions[node.id] = node.position;
  }
  // End nodes are pure lifecycle terminators: validate shape only, do not compile into I/O steps.
  for (const node of ends) {
    const parsed = EndTerminatorSchema.safeParse(node);
    if (!parsed.success) {
      diagnostics.push({
        code: "invalid_definition",
        nodeId: node.id,
        path: ["pipeline", "nodes", pipeline.nodes.indexOf(node)],
        message: "结束节点配置无效。",
      });
    }
  }
  if (diagnostics.length > 0) return { success: false, diagnostics };
  const verified = PipelineDefinitionContentSchema.safeParse(definition);
  if (!verified.success)
    return {
      success: false,
      diagnostics: [
        { code: "invalid_definition", path: ["definition"], message: verified.error.message },
      ],
    };

  return {
    success: true,
    operations: compiledOperations,
    definition: verified.data,
    diagnostics: [],
  };
};
