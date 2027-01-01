import { z } from "zod/v4";
import { ExecutionTriggerMetadataSchema } from "../execution";

export const OrderStatusSchema = z.enum([
  "queued",
  "planning",
  "running",
  "replanning",
  "waiting_for_input",
  "paused",
  "synthesizing",
  "completed",
  "failed",
  "cancelled",
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  "queued",
  "planning",
  "running",
  "replanning",
  "synthesizing",
];

export const TERMINAL_ORDER_STATUSES: readonly OrderStatus[] = ["completed", "failed", "cancelled"];

export const OrderStepStatusSchema = z.enum([
  "pending",
  "running",
  "waiting_for_input",
  "completed",
  "failed",
  "skipped",
  "cancelled",
]);
export type OrderStepStatus = z.infer<typeof OrderStepStatusSchema>;

export const OrderStepExecutorSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("pipeline"),
    pipelineId: z.string().min(1),
    pipelineName: z.string().min(1).optional(),
    inputs: z.record(z.string(), z.string()).default({}),
  }),
  z.object({
    kind: z.literal("operation"),
    operationId: z.string().min(1),
    operationName: z.string().min(1).optional(),
    inputs: z.record(z.string(), z.string()).default({}),
  }),
  z.object({
    kind: z.literal("skill"),
    skillId: z.string().min(1),
    skillName: z.string().min(1).optional(),
    prompt: z.string().min(1),
    runtimeConfigId: z.string().min(1).optional(),
    runtimeType: z.string().min(1).optional(),
    runtimeName: z.string().min(1).optional(),
    model: z.string().min(1).optional(),
  }),
  z.object({
    kind: z.literal("agent"),
    agentId: z.string().min(1),
    agentName: z.string().min(1).optional(),
    agentAvatar: z.string().min(1).optional(),
    prompt: z.string().min(1),
    runtimeConfigId: z.string().min(1).optional(),
    runtimeType: z.string().min(1).optional(),
    runtimeName: z.string().min(1).optional(),
    model: z.string().min(1).optional(),
  }),
  z.object({
    kind: z.literal("runtime"),
    runtimeConfigId: z.string().min(1).optional(),
    runtimeType: z.string().min(1).optional(),
    runtimeName: z.string().min(1).optional(),
    model: z.string().min(1).optional(),
    reasoningEffort: z.string().min(1).optional(),
    prompt: z.string().min(1),
    cwd: z.string().min(1).optional(),
  }),
]);
export type OrderStepExecutor = z.infer<typeof OrderStepExecutorSchema>;

export const OrderDeliverableKindSchema = z.enum([
  "markdown",
  "json",
  "html",
  "file",
  "text",
  "artifact",
]);
export type OrderDeliverableKind = z.infer<typeof OrderDeliverableKindSchema>;

export const OrderDeliverableSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: OrderDeliverableKindSchema,
  content: z.string().optional(),
  path: z.string().optional(),
  artifactId: z.string().optional(),
  jobId: z.string().optional(),
  stepId: z.string().optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  createdAt: z.string().min(1),
});
export type OrderDeliverable = z.infer<typeof OrderDeliverableSchema>;

export const OrderStepSchema = z.object({
  id: z.string().min(1),
  orderId: z.string().min(1),
  planRevision: z.number().int().positive(),
  sequence: z.number().int().nonnegative(),
  title: z.string().min(1),
  objective: z.string().min(1),
  dependsOn: z.array(z.string().min(1)).default([]),
  executor: OrderStepExecutorSchema,
  status: OrderStepStatusSchema,
  attempt: z.number().int().nonnegative().default(0),
  agentRunId: z.string().min(1).nullable().default(null),
  jobId: z.string().min(1).nullable().default(null),
  outputSummary: z.string().nullable().default(null),
  outputText: z.string().nullable().default(null),
  artifacts: z.array(OrderDeliverableSchema).default([]),
  error: z.string().nullable().default(null),
  startedAt: z.string().nullable().default(null),
  finishedAt: z.string().nullable().default(null),
});
export type OrderStep = z.infer<typeof OrderStepSchema>;

export const OrderEventTypeSchema = z.enum([
  "status_changed",
  "plan_created",
  "plan_updated",
  "step_started",
  "step_progress",
  "step_completed",
  "step_failed",
  "replan_started",
  "input_requested",
  "input_received",
  "deliverable_added",
  "terminal",
]);
export type OrderEventType = z.infer<typeof OrderEventTypeSchema>;

