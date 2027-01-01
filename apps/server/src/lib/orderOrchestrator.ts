import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import { ResultAsync } from "neverthrow";
import type {
  Agent,
  AgentRunStatus,
  AgentRuntimeConfig,
  CreateOrderInput,
  ExecutionTriggerMetadata,
  Order,
  OrderDeliverable,
  OrderDeliverableKind,
  OrderPlannerChoice,
  OrderStep,
} from "@repo/schemas";
import {
  buildInitialPlanPrompt,
  buildReplanPrompt,
  buildSynthesisPrompt,
  deriveOrderTitle,
  parseInitialPlanOutput,
  parseReplanOutput,
  type OrderCapabilityAgent,
  type OrderCapabilitySnapshot,
  type PlannedStepDraft,
} from "./orderPlanParser";
import { ordersStore, type OrdersStore } from "./ordersStore";

const TERMINAL_AGENT_RUN_STATUSES = new Set<AgentRunStatus>([
  "completed",
  "failed",
  "cancelled",
  "timed_out",
  "interrupted",
]);
const TERMINAL_JOB_STATES = new Set([
  "succeeded",
  "failed",
  "cancelled",
  "timed_out",
  "interrupted",
]);
const RUNTIME_PRIORITY = ["codex", "pi-agent", "claude-code", "opencode", "zcode"] as const;
const MAX_DELIVERABLE_PREVIEW_BYTES = 128 * 1024;
const STEP_POLL_INTERVAL_MS = 400;

const wait = (ms: number) => new Promise<void>((resolve) => globalThis.setTimeout(resolve, ms));

const toErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export interface AgentStepRunInput {
  orderId: string;
  stepId?: string;
  runtimeConfigId: string;
  model?: string;
  reasoningEffort?: string;
  speed?: string;
  cwd: string;
  systemPrompt: string;
  prompt: string;
  permissionMode: "read-only" | "full-access";
  onProgress?: (message: string) => void;
  onRunStarted?: (runId: string) => void;
}

export interface AgentStepRunResult {
  ok: boolean;
  runId: string;
  outputText: string;
  error?: string;
}

export interface ExecutionStepRunResult {
  state: "completed" | "failed" | "waiting_approval";
  jobId?: string;
  approvalId?: string;
  outputSummary?: string;
  outputText?: string;
  artifacts?: OrderDeliverable[];
  error?: string;
}

export interface OrderOrchestratorDeps {
  store: OrdersStore;
  readCapabilities: (workspaceId: string) => Promise<OrderCapabilitySnapshot>;
  readSkillContent: (skillId: string) => Promise<string | null>;
  runAgentStep: (input: AgentStepRunInput) => Promise<AgentStepRunResult>;
  runPipelineStep: (input: {
    order: Order;
    step: OrderStep;
    pipelineId: string;
    inputs: Record<string, string>;
    onJobStarted?: (jobId: string) => void;
    isAborted: () => boolean;
  }) => Promise<ExecutionStepRunResult>;
  runOperationStep: (input: {
    order: Order;
    step: OrderStep;
    operationId: string;
    inputs: Record<string, string>;
    onJobStarted?: (jobId: string) => void;
    isAborted: () => boolean;
  }) => Promise<ExecutionStepRunResult>;
  cancelAgentRun: (runId: string) => Promise<void>;
  cancelJob: (jobId: string) => Promise<void>;
}

interface ActiveOrderControl {
  paused: boolean;
  cancelled: boolean;
  activeRunId: string | null;
  activeJobId: string | null;
}

const inferDeliverableKind = (fileName: string): OrderDeliverableKind => {
  const ext = extname(fileName).toLowerCase();
  if (ext === ".md" || ext === ".markdown") return "markdown";
  if (ext === ".json") return "json";
  if (ext === ".html" || ext === ".htm") return "html";
  if (ext === ".txt" || ext === ".csv" || ext === ".log") return "text";

  return "file";
};

const snapshotWorkspaceFiles = async (dir: string): Promise<Map<string, number>> => {
  const result = new Map<string, number>();
  const entries = await ResultAsync.fromPromise(readdir(dir, { withFileTypes: true }), () => null);
  if (entries.isErr()) return result;

  for (const entry of entries.value) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const fullPath = join(dir, entry.name);
    const info = await ResultAsync.fromPromise(stat(fullPath), () => null);
    if (info.isOk()) result.set(entry.name, info.value.mtimeMs);
  }

  return result;
};

const collectNewDeliverables = async (
  dir: string,
  before: ReadonlyMap<string, number>,
  stepId: string,
): Promise<OrderDeliverable[]> => {
  const entries = await ResultAsync.fromPromise(readdir(dir, { withFileTypes: true }), () => null);
  if (entries.isErr()) return [];

  const deliverables: OrderDeliverable[] = [];
  for (const entry of entries.value) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const fullPath = join(dir, entry.name);
    const info = await ResultAsync.fromPromise(stat(fullPath), () => null);
    if (info.isErr()) continue;
    const prevMtime = before.get(entry.name);
    if (prevMtime !== undefined && info.value.mtimeMs <= prevMtime) continue;

    const kind = inferDeliverableKind(entry.name);
    const canPreview =
      kind !== "file" && info.value.size <= MAX_DELIVERABLE_PREVIEW_BYTES && info.value.size > 0;
    const preview = canPreview
      ? await ResultAsync.fromPromise(readFile(fullPath, "utf8"), () => null)
      : null;

    deliverables.push({
      id: randomUUID(),
      name: entry.name,
      kind,
      ...(preview?.isOk() ? { content: preview.value } : {}),
      path: fullPath,
      stepId,
      sizeBytes: info.value.size,
      createdAt: new Date().toISOString(),
    });
  }

  return deliverables;
};

type ResolvedPlannerChoice = OrderPlannerChoice & {
  runtimeConfigId: string;
};

interface PlannerResolution {
  choice: ResolvedPlannerChoice;
  agent: OrderCapabilityAgent | null;
  runtimeFallbackNotice: string | null;
}

const pickDefaultRuntimeEntry = (capabilities: OrderCapabilitySnapshot) => {
  for (const preferredType of RUNTIME_PRIORITY) {
    const matched = capabilities.runtimes.find((item) => item.type === preferredType);
    if (matched) return matched;
  }

  return capabilities.runtimes[0] ?? null;
};

