import { describe, expect, it } from "vitest";
import {
  GATE_FAILURE_MARKER,
  buildGatePromptInstruction,
  evaluateOperationExpectation,
} from "./evaluateOperationExpectation";

describe("evaluateOperationExpectation", () => {
  it("passes normal non-empty text deliverables", () => {
    const result = evaluateOperationExpectation({
      outputValueType: "text",
      rawText: "# 竞品分析报告\n\n已完成三款竞品的对比与卖点拆解。",
    });
    expect(result.isOk()).toBe(true);
  });

  it("rejects empty or whitespace-only output", () => {
    const result = evaluateOperationExpectation({
      outputValueType: "text",
      rawText: "   \n\t  ",
    });
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.code).toBe("OPERATION_OUTPUT_EMPTY");
    }
  });

  it("rejects explicit failure marker in text output", () => {
    const result = evaluateOperationExpectation({
      outputValueType: "text",
      rawText: `${GATE_FAILURE_MARKER} 缺少本地素材目录，无法生成单页`,
    });
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.code).toBe("OPERATION_EXPECTATION_UNMET");
      expect(result.error.message).toContain("缺少本地素材目录");
    }
  });

  it("rejects explicit __ordine_step_failed JSON output", () => {
    const result = evaluateOperationExpectation({
      outputValueType: "json",
      rawText: '{"__ordine_step_failed":true,"reason":"schema mismatch"}',
      parsedJson: { __ordine_step_failed: true, reason: "schema mismatch" },
    });
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.code).toBe("OPERATION_EXPECTATION_UNMET");
      expect(result.error.message).toContain("schema mismatch");
    }
  });

  it("catches short agent refusal/inability responses even without the explicit marker", () => {
    const result = evaluateOperationExpectation({
      outputValueType: "text",
      rawText: "目前无法执行：当前环境未提供技能或对应目录不可读。",
    });
    expect(result.isErr()).toBe(true);
    if (result.isErr()) {
      expect(result.error.code).toBe("OPERATION_EXPECTATION_UNMET");
      expect(result.error.message).toContain("目前无法执行");
    }

    const blockedResult = evaluateOperationExpectation({
      outputValueType: "text",
      rawText: "本次拆解尚未启动，缺少两项必要输入：缺少技能文件与视频素材。",
    });
    expect(blockedResult.isErr()).toBe(true);
    if (blockedResult.isErr()) {
      expect(blockedResult.error.code).toBe("OPERATION_EXPECTATION_UNMET");
      expect(blockedResult.error.message).toContain("尚未启动");
    }
  });

  it("does not false-positive on long valid deliverables that mention refusal phrases later", () => {
    const longReport = `# 产品方案\n\n${"详细分析内容与执行方案。".repeat(120)}\n注意：若缺少素材则无法执行拍摄。`;
    const result = evaluateOperationExpectation({
      outputValueType: "text",
      rawText: longReport,
    });
    expect(result.isOk()).toBe(true);
  });

  it("includes custom gate criteria in the generated prompt instruction", () => {
    const prompt = buildGatePromptInstruction({
      outputValueType: "text",
      gateCriteria: "必须包含 3 个竞品对比维度和可执行结论",
    });
    expect(prompt).toContain(GATE_FAILURE_MARKER);
    expect(prompt).toContain("必须包含 3 个竞品对比维度和可执行结论");
  });
});