export const OrderEventSchema = z.object({
  id: z.string().min(1),
  orderId: z.string().min(1),
  sequence: z.number().int().positive(),
  type: OrderEventTypeSchema,
  message: z.string(),
  stepId: z.string().nullable().optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
  createdAt: z.string().min(1),
});
export type OrderEvent = z.infer<typeof OrderEventSchema>;

export const OrderPlannerChoiceSchema = z
  .object({
    agentId: z.string().min(1).optional(),
    agentName: z.string().min(1).optional(),
    agentAvatar: z.string().min(1).optional(),
    runtimeConfigId: z.string().min(1).optional(),
    runtimeType: z.string().min(1).optional(),
    runtimeName: z.string().min(1).optional(),
    model: z.string().min(1).optional(),
    reasoningEffort: z.string().min(1).optional(),
    speed: z.string().min(1).optional(),
  })
  .refine((value) => Boolean(value.agentId || value.runtimeConfigId), {
    message: "Either agentId or runtimeConfigId must be provided",
  });
export type OrderPlannerChoice = z.infer<typeof OrderPlannerChoiceSchema>;

export const OrderUserReplySchema = z.object({
  id: z.string().min(1),
  message: z.string().min(1),
  createdAt: z.string().min(1),
});
export type OrderUserReply = z.infer<typeof OrderUserReplySchema>;

export const OrderSchema = z.object({
  id: z.string().min(1),
  workspaceId: z.string().min(1),
  title: z.string().min(1),
  goal: z.string().min(1),
  constraints: z.string().default(""),
  plannerChoice: OrderPlannerChoiceSchema.nullable().default(null),
  resolvedPlannerChoice: OrderPlannerChoiceSchema.nullable().default(null),
  status: OrderStatusSchema,
  planRevision: z.number().int().nonnegative().default(0),
  replanCount: z.number().int().nonnegative().default(0),
  maxReplans: z.number().int().min(0).max(10).default(3),
  planningRunId: z.string().min(1).nullable().default(null),
  planRationale: z.string().nullable().default(null),
  activeStepId: z.string().nullable().default(null),
  waitingPrompt: z.string().nullable().default(null),
  userReplies: z.array(OrderUserReplySchema).default([]),
  summary: z.string().nullable().default(null),
  deliverables: z.array(OrderDeliverableSchema).default([]),
  steps: z.array(OrderStepSchema).default([]),
  errorMessage: z.string().nullable().default(null),
  triggeredBy: ExecutionTriggerMetadataSchema.nullable().default(null),
  createdAt: z.string().min(1),
  startedAt: z.string().nullable().default(null),
  finishedAt: z.string().nullable().default(null),
  updatedAt: z.string().min(1),
});
export type Order = z.infer<typeof OrderSchema>;

export const OrderStepPreviewSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: OrderStepStatusSchema,
  executorKind: z.enum(["pipeline", "operation", "skill", "agent", "runtime"]),
  executorLabel: z.string().min(1),
  agentAvatar: z.string().nullable().optional(),
  runtimeType: z.string().nullable().optional(),
});
export type OrderStepPreview = z.infer<typeof OrderStepPreviewSchema>;

export const OrderSummarySchema = z.object({
  id: z.string().min(1),
  workspaceId: z.string().min(1),
  title: z.string().min(1),
  goal: z.string().min(1),
  status: OrderStatusSchema,
  planRevision: z.number().int().nonnegative(),
  replanCount: z.number().int().nonnegative(),
  stepCount: z.number().int().nonnegative(),
  completedStepCount: z.number().int().nonnegative(),
  failedStepCount: z.number().int().nonnegative(),
  deliverableCount: z.number().int().nonnegative(),
  activeStepTitle: z.string().nullable(),
  waitingPrompt: z.string().nullable(),
  plannerAgentName: z.string().nullable().optional(),
  plannerAgentAvatar: z.string().nullable().optional(),
  plannerLabel: z.string().nullable(),
  plannerRuntimeType: z.string().nullable().optional(),
  stepsPreview: z.array(OrderStepPreviewSchema).optional(),
  errorMessage: z.string().nullable(),
  triggeredBy: ExecutionTriggerMetadataSchema.nullable().optional(),
  createdAt: z.string().min(1),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  updatedAt: z.string().min(1),
});
export type OrderSummary = z.infer<typeof OrderSummarySchema>;

export const CreateOrderInputSchema = z.object({
  workspaceId: z.string().trim().min(1).default("default"),
  title: z.string().trim().min(1).max(200).optional(),
  goal: z.string().trim().min(1).max(20_000),
  constraints: z.string().trim().max(10_000).optional(),
  plannerChoice: OrderPlannerChoiceSchema.nullable().optional(),
  maxReplans: z.number().int().min(0).max(10).optional(),
});
export type CreateOrderInput = z.infer<typeof CreateOrderInputSchema>;