const resolvePlannerChoice = (
  explicit: OrderPlannerChoice | null,
  capabilities: OrderCapabilitySnapshot,
): PlannerResolution | null => {
  const matchedAgent = explicit?.agentId
    ? ((capabilities.agents ?? []).find((item) => item.id === explicit.agentId) ?? null)
    : null;

  const explicitRuntime = explicit?.runtimeConfigId
    ? capabilities.runtimes.find((item) => item.id === explicit.runtimeConfigId)
    : undefined;
  const agentDefaultRuntime =
    !explicitRuntime && matchedAgent?.defaultRuntime
      ? capabilities.runtimes.find((item) => item.type === matchedAgent.defaultRuntime)
      : undefined;
  const resolvedRuntime =
    explicitRuntime ?? agentDefaultRuntime ?? pickDefaultRuntimeEntry(capabilities);

  if (!resolvedRuntime) return null;

  const agentDefaultUnavailable = Boolean(
    matchedAgent?.defaultRuntime &&
    !explicitRuntime &&
    !agentDefaultRuntime &&
    resolvedRuntime.type !== matchedAgent.defaultRuntime,
  );
  const runtimeFallbackNotice = agentDefaultUnavailable
    ? `智能体「${matchedAgent!.name}」默认运行时 ${matchedAgent!.defaultRuntime} 当前不可用，已自动回退至 ${resolvedRuntime.name}。`
    : null;

  const canApplyAgentModel = Boolean(
    matchedAgent?.defaultModel &&
    (!matchedAgent.defaultRuntime || resolvedRuntime.type === matchedAgent.defaultRuntime),
  );
  const model =
    explicit?.model ?? (canApplyAgentModel ? (matchedAgent?.defaultModel ?? undefined) : undefined);

  return {
    agent: matchedAgent,
    runtimeFallbackNotice,
    choice: {
      ...((matchedAgent?.id ?? explicit?.agentId)
        ? { agentId: matchedAgent?.id ?? explicit?.agentId }
        : {}),
      ...((matchedAgent?.name ?? explicit?.agentName)
        ? { agentName: matchedAgent?.name ?? explicit?.agentName }
        : {}),
      ...((matchedAgent?.avatar ?? explicit?.agentAvatar)
        ? { agentAvatar: matchedAgent?.avatar ?? explicit?.agentAvatar }
        : {}),
      runtimeConfigId: resolvedRuntime.id,
      runtimeType: resolvedRuntime.type,
      runtimeName: resolvedRuntime.name,
      ...(model ? { model } : {}),
      ...(explicit?.reasoningEffort ? { reasoningEffort: explicit.reasoningEffort } : {}),
      ...(explicit?.speed ? { speed: explicit.speed } : {}),
    },
  };
};

const scopeCapabilitiesForPlanner = (
  capabilities: OrderCapabilitySnapshot,
  plannerAgent: OrderCapabilityAgent | null,
): OrderCapabilitySnapshot => {
  if (!plannerAgent || plannerAgent.allowedSkillIds.length === 0) return capabilities;
  const allowed = new Set(plannerAgent.allowedSkillIds);

  return {
    ...capabilities,
    skills: capabilities.skills.filter((skill) => allowed.has(skill.id)),
  };
};

const composeAgentSystemPrompt = (
  agent: OrderCapabilityAgent | null,
  basePrompt: string,
  roleLabel: string,
): string => {
  if (!agent) return basePrompt;
  const persona = agent.systemPrompt?.trim();
  if (persona) {
    return `你是${roleLabel}「${agent.name}」。请遵循以下角色定位与工作准则：\n${persona}\n\n${basePrompt}`;
  }
  const desc = agent.description.trim();

  return `你是${roleLabel}「${agent.name}」${desc ? `（${desc}）` : ""}。\n\n${basePrompt}`;
};

const formatPlannerAnnouncement = (plannerChoice: ResolvedPlannerChoice): string => {
  const runtimeLabel = plannerChoice.runtimeName ?? plannerChoice.runtimeConfigId;
  if (plannerChoice.agentName) {
    return `主控智能体「${plannerChoice.agentName}」（${runtimeLabel}）`;
  }

  return `主控（${runtimeLabel}）`;
};

const buildStepsFromDrafts = (
  orderId: string,
  planRevision: number,
  drafts: readonly PlannedStepDraft[],
  startSequence = 0,
): OrderStep[] => {
  const idMap = new Map<string, string>();
  drafts.forEach((draft, index) => {
    const stepId = `rev${planRevision}-step-${startSequence + index + 1}`;
    if (draft.id) idMap.set(draft.id, stepId);
    idMap.set(`step-${index + 1}`, stepId);
  });

  return drafts.map((draft, index) => {
    const stepId = `rev${planRevision}-step-${startSequence + index + 1}`;

    return {
      id: stepId,
      orderId,
      planRevision,
      sequence: startSequence + index,
      title: draft.title,
      objective: draft.objective,
      dependsOn: draft.dependsOn
        .map((dep) => idMap.get(dep) ?? dep)
        .filter((dep) => dep !== stepId),
      executor: draft.executor,
      status: "pending",
      attempt: 0,
      agentRunId: null,
      jobId: null,
      outputSummary: null,
      outputText: null,
      artifacts: [],
      error: null,
      startedAt: null,
      finishedAt: null,
    };
  });
};

const summarizeText = (text: string, maxLength = 360): string => {
  const normalized = text.replaceAll(/\s+/gu, " ").trim();
  if (normalized.length <= maxLength) return normalized;

  return `${normalized.slice(0, maxLength - 1)}…`;
};

const buildStepContextPrompt = (order: Order, step: OrderStep, basePrompt: string): string => {
  const completedSteps = order.steps.filter((item) => item.status === "completed");
  const priorContext =
    completedSteps.length > 0
      ? completedSteps
          .map(
            (item) =>
              `### 已完成步骤：${item.title}\n${(item.outputText ?? item.outputSummary ?? "").slice(0, 1800)}`,
          )
          .join("\n\n")
      : "";
  const repliesContext =
    order.userReplies.length > 0
      ? order.userReplies.map((reply) => `- ${reply.message}`).join("\n")
      : "";

  return [
    `## 总体 Order 目标\n${order.goal}`,
    order.constraints ? `## 约束与验收标准\n${order.constraints}` : "",
    repliesContext ? `## 用户补充说明\n${repliesContext}` : "",
    priorContext ? `## 前置步骤产出\n${priorContext}` : "",
    `## 当前步骤：${step.title}\n目标：${step.objective}`,
    `## 具体执行指令\n${basePrompt}`,
    "完成后请清晰总结本步骤的关键产出；如果生成了交付文件，请直接保存在当前工作目录下。",
  ]
    .filter(Boolean)
    .join("\n\n");
};

