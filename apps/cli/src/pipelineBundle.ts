import {
  OperationSchema,
  PipelineSchema,
  StrictOperationConfigSchema,
  type Operation,
  type PipelineData,
} from "@repo/schemas";
import { z } from "zod/v4";

export interface ValidationIssue {
  severity: "error" | "warning";
  code: string;
  path: string;
  message: string;
}

export interface NormalizedPipelineBundle {
  schemaVersion: 1;
  operations: Operation[];
  pipeline: PipelineData;
}

export interface BundleValidationResult {
  ok: boolean;
  bundle: NormalizedPipelineBundle | null;
  issues: ValidationIssue[];
  summary: {
    pipelineId: string | null;
    pipelineName: string | null;
    workspaceId: string | null;
    nodeCount: number;
    edgeCount: number;
    bundledOperationCount: number;
    referencedOperationIds: string[];
    missingOperationIds: string[];
  };
}

const RawBundleEnvelopeSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  operations: z.array(z.unknown()).default([]),
  pipeline: z.unknown(),
});

const fillPipelineDefaults = (
  rawPipeline: unknown,
  workspaceOverride?: string,
): Record<string, unknown> | null => {
  if (!rawPipeline || typeof rawPipeline !== "object" || Array.isArray(rawPipeline)) {
    return null;
  }
  const record = rawPipeline as Record<string, unknown>;
  const now = new Date().toISOString();

  return {
    description: "",
    sharedContext: "",
    tags: [],
    timeoutMs: null,
    status: "draft",
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...record,
    workspaceId:
      workspaceOverride ??
      (typeof record.workspaceId === "string" && record.workspaceId.trim().length > 0
        ? record.workspaceId
        : "default"),
  };
};

export const normalizeOperationForSchema = (
  rawOperation: unknown,
  workspaceId?: string,
): Record<string, unknown> | null => {
  if (!rawOperation || typeof rawOperation !== "object" || Array.isArray(rawOperation)) {
    return null;
  }
  const record = { ...(rawOperation as Record<string, unknown>) };
  if (record.sourceSkillId === null) delete record.sourceSkillId;
  if (record.meta === null) delete record.meta;

  return {
    description: "",
    ...record,
    workspaceId:
      typeof record.workspaceId === "string" && record.workspaceId.trim().length > 0
        ? record.workspaceId
        : (workspaceId ?? "default"),
  };
};

const fillOperationDefaults = (
  rawOperation: unknown,
  workspaceId: string,
): Record<string, unknown> | null => normalizeOperationForSchema(rawOperation, workspaceId);

const detectCycle = (
  nodeIds: readonly string[],
  edges: readonly { source: string; target: string }[],
) => {
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  for (const id of nodeIds) {
    inDegree.set(id, 0);
    adjacency.set(id, []);
  }
  for (const edge of edges) {
    if (!inDegree.has(edge.source) || !inDegree.has(edge.target)) continue;
    adjacency.get(edge.source)!.push(edge.target);
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1);
  }
  const queue = [...inDegree.entries()].filter(([, degree]) => degree === 0).map(([id]) => id);
  const visited: string[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    visited.push(current);
    for (const neighbor of adjacency.get(current) ?? []) {
      const nextDegree = (inDegree.get(neighbor) ?? 1) - 1;
      inDegree.set(neighbor, nextDegree);
      if (nextDegree === 0) queue.push(neighbor);
    }
  }

  return visited.length !== nodeIds.length;
};

