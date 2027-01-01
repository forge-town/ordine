import type { Order, OrderStep } from "@repo/schemas";

export interface PlannerDisplayMeta {
  agentAvatar: string | null;
  agentId: string | null;
  agentName: string | null;
  runtimeName: string | null;
  name: string;
  runtimeConfigId: string | null | undefined;
  runtimeType: string | null | undefined;
}

export const resolvePlannerDisplay = (order: Order): PlannerDisplayMeta => {
  const planner = order.resolvedPlannerChoice ?? order.plannerChoice;
  const agentId = planner?.agentId?.trim() || null;
  const agentName = planner?.agentName?.trim() || null;
  const agentAvatar = planner?.agentAvatar?.trim() || null;
  const runtimeName = planner
    ? [planner.runtimeName ?? planner.runtimeConfigId, planner.model].filter(Boolean).join(" · ") ||
      null
    : null;

  return {
    agentAvatar,
    agentId,
    agentName,
    runtimeName,
    name: agentName ?? runtimeName ?? "自动择优",
    runtimeType: planner?.runtimeType,
    runtimeConfigId: planner?.runtimeConfigId,
  };
};

export const resolveStepUpstreamSteps = (order: Order, step: OrderStep): OrderStep[] => {
  if (step.dependsOn.length === 0) return [];
  const stepById = new Map(order.steps.map((item) => [item.id, item]));

  return step.dependsOn
    .map((id) => stepById.get(id))
    .filter((item): item is OrderStep => item !== undefined);
};

export const resolveStepDownstreamSteps = (order: Order, step: OrderStep): OrderStep[] =>
  order.steps.filter((candidate) => candidate.dependsOn.includes(step.id));

const stripMarkdownSyntax = (raw: string): string =>
  raw
    .replaceAll(/^#+\s*/gmu, "")
    .replaceAll(/\*\*(.+?)\*\*/gu, "$1")
    .replaceAll(/`([^`]+)`/gu, "$1")
    .replaceAll("|", " ")
    .replaceAll(/\s+/gu, " ")
    .trim();

export const extractConciseStepReply = (step: OrderStep, maxLength = 120): string | null => {
  const source = step.outputText?.trim() || step.outputSummary?.trim();
  if (!source) return null;

  // Prefer the final structured summary heading when narration precedes it (even inline).
  const headingMatch = /##\s+([^\n]+)/u.exec(source);
  const candidate =
    headingMatch?.[1] || (source.split(/\r?\n/u).find((line) => line.trim().length > 0) ?? source);

  const cleaned = stripMarkdownSyntax(candidate);
  if (!cleaned) return null;
  if (cleaned.length <= maxLength) return cleaned;

  return `${cleaned.slice(0, maxLength - 1)}…`;
};