export const createOrderOrchestrator = (deps: OrderOrchestratorDeps) => {
  const controllers = new Map<string, ActiveOrderControl>();
  const runningPromises = new Map<string, Promise<void>>();

  const getControl = (orderId: string): ActiveOrderControl => {
    const existing = controllers.get(orderId);
    if (existing) return existing;
    const created: ActiveOrderControl = {
      paused: false,
      cancelled: false,
      activeRunId: null,
      activeJobId: null,
    };
    controllers.set(orderId, created);

    return created;
  };

  const setOrderStatus = async (
    orderId: string,
    status: Order["status"],
    patch: Partial<Order> = {},
    eventMessage?: string,
  ): Promise<Order | null> => {
    const updated = await deps.store.update(orderId, (current) => ({
      ...current,
      ...patch,
      status,
    }));
    if (updated && eventMessage) {
      await deps.store.appendEvent(orderId, {
        type:
          status === "completed" || status === "failed" || status === "cancelled"
            ? "terminal"
            : "status_changed",
        message: eventMessage,
        payload: { status },
      });
    }

    return updated;
  };

  const failOrder = async (orderId: string, reason: string): Promise<void> => {
    await setOrderStatus(
      orderId,
      "failed",
      {
        activeStepId: null,
        errorMessage: reason,
        finishedAt: new Date().toISOString(),
      },
      `指令执行失败：${reason}`,
    );
  };

  const pauseOrderNow = async (orderId: string, reason?: string): Promise<void> => {
    await setOrderStatus(
      orderId,
      "paused",
      {
        activeStepId: null,
        ...(reason ? { errorMessage: reason } : {}),
      },
      reason ?? "指令已暂停。",
    );
  };

  const cancelOrderNow = async (orderId: string): Promise<void> => {
    const now = new Date().toISOString();
    await deps.store.update(orderId, (current) => ({
      ...current,
      status: "cancelled",
      activeStepId: null,
      finishedAt: now,
      steps: current.steps.map((step) =>
        step.status === "pending" ||
        step.status === "running" ||
        step.status === "waiting_for_input"
          ? { ...step, status: "cancelled", finishedAt: now }
          : step,
      ),
    }));
    await deps.store.appendEvent(orderId, {
      type: "terminal",
      message: "指令已取消。",
      payload: { status: "cancelled" },
    });
  };

  const requestUserInput = async (
    orderId: string,
    question: string,
    stepId?: string,
  ): Promise<void> => {
    await deps.store.update(orderId, (current) => ({
      ...current,
      status: "waiting_for_input",
      activeStepId: stepId ?? null,
      waitingPrompt: question,
      steps: stepId
        ? current.steps.map((step) =>
            step.id === stepId ? { ...step, status: "waiting_for_input" } : step,
          )
        : current.steps,
    }));
    await deps.store.appendEvent(orderId, {
      type: "input_requested",
      message: question,
      ...(stepId ? { stepId } : {}),
      payload: { question },
    });
  };

  const runLoop = async (orderId: string): Promise<void> => {
    const control = getControl(orderId);
    const workspaceDir = deps.store.workspaceDirFor(orderId);
    await mkdir(workspaceDir, { recursive: true });

    const initial = await deps.store.getById(orderId);
    if (!initial) return;
    const capabilities = await deps.readCapabilities(initial.workspaceId);
    const plannerResolution = resolvePlannerChoice(
      initial.resolvedPlannerChoice ?? initial.plannerChoice,
      capabilities,
    );
    if (!plannerResolution) {
      await failOrder(
        orderId,
        "当前节点暂无可用的 Agent Runtime，请先在「设置 → 运行时」中检测并启用。",
      );

      return;
    }
    const { choice: plannerChoice, agent: plannerAgent, runtimeFallbackNotice } = plannerResolution;
    const scopedCapabilities = scopeCapabilitiesForPlanner(capabilities, plannerAgent);

    await deps.store.update(orderId, (current) => ({
      ...current,
      resolvedPlannerChoice: plannerChoice,
      startedAt: current.startedAt ?? new Date().toISOString(),
      errorMessage: null,
    }));
    if (runtimeFallbackNotice) {
      await deps.store.appendEvent(orderId, {
        type: "status_changed",
        message: runtimeFallbackNotice,
      });
    }

    // Phase 1: Planning (if no steps exist yet)
    const beforePlan = await deps.store.getById(orderId);
    if (!beforePlan) return;
    if (beforePlan.steps.length === 0) {
      if (control.cancelled) {
        await cancelOrderNow(orderId);

        return;
      }
      if (control.paused) {
        await pauseOrderNow(orderId);

        return;
      }
      await setOrderStatus(
        orderId,
        "planning",
        { waitingPrompt: null },
        `${formatPlannerAnnouncement(plannerChoice)}正在拆解目标并编排步骤…`,
      );
      const planRun = await deps.runAgentStep({
        orderId,
        runtimeConfigId: plannerChoice.runtimeConfigId,
        model: plannerChoice.model,
        reasoningEffort: plannerChoice.reasoningEffort,
        speed: plannerChoice.speed,
        cwd: workspaceDir,
        systemPrompt: composeAgentSystemPrompt(
          plannerAgent,
          "你是 ORDINE Order 规划器。仅输出合法 JSON 计划，不要执行实际修改动作。",
          "主控智能体",
        ),
        prompt: buildInitialPlanPrompt(beforePlan, scopedCapabilities),
        permissionMode: "read-only",
        onRunStarted: (runId) => {
          control.activeRunId = runId;
          void deps.store.update(orderId, (current) => ({
            ...current,
            planningRunId: runId,
          }));
        },
      });
      control.activeRunId = null;

      if (planRun.runId) {
        await deps.store.update(orderId, (current) => ({
          ...current,
          planningRunId: planRun.runId ?? current.planningRunId,
        }));
      }

      if (control.cancelled) {
        await cancelOrderNow(orderId);

        return;
      }
      if (control.paused) {
        await pauseOrderNow(orderId);

        return;
      }
      if (!planRun.ok) {
        await failOrder(orderId, planRun.error ?? "规划阶段运行失败。");

        return;
      }

      const plan = parseInitialPlanOutput(planRun.outputText, beforePlan, scopedCapabilities);
      if (plan.action === "ask_user") {
        await requestUserInput(orderId, plan.question);

        return;
      }

      const revision = Math.max(1, beforePlan.planRevision + 1);
      const steps = buildStepsFromDrafts(orderId, revision, plan.steps);
      await deps.store.update(orderId, (current) => ({
        ...current,
        title: plan.title ? deriveOrderTitle(current.goal, plan.title) : current.title,
        planRationale: plan.rationale ?? current.planRationale,
        planRevision: revision,
        steps,
        status: "running",
      }));
      await deps.store.appendEvent(orderId, {
        type: "plan_created",
        message: `已生成执行计划 v${revision}，共 ${steps.length} 步。`,
        payload: {
          planRevision: revision,
          stepCount: steps.length,
        },
      });
    }

    // Phase 2: Step execution & automatic replanning loop
    const loopGuard = { iterations: 0, maxIterations: 60 };
    while (loopGuard.iterations < loopGuard.maxIterations) {
      loopGuard.iterations += 1;
      if (control.cancelled) {
        await cancelOrderNow(orderId);

        return;
      }
      if (control.paused) {
        await pauseOrderNow(orderId);

        return;
      }

      const current = await deps.store.getById(orderId);
      if (!current) return;

      const completedIds = new Set(
        current.steps
          .filter((step) => step.status === "completed" || step.status === "skipped")
          .map((step) => step.id),
      );
      const nextStep = current.steps.find(
        (step) =>
          step.status === "pending" && step.dependsOn.every((depId) => completedIds.has(depId)),
      );

      if (!nextStep) {
        const hasPending = current.steps.some((step) => step.status === "pending");
        if (hasPending) {
          await failOrder(orderId, "执行计划存在无法满足的前置依赖，已停止执行。");

          return;
        }
        break;
      }

      const stepStartedAt = new Date().toISOString();
      await deps.store.update(orderId, (order) => ({
        ...order,
        status: "running",
        activeStepId: nextStep.id,
        waitingPrompt: null,
        steps: order.steps.map((step) =>
          step.id === nextStep.id
            ? {
                ...step,
                status: "running",
                attempt: step.attempt + 1,
                error: null,
                startedAt: stepStartedAt,
                finishedAt: null,
              }
            : step,
        ),
      }));
      await deps.store.appendEvent(orderId, {
        type: "step_started",
        stepId: nextStep.id,
        message: `开始执行：${nextStep.title}`,
        payload: { executorKind: nextStep.executor.kind },
      });

      const beforeFiles = await snapshotWorkspaceFiles(workspaceDir);
      const refreshedOrder = (await deps.store.getById(orderId)) ?? current;
      const outcome = await executeSingleStep({
        order: refreshedOrder,
        step: nextStep,
        plannerChoice,
        capabilities,
        workspaceDir,
        control,
      });

      if (control.cancelled) {
        await cancelOrderNow(orderId);

        return;
      }
      if (control.paused) {
        await deps.store.update(orderId, (order) => ({
          ...order,
          steps: order.steps.map((step) =>
            step.id === nextStep.id ? { ...step, status: "pending", finishedAt: null } : step,
          ),
        }));
        await pauseOrderNow(orderId);

        return;
      }

      if (outcome.status === "waiting_approval") {
        await requestUserInput(
          orderId,
          outcome.question ??
            `步骤「${nextStep.title}」触发了受控审批，请在运行记录批准后回复「继续」或点击继续执行。`,
          nextStep.id,
        );

        return;
      }

      if (outcome.status === "completed") {
        const discoveredFiles = await collectNewDeliverables(
          workspaceDir,
          beforeFiles,
          nextStep.id,
        );
        const stepArtifacts = [...(outcome.artifacts ?? []), ...discoveredFiles];
        const stepFinishedAt = new Date().toISOString();
        const summary =
          outcome.outputSummary ??
          (outcome.outputText ? summarizeText(outcome.outputText) : "步骤执行完成");

        await deps.store.update(orderId, (order) => ({
          ...order,
          activeStepId: null,
          deliverables: [...order.deliverables, ...stepArtifacts],
          steps: order.steps.map((step) =>
            step.id === nextStep.id
              ? {
                  ...step,
                  status: "completed",
                  ...(outcome.agentRunId ? { agentRunId: outcome.agentRunId } : {}),
                  ...(outcome.jobId ? { jobId: outcome.jobId } : {}),
                  outputSummary: summary,
                  outputText: outcome.outputText ?? summary,
                  artifacts: [...step.artifacts, ...stepArtifacts],
                  finishedAt: stepFinishedAt,
                }
              : step,
          ),
        }));
        await deps.store.appendEvent(orderId, {
          type: "step_completed",
          stepId: nextStep.id,
          message: `已完成：${nextStep.title}`,
          payload: {
            artifactCount: stepArtifacts.length,
            ...(outcome.jobId ? { jobId: outcome.jobId } : {}),
            ...(outcome.agentRunId ? { agentRunId: outcome.agentRunId } : {}),
          },
        });
        for (const artifact of stepArtifacts) {
          await deps.store.appendEvent(orderId, {
            type: "deliverable_added",
            stepId: nextStep.id,
            message: `新增产物：${artifact.name}`,
            payload: { deliverableId: artifact.id, name: artifact.name, kind: artifact.kind },
          });
        }
        continue;
      }

      // Step failed -> attempt automatic replanning if budget allows
      const stepError = outcome.error ?? `步骤「${nextStep.title}」执行失败。`;
      const failedAt = new Date().toISOString();
      const afterFailure = await deps.store.update(orderId, (order) => ({
        ...order,
        activeStepId: null,
        steps: order.steps.map((step) =>
          step.id === nextStep.id
            ? {
                ...step,
                status: "failed",
                ...(outcome.agentRunId ? { agentRunId: outcome.agentRunId } : {}),
                ...(outcome.jobId ? { jobId: outcome.jobId } : {}),
                error: stepError,
                finishedAt: failedAt,
              }
            : step,
        ),
      }));
      await deps.store.appendEvent(orderId, {
        type: "step_failed",
        stepId: nextStep.id,
        message: `步骤失败：${nextStep.title} — ${stepError}`,
        payload: { error: stepError },
      });

      if (!afterFailure) return;
      if (afterFailure.replanCount >= afterFailure.maxReplans) {
        await failOrder(
          orderId,
          `步骤「${nextStep.title}」失败，已达到自动重排上限（${afterFailure.maxReplans} 次）：${stepError}`,
        );

        return;
      }

      const nextReplanCount = afterFailure.replanCount + 1;
      await setOrderStatus(
        orderId,
        "replanning",
        { replanCount: nextReplanCount },
        `第 ${nextReplanCount} 次自动重排：主控正在分析失败原因并调整方案…`,
      );
      await deps.store.appendEvent(orderId, {
        type: "replan_started",
        stepId: nextStep.id,
        message: `正在基于「${nextStep.title}」的报错重新规划后续步骤…`,
        payload: { replanCount: nextReplanCount },
      });

      const failedStepSnapshot =
        afterFailure.steps.find((step) => step.id === nextStep.id) ?? nextStep;
      const latestCapabilities = scopeCapabilitiesForPlanner(
        await deps.readCapabilities(afterFailure.workspaceId),
        plannerAgent,
      );
      const replanRun = await deps.runAgentStep({
        orderId,
        runtimeConfigId: plannerChoice.runtimeConfigId,
        model: plannerChoice.model,
        reasoningEffort: plannerChoice.reasoningEffort,
        speed: plannerChoice.speed,
        cwd: workspaceDir,
        systemPrompt: composeAgentSystemPrompt(
          plannerAgent,
          "你是 ORDINE Order 自动重排器。仅输出合法 JSON 决策，不要执行修改动作。",
          "主控智能体",
        ),
        prompt: buildReplanPrompt(afterFailure, failedStepSnapshot, latestCapabilities),
        permissionMode: "read-only",
        onRunStarted: (runId) => {
          control.activeRunId = runId;
        },
      });
      control.activeRunId = null;

      if (control.cancelled) {
        await cancelOrderNow(orderId);

        return;
      }
      if (control.paused) {
        await pauseOrderNow(orderId);

        return;
      }
      if (!replanRun.ok) {
        await failOrder(orderId, replanRun.error ?? stepError);

        return;
      }

      const decision = parseReplanOutput(
        replanRun.outputText,
        latestCapabilities,
        failedStepSnapshot,
      );
      if (decision.action === "ask_user") {
        await requestUserInput(orderId, decision.question, nextStep.id);

        return;
      }
      if (decision.action === "fail") {
        await failOrder(orderId, decision.reason);

        return;
      }
      if (decision.action === "complete") {
        await setOrderStatus(
          orderId,
          "completed",
          {
            activeStepId: null,
            summary: decision.summary,
            finishedAt: new Date().toISOString(),
          },
          "指令已完成并输出最终结论。",
        );

        return;
      }

      // replace_steps: keep historical completed/failed steps for audit, mark remaining pending as skipped, append new steps
      const nextRevision = afterFailure.planRevision + 1;
      const keptSteps = afterFailure.steps.map((step) =>
        step.status === "pending"
          ? { ...step, status: "skipped" as const, finishedAt: new Date().toISOString() }
          : step,
      );
      const appendedSteps = buildStepsFromDrafts(
        orderId,
        nextRevision,
        decision.steps,
        keptSteps.length,
      );
      await deps.store.update(orderId, (order) => ({
        ...order,
        status: "running",
        planRevision: nextRevision,
        steps: [...keptSteps, ...appendedSteps],
      }));
      await deps.store.appendEvent(orderId, {
        type: "plan_updated",
        message: decision.reason
          ? `计划已更新至 v${nextRevision}（${decision.reason}），新增 ${appendedSteps.length} 步。`
          : `计划已更新至 v${nextRevision}，新增 ${appendedSteps.length} 步。`,
        payload: { planRevision: nextRevision, addedStepCount: appendedSteps.length },
      });
    }

    // Phase 3: Synthesize final delivery summary
    const beforeSynthesis = await deps.store.getById(orderId);
    if (!beforeSynthesis) return;
    if (control.cancelled) {
      await cancelOrderNow(orderId);

      return;
    }

    const completedSteps = beforeSynthesis.steps.filter((step) => step.status === "completed");
    await setOrderStatus(orderId, "synthesizing", { activeStepId: null }, "正在汇总最终交付结果…");

    const finalSummary = await (async (): Promise<string> => {
      if (completedSteps.length === 1 && completedSteps[0]?.outputText?.trim()) {
        return completedSteps[0].outputText.trim();
      }
      if (completedSteps.length === 0) {
        return "所有步骤已结束，未产生输出。";
      }
      const synthRun = await deps.runAgentStep({
        orderId,
        runtimeConfigId: plannerChoice.runtimeConfigId,
        model: plannerChoice.model,
        reasoningEffort: plannerChoice.reasoningEffort,
        speed: plannerChoice.speed,
        cwd: workspaceDir,
        systemPrompt: composeAgentSystemPrompt(
          plannerAgent,
          "你是 ORDINE Order 交付汇总助手。请输出简洁清晰的 Markdown 结论。",
          "主控智能体",
        ),
        prompt: buildSynthesisPrompt(beforeSynthesis),
        permissionMode: "read-only",
        onRunStarted: (runId) => {
          control.activeRunId = runId;
        },
      });
      control.activeRunId = null;
      if (synthRun.ok && synthRun.outputText.trim()) {
        return synthRun.outputText.trim();
      }

      return completedSteps
        .map((step, index) => `### ${index + 1}. ${step.title}\n${step.outputSummary ?? ""}`)
        .join("\n\n");
    })();

    if (control.cancelled) {
      await cancelOrderNow(orderId);

      return;
    }

    await setOrderStatus(
      orderId,
      "completed",
      {
        activeStepId: null,
        summary: finalSummary,
        finishedAt: new Date().toISOString(),
      },
      "指令已完成并生成最终交付结果。",
    );
  };

  const executeSingleStep = async (params: {
    order: Order;
    step: OrderStep;
    plannerChoice: ResolvedPlannerChoice;
    capabilities: OrderCapabilitySnapshot;
    workspaceDir: string;
    control: ActiveOrderControl;
  }): Promise<{
    status: "completed" | "failed" | "waiting_approval";
    agentRunId?: string;
    jobId?: string;
    outputSummary?: string;
    outputText?: string;
    artifacts?: OrderDeliverable[];
    question?: string;
    error?: string;
  }> => {
    const { order, step, plannerChoice, capabilities, workspaceDir, control } = params;
    const executor = step.executor;

    if (executor.kind === "pipeline") {
      const result = await deps.runPipelineStep({
        order,
        step,
        pipelineId: executor.pipelineId,
        inputs: executor.inputs,
        onJobStarted: (jobId) => {
          control.activeJobId = jobId;
          void deps.store.update(order.id, (current) => ({
            ...current,
            steps: current.steps.map((item) => (item.id === step.id ? { ...item, jobId } : item)),
          }));
        },
        isAborted: () => control.cancelled || control.paused,
      });
      control.activeJobId = null;
      if (result.state === "waiting_approval") {
        return {
          status: "waiting_approval",
          jobId: result.jobId,
          question: `步骤「${step.title}」提交了流水线执行审批（审批 ID：${result.approvalId ?? "未知"}）。请在「运行记录」完成审批后，回复任意说明或点击继续。`,
        };
      }
      if (result.state === "completed") {
        return {
          status: "completed",
          jobId: result.jobId,
          outputSummary: result.outputSummary,
          outputText: result.outputText,
          artifacts: result.artifacts,
        };
      }

      return {
        status: "failed",
        jobId: result.jobId,
        error: result.error ?? "流水线执行失败。",
      };
    }

    if (executor.kind === "operation") {
      const result = await deps.runOperationStep({
        order,
        step,
        operationId: executor.operationId,
        inputs: executor.inputs,
        onJobStarted: (jobId) => {
          control.activeJobId = jobId;
          void deps.store.update(order.id, (current) => ({
            ...current,
            steps: current.steps.map((item) => (item.id === step.id ? { ...item, jobId } : item)),
          }));
        },
        isAborted: () => control.cancelled || control.paused,
      });
      control.activeJobId = null;
      if (result.state === "waiting_approval") {
        return {
          status: "waiting_approval",
          jobId: result.jobId,
          question: `步骤「${step.title}」提交了操作审批（审批 ID：${result.approvalId ?? "未知"}）。批准后请回复或点击继续。`,
        };
      }
      if (result.state === "completed") {
        return {
          status: "completed",
          jobId: result.jobId,
          outputSummary: result.outputSummary,
          outputText: result.outputText,
          artifacts: result.artifacts,
        };
      }

      return {
        status: "failed",
        jobId: result.jobId,
        error: result.error ?? "操作执行失败。",
      };
    }

    const skillContent =
      executor.kind === "skill" ? await deps.readSkillContent(executor.skillId) : null;
    const stepAgent =
      executor.kind === "agent"
        ? ((capabilities.agents ?? []).find((item) => item.id === executor.agentId) ?? null)
        : null;
    const agentMatchedRuntime =
      executor.kind === "agent" && !executor.runtimeConfigId && stepAgent?.defaultRuntime
        ? capabilities.runtimes.find((item) => item.type === stepAgent.defaultRuntime)
        : undefined;
    const runtimeConfigId =
      executor.runtimeConfigId ?? agentMatchedRuntime?.id ?? plannerChoice.runtimeConfigId;
    const resolvedRuntimeEntry = capabilities.runtimes.find((item) => item.id === runtimeConfigId);
    const canApplyStepAgentModel = Boolean(
      stepAgent?.defaultModel &&
      (!stepAgent.defaultRuntime || resolvedRuntimeEntry?.type === stepAgent.defaultRuntime),
    );
    const model =
      executor.model ??
      (canApplyStepAgentModel ? (stepAgent?.defaultModel ?? undefined) : undefined) ??
      (runtimeConfigId === plannerChoice.runtimeConfigId ? plannerChoice.model : undefined);
    const reasoningEffort =
      executor.kind === "runtime"
        ? (executor.reasoningEffort ??
          (executor.runtimeConfigId ? undefined : plannerChoice.reasoningEffort))
        : undefined;
    const cwd = executor.kind === "runtime" && executor.cwd ? executor.cwd : workspaceDir;

    if (executor.kind === "agent" && resolvedRuntimeEntry) {
      await deps.store.update(order.id, (current) => ({
        ...current,
        steps: current.steps.map((item) =>
          item.id === step.id && item.executor.kind === "agent"
            ? {
                ...item,
                executor: {
                  ...item.executor,
                  agentName: stepAgent?.name ?? item.executor.agentName,
                  ...((stepAgent?.avatar ?? item.executor.agentAvatar)
                    ? { agentAvatar: stepAgent?.avatar ?? item.executor.agentAvatar }
                    : {}),
                  runtimeConfigId: resolvedRuntimeEntry.id,
                  runtimeType: resolvedRuntimeEntry.type,
                  runtimeName: resolvedRuntimeEntry.name,
                  ...(model ? { model } : {}),
                },
              }
            : item,
        ),
      }));
    }

    const systemPrompt =
      executor.kind === "agent"
        ? composeAgentSystemPrompt(
            stepAgent,
            "请认真完成分配的子步骤，并输出清晰准确的结果。",
            "执行智能体",
          )
        : skillContent
          ? `你是 ORDINE Order 执行 Agent。请严格遵循以下技能规范完成当前步骤：\n\n${skillContent}`
          : "你是 ORDINE Order 执行 Agent。请认真完成分配的子步骤，并输出清晰准确的结果。";

    const progressState = { lastAt: 0 };
    const runResult = await deps.runAgentStep({
      orderId: order.id,
      stepId: step.id,
      runtimeConfigId,
      model,
      reasoningEffort,
      cwd,
      systemPrompt,
      prompt: buildStepContextPrompt(order, step, executor.prompt),
      permissionMode: "full-access",
      onRunStarted: (runId) => {
        control.activeRunId = runId;
        void deps.store.update(order.id, (current) => ({
          ...current,
          steps: current.steps.map((item) =>
            item.id === step.id ? { ...item, agentRunId: runId } : item,
          ),
        }));
      },
      onProgress: (message) => {
        const now = Date.now();
        if (now - progressState.lastAt < 1200) return;
        progressState.lastAt = now;
        void deps.store.appendEvent(order.id, {
          type: "step_progress",
          stepId: step.id,
          message,
        });
      },
    });
    control.activeRunId = null;

    if (!runResult.ok) {
      return {
        status: "failed",
        agentRunId: runResult.runId,
        error: runResult.error ?? "子步骤运行失败。",
      };
    }

    return {
      status: "completed",
      agentRunId: runResult.runId,
      outputText: runResult.outputText,
      outputSummary: summarizeText(runResult.outputText || "子步骤执行完成"),
    };
  };

  const launch = (orderId: string): void => {
    if (runningPromises.has(orderId)) return;
    const control = getControl(orderId);
    control.paused = false;
    control.cancelled = false;
    const promise: Promise<void> = ResultAsync.fromPromise(runLoop(orderId), toErrorMessage)
      .match(
        () => Promise.resolve(),
        async (message) => {
          await failOrder(orderId, message);
        },
      )
      .then(() => undefined)
      .finally(() => {
        runningPromises.delete(orderId);
        controllers.delete(orderId);
      });
    runningPromises.set(orderId, promise);
  };

  const createAndStart = async (
    input: CreateOrderInput,
    triggeredBy?: ExecutionTriggerMetadata | null,
  ): Promise<Order> => {
    const now = new Date().toISOString();
    const order: Order = {
      id: randomUUID(),
      workspaceId: input.workspaceId,
      title: deriveOrderTitle(input.goal, input.title),
      goal: input.goal,
      constraints: input.constraints ?? "",
      plannerChoice: input.plannerChoice ?? null,
      resolvedPlannerChoice: null,
      planningRunId: null,
      planRationale: null,
      status: "queued",
      planRevision: 0,
      replanCount: 0,
      maxReplans: input.maxReplans ?? 3,
      activeStepId: null,
      waitingPrompt: null,
      userReplies: [],
      summary: null,
      deliverables: [],
      steps: [],
      errorMessage: null,
      triggeredBy: triggeredBy ?? null,
      createdAt: now,
      startedAt: null,
      finishedAt: null,
      updatedAt: now,
    };
    const saved = await deps.store.create(order);
    await deps.store.appendEvent(saved.id, {
      type: "status_changed",
      message: `已创建指令：${saved.title}`,
      payload: { status: "queued" },
    });
    launch(saved.id);

    return saved;
  };

  const pause = async (orderId: string): Promise<Order | null> => {
    const existing = await deps.store.getById(orderId);
    if (!existing) return null;
    const control = controllers.get(orderId);
    if (control) {
      control.paused = true;
      if (control.activeRunId) void deps.cancelAgentRun(control.activeRunId);
      if (control.activeJobId) void deps.cancelJob(control.activeJobId);
    }

    return setOrderStatus(orderId, "paused", { activeStepId: null }, "用户已暂停指令。");
  };

  const resume = async (orderId: string): Promise<Order | null> => {
    const existing = await deps.store.getById(orderId);
    if (!existing) return null;
    const updated = await deps.store.update(orderId, (current) => ({
      ...current,
      status: current.steps.length === 0 ? "queued" : "running",
      waitingPrompt: null,
      errorMessage: null,
      finishedAt: null,
      steps: current.steps.map((step) =>
        step.status === "waiting_for_input" || step.status === "running"
          ? { ...step, status: "pending", finishedAt: null }
          : step,
      ),
    }));
    if (updated) {
      await deps.store.appendEvent(orderId, {
        type: "status_changed",
        message: "恢复执行指令。",
        payload: { status: updated.status },
      });
      launch(orderId);
    }

    return updated;
  };

  const cancel = async (orderId: string): Promise<Order | null> => {
    const existing = await deps.store.getById(orderId);
    if (!existing) return null;
    const control = controllers.get(orderId);
    if (control) {
      control.cancelled = true;
      if (control.activeRunId) void deps.cancelAgentRun(control.activeRunId);
      if (control.activeJobId) void deps.cancelJob(control.activeJobId);
    }
    await cancelOrderNow(orderId);

    return deps.store.getById(orderId);
  };

  const reply = async (orderId: string, message: string): Promise<Order | null> => {
    const existing = await deps.store.getById(orderId);
    if (!existing) return null;
    const entry = {
      id: randomUUID(),
      message,
      createdAt: new Date().toISOString(),
    };
    const updated = await deps.store.update(orderId, (current) => ({
      ...current,
      waitingPrompt: null,
      errorMessage: null,
      finishedAt: null,
      status: current.steps.length === 0 ? "queued" : "running",
      userReplies: [...current.userReplies, entry],
      steps: current.steps.map((step) =>
        step.status === "waiting_for_input" || step.status === "failed"
          ? { ...step, status: "pending", error: null, finishedAt: null }
          : step,
      ),
    }));
    if (updated) {
      await deps.store.appendEvent(orderId, {
        type: "input_received",
        message: `已收到用户补充：${summarizeText(message, 120)}`,
        payload: { replyId: entry.id },
      });
      launch(orderId);
    }

    return updated;
  };

  const retry = async (orderId: string): Promise<Order | null> => {
    const existing = await deps.store.getById(orderId);
    if (!existing) return null;
    const updated = await deps.store.update(orderId, (current) => ({
      ...current,
      status: current.steps.length === 0 ? "queued" : "running",
      errorMessage: null,
      waitingPrompt: null,
      finishedAt: null,
      replanCount: 0,
      steps: current.steps.map((step) =>
        step.status === "failed" ||
        step.status === "cancelled" ||
        step.status === "waiting_for_input"
          ? { ...step, status: "pending", error: null, finishedAt: null }
          : step,
      ),
    }));
    if (updated) {
      await deps.store.appendEvent(orderId, {
        type: "status_changed",
        message: "重新执行指令。",
        payload: { status: updated.status },
      });
      launch(orderId);
    }

    return updated;
  };

  const stopAll = (): void => {
    for (const [orderId, control] of controllers.entries()) {
      control.paused = true;
      if (control.activeRunId) void deps.cancelAgentRun(control.activeRunId);
      if (control.activeJobId) void deps.cancelJob(control.activeJobId);
      void pauseOrderNow(orderId, "服务停止，指令已暂停。");
    }
  };

  const waitForIdle = async (orderId: string): Promise<void> => {
    const active = runningPromises.get(orderId);
    if (active) await active;
  };

  return {
    createAndStart,
    pause,
    resume,
    cancel,
    reply,
    retry,
    stopAll,
    waitForIdle,
  };
};

