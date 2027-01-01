import { Result } from "neverthrow";
import { z } from "zod/v4";
import {
  OrderStepExecutorSchema,
  type Order,
  type OrderStep,
  type OrderStepExecutor,
} from "@repo/schemas";

export interface OrderCapabilityAgent {
  id: string;
  name: string;
  avatar?: string | null;
  description: string;
  defaultRuntime: string | null;
  defaultModel: string | null;
  systemPrompt: string | null;
  capabilities: Array<{ name: string; description: string }>;
  allowedSkillIds: string[];
  allowedTools: string[];
  tags: string[];
}

export interface OrderCapabilitySnapshot {
  pipelines: Array<{ id: string; name: string; description: string }>;
  operations: Array<{ id: string; name: string; description: string }>;
  skills: Array<{ id: string; name: string; description: string }>;
  agents?: OrderCapabilityAgent[];
  runtimes: Array<{
    id: string;
    name: string;
    type: string;
    models: string[];
  }>;
}

const PlannedStepDraftSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  title: z.string().trim().min(1).max(200),
  objective: z.string().trim().min(1).max(4000),
  dependsOn: z.array(z.string().trim().min(1)).optional().default([]),
  executor: OrderStepExecutorSchema,
});
export type PlannedStepDraft = z.infer<typeof PlannedStepDraftSchema>;

const InitialPlanOutputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("plan"),
    title: z.string().trim().min(1).max(160).optional(),
    rationale: z.string().trim().min(1).max(4000).optional(),
    steps: z.array(PlannedStepDraftSchema).min(1).max(12),
  }),
  z.object({
    action: z.literal("ask_user"),
    question: z.string().trim().min(1).max(2000),
  }),
]);
export type InitialPlanOutput = z.infer<typeof InitialPlanOutputSchema>;

const ReplanOutputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("replace_steps"),
    reason: z.string().trim().min(1).max(1000).optional(),
    steps: z.array(PlannedStepDraftSchema).min(1).max(12),
  }),
  z.object({
    action: z.literal("ask_user"),
    question: z.string().trim().min(1).max(2000),
  }),
  z.object({
    action: z.literal("complete"),
    summary: z.string().trim().min(1).max(8000),
  }),
  z.object({
    action: z.literal("fail"),
    reason: z.string().trim().min(1).max(2000),
  }),
]);
export type ReplanOutput = z.infer<typeof ReplanOutputSchema>;

