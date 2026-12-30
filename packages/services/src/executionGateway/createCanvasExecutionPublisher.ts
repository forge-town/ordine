import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { ResultAsync } from "neverthrow";
import { z } from "zod/v4";
import {
  AgentRuntimeSchema,
  ExecutionOverridesSchema,
  ExecutionPortValuesSchema,
  ExecutionIdentifierSchema,
  ExecutionRequestIdSchema,
  ExecutionTriggerMetadataSchema,
  RunRequestInputSchema,
  PipelineDefinitionContentSchema,
  PipelineSchema,
  OperationSchema,
  type PipelineData,
  type Operation,
  type OperationRevision,
  type ExecutionOverrides,
  type ExecutionPortValues,
  type ExecutionTriggerMetadata,
} from "@repo/schemas";
import {
  compileCanvasExecution,
  getCanvasExecutionOperationIds,
  getCanvasExecutionInputs,
} from "../canvasExecution";
import { type createExecutionGateway, ExecutionGatewayError } from "./createExecutionGateway";
import { contentIdentity, createSubmissionRecovery } from "./submissionRecovery";
import type { PublishExecutionConfiguration } from "./createExecutionConfigurationPublisher";
import {
  CanvasCompilationError,
  normalizeAuthoringCanvas,
  type AuthoringAgentSummary,
  type AuthoringSkillSummary,
  type LoadedSkillDocument,
} from "./normalizeAuthoringCanvas";

const MAX_SKILL_DOC_BYTES = 128 * 1024;

const readSkillFile = async (filePath: string): Promise<LoadedSkillDocument | null> => {
  const info = await ResultAsync.fromPromise(stat(filePath), () => null);
  if (info.isErr() || !info.value?.isFile() || info.value.size > MAX_SKILL_DOC_BYTES) {
    return null;
  }
  const content = await ResultAsync.fromPromise(readFile(filePath, "utf8"), () => null);
  if (content.isErr() || !content.value?.trim()) return null;

  return {
    content: content.value,
    filePath,
    directory: dirname(filePath),
  };
};

const loadSkillDocuments = async (
  operations: readonly Operation[],
  skills: readonly AuthoringSkillSummary[],
): Promise<Map<string, LoadedSkillDocument>> => {
  const referencedSkillIds = new Set(
    operations.flatMap((operation) =>
      operation.config.executor?.type === "agent" &&
      operation.config.executor.agentMode === "skill" &&
      operation.config.executor.skillId
        ? [operation.config.executor.skillId]
        : [],
    ),
  );
  const documents = new Map<string, LoadedSkillDocument>();
  if (referencedSkillIds.size === 0) return documents;

  const hostRoots = [
    join(homedir(), ".codex", "skills"),
    join(homedir(), ".agents", "skills"),
    join(homedir(), ".claude", "skills"),
  ];

  for (const skillId of referencedSkillIds) {
    const skill = skills.find((entry) => entry.id === skillId || entry.name === skillId);
    const candidateFiles: string[] = [];

    for (const source of skill?.sources ?? []) {
      const trimmed = source.path.trim();
      if (!trimmed) continue;
      if (trimmed.toLowerCase().endsWith(".md")) {
        candidateFiles.push(trimmed);
      } else {
        candidateFiles.push(join(trimmed, "SKILL.md"));
      }
    }

    const nameCandidates = [
      ...new Set([skill?.name, skill?.id, skillId].filter(Boolean)),
    ] as string[];
    for (const name of nameCandidates) {
      if (name.includes("/") || name.includes("\\") || name.includes("..")) continue;
      for (const root of hostRoots) {
        candidateFiles.push(join(root, name, "SKILL.md"));
      }
    }

    for (const filePath of candidateFiles) {
      const loaded = await readSkillFile(filePath);
      if (loaded) {
        documents.set(skillId, loaded);
        if (skill) {
          documents.set(skill.id, loaded);
          documents.set(skill.name, loaded);
        }
        break;
      }
    }
  }

  return documents;
};

type Gateway = ReturnType<typeof createExecutionGateway>;
const unwrap = <T>(result: { isErr: () => boolean; error?: Error; value?: T }): T => {
  if (result.isErr()) throw result.error;

  return result.value!;
};
const operationContent = (operation: OperationRevision) =>
  contentIdentity({ ...operation, revision: 0 });
const PublishInputSchema = z.strictObject({
  pipelineId: ExecutionIdentifierSchema,
  expectedRevision: z.number().int().nonnegative().optional(),
  expectedOperationRevisions: z.record(z.string(), z.number().int().nonnegative()).optional(),
  executionOverrides: ExecutionOverridesSchema.optional(),
});
const PrepareInputSchema = PublishInputSchema.extend({
  requestId: ExecutionRequestIdSchema,
  inputs: ExecutionPortValuesSchema.optional(),
  triggeredBy: ExecutionTriggerMetadataSchema.optional(),
});