export type OrderOrchestrator = ReturnType<typeof createOrderOrchestrator>;

const formatModelNames = (runtime: AgentRuntimeConfig): string[] => {
  if (runtime.connection.mode !== "local") return [];

  return (runtime.connection.models ?? []).map((entry) =>
    typeof entry === "string" ? entry : entry.id,
  );
};

export const createServerOrderOrchestrator = (services: {
  agentRunsService: {
    start: (input: {
      owner: { type: string; id: string };
      runtimeConfigId: string;
      cwd: string;
      model?: string;
      reasoningEffort?: string;
      speed?: string;
      systemPrompt: string;
      prompt: string;
      rebuildPrompt: string;
      permissionMode: "read-only" | "full-access";
      networkAccess: boolean;
      fullAccessConfirmed: boolean;
      allowedTools: string[];
    }) => Promise<{ runId: string }>;
    getById: (runId: string) => Promise<{
      id: string;
      status: AgentRunStatus;
      resultText: string | null;
      errorMessage: string | null;
    } | null>;
    getEvents: (
      runId: string,
      afterSequence?: number,
    ) => Promise<
      Array<{ sequence: number; event: { type: string; text?: string; name?: string } }>
    >;
    subscribe: (
      runId: string,
      listener: (envelope: {
        sequence: number;
        event: { type: string; text?: string; name?: string };
      }) => void,
    ) => () => void;
    cancel: (runId: string) => Promise<unknown>;
  };
  agentRuntimesService: {
    getAll: () => Promise<AgentRuntimeConfig[]>;
  };
  agentsService?: {
    getAll: () => Promise<Agent[]>;
  };
  pipelinesService: {
    getAll: () => Promise<
      Array<{ id: string; workspaceId?: string; name: string; description?: string | null }>
    >;
  };
  operationsService: {
    getAll: () => Promise<Array<{ id: string; name: string; description?: string | null }>>;
  };
  skillsService: {
    getAll: () => Promise<Array<{ id: string; name: string; description?: string | null }>>;
    getById: (
      id: string,
    ) => Promise<{ id: string; name: string; content?: string | null } | null | undefined>;
  };
  canvasExecutionPublisher: {
    prepare: (input: {
      pipelineId: string;
      requestId: string;
      inputs?: Record<string, Array<{ kind: "text"; value: string }>>;
      triggeredBy?: ExecutionTriggerMetadata;
    }) => Promise<{
      isErr: () => boolean;
      error?: { message: string };
      value?: { state: string; jobId?: string; approvalId?: string };
    }>;
  };
  operationExecutionPublisher: {
    prepare: (input: {
      operationId: string;
      requestId: string;
      inputs?: Record<string, Array<{ kind: "text"; value: string }>>;
    }) => Promise<{
      isErr: () => boolean;
      error?: { message: string };
      value?: { state: string; jobId?: string; approvalId?: string };
    }>;
  };
  executionGateway: {
    getJob: (jobId: string) => Promise<{
      isErr: () => boolean;
      value?: { id: string; state: string; error?: { message?: string } | null };
    }>;
    getJobResult: (jobId: string) => Promise<{
      isErr: () => boolean;
      value?: {
        outputs?: Record<string, unknown>;
        artifacts?: Array<{ id: string; filename?: string; path?: string; sizeBytes?: number }>;
      };
    }>;
    controlJob: (jobId: string, action: "pause" | "resume" | "cancel") => Promise<unknown>;
  };
  store?: OrdersStore;
}): OrderOrchestrator => {
  const store = services.store ?? ordersStore;

  const pollJobToCompletion = async (
    jobId: string,
    isAborted: () => boolean,
  ): Promise<ExecutionStepRunResult> => {
    const deadline = Date.now() + 30 * 60 * 1000;
    while (Date.now() < deadline) {
      if (isAborted()) {
        return { state: "failed", jobId, error: "已中断执行。" };
      }
      const jobRes = await services.executionGateway.getJob(jobId);
      if (!jobRes.isErr() && jobRes.value && TERMINAL_JOB_STATES.has(jobRes.value.state)) {
        if (jobRes.value.state === "succeeded") {
          const resultRes = await services.executionGateway.getJobResult(jobId);
          const outputs = resultRes.isErr() ? undefined : resultRes.value?.outputs;
          const rawArtifacts = resultRes.isErr() ? [] : (resultRes.value?.artifacts ?? []);
          const deliverables: OrderDeliverable[] = rawArtifacts.map((artifact) => ({
            id: randomUUID(),
            name: artifact.filename ?? `artifact-${artifact.id.slice(0, 8)}`,
            kind: "artifact",
            artifactId: artifact.id,
            jobId,
            ...(artifact.path ? { path: artifact.path } : {}),
            ...(artifact.sizeBytes === undefined ? {} : { sizeBytes: artifact.sizeBytes }),
            createdAt: new Date().toISOString(),
          }));
          const serialized = outputs ? JSON.stringify(outputs, null, 2) : "执行成功";

          return {
            state: "completed",
            jobId,
            outputSummary: summarizeText(serialized),
            outputText: serialized,
            artifacts: deliverables,
          };
        }

        return {
          state: "failed",
          jobId,
          error: jobRes.value.error?.message ?? `Job 结束状态：${jobRes.value.state}`,
        };
      }
      await wait(STEP_POLL_INTERVAL_MS);
    }

    return { state: "failed", jobId, error: "等待流水线运行超时。" };
  };

  return createOrderOrchestrator({
    store,
    readCapabilities: async (workspaceId) => {
      const [pipelines, operations, skills, runtimes, agents] = await Promise.all([
        services.pipelinesService.getAll(),
        services.operationsService.getAll(),
        services.skillsService.getAll(),
        services.agentRuntimesService.getAll(),
        services.agentsService ? services.agentsService.getAll() : Promise.resolve([] as Agent[]),
      ]);

      return {
        pipelines: pipelines
          .filter(
            (item) =>
              item.workspaceId === workspaceId || (!item.workspaceId && workspaceId === "default"),
          )
          .map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description ?? "",
          })),
        operations: operations.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description ?? "",
        })),
        skills: skills.map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description ?? "",
        })),
        agents: agents.map((item) => ({
          id: item.id,
          name: item.name,
          avatar: item.avatar ?? null,
          description: item.description ?? "",
          defaultRuntime: item.defaultRuntime ?? null,
          defaultModel: item.defaultModel ?? null,
          systemPrompt: item.systemPrompt ?? null,
          capabilities: item.capabilities ?? [],
          allowedSkillIds: item.allowedSkillIds ?? [],
          allowedTools: item.allowedTools ?? [],
          tags: item.tags ?? [],
        })),
        runtimes: runtimes
          .filter((item) => item.connection.mode === "local")
          .map((item) => ({
            id: item.id,
            name: item.name,
            type: item.type,
            models: formatModelNames(item),
          })),
      };
    },
    readSkillContent: async (skillId) => {
      const skill = await services.skillsService.getById(skillId);

      return skill?.content ?? null;
    },
    runAgentStep: async (input) => {
      const started = await ResultAsync.fromPromise(
        services.agentRunsService.start({
          owner: { type: "order", id: input.orderId },
          runtimeConfigId: input.runtimeConfigId,
          cwd: input.cwd,
          ...(input.model ? { model: input.model } : {}),
          ...(input.reasoningEffort ? { reasoningEffort: input.reasoningEffort } : {}),
          ...(input.speed ? { speed: input.speed } : {}),
          systemPrompt: input.systemPrompt,
          prompt: input.prompt,
          rebuildPrompt: input.prompt,
          permissionMode: input.permissionMode,
          networkAccess: true,
          fullAccessConfirmed: input.permissionMode === "full-access",
          allowedTools: [],
        }),
        toErrorMessage,
      );
      if (started.isErr()) {
        return { ok: false, runId: "", outputText: "", error: started.error };
      }

      const { runId } = started.value;
      input.onRunStarted?.(runId);

      const streamedText = { chunks: [] as string[] };
      const lastProgress = { label: "" };
      const unsubscribe = services.agentRunsService.subscribe(runId, (envelope) => {
        if (envelope.event.type === "text_delta" && envelope.event.text) {
          streamedText.chunks.push(envelope.event.text);
        } else if (envelope.event.type === "tool_start" && envelope.event.name) {
          const nextLabel = `调用工具：${envelope.event.name}`;
          if (nextLabel !== lastProgress.label) {
            lastProgress.label = nextLabel;
            input.onProgress?.(nextLabel);
          }
        }
      });

      const deadline = Date.now() + 25 * 60 * 1000;
      const outcome: AgentStepRunResult = await (async () => {
        while (Date.now() < deadline) {
          const run = await services.agentRunsService.getById(runId);
          if (!run) {
            return { ok: false, runId, outputText: "", error: "运行记录丢失。" };
          }
          if (TERMINAL_AGENT_RUN_STATUSES.has(run.status)) {
            const textFromRun = run.resultText?.trim();
            const textFromStream = streamedText.chunks.join("").trim();
            const finalText =
              textFromRun ||
              textFromStream ||
              (await services.agentRunsService
                .getEvents(runId, 0)
                .then((events) =>
                  events
                    .filter((item) => item.event.type === "text_delta" && item.event.text)
                    .map((item) => item.event.text!)
                    .join("")
                    .trim(),
                )
                .catch(() => ""));

            if (run.status === "completed") {
              return { ok: true, runId, outputText: finalText };
            }

            return {
              ok: false,
              runId,
              outputText: finalText,
              error: run.errorMessage ?? `Agent 运行结束状态：${run.status}`,
            };
          }
          await wait(STEP_POLL_INTERVAL_MS);
        }

        return { ok: false, runId, outputText: "", error: "Agent 步骤执行超时。" };
      })();

      unsubscribe();

      return outcome;
    },
    runPipelineStep: async ({ order, pipelineId, inputs, onJobStarted, isAborted }) => {
      const portInputs =
        Object.keys(inputs).length > 0
          ? Object.fromEntries(
              Object.entries(inputs).map(([portId, value]) => [
                portId,
                [{ kind: "text" as const, value }],
              ]),
            )
          : undefined;
      const prepared = await services.canvasExecutionPublisher.prepare({
        pipelineId,
        requestId: randomUUID(),
        ...(portInputs ? { inputs: portInputs } : {}),
        triggeredBy: {
          kind: "agent",
          label: `Order · ${order.title}`,
          remote: false,
          viaRelay: false,
        },
      });
      if (prepared.isErr() || !prepared.value) {
        return { state: "failed", error: prepared.error?.message ?? "无法启动流水线。" };
      }
      if (prepared.value.state === "awaiting_approval") {
        return {
          state: "waiting_approval",
          approvalId: prepared.value.approvalId,
        };
      }
      const jobId = prepared.value.jobId;
      if (!jobId) {
        return { state: "failed", error: `流水线提交状态：${prepared.value.state}` };
      }
      onJobStarted?.(jobId);

      return pollJobToCompletion(jobId, isAborted);
    },
    runOperationStep: async ({ operationId, inputs, onJobStarted, isAborted }) => {
      const portInputs =
        Object.keys(inputs).length > 0
          ? Object.fromEntries(
              Object.entries(inputs).map(([portId, value]) => [
                portId,
                [{ kind: "text" as const, value }],
              ]),
            )
          : undefined;
      const prepared = await services.operationExecutionPublisher.prepare({
        operationId,
        requestId: randomUUID(),
        ...(portInputs ? { inputs: portInputs } : {}),
      });
      if (prepared.isErr() || !prepared.value) {
        return { state: "failed", error: prepared.error?.message ?? "无法启动操作。" };
      }
      if (prepared.value.state === "awaiting_approval") {
        return {
          state: "waiting_approval",
          approvalId: prepared.value.approvalId,
        };
      }
      const jobId = prepared.value.jobId;
      if (!jobId) {
        return { state: "failed", error: `操作提交状态：${prepared.value.state}` };
      }
      onJobStarted?.(jobId);

      return pollJobToCompletion(jobId, isAborted);
    },
    cancelAgentRun: async (runId) => {
      await ResultAsync.fromPromise(services.agentRunsService.cancel(runId), () => null);
    },
    cancelJob: async (jobId) => {
      await ResultAsync.fromPromise(
        services.executionGateway.controlJob(jobId, "cancel"),
        () => null,
      );
    },
  });
};