export const deriveOrderTitle = (goal: string, explicitTitle?: string): string => {
  if (explicitTitle?.trim()) return explicitTitle.trim().slice(0, 120);
  const firstLine = goal
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  const candidate = (firstLine ?? goal.trim()).replace(/^[#*\-\d.\s]+/u, "").trim();
  if (candidate.length <= 48) return candidate || "未命名指令";

  return `${candidate.slice(0, 46)}…`;
};

const extractJsonCandidates = (raw: string): string[] => {
  const candidates: string[] = [];
  const fencedPattern = /```(?:json)?\s*([\s\S]*?)```/giu;
  for (const match of raw.matchAll(fencedPattern)) {
    const inner = match[1]?.trim();
    if (inner) candidates.push(inner);
  }
  const trimmed = raw.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    candidates.push(trimmed);
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  return candidates;
};

const parseJsonObject = (raw: string): unknown | null => {
  for (const candidate of extractJsonCandidates(raw)) {
    const parsed = Result.fromThrowable(
      () => JSON.parse(candidate) as unknown,
      () => null,
    )();
    if (parsed.isOk() && parsed.value && typeof parsed.value === "object") {
      return parsed.value;
    }
  }

  return null;
};

const sanitizeStepExecutor = (
  executor: OrderStepExecutor,
  capabilities: OrderCapabilitySnapshot,
  fallbackObjective: string,
): OrderStepExecutor => {
  if (executor.kind === "pipeline") {
    const pipeline = capabilities.pipelines.find((item) => item.id === executor.pipelineId);
    if (pipeline) {
      return {
        ...executor,
        pipelineName: pipeline.name,
      };
    }

    return {
      kind: "runtime",
      prompt: fallbackObjective,
    };
  }
  if (executor.kind === "operation") {
    const operation = capabilities.operations.find((item) => item.id === executor.operationId);
    if (operation) {
      return {
        ...executor,
        operationName: operation.name,
      };
    }

    return {
      kind: "runtime",
      prompt: fallbackObjective,
    };
  }
  if (executor.kind === "skill") {
    const skill = capabilities.skills.find((item) => item.id === executor.skillId);
    if (skill) {
      return {
        ...executor,
        skillName: skill.name,
      };
    }

    return {
      kind: "runtime",
      ...(executor.runtimeConfigId ? { runtimeConfigId: executor.runtimeConfigId } : {}),
      ...(executor.model ? { model: executor.model } : {}),
      prompt: executor.prompt,
    };
  }
  if (executor.kind === "agent") {
    const agent = (capabilities.agents ?? []).find((item) => item.id === executor.agentId);
    if (agent) {
      const explicitRuntime = executor.runtimeConfigId
        ? capabilities.runtimes.find((item) => item.id === executor.runtimeConfigId)
        : undefined;
      const defaultRuntime =
        !explicitRuntime && agent.defaultRuntime
          ? capabilities.runtimes.find((item) => item.type === agent.defaultRuntime)
          : undefined;
      const resolvedRuntime = explicitRuntime ?? defaultRuntime;
      const canUseAgentModel =
        Boolean(agent.defaultModel) &&
        (!agent.defaultRuntime || resolvedRuntime?.type === agent.defaultRuntime);

      return {
        ...executor,
        agentName: agent.name,
        ...(agent.avatar ? { agentAvatar: agent.avatar } : {}),
        runtimeConfigId: resolvedRuntime?.id,
        runtimeType: resolvedRuntime?.type,
        runtimeName: resolvedRuntime?.name,
        model: executor.model ?? (canUseAgentModel ? (agent.defaultModel ?? undefined) : undefined),
      };
    }

    return {
      kind: "runtime",
      ...(executor.runtimeConfigId ? { runtimeConfigId: executor.runtimeConfigId } : {}),
      ...(executor.model ? { model: executor.model } : {}),
      prompt: executor.prompt || fallbackObjective,
    };
  }

  if (executor.runtimeConfigId) {
    const matched = capabilities.runtimes.find((item) => item.id === executor.runtimeConfigId);
    if (matched) {
      return { ...executor, runtimeType: matched.type, runtimeName: matched.name };
    }

    return {
      ...executor,
      runtimeConfigId: undefined,
      runtimeType: undefined,
      runtimeName: undefined,
    };
  }

  return executor;
};

const normalizePlannedSteps = (
  drafts: readonly PlannedStepDraft[],
  capabilities: OrderCapabilitySnapshot,
): PlannedStepDraft[] => {
  const idMap = new Map<string, string>();
  drafts.forEach((draft, index) => {
    const normalizedId = `step-${index + 1}`;
    if (draft.id) idMap.set(draft.id, normalizedId);
    idMap.set(normalizedId, normalizedId);
  });

  return drafts.map((draft, index) => {
    const stepId = `step-${index + 1}`;
    const validDependsOn = (draft.dependsOn ?? [])
      .map((dep) => idMap.get(dep))
      .filter((dep): dep is string => Boolean(dep && dep !== stepId));

    return {
      id: stepId,
      title: draft.title,
      objective: draft.objective,
      dependsOn: [...new Set(validDependsOn)],
      executor: sanitizeStepExecutor(draft.executor, capabilities, draft.objective),
    };
  });
};

export const parseInitialPlanOutput = (
  rawText: string,
  order: Pick<Order, "goal" | "title">,
  capabilities: OrderCapabilitySnapshot,
): InitialPlanOutput => {
  const parsedObj = parseJsonObject(rawText);
  if (parsedObj) {
    const direct = InitialPlanOutputSchema.safeParse(parsedObj);
    if (direct.success) {
      if (direct.data.action === "plan") {
        return {
          action: "plan",
          ...(direct.data.title ? { title: direct.data.title } : {}),
          ...(direct.data.rationale ? { rationale: direct.data.rationale } : {}),
          steps: normalizePlannedSteps(direct.data.steps, capabilities),
        };
      }

      return direct.data;
    }

    // Tolerate plans that omitted `action: "plan"` and only returned `{ title, steps }`
    const loosePlan = z
      .object({
        title: z.string().trim().min(1).max(160).optional(),
        rationale: z.string().trim().min(1).max(4000).optional(),
        steps: z.array(PlannedStepDraftSchema).min(1).max(12),
      })
      .safeParse(parsedObj);
    if (loosePlan.success) {
      return {
        action: "plan",
        ...(loosePlan.data.title ? { title: loosePlan.data.title } : {}),
        ...(loosePlan.data.rationale ? { rationale: loosePlan.data.rationale } : {}),
        steps: normalizePlannedSteps(loosePlan.data.steps, capabilities),
      };
    }
  }

  return {
    action: "plan",
    title: order.title,
    steps: [
      {
        id: "step-1",
        title: "执行目标任务",
        objective: order.goal,
        dependsOn: [],
        executor: {
          kind: "runtime",
          prompt: order.goal,
        },
      },
    ],
  };
};

export const parseReplanOutput = (
  rawText: string,
  capabilities: OrderCapabilitySnapshot,
  failedStep: OrderStep,
): ReplanOutput => {
  const parsedObj = parseJsonObject(rawText);
  if (parsedObj) {
    const direct = ReplanOutputSchema.safeParse(parsedObj);
    if (direct.success) {
      if (direct.data.action === "replace_steps") {
        return {
          ...direct.data,
          steps: normalizePlannedSteps(direct.data.steps, capabilities),
        };
      }

      return direct.data;
    }
  }

  return {
    action: "fail",
    reason: failedStep.error ?? `步骤「${failedStep.title}」执行失败，且无法自动生成替代方案。`,
  };
};

const formatCapabilitiesForPrompt = (capabilities: OrderCapabilitySnapshot): string => {
  const pipelinesText =
    capabilities.pipelines.length > 0
      ? capabilities.pipelines
          .slice(0, 20)
          .map(
            (item) =>
              `- id: ${item.id} | name: ${item.name}${item.description ? ` | desc: ${item.description.slice(0, 120)}` : ""}`,
          )
          .join("\n")
      : "(无)";
  const operationsText =
    capabilities.operations.length > 0
      ? capabilities.operations
          .slice(0, 20)
          .map(
            (item) =>
              `- id: ${item.id} | name: ${item.name}${item.description ? ` | desc: ${item.description.slice(0, 120)}` : ""}`,
          )
          .join("\n")
      : "(无)";
  const skillsText =
    capabilities.skills.length > 0
      ? capabilities.skills
          .slice(0, 20)
          .map(
            (item) =>
              `- id: ${item.id} | name: ${item.name}${item.description ? ` | desc: ${item.description.slice(0, 120)}` : ""}`,
          )
          .join("\n")
      : "(无)";
  const agents = capabilities.agents ?? [];
  const agentsText =
    agents.length > 0
      ? agents
          .slice(0, 20)
          .map((item) => {
            const caps =
              item.capabilities.length > 0
                ? ` | capabilities: ${item.capabilities
                    .slice(0, 4)
                    .map((cap) => cap.name)
                    .join(", ")}`
                : "";
            const runtimeHint = item.defaultRuntime ? ` | runtime: ${item.defaultRuntime}` : "";

            return `- id: ${item.id} | name: ${item.name}${item.description ? ` | desc: ${item.description.slice(0, 120)}` : ""}${caps}${runtimeHint}`;
          })
          .join("\n")
      : "(无)";
  const runtimesText =
    capabilities.runtimes.length > 0
      ? capabilities.runtimes
          .map(
            (item) =>
              `- id: ${item.id} | name: ${item.name} (${item.type})${item.models.length > 0 ? ` | models: ${item.models.slice(0, 6).join(", ")}` : ""}`,
          )
          .join("\n")
      : "(仅默认运行时)";

  return [
    '### 可用智能体 (executor.kind = "agent")',
    agentsText,
    "",
    '### 可用流水线 (executor.kind = "pipeline")',
    pipelinesText,
    "",
    '### 可用操作 (executor.kind = "operation")',
    operationsText,
    "",
    '### 可用技能 (executor.kind = "skill")',
    skillsText,
    "",
    '### 可用 Agent Runtime (executor.kind = "runtime")',
    runtimesText,
  ].join("\n");
};

export const buildInitialPlanPrompt = (
  order: Pick<Order, "goal" | "constraints" | "userReplies">,
  capabilities: OrderCapabilitySnapshot,
): string => {
  const repliesSection =
    order.userReplies.length > 0
      ? `\n## 用户补充说明\n${order.userReplies.map((reply) => `- ${reply.message}`).join("\n")}\n`
      : "";

  return [
    "你是 ORDINE 的 Order 自主编排规划器。请根据用户目标与当前工作区能力，拆解为清晰、可执行的步骤计划。",
    "",
    "## 用户目标",
    order.goal,
    order.constraints ? `\n## 约束与验收标准\n${order.constraints}` : "",
    repliesSection,
    "## 当前节点可用能力",
    formatCapabilitiesForPrompt(capabilities),
    "",
    "## 规划规则",
    "1. 步骤数量控制在 1~6 步，每一步必须目标明确、可直接执行，不要拆出空泛废话步骤。",
    "2. 若工作区已有高度匹配的智能体（`agent`）/ 流水线 / 操作 / 技能，优先复用并按专长分派；否则使用 `runtime` 派给合适的 Agent Runtime 直接完成。",
    "3. 只有当目标缺少绝对必要且无法自行推断的外部信息（如缺失账号、关键业务决策）时，才返回 `ask_user`；否则直接给出可执行计划。",
    "4. 仅输出一个 JSON 代码块，不要输出额外解释文字。",
    "",
    "## 输出 JSON Schema",
    "```json",
    "{",
    '  "action": "plan",',
    '  "title": "简短中文标题（<=24字）",',
    '  "rationale": "简洁说明你对目标的理解、拆解思路，以及为什么如此分配执行体与依赖顺序（2~5句话）",',
    '  "steps": [',
    "    {",
    '      "id": "step-1",',
    '      "title": "步骤标题",',
    '      "objective": "本步骤要产出的具体结果",',
    '      "dependsOn": [],',
    '      "executor": {',
    '        "kind": "runtime",',
    '        "prompt": "发给执行 Agent 的清晰完整指令"',
    "      }",
    "    }",
    "  ]",
    "}",
    "```",
    '当 executor.kind 为 "pipeline" 时字段为 `{ "kind": "pipeline", "pipelineId": "...", "inputs": {} }`；',
    '为 "operation" 时为 `{ "kind": "operation", "operationId": "...", "inputs": {} }`；',
    '为 "skill" 时为 `{ "kind": "skill", "skillId": "...", "prompt": "..." }`；',
    '为 "agent" 时为 `{ "kind": "agent", "agentId": "...", "prompt": "..." }`；',
    '为 "runtime" 时为 `{ "kind": "runtime", "runtimeConfigId": "可选", "prompt": "..." }`。',
    '若必须向用户提问，输出 `{ "action": "ask_user", "question": "具体问题" }`。',
  ]
    .filter(Boolean)
    .join("\n");
};

export const buildReplanPrompt = (
  order: Order,
  failedStep: OrderStep,
  capabilities: OrderCapabilitySnapshot,
): string => {
  const completedSummary = order.steps
    .filter((step) => step.status === "completed")
    .map(
      (step) =>
        `- [已完成] ${step.title}: ${(step.outputSummary ?? step.outputText ?? "").slice(0, 600)}`,
    )
    .join("\n");

  const repliesSection =
    order.userReplies.length > 0
      ? `\n## 用户补充说明\n${order.userReplies.map((reply) => `- ${reply.message}`).join("\n")}\n`
      : "";

  return [
    "你是 ORDINE 的 Order 自动重排规划器。当前执行过程中有步骤失败，请决定如何修复并继续达成目标。",
    "",
    "## 原始目标",
    order.goal,
    order.constraints ? `\n## 约束与验收标准\n${order.constraints}` : "",
    repliesSection,
    "## 已完成步骤",
    completedSummary || "(暂无)",
    "",
    "## 失败步骤",
    `- 标题: ${failedStep.title}`,
    `- 执行器: ${JSON.stringify(failedStep.executor)}`,
    `- 报错: ${failedStep.error ?? "未知错误"}`,
    "",
    "## 当前节点可用能力",
    formatCapabilitiesForPrompt(capabilities),
    "",
    "## 请仅输出一个 JSON 代码块，选择以下动作之一：",
    '1. 替换后续步骤并继续：`{ "action": "replace_steps", "reason": "重排原因", "steps": [...] }`',
    '2. 需要用户补充输入：`{ "action": "ask_user", "question": "具体问题" }`',
    '3. 目标已实际满足：`{ "action": "complete", "summary": "最终结论" }`',
    '4. 无法自动恢复：`{ "action": "fail", "reason": "失败说明" }`',
  ]
    .filter(Boolean)
    .join("\n");
};

export const buildSynthesisPrompt = (order: Order): string => {
  const stepsSummary = order.steps
    .filter((step) => step.status === "completed")
    .map(
      (step, index) =>
        `### 步骤 ${index + 1}：${step.title}\n${(step.outputText ?? step.outputSummary ?? "(无文本输出)").slice(0, 3000)}`,
    )
    .join("\n\n");
  const deliverablesSummary =
    order.deliverables.length > 0
      ? order.deliverables.map((item) => `- ${item.name} (${item.kind})`).join("\n")
      : "(无独立文件产物)";

  return [
    "请基于以下 Order 的执行结果，用简洁清晰的中文 Markdown 输出最终交付总结（列出已完成的核心结果、关键发现或产出物说明，不要编造未发生的内容）。",
    "",
    "## 原始目标",
    order.goal,
    "",
    "## 各步骤执行输出",
    stepsSummary || "(无)",
    "",
    "## 收集到的产物",
    deliverablesSummary,
  ].join("\n");
};