export const createCanvasExecutionPublisher = (options: {
  gateway: Gateway;
  readPipeline: (id: string) => Promise<unknown>;
  readOperations: () => Promise<unknown>;
  readSkills?: () => Promise<unknown>;
  readAgents?: () => Promise<unknown>;
  normalizeAuthoringCanvas?: boolean;
  publishConfiguration?: PublishExecutionConfiguration;
}) => {
  const publish = async (rawInput: {
    pipelineId: string;
    expectedRevision?: number;
    expectedOperationRevisions?: Record<string, number>;
    executionOverrides?: ExecutionOverrides;
  }) => {
    const input = PublishInputSchema.parse(rawInput);
    const [rawPipeline, rawOperations, rawSkills, rawAgents, currentResult, headsResult] =
      await Promise.all([
        options.readPipeline(input.pipelineId),
        options.readOperations(),
        options.readSkills ? options.readSkills() : Promise.resolve([]),
        options.readAgents ? options.readAgents() : Promise.resolve([]),
        options.gateway.getPipeline(input.pipelineId),
        options.gateway.listOperations(),
      ]);
    const pipeline = { ...PipelineSchema.parse(rawPipeline), ...(rawPipeline as PipelineData) };
    if (pipeline.id !== input.pipelineId) throw new Error("作者流程 ID 与发布目标不匹配。");
    if (!Array.isArray(rawOperations)) throw new Error("Operation 列表无法读取。");
    const referencedIds = new Set(
      pipeline.nodes.flatMap((node) =>
        node.data.nodeType === "operation" ? [node.data.operationId] : [],
      ),
    );
    const referenced = rawOperations.filter(
      (record) => record && typeof record === "object" && referencedIds.has(record.id),
    );
    const rawNormalizedOperations = referenced.map((operation) => {
      const { sourceSkillId, description, ...fields } = operation as Record<string, unknown>;
      const normalized = {
        ...fields,
        description: description ?? "",
        ...(sourceSkillId == null ? {} : { sourceSkillId }),
      };

      return { ...OperationSchema.parse(normalized), ...(normalized as Operation) };
    });
    const skills: AuthoringSkillSummary[] = Array.isArray(rawSkills)
      ? rawSkills.flatMap((entry) => {
          if (!entry || typeof entry !== "object") return [];
          const record = entry as Record<string, unknown>;
          if (typeof record.id !== "string" || typeof record.name !== "string") return [];
          const rawSources = Array.isArray(record.sources)
            ? record.sources.flatMap((source) =>
                source &&
                typeof source === "object" &&
                typeof (source as { path?: unknown }).path === "string"
                  ? [{ path: (source as { path: string }).path }]
                  : [],
              )
            : [];

          return [
            {
              id: record.id,
              name: record.name,
              ...(typeof record.label === "string" ? { label: record.label } : {}),
              ...(typeof record.description === "string"
                ? { description: record.description }
                : {}),
              ...(rawSources.length > 0 ? { sources: rawSources } : {}),
            },
          ];
        })
      : [];
    const agents: AuthoringAgentSummary[] = Array.isArray(rawAgents)
      ? rawAgents.flatMap((entry) => {
          if (!entry || typeof entry !== "object") return [];
          const record = entry as Record<string, unknown>;
          if (typeof record.id !== "string" || typeof record.name !== "string") return [];
          const parsedRuntime = AgentRuntimeSchema.safeParse(record.defaultRuntime);

          return [
            {
              id: record.id,
              name: record.name,
              defaultRuntime: parsedRuntime.success ? parsedRuntime.data : null,
              systemPrompt: typeof record.systemPrompt === "string" ? record.systemPrompt : null,
            },
          ];
        })
      : [];
    const skillDocuments = options.normalizeAuthoringCanvas
      ? await loadSkillDocuments(rawNormalizedOperations, skills)
      : undefined;
    const { pipeline: effectivePipeline, operations } = options.normalizeAuthoringCanvas
      ? normalizeAuthoringCanvas({
          pipeline: { ...pipeline, timeoutMs: null },
          operations: rawNormalizedOperations,
          skills,
          skillDocuments,
          agents,
        })
      : { pipeline: { ...pipeline, timeoutMs: null }, operations: rawNormalizedOperations };
    const executionOverrides = ExecutionOverridesSchema.parse({
      ...(pipeline.timeoutMs === null ? {} : { activeRunTimeoutMs: pipeline.timeoutMs }),
      ...input.executionOverrides,
    });
    const heads = unwrap<OperationRevision[]>(headsResult);
    if (
      currentResult.isErr() &&
      !(
        currentResult.error instanceof ExecutionGatewayError &&
        currentResult.error.statusCode === 404
      )
    )
      throw currentResult.error;
    const current = currentResult.isOk() ? currentResult.value : undefined;
    const expectedRevision = input.expectedRevision ?? current?.revision ?? 0;
    if (expectedRevision !== (current?.revision ?? 0))
      throw new Error("已发布流程发生变化，请重新载入后再提交。");
    const operationIds = getCanvasExecutionOperationIds(effectivePipeline);
    const bindings = Object.fromEntries(
      operationIds.map((id) => {
        const head = heads.find((operation) => operation.id === id);
        const expected = input.expectedOperationRevisions?.[id] ?? head?.revision ?? 0;
        if (expected !== (head?.revision ?? 0))
          throw new Error(`Operation ${id} 的修订已变化，请重新载入。`);

        return [id, expected + 1];
      }),
    );
    // Authoring timeout is a run preference, not an executable graph property.
    const converted = compileCanvasExecution({
      pipeline: effectivePipeline,
      operations,
      operationRevisions: bindings,
    });
    if (!converted.success)
      throw new CanvasCompilationError(
        converted.diagnostics
          .map(
            (item) =>
              `${item.nodeId ?? item.operationId ?? "流程"} · ${item.path.join(".")}: ${item.message}`,
          )
          .join("\n"),
      );
    if (
      options.publishConfiguration &&
      converted.operations.some((operation) => operation.executor.kind === "agent")
    ) {
      const agentIds = new Set(
        converted.operations
          .filter((operation) => operation.executor.kind === "agent")
          .map((operation) => operation.id),
      );
      const configuration = await options.publishConfiguration(
        converted.operations,
        executionOverrides,
        converted.definition.graph.nodes
          .filter((node) => agentIds.has(node.operation.operationId))
          .map((node) => node.executionOverrides),
      );
      if (configuration.isErr()) throw configuration.error;
    }
    const published = new Map<string, OperationRevision>();
    for (const candidate of converted.operations) {
      const head = heads.find((operation) => operation.id === candidate.id);
      if (head && operationContent(head) === operationContent(candidate))
        published.set(head.id, head);
      else {
        const saved = await options.gateway.saveOperation({
          apiVersion: 2,
          expectedRevision: head?.revision ?? 0,
          operation: candidate,
        });
        published.set(candidate.id, unwrap<OperationRevision>(saved));
      }
    }
    const definition = PipelineDefinitionContentSchema.parse({
      ...converted.definition,
      graph: {
        ...converted.definition.graph,
        nodes: converted.definition.graph.nodes.map((node) => ({
          ...node,
          operation: {
            ...node.operation,
            revision: published.get(node.operation.operationId)!.revision,
          },
        })),
      },
    });
    const inputs = getCanvasExecutionInputs(effectivePipeline);
    if (
      current &&
      contentIdentity(PipelineDefinitionContentSchema.strip().parse(current)) ===
        contentIdentity(definition)
    )
      return { pipeline: current, executionOverrides, inputs };
    const saved = await options.gateway.savePipeline({
      apiVersion: 2,
      pipelineId: input.pipelineId,
      expectedRevision,
      definition,
    });
    if (saved.isErr()) throw saved.error;

    return { pipeline: saved.value, executionOverrides, inputs };
  };
  const pendingTriggers = new Map<string, ExecutionTriggerMetadata>();
  const recover = createSubmissionRecovery({
    lookup: async (requestId) => unwrap(await options.gateway.getRequest(requestId)),
    isNotFound: (error) => error instanceof ExecutionGatewayError && error.statusCode === 404,
    submit: async ({ pipelineId, requestId, expectedRevision, inputs, executionOverrides }) => {
      const triggeredBy = pendingTriggers.get(requestId);

      return unwrap(
        await options.gateway.submitPipeline({
          pipelineId,
          requestId,
          expectedRevision,
          inputs,
          executionOverrides,
          ...(triggeredBy ? { triggeredBy } : {}),
        }),
      );
    },
  });

  return {
    publish: (input: Parameters<typeof publish>[0]) =>
      ResultAsync.fromPromise(publish(input), (cause) =>
        cause instanceof Error ? cause : new Error("流程发布失败。"),
      ),
    prepare: (
      input: Parameters<typeof publish>[0] & {
        requestId: string;
        inputs?: ExecutionPortValues;
        triggeredBy?: ExecutionTriggerMetadata;
      },
    ) =>
      ResultAsync.fromPromise(
        (async () => {
          const parsed = PrepareInputSchema.parse(input);
          const { requestId, inputs, triggeredBy, ...publishInput } = parsed;
          if (triggeredBy) pendingTriggers.set(requestId, triggeredBy);

          const receipt = await recover(requestId, parsed, async () => {
            const saved = await publish(publishInput);
            const declaredInputs = saved.pipeline.graph.inputs.map((port) => port.id);
            const unknownInputs = Object.keys(inputs ?? {}).filter(
              (id) => !declaredInputs.includes(id),
            );
            if (unknownInputs.length > 0)
              throw new Error(
                `Unknown Pipeline input ports: ${unknownInputs.join(", ")}. Declared Pipeline inputs: ${declaredInputs.join(", ") || "none"}. Omit inputs to use saved Prompt values; Operation input port ids are not Pipeline input ids.`,
              );

            return RunRequestInputSchema.parse({
              apiVersion: 2,
              pipelineId: saved.pipeline.id,
              requestId,
              expectedRevision: saved.pipeline.revision,
              executionOverrides: saved.executionOverrides,
              inputs: { ...saved.inputs, ...inputs },
            });
          });
          pendingTriggers.delete(requestId);

          return receipt;
        })(),
        (cause) => (cause instanceof Error ? cause : new Error("流程提交失败。")),
      ),
  };
};