export const ReplyOrderInputSchema = z.object({
  message: z.string().trim().min(1).max(10_000),
});
export type ReplyOrderInput = z.infer<typeof ReplyOrderInputSchema>;

export const UpdateOrderInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
});
export type UpdateOrderInput = z.infer<typeof UpdateOrderInputSchema>;

export const OrderDetailResponseSchema = z.object({
  order: OrderSchema,
  events: z.array(OrderEventSchema),
});
export type OrderDetailResponse = z.infer<typeof OrderDetailResponseSchema>;

export const OrderListResponseSchema = z.object({
  orders: z.array(OrderSummarySchema),
});
export type OrderListResponse = z.infer<typeof OrderListResponseSchema>;

const inferRuntimeTypeFromId = (id: string | undefined): string | null => {
  if (!id) return null;
  if (id.startsWith("local-")) return id.slice("local-".length);

  return id;
};

export const toOrderSummary = (order: Order): OrderSummary => {
  const activeStep = order.activeStepId
    ? order.steps.find((step) => step.id === order.activeStepId)
    : order.steps.find((step) => step.status === "running");
  const choice = order.resolvedPlannerChoice ?? order.plannerChoice;
  const plannerRuntimeType = choice?.runtimeType ?? inferRuntimeTypeFromId(choice?.runtimeConfigId);
  const plannerAgentName = choice?.agentName ?? null;
  const plannerAgentAvatar = choice?.agentAvatar ?? null;
  const plannerLabel = choice
    ? choice.agentName
      ? [choice.agentName, choice.runtimeName].filter(Boolean).join(" · ")
      : [choice.runtimeName ?? choice.runtimeConfigId, choice.model].filter(Boolean).join(" · ")
    : null;
  const stepsPreview: OrderStepPreview[] = order.steps.map((step) => {
    if (step.executor.kind === "pipeline") {
      return {
        id: step.id,
        title: step.title,
        status: step.status,
        executorKind: "pipeline",
        executorLabel: step.executor.pipelineName ?? step.executor.pipelineId,
        runtimeType: null,
      };
    }
    if (step.executor.kind === "operation") {
      return {
        id: step.id,
        title: step.title,
        status: step.status,
        executorKind: "operation",
        executorLabel: step.executor.operationName ?? step.executor.operationId,
        runtimeType: null,
      };
    }
    if (step.executor.kind === "skill") {
      return {
        id: step.id,
        title: step.title,
        status: step.status,
        executorKind: "skill",
        executorLabel: step.executor.skillName ?? step.executor.skillId,
        runtimeType:
          step.executor.runtimeType ??
          inferRuntimeTypeFromId(step.executor.runtimeConfigId) ??
          plannerRuntimeType,
      };
    }
    if (step.executor.kind === "agent") {
      return {
        id: step.id,
        title: step.title,
        status: step.status,
        executorKind: "agent",
        executorLabel: step.executor.agentName ?? step.executor.agentId,
        agentAvatar: step.executor.agentAvatar ?? null,
        runtimeType:
          step.executor.runtimeType ??
          inferRuntimeTypeFromId(step.executor.runtimeConfigId) ??
          plannerRuntimeType,
      };
    }

    return {
      id: step.id,
      title: step.title,
      status: step.status,
      executorKind: "runtime",
      executorLabel:
        step.executor.runtimeName ??
        step.executor.runtimeConfigId ??
        choice?.runtimeName ??
        "默认主控",
      runtimeType:
        step.executor.runtimeType ??
        inferRuntimeTypeFromId(step.executor.runtimeConfigId) ??
        plannerRuntimeType,
    };
  });

  return {
    id: order.id,
    workspaceId: order.workspaceId,
    title: order.title,
    goal: order.goal,
    status: order.status,
    planRevision: order.planRevision,
    replanCount: order.replanCount,
    stepCount: order.steps.length,
    completedStepCount: order.steps.filter((step) => step.status === "completed").length,
    failedStepCount: order.steps.filter((step) => step.status === "failed").length,
    deliverableCount: order.deliverables.length,
    activeStepTitle: activeStep?.title ?? null,
    waitingPrompt: order.waitingPrompt,
    plannerAgentName,
    plannerAgentAvatar,
    plannerLabel,
    plannerRuntimeType,
    stepsPreview,
    errorMessage: order.errorMessage,
    triggeredBy: order.triggeredBy,
    createdAt: order.createdAt,
    startedAt: order.startedAt,
    finishedAt: order.finishedAt,
    updatedAt: order.updatedAt,
  };
};
