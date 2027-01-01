import { describe, expect, it } from "vitest";
import type { Order, OrderStep } from "@repo/schemas";
import {
  extractConciseStepReply,
  resolvePlannerDisplay,
  resolveStepDownstreamSteps,
  resolveStepUpstreamSteps,
} from "./orderInteractionMeta";

const makeStep = (
  overrides: Partial<OrderStep> & Pick<OrderStep, "id" | "sequence" | "title">,
): OrderStep => ({
  orderId: "order-1",
  planRevision: 1,
  objective: "do work",
  dependsOn: [],
  executor: {
    kind: "runtime",
    runtimeConfigId: "local-pi-agent",
    runtimeName: "Pi Agent",
    prompt: "go",
  },
  status: "completed",
  attempt: 1,
  agentRunId: null,
  jobId: null,
  outputSummary: null,
  outputText: null,
  artifacts: [],
  error: null,
  startedAt: null,
  finishedAt: null,
  ...overrides,
});

describe("orderInteractionMeta", () => {
  it("resolves upstream and downstream handoff steps and extracts concise final heading", () => {
    const step1 = makeStep({
      id: "s1",
      sequence: 0,
      title: "编写页面",
      outputText: "前期过程说明：## ✅ 步骤完成：炫酷单文件 Hello World 页面\n细节表格…",
    });
    const step2 = makeStep({
      id: "s2",
      sequence: 1,
      title: "自检预览",
      dependsOn: ["s1"],
      outputText: "## ✅ 最终自检通过",
    });
    const order = {
      id: "order-1",
      steps: [step1, step2],
    } as Order;

    expect(resolveStepUpstreamSteps(order, step1)).toEqual([]);
    expect(resolveStepDownstreamSteps(order, step1).map((s) => s.id)).toEqual(["s2"]);
    expect(resolveStepUpstreamSteps(order, step2).map((s) => s.id)).toEqual(["s1"]);
    expect(resolveStepDownstreamSteps(order, step2)).toEqual([]);
    expect(extractConciseStepReply(step1)).toBe("✅ 步骤完成：炫酷单文件 Hello World 页面");
    expect(extractConciseStepReply(step2)).toBe("✅ 最终自检通过");
  });

  it("prefers agentName as planner display name while preserving underlying runtime metadata", () => {
    const agentOrder = {
      id: "order-agent",
      resolvedPlannerChoice: {
        agentId: "agent-1",
        agentName: "前端架构师",
        runtimeConfigId: "local-pi-agent",
        runtimeType: "pi-agent",
        runtimeName: "Pi Agent",
      },
      plannerChoice: null,
    } as unknown as Order;

    expect(resolvePlannerDisplay(agentOrder)).toMatchObject({
      agentName: "前端架构师",
      runtimeName: "Pi Agent",
      name: "前端架构师",
      runtimeType: "pi-agent",
    });

    const runtimeOrder = {
      id: "order-runtime",
      resolvedPlannerChoice: {
        runtimeConfigId: "local-codex",
        runtimeType: "codex",
        runtimeName: "Codex CLI",
      },
      plannerChoice: null,
    } as unknown as Order;

    expect(resolvePlannerDisplay(runtimeOrder)).toMatchObject({
      agentName: null,
      runtimeName: "Codex CLI",
      name: "Codex CLI",
      runtimeType: "codex",
    });
  });
});
