import { createHash } from "node:crypto";
import {
  ExecutionArtifactNameSchema,
  getLocalAgentRuntimeId,
  type AgentRuntime,
  type InputPort,
  type Operation,
  type PipelineData,
  type PipelineEdge,
  type PipelineNode,
} from "@repo/schemas";

export class CanvasCompilationError extends Error {
  readonly statusCode = 422;

  constructor(message: string) {
    super(message);
    this.name = "CanvasCompilationError";
  }
}

export interface AuthoringSkillSummary {
  id: string;
  name: string;
  label?: string;
  description?: string;
  sources?: readonly { path: string }[];
}

export interface LoadedSkillDocument {
  content: string;
  directory?: string;
  filePath?: string;
}

export interface AuthoringAgentSummary {
  id: string;
  name: string;
  defaultRuntime?: AgentRuntime | null;
  systemPrompt?: string | null;
}

const sanitizeIdentifierPart = (value: string): string =>
  value.replaceAll(/[^A-Za-z0-9._:-]/gu, "-").replaceAll(/^-+/gu, "");

const deriveAgentOperationId = (operationId: string, agentId: string): string => {
  const safeOp = sanitizeIdentifierPart(operationId) || "op";
  const safeAgent = sanitizeIdentifierPart(agentId) || "agent";
  const direct = `${safeOp}:agent:${safeAgent}`;
  if (direct.length <= 200) return direct;
  const hash = createHash("sha256").update(`${operationId}\0${agentId}`).digest("hex").slice(0, 16);

  return `${safeOp.slice(0, 170)}:agent:${hash}`;
};

const applyAgentHijackToOperation = (
  operation: Operation,
  agent: AuthoringAgentSummary,
  derivedId: string,
): Operation => {
  const executor = operation.config.executor;
  const agentSystemPrompt = agent.systemPrompt?.trim();
  if (!executor || executor.type !== "agent" || !agentSystemPrompt) {
    return operation;
  }

  const mergedSystemPrompt = [agentSystemPrompt, executor.systemPrompt?.trim()]
    .filter(Boolean)
    .join("\n\n");

  return {
    ...operation,
    id: derivedId,
    config: {
      ...operation.config,
      executor: {
        ...executor,
        systemPrompt: mergedSystemPrompt,
      },
    },
  };
};

const UNSUPPORTED_EDGE_KEYS = ["condition", "transform", "qualityGate", "dataContract"] as const;

const stripHandlePrefix = (handle: string | null | undefined, prefix: "input:" | "output:") => {
  if (!handle) return undefined;
  if (handle.startsWith(prefix)) {
    const portId = handle.slice(prefix.length).trim();

    return portId.length > 0 ? portId : undefined;
  }

  return undefined;
};