export const validatePipelineBundle = (
  input: unknown,
  options: {
    workspaceId?: string;
    knownRemoteOperationIds?: ReadonlySet<string>;
    requireOperationsResolved?: boolean;
  } = {},
): BundleValidationResult => {
  const issues: ValidationIssue[] = [];
  const emptySummary = {
    pipelineId: null,
    pipelineName: null,
    workspaceId: null,
    nodeCount: 0,
    edgeCount: 0,
    bundledOperationCount: 0,
    referencedOperationIds: [] as string[],
    missingOperationIds: [] as string[],
  };

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    issues.push({
      severity: "error",
      code: "INVALID_BUNDLE_ROOT",
      path: "$",
      message:
        "Input must be a JSON object containing either a Pipeline Bundle ({ operations, pipeline }) or a Pipeline definition.",
    });

    return { ok: false, bundle: null, issues, summary: emptySummary };
  }

  const root = input as Record<string, unknown>;
  const isEnvelope = Object.hasOwn(root, "pipeline");
  const rawBundle = isEnvelope
    ? RawBundleEnvelopeSchema.safeParse(root)
    : {
        success: true as const,
        data: { schemaVersion: 1 as const, operations: [], pipeline: root },
      };

  if (!rawBundle.success) {
    for (const issue of rawBundle.error.issues) {
      issues.push({
        severity: "error",
        code: "INVALID_BUNDLE_ENVELOPE",
        path: issue.path.join(".") || "$",
        message: issue.message,
      });
    }

    return { ok: false, bundle: null, issues, summary: emptySummary };
  }

  const normalizedPipelineInput = fillPipelineDefaults(
    rawBundle.data.pipeline,
    options.workspaceId,
  );
  if (!normalizedPipelineInput) {
    issues.push({
      severity: "error",
      code: "INVALID_PIPELINE",
      path: "pipeline",
      message: "pipeline must be a JSON object.",
    });

    return { ok: false, bundle: null, issues, summary: emptySummary };
  }

  const parsedPipeline = PipelineSchema.safeParse(normalizedPipelineInput);
  if (!parsedPipeline.success) {
    for (const issue of parsedPipeline.error.issues) {
      issues.push({
        severity: "error",
        code: "PIPELINE_SCHEMA_ERROR",
        path: `pipeline.${issue.path.join(".")}`,
        message: issue.message,
      });
    }
  }

  const targetWorkspaceId =
    options.workspaceId ??
    (parsedPipeline.success ? (parsedPipeline.data.workspaceId ?? "default") : "default");

  const parsedOperations: Operation[] = [];
  const seenOperationIds = new Set<string>();
  for (const [index, rawOperation] of rawBundle.data.operations.entries()) {
    const filled = fillOperationDefaults(rawOperation, targetWorkspaceId);
    if (!filled) {
      issues.push({
        severity: "error",
        code: "OPERATION_SCHEMA_ERROR",
        path: `operations[${index}]`,
        message: "Operation entry must be a JSON object.",
      });
      continue;
    }
    const parsedOp = OperationSchema.safeParse(filled);
    if (!parsedOp.success) {
      for (const issue of parsedOp.error.issues) {
        issues.push({
          severity: "error",
          code: "OPERATION_SCHEMA_ERROR",
          path: `operations[${index}].${issue.path.join(".")}`,
          message: issue.message,
        });
      }
      continue;
    }
    const strictConfig = StrictOperationConfigSchema.safeParse(parsedOp.data.config);
    if (!strictConfig.success) {
      for (const issue of strictConfig.error.issues) {
        issues.push({
          severity: "error",
          code: "OPERATION_CONFIG_STRICT_ERROR",
          path: `operations[${index}].config.${issue.path.join(".")}`,
          message: issue.message,
        });
      }
    }
    if (seenOperationIds.has(parsedOp.data.id)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_OPERATION_ID",
        path: `operations[${index}].id`,
        message: `Duplicate operation id "${parsedOp.data.id}" in bundle.`,
      });
    }
    seenOperationIds.add(parsedOp.data.id);

    const executor = parsedOp.data.config.executor;
    if (executor?.type === "script" && !executor.command?.trim()) {
      issues.push({
        severity: "error",
        code: "SCRIPT_COMMAND_REQUIRED",
        path: `operations[${index}].config.executor.command`,
        message: `Script operation "${parsedOp.data.id}" must provide a non-empty command.`,
      });
    }
    if (executor?.type === "agent") {
      if (executor.agentMode === "prompt" && !executor.prompt?.trim()) {
        issues.push({
          severity: "error",
          code: "AGENT_PROMPT_REQUIRED",
          path: `operations[${index}].config.executor.prompt`,
          message: `Prompt-mode agent operation "${parsedOp.data.id}" must provide a non-empty prompt.`,
        });
      }
      if (executor.agentMode === "skill" && !executor.skillId?.trim()) {
        issues.push({
          severity: "error",
          code: "AGENT_SKILL_REQUIRED",
          path: `operations[${index}].config.executor.skillId`,
          message: `Skill-mode agent operation "${parsedOp.data.id}" must provide a skillId.`,
        });
      }
    }

    parsedOperations.push({
      ...parsedOp.data,
      workspaceId: targetWorkspaceId,
    });
  }

  if (!parsedPipeline.success) {
    return {
      ok: false,
      bundle: null,
      issues,
      summary: {
        ...emptySummary,
        bundledOperationCount: parsedOperations.length,
      },
    };
  }

  const pipeline: PipelineData = {
    ...parsedPipeline.data,
    workspaceId: targetWorkspaceId,
  };

  const nodeIds = new Set<string>();
  const referencedOperationIds = new Set<string>();
  for (const [index, node] of pipeline.nodes.entries()) {
    if (nodeIds.has(node.id)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_NODE_ID",
        path: `pipeline.nodes[${index}].id`,
        message: `Duplicate node id "${node.id}".`,
      });
    }
    nodeIds.add(node.id);
    if (node.type !== node.data.nodeType) {
      issues.push({
        severity: "error",
        code: "NODE_TYPE_MISMATCH",
        path: `pipeline.nodes[${index}]`,
        message: `Node "${node.id}" has type "${node.type}" but data.nodeType is "${node.data.nodeType}".`,
      });
    }
    if (node.data.nodeType === "operation") {
      if (node.data.operationId.trim()) {
        referencedOperationIds.add(node.data.operationId);
      } else {
        issues.push({
          severity: "error",
          code: "EMPTY_OPERATION_ID",
          path: `pipeline.nodes[${index}].data.operationId`,
          message: `Operation node "${node.id}" must reference a non-empty operationId.`,
        });
      }
    }
  }

  const edgeIds = new Set<string>();
  for (const [index, edge] of pipeline.edges.entries()) {
    if (edgeIds.has(edge.id)) {
      issues.push({
        severity: "error",
        code: "DUPLICATE_EDGE_ID",
        path: `pipeline.edges[${index}].id`,
        message: `Duplicate edge id "${edge.id}".`,
      });
    }
    edgeIds.add(edge.id);
    if (!nodeIds.has(edge.source)) {
      issues.push({
        severity: "error",
        code: "EDGE_SOURCE_NOT_FOUND",
        path: `pipeline.edges[${index}].source`,
        message: `Edge "${edge.id}" references unknown source node "${edge.source}".`,
      });
    }
    if (!nodeIds.has(edge.target)) {
      issues.push({
        severity: "error",
        code: "EDGE_TARGET_NOT_FOUND",
        path: `pipeline.edges[${index}].target`,
        message: `Edge "${edge.id}" references unknown target node "${edge.target}".`,
      });
    }
    if (edge.source === edge.target) {
      issues.push({
        severity: "error",
        code: "EDGE_SELF_LOOP",
        path: `pipeline.edges[${index}]`,
        message: `Edge "${edge.id}" cannot connect node "${edge.source}" to itself.`,
      });
    }
  }

  if (detectCycle([...nodeIds], pipeline.edges)) {
    issues.push({
      severity: "error",
      code: "GRAPH_CYCLE",
      path: "pipeline.edges",
      message: "Pipeline graph contains a cycle; Ordine pipelines must be a DAG.",
    });
  }

  const missingOperationIds = [...referencedOperationIds].filter(
    (opId) => !seenOperationIds.has(opId) && !options.knownRemoteOperationIds?.has(opId),
  );
  for (const missingId of missingOperationIds) {
    issues.push({
      severity: options.requireOperationsResolved ? "error" : "warning",
      code: "OPERATION_NOT_IN_BUNDLE",
      path: "operations",
      message: options.requireOperationsResolved
        ? `Operation "${missingId}" is referenced by the pipeline but not found in bundle.operations or on the target Ordine server.`
        : `Operation "${missingId}" is not in bundle.operations (must already exist on the target server when pushing).`,
    });
  }

  if (!pipeline.nodes.some((node) => node.type === "start")) {
    issues.push({
      severity: "warning",
      code: "MISSING_START_NODE",
      path: "pipeline.nodes",
      message: "Pipeline does not contain a 'start' node.",
    });
  }
  if (!pipeline.nodes.some((node) => node.type === "end")) {
    issues.push({
      severity: "warning",
      code: "MISSING_END_NODE",
      path: "pipeline.nodes",
      message: "Pipeline does not contain an 'end' node.",
    });
  }

  const hasErrors = issues.some((issue) => issue.severity === "error");

  return {
    ok: !hasErrors,
    bundle: hasErrors
      ? null
      : {
          schemaVersion: 1,
          operations: parsedOperations,
          pipeline,
        },
    issues,
    summary: {
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      workspaceId: pipeline.workspaceId ?? "default",
      nodeCount: pipeline.nodes.length,
      edgeCount: pipeline.edges.length,
      bundledOperationCount: parsedOperations.length,
      referencedOperationIds: [...referencedOperationIds],
      missingOperationIds,
    },
  };
};

export const buildPipelinePreviewUrl = (
  pipelineId: string,
  options: { webUrl?: string; remoteName?: string } = {},
  environment: NodeJS.ProcessEnv = process.env,
): string => {
  const base = (
    options.webUrl?.trim() ||
    environment.ORDINE_WEB_URL?.trim() ||
    "http://localhost:9431"
  ).replace(/\/+$/u, "");
  const query = new URLSearchParams({ id: pipelineId });
  if (options.remoteName) {
    query.set("remote", options.remoteName);
  }

  return `${base}/canvas?${query.toString()}`;
};

export const buildJobPreviewUrl = (
  jobId: string,
  options: { webUrl?: string; remoteName?: string } = {},
  environment: NodeJS.ProcessEnv = process.env,
): string => {
  const base = (
    options.webUrl?.trim() ||
    environment.ORDINE_WEB_URL?.trim() ||
    "http://localhost:9431"
  ).replace(/\/+$/u, "");
  const query = new URLSearchParams();
  if (options.remoteName) {
    query.set("remote", options.remoteName);
  }
  const suffix = query.toString();

  return `${base}/pipelines/jobs/${encodeURIComponent(jobId)}${suffix ? `?${suffix}` : ""}`;
};
