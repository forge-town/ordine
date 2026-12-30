import { err, ok, type Result } from "neverthrow";
import type { ExecutionError } from "@repo/schemas";

export const GATE_FAILURE_MARKER = "[[ORDINE_STEP_FAILED]]";

const SHORT_REFUSAL_MAX_CHARS = 1200;

const LEADING_REFUSAL_PATTERNS: readonly RegExp[] = [
  /^(?:抱歉[，,：:\s]*)?(?:目前|当前|暂时)?(?:无法|不能|未能|没办法)(?:执行|完成|继续|处理|生成|读取|访问|开展|进行|启动)/u,
  /^(?:很抱歉[，,：:\s]*)?(?:目前|当前|暂时)?(?:无法|不能|未能)/u,
  /^(?:执行失败|任务失败|步骤失败|校验未通过|门禁未通过|未满足预期|不符合预期)[：:，,\s]/u,
  /(?:尚未启动|未能启动|尚未生成|因.*(?:缺失|缺少).*阻塞|处于.*阻塞状态|缺少.*必要(?:输入|信息|文件|资料|条件)|未找到.*技能)/u,
  /^(?:sorry[,:\s]*)?(?:i\s+)?(?:cannot|can't|am\s+unable\s+to|could\s+not|failed\s+to)\s+(?:execute|complete|perform|run|access|read|generate|proceed|start)/iu,
  /^(?:execution\s+failed|step\s+failed|gate\s+failed|blocked\s*:|missing\s+required)/iu,
];

const toExcerpt = (text: string, maxLen = 220): string => {
  const singleLine = text.replaceAll(/\s+/gu, " ").trim();
  if (singleLine.length <= maxLen) return singleLine;

  return `${singleLine.slice(0, maxLen - 1)}…`;
};

export const buildGatePromptInstruction = (options: {
  outputValueType: "text" | "json";
  gateCriteria?: string;
}): string => {
  const criteriaBlock = options.gateCriteria?.trim()
    ? `\nExpected acceptance gate criteria for this step:\n${options.gateCriteria.trim()}\n`
    : "";

  const failureFormat =
    options.outputValueType === "json"
      ? `return a JSON object {"__ordine_step_failed": true, "reason": "<clear explanation>"}`
      : `start your final response with ${GATE_FAILURE_MARKER} followed by a clear explanation of what failed or was missing`;

  return [
    "Execution Gate Contract:",
    "Before finalizing your answer, verify that this step actually accomplished its task and produced a complete, valid deliverable.",
    criteriaBlock.trim(),
    `If this step cannot be completed (missing required files, inputs, permissions, skills, or tools, execution errors, or output failing the expected criteria), DO NOT pretend success — ${failureFormat}.`,
  ]
    .filter(Boolean)
    .join("\n");
};

export const evaluateOperationExpectation = (options: {
  outputValueType: "text" | "json";
  rawText: string;
  parsedJson?: unknown;
}): Result<void, ExecutionError> => {
  const trimmed = options.rawText.trim();
  if (trimmed.length === 0) {
    return err({
      code: "OPERATION_OUTPUT_EMPTY",
      message: "操作未产出有效内容，未通过门禁校验。",
      stage: "execution",
      retryable: false,
    });
  }

  if (
    options.outputValueType === "json" &&
    options.parsedJson &&
    typeof options.parsedJson === "object"
  ) {
    const record = options.parsedJson as Record<string, unknown>;
    if (record.__ordine_step_failed === true) {
      const reason =
        typeof record.reason === "string" && record.reason.trim().length > 0
          ? record.reason.trim()
          : "操作主动报告未达到预期结果。";

      return err({
        code: "OPERATION_EXPECTATION_UNMET",
        message: `未通过操作门禁：${toExcerpt(reason)}`,
        stage: "execution",
        retryable: false,
      });
    }
  }

  const markerIndex = trimmed.indexOf(GATE_FAILURE_MARKER);
  if (markerIndex !== -1 && markerIndex <= 40) {
    const reason = trimmed
      .slice(markerIndex + GATE_FAILURE_MARKER.length)
      .replace(/^[：:\s-]+/u, "");

    return err({
      code: "OPERATION_EXPECTATION_UNMET",
      message: reason
        ? `未通过操作门禁：${toExcerpt(reason)}`
        : "未通过操作门禁：操作主动报告执行失败。",
      stage: "execution",
      retryable: false,
    });
  }

  if (options.outputValueType === "text" && trimmed.length <= SHORT_REFUSAL_MAX_CHARS) {
    const firstNonEmptyLine =
      trimmed
        .split(/\r?\n/u)
        .map((line) => line.trim().replace(/^[#*>\-\s`]+/u, ""))
        .find((line) => line.length > 0) ?? trimmed;

    if (LEADING_REFUSAL_PATTERNS.some((pattern) => pattern.test(firstNonEmptyLine))) {
      return err({
        code: "OPERATION_EXPECTATION_UNMET",
        message: `未通过操作门禁：${toExcerpt(firstNonEmptyLine)}`,
        stage: "execution",
        retryable: false,
      });
    }
  }

  return ok(undefined);
};
