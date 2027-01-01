import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createOrderOrchestrator, type AgentStepRunInput } from "../src/lib/orderOrchestrator";
import { createOrdersStore } from "../src/lib/ordersStore";
import type { OrderCapabilitySnapshot } from "../src/lib/orderPlanParser";

const baseCapabilities: OrderCapabilitySnapshot = {
  pipelines: [{ id: "pipe-copy", name: "PPT 文案检查", description: "检查 PPT 文案错漏" }],
  operations: [{ id: "op-lint", name: "规则质检", description: "执行规则脚本" }],
  skills: [{ id: "skill-brief", name: "拍摄 Brief", description: "生成拍摄 Brief" }],
  runtimes: [
    { id: "local-codex", name: "Codex CLI", type: "codex", models: ["gpt-5.6-luna"] },
    { id: "local-pi-agent", name: "Pi Agent", type: "pi-agent", models: ["glm-5.4"] },
  ],
};

describe("OrderOrchestrator", () => {
  const tempState = { dir: "" };

  beforeEach(async () => {
    tempState.dir = await mkdtemp(join(tmpdir(), "ordine-orders-test-"));
  });

  afterEach(async () => {
    if (tempState.dir) {
      await rm(tempState.dir, { recursive: true, force: true });
    }
  });

  it("plans, executes hybrid pipeline + runtime steps, collects workspace deliverables, and synthesizes a final summary", async () => {
    const store = createOrdersStore(tempState.dir);
    const runPipelineStep = vi.fn(async () => ({
      state: "completed" as const,
      jobId: "job-101",
      outputSummary: "文案质检通过，发现 3 处标点问题",
      outputText: "文案质检报告详情",
      artifacts: [],
    }));
    const agentStepCallCount = { value: 0 };
    const orchestrator = createOrderOrchestrator({
      store,
      readCapabilities: async () => baseCapabilities,
      readSkillContent: async () => null,
      runPipelineStep,
      runOperationStep: vi.fn(async () => ({ state: "completed" as const })),
      cancelAgentRun: vi.fn(async () => undefined),
      cancelJob: vi.fn(async () => undefined),
      runAgentStep: vi.fn(async (input) => {
        agentStepCallCount.value += 1;
        if (agentStepCallCount.value === 1) {
          return {
            ok: true,
            runId: "run-plan-1",
            outputText: JSON.stringify({
              action: "plan",
              title: "检查并整理 PPT 报告",
              rationale: "先复用已有 PPT 文案检查流水线，再交由 Pi Agent 输出润色建议清单。",
              steps: [
                {
                  id: "step-1",
                  title: "运行 PPT 文案检查流水线",
                  objective: "执行工作区已有质检流水线",
                  dependsOn: [],
                  executor: { kind: "pipeline", pipelineId: "pipe-copy", inputs: {} },
                },
                {
                  id: "step-2",
                  title: "生成润色建议文档",
                  objective: "基于质检结果输出最终修改清单",
                  dependsOn: ["step-1"],
                  executor: {
                    kind: "runtime",
                    runtimeConfigId: "local-pi-agent",
                    prompt: "写入 polish-plan.md",
                  },
                },
              ],
            }),
          };
        }
        if (agentStepCallCount.value === 2) {
          await writeFile(
            join(input.cwd, "polish-plan.md"),
            "# 润色建议\n- 修复重复标点\n",
            "utf8",
          );

          return {
            ok: true,
            runId: "run-step-2",
            outputText: "已生成 polish-plan.md 润色建议清单。",
          };
        }

        return {
          ok: true,
          runId: "run-synth-1",
          outputText: "## 最终交付\n已完成 PPT 文案检查并产出 `polish-plan.md`。",
        };
      }),
    });

    const created = await orchestrator.createAndStart({
      workspaceId: "default",
      goal: "帮我检查这份 PPT 文案并输出修改建议文档",
    });
    await orchestrator.waitForIdle(created.id);

    const finalOrder = await store.getById(created.id);
    expect(finalOrder?.status).toBe("completed");
    expect(finalOrder?.planningRunId).toBe("run-plan-1");
    expect(finalOrder?.planRationale).toBe(
      "先复用已有 PPT 文案检查流水线，再交由 Pi Agent 输出润色建议清单。",
    );
    expect(finalOrder?.title).toBe("检查并整理 PPT 报告");
    expect(finalOrder?.steps).toHaveLength(2);
    expect(finalOrder?.steps[0]).toMatchObject({ status: "completed", jobId: "job-101" });
    expect(finalOrder?.steps[1]).toMatchObject({ status: "completed", agentRunId: "run-step-2" });
    expect(finalOrder?.deliverables.some((item) => item.name === "polish-plan.md")).toBe(true);
    expect(finalOrder?.summary).toContain("polish-plan.md");
    expect(runPipelineStep).toHaveBeenCalledOnce();
  });

  it("automatically replans when a step fails and completes with the replacement step", async () => {
    const store = createOrdersStore(tempState.dir);
    const callState = { count: 0 };
    const orchestrator = createOrderOrchestrator({
      store,
      readCapabilities: async () => baseCapabilities,
      readSkillContent: async () => null,
      runPipelineStep: vi.fn(async () => ({
        state: "failed" as const,
        error: "输入端口缺失",
      })),
      runOperationStep: vi.fn(async () => ({ state: "completed" as const })),
      cancelAgentRun: vi.fn(async () => undefined),
      cancelJob: vi.fn(async () => undefined),
      runAgentStep: vi.fn(async () => {
        callState.count += 1;
        if (callState.count === 1) {
          return {
            ok: true,
            runId: "run-plan",
            outputText: JSON.stringify({
              action: "plan",
              title: "自动修复流程",
              steps: [
                {
                  id: "step-1",
                  title: "调用旧流水线",
                  objective: "尝试调用流水线",
                  dependsOn: [],
                  executor: { kind: "pipeline", pipelineId: "pipe-copy", inputs: {} },
                },
              ],
            }),
          };
        }
        if (callState.count === 2) {
          return {
            ok: true,
            runId: "run-replan",
            outputText: JSON.stringify({
              action: "replace_steps",
              reason: "改由 Runtime 直接完成分析",
              steps: [
                {
                  id: "step-1",
                  title: "使用 Codex 直接分析",
                  objective: "直接分析目标内容",
                  dependsOn: [],
                  executor: { kind: "runtime", prompt: "直接完成分析" },
                },
              ],
            }),
          };
        }

        return {
          ok: true,
          runId: "run-exec",
          outputText: "改道 Codex 直接分析已完成。",
        };
      }),
    });

    const created = await orchestrator.createAndStart({
      workspaceId: "default",
      goal: "完成文档检查",
    });
    await orchestrator.waitForIdle(created.id);

    const finalOrder = await store.getById(created.id);
    expect(finalOrder?.status).toBe("completed");
    expect(finalOrder?.replanCount).toBe(1);
    expect(finalOrder?.planRevision).toBe(2);
    expect(finalOrder?.steps.map((step) => step.status)).toEqual(["failed", "completed"]);
    expect(finalOrder?.summary).toContain("改道 Codex 直接分析已完成");
  });

  it("pauses in waiting_for_input when the planner asks a question and resumes after user reply", async () => {
    const store = createOrdersStore(tempState.dir);
    const callState = { count: 0 };
    const orchestrator = createOrderOrchestrator({
      store,
      readCapabilities: async () => baseCapabilities,
      readSkillContent: async () => null,
      runPipelineStep: vi.fn(async () => ({ state: "completed" as const })),
      runOperationStep: vi.fn(async () => ({ state: "completed" as const })),
      cancelAgentRun: vi.fn(async () => undefined),
      cancelJob: vi.fn(async () => undefined),
      runAgentStep: vi.fn(async () => {
        callState.count += 1;
        if (callState.count === 1) {
          return {
            ok: true,
            runId: "run-ask",
            outputText: JSON.stringify({
              action: "ask_user",
              question: "请提供需要分析的目标商品链接。",
            }),
          };
        }
        if (callState.count === 2) {
          return {
            ok: true,
            runId: "run-plan-after-reply",
            outputText: JSON.stringify({
              action: "plan",
              title: "分析目标商品",
              steps: [
                {
                  id: "step-1",
                  title: "抓取并输出分析结论",
                  objective: "基于用户提供的商品链接输出报告",
                  dependsOn: [],
                  executor: { kind: "runtime", prompt: "分析商品链接" },
                },
              ],
            }),
          };
        }

        return {
          ok: true,
          runId: "run-finish",
          outputText: "已完成商品分析报告。",
        };
      }),
    });

    const created = await orchestrator.createAndStart({
      workspaceId: "default",
      goal: "帮我拆解这个竞品商品",
    });
    await orchestrator.waitForIdle(created.id);

    const waitingOrder = await store.getById(created.id);
    expect(waitingOrder?.status).toBe("waiting_for_input");
    expect(waitingOrder?.waitingPrompt).toBe("请提供需要分析的目标商品链接。");

    await orchestrator.reply(created.id, "https://example.com/product/42");
    await orchestrator.waitForIdle(created.id);

    const finalOrder = await store.getById(created.id);
    expect(finalOrder?.status).toBe("completed");
    expect(finalOrder?.userReplies).toHaveLength(1);
    expect(finalOrder?.summary).toContain("已完成商品分析报告");
  });

  it("recovers stale active orders to paused on startup", async () => {
    const store = createOrdersStore(tempState.dir);
    const now = new Date().toISOString();
    await store.create({
      id: "order-stale-1",
      workspaceId: "default",
      title: "中断的 Order",
      goal: "执行任务",
      constraints: "",
      plannerChoice: null,
      resolvedPlannerChoice: null,
      planningRunId: null,
      planRationale: null,
      status: "running",
      planRevision: 1,
      replanCount: 0,
      maxReplans: 3,
      activeStepId: "rev1-step-1",
      waitingPrompt: null,
      userReplies: [],
      summary: null,
      deliverables: [],
      steps: [
        {
          id: "rev1-step-1",
          orderId: "order-stale-1",
          planRevision: 1,
          sequence: 0,
          title: "执行中步骤",
          objective: "测试恢复",
          dependsOn: [],
          executor: { kind: "runtime", prompt: "test" },
          status: "running",
          attempt: 1,
          agentRunId: null,
          jobId: null,
          outputSummary: null,
          outputText: null,
          artifacts: [],
          error: null,
          startedAt: now,
          finishedAt: null,
        },
      ],
      errorMessage: null,
      triggeredBy: null,
      createdAt: now,
      startedAt: now,
      finishedAt: null,
      updatedAt: now,
    });

    const recoveredCount = await store.recoverStaleOrders();
    expect(recoveredCount).toBe(1);
    const recovered = await store.getById("order-stale-1");
    expect(recovered?.status).toBe("paused");
    expect(recovered?.steps[0]?.status).toBe("pending");
  });

  it("uses selected planner Agent persona/defaultRuntime and dispatches worker steps to specialized Agents", async () => {
    const store = createOrdersStore(tempState.dir);
    const capabilitiesWithAgents: OrderCapabilitySnapshot = {
      ...baseCapabilities,
      agents: [
        {
          id: "agent-lead",
          name: "架构主控",
          description: "负责架构拆解与严格代码把关",
          defaultRuntime: "pi-agent",
          defaultModel: "glm-5.4",
          systemPrompt: "优先拆解为可验证的小步骤并指派专业智能体。",
          capabilities: [{ name: "架构规划", description: "任务拆解与验收" }],
          allowedSkillIds: [],
          allowedTools: [],
          tags: ["lead"],
        },
        {
          id: "agent-fe",
          name: "前端专家",
          description: "精通单文件视觉页面实现",
          defaultRuntime: "codex",
          defaultModel: "gpt-5.6-luna",
          systemPrompt: "使用高质感动画和响应式布局。",
          capabilities: [{ name: "前端实现", description: "HTML/CSS/Canvas" }],
          allowedSkillIds: [],
          allowedTools: [],
          tags: ["frontend"],
        },
      ],
    };

    const runAgentStep = vi.fn(async (input) => {
      if (runAgentStep.mock.calls.length === 1) {
        return {
          ok: true,
          runId: "run-agent-plan",
          outputText: JSON.stringify({
            action: "plan",
            title: "多智能体交付演示页",
            steps: [
              {
                id: "step-1",
                title: "由前端专家生成页面",
                objective: "产出炫酷演示页面",
                dependsOn: [],
                executor: {
                  kind: "agent",
                  agentId: "agent-fe",
                  prompt: "生成演示页面",
                },
              },
            ],
          }),
        };
      }

      return {
        ok: true,
        runId: `run-worker-${runAgentStep.mock.calls.length}`,
        outputText: `完成执行：${input.runtimeConfigId}`,
      };
    });

    const orchestrator = createOrderOrchestrator({
      store,
      readCapabilities: async () => capabilitiesWithAgents,
      readSkillContent: async () => null,
      runPipelineStep: vi.fn(async () => ({ state: "completed" as const })),
      runOperationStep: vi.fn(async () => ({ state: "completed" as const })),
      cancelAgentRun: vi.fn(async () => undefined),
      cancelJob: vi.fn(async () => undefined),
      runAgentStep,
    });

    const created = await orchestrator.createAndStart({
      workspaceId: "default",
      goal: "做一个极简高质量演示页",
      plannerChoice: { agentId: "agent-lead", agentName: "架构主控" },
    });
    await orchestrator.waitForIdle(created.id);

    const finalOrder = await store.getById(created.id);
    expect(finalOrder?.status).toBe("completed");
    expect(finalOrder?.resolvedPlannerChoice).toMatchObject({
      agentId: "agent-lead",
      agentName: "架构主控",
      runtimeConfigId: "local-pi-agent",
      runtimeType: "pi-agent",
      model: "glm-5.4",
    });
    expect(runAgentStep).toHaveBeenCalledTimes(2);
    expect(runAgentStep.mock.calls[0]?.[0]).toMatchObject({
      runtimeConfigId: "local-pi-agent",
      model: "glm-5.4",
    });
    expect(runAgentStep.mock.calls[0]?.[0]?.systemPrompt).toContain(
      "优先拆解为可验证的小步骤并指派专业智能体。",
    );
    expect(runAgentStep.mock.calls[1]?.[0]).toMatchObject({
      runtimeConfigId: "local-codex",
      model: "gpt-5.6-luna",
    });
    expect(runAgentStep.mock.calls[1]?.[0]?.systemPrompt).toContain("使用高质感动画和响应式布局。");
    expect(finalOrder?.steps[0]?.executor).toMatchObject({
      kind: "agent",
      agentId: "agent-fe",
      agentName: "前端专家",
      runtimeConfigId: "local-codex",
      runtimeType: "codex",
      runtimeName: "Codex CLI",
    });
  });

  it("falls back cleanly without leaking defaultModel when planner Agent defaultRuntime is unavailable", async () => {
    const store = createOrdersStore(tempState.dir);
    const capabilitiesWithUnavailableAgent: OrderCapabilitySnapshot = {
      ...baseCapabilities,
      agents: [
        {
          id: "agent-claude",
          name: "评审智能体",
          description: "默认绑定 Claude Code",
          defaultRuntime: "claude-code",
          defaultModel: "claude-sonnet-4",
          systemPrompt: "严格审查交付物。",
          capabilities: [],
          allowedSkillIds: [],
          allowedTools: [],
          tags: [],
        },
      ],
    };

    const runAgentStep = vi.fn(async (_input: AgentStepRunInput) => {
      if (runAgentStep.mock.calls.length === 1) {
        return {
          ok: true,
          runId: "run-plan-fb",
          outputText: JSON.stringify({
            action: "plan",
            title: "回退验证",
            steps: [
              {
                id: "step-1",
                title: "执行检查",
                objective: "检查文档",
                dependsOn: [],
                executor: { kind: "runtime", prompt: "执行检查" },
              },
            ],
          }),
        };
      }

      return { ok: true, runId: "run-step-fb", outputText: "检查通过。" };
    });

    const orchestrator = createOrderOrchestrator({
      store,
      readCapabilities: async () => capabilitiesWithUnavailableAgent,
      readSkillContent: async () => null,
      runPipelineStep: vi.fn(async () => ({ state: "completed" as const })),
      runOperationStep: vi.fn(async () => ({ state: "completed" as const })),
      cancelAgentRun: vi.fn(async () => undefined),
      cancelJob: vi.fn(async () => undefined),
      runAgentStep,
    });

    const created = await orchestrator.createAndStart({
      workspaceId: "default",
      goal: "帮我检查文档",
      plannerChoice: { agentId: "agent-claude", agentName: "评审智能体" },
    });
    await orchestrator.waitForIdle(created.id);

    const finalOrder = await store.getById(created.id);
    const events = await store.getEvents(created.id);
    expect(finalOrder?.status).toBe("completed");
    expect(finalOrder?.resolvedPlannerChoice).toMatchObject({
      agentId: "agent-claude",
      agentName: "评审智能体",
      runtimeConfigId: "local-codex",
      runtimeType: "codex",
    });
    expect(finalOrder?.resolvedPlannerChoice?.model).toBeUndefined();
    expect(runAgentStep.mock.calls[0]?.[0]?.model).toBeUndefined();
    expect(events.some((event) => event.message.includes("自动回退至 Codex CLI"))).toBe(true);
  });
});