const toSafeArtifactName = (candidate: string | undefined, fallbackId: string): string => {
  const trimmed = candidate?.trim();
  if (trimmed && ExecutionArtifactNameSchema.safeParse(trimmed).success) {
    return trimmed;
  }
  const base = (trimmed || fallbackId)
    .replaceAll(/[\\/:*?"<>|\p{Cc}]/gu, "_")
    .replaceAll(/[. ]+$/gu, "")
    .trim();
  const normalized = base.length > 0 ? base : `${fallbackId}.md`;
  const withExtension = normalized.includes(".") ? normalized : `${normalized}.md`;
  if (ExecutionArtifactNameSchema.safeParse(withExtension).success) {
    return withExtension;
  }

  return "output.md";
};

const formatObjectInputPrompt = (node: PipelineNode): string | null => {
  if (node.data.nodeType === "folder") {
    const lines = [
      `[Folder] ${node.data.label}`,
      `Path: ${node.data.folderPath.trim() || "(unspecified)"}`,
      ...(node.data.excludedPaths?.length
        ? [`Excluded: ${node.data.excludedPaths.join(", ")}`]
        : []),
      ...(node.data.description?.trim() ? [`Description: ${node.data.description.trim()}`] : []),
    ];

    return lines.join("\n");
  }
  if (node.data.nodeType === "file") {
    const lines = [
      `[File] ${node.data.label}`,
      `Path: ${node.data.filePath.trim() || "(unspecified)"}`,
      ...(node.data.language?.trim() ? [`Language: ${node.data.language.trim()}`] : []),
      ...(node.data.description?.trim() ? [`Description: ${node.data.description.trim()}`] : []),
    ];

    return lines.join("\n");
  }
  if (node.data.nodeType === "github-project") {
    const repo = [node.data.owner.trim(), node.data.repo.trim()].filter(Boolean).join("/");
    const lines = [
      `[GitHub Project] ${node.data.label}`,
      `Repository: ${repo || "(unspecified)"}`,
      `Branch: ${node.data.branch?.trim() || "main"}`,
      ...(node.data.description?.trim() ? [`Description: ${node.data.description.trim()}`] : []),
    ];

    return lines.join("\n");
  }

  return null;
};

const buildSkillInstruction = (
  operation: Operation,
  skillId: string,
  skills: readonly AuthoringSkillSummary[],
  skillDocuments?: ReadonlyMap<string, LoadedSkillDocument>,
): string => {
  const skill = skills.find((entry) => entry.id === skillId || entry.name === skillId);
  const title = skill?.label?.trim() || skill?.name?.trim() || operation.name || skillId;
  const description = skill?.description?.trim() || operation.description.trim();
  const loaded =
    skillDocuments?.get(skillId) ??
    (skill ? (skillDocuments?.get(skill.id) ?? skillDocuments?.get(skill.name)) : undefined);

  if (loaded) {
    const header = [
      `Execute skill "${title}" (${skill?.name ?? skillId}).`,
      ...(loaded.directory ? [`Skill directory: ${loaded.directory}`] : []),
      ...(loaded.filePath ? [`Skill definition file: ${loaded.filePath}`] : []),
      "",
      "--- SKILL.md ---",
      loaded.content.trim(),
      "--- END SKILL.md ---",
    ];

    return header.join("\n");
  }

  return description
    ? `Execute skill "${title}" (${skill?.name ?? skillId}).\n\n${description}`
    : `Execute skill "${title}" (${skill?.name ?? skillId}).`;
};

const hasUnsupportedEdgeSemantics = (edge: PipelineEdge): boolean => {
  const data = edge.data as Record<string, unknown> | undefined;
  if (!data) return false;

  return UNSUPPORTED_EDGE_KEYS.some((key) => data[key] !== undefined);
};

const normalizeOperationExecutor = (
  operation: Operation,
  skills: readonly AuthoringSkillSummary[],
  skillDocuments?: ReadonlyMap<string, LoadedSkillDocument>,
): Operation => {
  const executor = operation.config.executor;
  if (!executor || executor.type !== "agent") return operation;

  if (executor.agentMode === "skill") {
    const instruction = buildSkillInstruction(
      operation,
      executor.skillId ?? operation.id,
      skills,
      skillDocuments,
    );

    return {
      ...operation,
      config: {
        ...operation.config,
        executor: {
          type: "agent",
          agentMode: "prompt",
          prompt: instruction,
          ...(executor.systemPrompt ? { systemPrompt: executor.systemPrompt } : {}),
          ...(executor.model ? { model: executor.model } : {}),
        },
      },
    };
  }

  if (executor.agent && executor.agent !== "codex") {
    const { agent: _ignoredAgent, ...restExecutor } = executor;

    return {
      ...operation,
      config: {
        ...operation.config,
        executor: restExecutor,
      },
    };
  }

  return operation;
};

const normalizeDefaultOperationOutputs = (operation: Operation): Operation => {
  const executor = operation.config.executor;
  if (!executor || executor.type !== "agent" || operation.config.outputs.length > 0) {
    return operation;
  }

  return {
    ...operation,
    config: {
      ...operation.config,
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
  };
};

/**
 * Adapts interactive Canvas authoring graphs (Folder/File/GitHub inputs, Skill operations,
 * empty default ports, local output nodes, geometric edges) into the strict v2 execution
 * contract without mutating persisted drafts or discarding unsupported execution semantics.
 */
export const normalizeAuthoringCanvas = (input: {
  pipeline: PipelineData;
  operations: readonly Operation[];
  skills?: readonly AuthoringSkillSummary[];
  skillDocuments?: ReadonlyMap<string, LoadedSkillDocument>;
  agents?: readonly AuthoringAgentSummary[];
}): { pipeline: PipelineData; operations: Operation[] } => {
  const skills = input.skills ?? [];
  const skillDocuments = input.skillDocuments;
  const agentsById = new Map((input.agents ?? []).map((agent) => [agent.id, agent]));
  const operationNodes = input.pipeline.nodes.filter((node) => node.data.nodeType === "operation");
  const hasDirectPromptToOutput = input.pipeline.edges.some((edge) => {
    const source = input.pipeline.nodes.find((node) => node.id === edge.source);
    const target = input.pipeline.nodes.find((node) => node.id === edge.target);

    return (
      (source?.data.nodeType === "start" ||
        source?.data.nodeType === "prompt" ||
        source?.data.nodeType === "folder" ||
        source?.data.nodeType === "file" ||
        source?.data.nodeType === "github-project") &&
      (target?.data.nodeType === "output-local-path" || target?.data.nodeType === "end")
    );
  });

  if (operationNodes.length === 0 && !hasDirectPromptToOutput) {
    throw new CanvasCompilationError("请至少添加一个操作节点后再运行。");
  }

  const normalizedOperationsMap = new Map<string, Operation>(
    input.operations.map((operation) => [
      operation.id,
      normalizeDefaultOperationOutputs(
        normalizeOperationExecutor(operation, skills, skillDocuments),
      ),
    ]),
  );

  const normalizedNodes: PipelineNode[] = input.pipeline.nodes.map((node) => {
    const formattedInput = formatObjectInputPrompt(node);
    if (formattedInput !== null) {
      const { type: _oldType, data: _oldData, ...restNode } = node;

      return {
        ...restNode,
        type: "prompt",
        data: {
          nodeType: "prompt",
          label: node.data.label,
          prompt: formattedInput,
          valueType: "text",
        },
      };
    }

    if (node.data.nodeType === "prompt") {
      const valueType = node.data.valueType ?? "text";
      if (node.data.prompt.trim().length === 0) {
        const fallbackPrompt =
          valueType === "json"
            ? "{}"
            : [
                `[Prompt] ${node.data.label.trim() || node.id}`,
                ...(node.data.description?.trim() ? [node.data.description.trim()] : []),
              ].join("\n");

        return {
          ...node,
          data: {
            ...node.data,
            prompt: fallbackPrompt,
            valueType,
          },
        };
      }
    }

    if (node.data.nodeType === "operation") {
      const baseData = node.data.checkpoint ? { ...node.data, checkpoint: false } : node.data;
      if (baseData.agentId) {
        const agent = agentsById.get(baseData.agentId);
        if (!agent) {
          throw new CanvasCompilationError(
            `操作节点「${baseData.label}」引用的智能体（${baseData.agentId}）不存在，请重新选择智能体或运行时。`,
          );
        }
        const resolvedRuntimeConfigId = agent.defaultRuntime
          ? getLocalAgentRuntimeId(agent.defaultRuntime)
          : baseData.executionOverrides?.runtimeConfigId;
        const baseOperation = normalizedOperationsMap.get(baseData.operationId);
        const needsPromptHijack = Boolean(
          baseOperation?.config.executor?.type === "agent" && agent.systemPrompt?.trim(),
        );
        const targetOperationId =
          needsPromptHijack && baseOperation
            ? deriveAgentOperationId(baseOperation.id, agent.id)
            : baseData.operationId;
        if (needsPromptHijack && baseOperation && !normalizedOperationsMap.has(targetOperationId)) {
          normalizedOperationsMap.set(
            targetOperationId,
            applyAgentHijackToOperation(baseOperation, agent, targetOperationId),
          );
        }

        const {
          agentId: _strippedAgentId,
          agentRuntime: _strippedAgentRuntime,
          ...cleanData
        } = baseData;
        const nextExecutionOverrides = resolvedRuntimeConfigId
          ? { ...cleanData.executionOverrides, runtimeConfigId: resolvedRuntimeConfigId }
          : cleanData.executionOverrides;

        return {
          ...node,
          data: {
            ...cleanData,
            operationId: targetOperationId,
            ...(nextExecutionOverrides ? { executionOverrides: nextExecutionOverrides } : {}),
          },
        };
      }

      if (baseData !== node.data) {
        return {
          ...node,
          data: baseData,
        };
      }
    }

    if (node.data.nodeType === "output-local-path") {
      const hasIncoming = input.pipeline.edges.some((edge) => edge.target === node.id);
      if (!hasIncoming) {
        throw new CanvasCompilationError(
          `输出节点「${node.data.label}」尚未连接到上游节点，请连线后再运行。`,
        );
      }
      if (node.data.storage !== "artifact" && node.data.storage !== "http") {
        const { data: _oldData, ...restNode } = node;

        return {
          ...restNode,
          data: {
            nodeType: "output-local-path",
            label: node.data.label,
            storage: "artifact",
            localPath: "",
            outputFileName: toSafeArtifactName(
              node.data.outputFileName,
              node.data.label || node.id,
            ),
          },
        };
      }
      if (node.data.storage === "http") {
        return {
          ...node,
          data: {
            ...node.data,
            localPath: "",
            outputMode: undefined,
          },
        };
      }
    }

    return node;
  });

  const nodeById = new Map(normalizedNodes.map((node) => [node.id, node]));

  const resolveSourceValueMime = (edge: PipelineEdge, sourcePortId: string): string => {
    const sourceNode = nodeById.get(edge.source);
    if (sourceNode?.data.nodeType === "start") {
      return sourceNode.data.payloadFormat === "json" ? "application/json" : "text/plain";
    }
    if (sourceNode?.data.nodeType === "prompt") {
      return sourceNode.data.valueType === "json" ? "application/json" : "text/plain";
    }
    if (sourceNode?.data.nodeType === "operation") {
      const sourceOp = normalizedOperationsMap.get(sourceNode.data.operationId);
      const outputPort = sourceOp?.config.outputs.find((port) => port.id === sourcePortId);
      if (outputPort?.contentType === "json") return "application/json";
    }

    return "text/plain";
  };

  const withHandoffEdges: PipelineEdge[] = input.pipeline.edges.map((edge) => {
    if (edge.data?.handoff || hasUnsupportedEdgeSemantics(edge)) return edge;
    const sourceNode = nodeById.get(edge.source);
    const targetNode = nodeById.get(edge.target);
    if (!sourceNode || !targetNode) return edge;

    const sourcePortId =
      sourceNode.data.nodeType === "start" || sourceNode.data.nodeType === "prompt"
        ? "output"
        : sourceNode.data.nodeType === "output-local-path"
          ? sourceNode.data.storage === "http"
            ? "result"
            : "file"
          : sourceNode.data.nodeType === "operation"
            ? (stripHandlePrefix(edge.sourceHandle, "output:") ??
              normalizedOperationsMap.get(sourceNode.data.operationId)?.config.outputs[0]?.id ??
              "output")
            : undefined;
    const targetPortId =
      targetNode.data.nodeType === "output-local-path" || targetNode.data.nodeType === "end"
        ? "input"
        : targetNode.data.nodeType === "operation"
          ? (stripHandlePrefix(edge.targetHandle, "input:") ??
            normalizedOperationsMap.get(targetNode.data.operationId)?.config.inputs[0]?.id ??
            "input")
          : undefined;

    if (!sourcePortId || !targetPortId) return edge;

    return {
      ...edge,
      data: {
        ...edge.data,
        label: edge.data?.label ?? "",
        handoff: {
          kind: "handoff",
          sourcePortId,
          targetPortId,
        },
      },
    };
  });

  const originalEmptyInputs = new Set(
    [...normalizedOperationsMap.values()]
      .filter((operation) => operation.config.inputs.length === 0)
      .map((operation) => operation.id),
  );
  const incomingCountByTargetNode = new Map<string, number>();

  const finalEdges: PipelineEdge[] = withHandoffEdges.map((edge) => {
    const targetNode = nodeById.get(edge.target);
    const handoff = edge.data?.handoff;
    if (!targetNode || targetNode.data.nodeType !== "operation" || !handoff) {
      return edge;
    }
    const operationId = targetNode.data.operationId;
    const operation = normalizedOperationsMap.get(operationId);
    if (!operation) return edge;

    const declaredInputIds = new Set(operation.config.inputs.map((port) => port.id));
    const shouldSynthesize =
      originalEmptyInputs.has(operationId) ||
      (handoff.targetPortId === "input" && !declaredInputIds.has("input"));
    if (!shouldSynthesize) return edge;

    const ordinal = (incomingCountByTargetNode.get(targetNode.id) ?? 0) + 1;
    incomingCountByTargetNode.set(targetNode.id, ordinal);
    const portId = ordinal === 1 ? "input" : `input_${ordinal}`;
    const mime = resolveSourceValueMime(edge, handoff.sourcePortId);

    if (!operation.config.inputs.some((port) => port.id === portId)) {
      const syntheticPort: InputPort = {
        id: portId,
        name: ordinal === 1 ? "Input" : `Input ${ordinal}`,
        kind: "prompt",
        accepts: [mime],
        required: false,
        cardinality: "one",
      };
      normalizedOperationsMap.set(operationId, {
        ...operation,
        config: {
          ...operation.config,
          inputs: [...operation.config.inputs, syntheticPort],
        },
      });
    }

    if (handoff.targetPortId === portId) return edge;

    return {
      ...edge,
      data: {
        ...edge.data,
        label: edge.data?.label ?? "",
        handoff: {
          ...handoff,
          targetPortId: portId,
        },
      },
    };
  });

  return {
    pipeline: {
      ...input.pipeline,
      nodes: normalizedNodes,
      edges: finalEdges,
    },
    operations: [...normalizedOperationsMap.values()],
  };
};
