import { createHash } from "node:crypto";
import { stat } from "node:fs/promises";
import { dirname, isAbsolute } from "node:path";
import { ResultAsync, err, type Result as Outcome } from "neverthrow";
import { DRIVERS } from "@repo/agent-engine";
import { validatePortValues } from "@repo/pipeline-engine";
import {
  DEFAULT_LOCAL_EXECUTION_CAPABILITIES,
  ExecutionPortValuesSchema,
  RuntimeEventSchema,
  type AgentRuntime,
  type ExecutionError,
  type ExecutionPortDefinition,
  type ExecutionPortValues,
  type RuntimeEvent,
} from "@repo/schemas";
import { verifyPreparedExecutable, type ExecutionActorContext } from "../executionActors";
import { ExecutionPromptError, parsePromptJson, promptError, requirePromptResult } from "./errors";
import {
  buildGatePromptInstruction,
  evaluateOperationExpectation,
} from "./evaluateOperationExpectation";
import { filterSafeRuntimeEnv } from "./mergeSafeRuntimeEnv";
import type { ExecutionPromptDependencies, ExecutionPromptLimits } from "./types";

type RuntimeEventPayload = RuntimeEvent extends infer T
  ? T extends RuntimeEvent
    ? Omit<T, "runtime" | "timestamp" | "sequence">
    : never
  : never;

const nonNegativeInt = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;

const extractDriverResultUsage = (
  events: ReadonlyArray<unknown>,
): {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  model?: string;
} | null => {
  const resultEvent = [...events]
    .reverse()
    .find(
      (event): event is Record<string, unknown> =>
        Boolean(event) &&
        typeof event === "object" &&
        (event as Record<string, unknown>).type === "result",
    );
  if (!resultEvent) return null;
  const usage = resultEvent.usage;
  if (!usage || typeof usage !== "object") return null;
  const record = usage as Record<string, unknown>;
  const rawInput = nonNegativeInt(record.input_tokens);
  const cacheRead = nonNegativeInt(record.cache_read_input_tokens ?? record.cached_input_tokens);
  const cacheCreate = nonNegativeInt(record.cache_creation_input_tokens);
  const inputTokens = rawInput + cacheRead + cacheCreate;
  const outputTokens = nonNegativeInt(record.output_tokens);
  if (inputTokens === 0 && outputTokens === 0) return null;

  return {
    inputTokens,
    outputTokens,
    cachedInputTokens: cacheRead,
  };
};

export const inspectLocalRuntimeCredentialRef = (agent: AgentRuntime): string => {
  const digest = createHash("sha256")
    .update(`local-runtime:${agent}`)
    .update("\n")
    .update(process.env.HOME ?? "")
    .digest("hex");

  return `${agent}-${digest}`;
};

export const executeGenericAgentPrompt = async (options: {
  context: ExecutionActorContext;
  dependencies: ExecutionPromptDependencies;
  output: ExecutionPortDefinition;
  executor: { instruction: string; systemPrompt?: string };
  limits: ExecutionPromptLimits;
  artifactInputs: Record<string, unknown>;
}): Promise<ExecutionPortValues> => {
  const { context, dependencies, output, executor, limits, artifactInputs } = options;
  const agent = context.resolved.agent;
  if (!agent) {
    throw new ExecutionPromptError(
      "RUNTIME_UNSUPPORTED",
      "Agent runtime is missing on resolved node execution.",
      "validation",
    );
  }
  const driver = DRIVERS[agent];
  if (!driver) {
    throw new ExecutionPromptError(
      "RUNTIME_UNSUPPORTED",
      `Unsupported local agent runtime: ${agent}`,
      "validation",
    );
  }

  await verifyPreparedExecutable(context);
  const workspace = requirePromptResult(
    await dependencies.artifactStore.createAttemptWorkspace(context.artifactContext),
  );
  const capabilities = context.resolved.capabilities ?? DEFAULT_LOCAL_EXECUTION_CAPABILITIES;

  const accessibleDirs: string[] = [];
  const pathLineRegex = /^(?:Path|Skill directory|Skill definition file):\s*(.+)$/gmu;
  const textBlocks: string[] = [];
  for (const values of Object.values(context.inputs)) {
    for (const value of values) {
      if (value.kind === "text") textBlocks.push(value.value);
    }
  }
  textBlocks.push(executor.instruction);
  for (const block of textBlocks) {
    for (const match of block.matchAll(pathLineRegex)) {
      const rawPath = match[1]?.trim();
      if (!rawPath || rawPath === "(unspecified)" || !isAbsolute(rawPath)) continue;
      const info = await ResultAsync.fromPromise(stat(rawPath), () => null);
      if (info.isErr() || !info.value) continue;
      const dir = info.value.isDirectory()
        ? rawPath
        : info.value.isFile()
          ? dirname(rawPath)
          : null;
      if (dir && !accessibleDirs.includes(dir)) accessibleDirs.push(dir);
    }
  }

  const gateInstruction = buildGatePromptInstruction({
    outputValueType: output.valueType === "json" ? "json" : "text",
    gateCriteria: context.node.gateCriteria,
  });
  const systemPrompt = [executor.systemPrompt ?? "", gateInstruction].filter(Boolean).join("\n\n");
  const promptPayload = JSON.stringify({
    mode: capabilities.allowShellTools ? "agent" : "prompt-only",
    capabilities,
    instruction: executor.instruction,
    gatePolicy: context.node.failurePolicy,
    gateCriteria: context.node.gateCriteria,
    output: { valueType: output.valueType, jsonSchema: output.jsonSchema },
    context: {
      jobId: context.jobId,
      nodeId: context.node.id,
      attemptId: context.attemptId,
      iteration: context.iteration,
      attemptNumber: context.attemptNumber,
      sharedContext: context.sharedContext,
      accessibleDirectories: accessibleDirs,
    },
    inputs: context.inputs,
    artifactInputs,
  });
  const userPrompt = [
    "Execute the following Ordine pipeline step and return the final output content.",
    output.valueType === "json" ? "Return valid JSON only." : "",
    "",
    promptPayload,
  ]
    .filter(Boolean)
    .join("\n");

  if (Buffer.byteLength(userPrompt, "utf8") > limits.maxPromptBytes) {
    throw new ExecutionPromptError(
      "PROMPT_INPUT_LIMIT",
      "Complete prompt exceeds its byte limit; no content was truncated.",
      "validation",
    );
  }

  const state: {
    sequence: number;
    emittedUsage: boolean;
    delivery: Promise<void>;
    error?: ExecutionError;
  } = {
    sequence: 0,
    emittedUsage: false,
    delivery: Promise.resolve(),
  };

  const emit = (payload: RuntimeEventPayload) => {
    if (state.error || !dependencies.onRuntimeEvent) return;
    const event = RuntimeEventSchema.parse({
      ...payload,
      runtime: agent,
      timestamp: new Date().toISOString(),
      sequence: state.sequence++,
    });
    state.delivery = state.delivery.then(async () => {
      if (state.error) return;
      const delivered = await ResultAsync.fromPromise(
        dependencies.onRuntimeEvent!(context, event),
        () =>
          promptError(
            new ExecutionPromptError("PROMPT_EVENT_FAILED", "Runtime event persistence failed."),
          ),
      ).andThen((result) => result);
      if (delivered.isErr()) state.error = delivered.error;
    });
  };

  emit({
    type: "status",
    phase: "starting",
    message: `runtime=${agent} · sandbox=${capabilities.sandboxMode} · shell=${capabilities.allowShellTools ? "on" : "off"}`,
  });

  const timeoutMs = Math.min(context.resolved.timeouts.activeRunTimeoutMs, 86_400_000);
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = AbortSignal.any([context.signal, timeoutSignal]);

  const safeRuntimeEnv =
    context.resolved.runtimeConfigId && dependencies.resolveRuntimeEnv
      ? filterSafeRuntimeEnv(
          await ResultAsync.fromPromise(
            dependencies.resolveRuntimeEnv(context.resolved.runtimeConfigId),
            () => undefined,
          ).unwrapOr(undefined),
        )
      : {};
  const hasRuntimeEnv = Object.keys(safeRuntimeEnv).length > 0;

  const driverOutcome = await ResultAsync.fromPromise(
    driver({
      agent,
      mode: "direct",
      systemPrompt,
      userPrompt,
      cwd: workspace,
      model: context.resolved.model,
      executablePath: context.resolved.executablePath,
      networkAccess: capabilities.allowWebSearch,
      ...(hasRuntimeEnv ? { environment: safeRuntimeEnv } : {}),
      signal,
      onRuntimeEvent: (runtimeEvent) => {
        if (runtimeEvent.type === "message" && runtimeEvent.text) {
          emit({ type: "message", text: runtimeEvent.text });
        } else if (runtimeEvent.type === "text_delta" && runtimeEvent.text) {
          emit({ type: "text_delta", text: runtimeEvent.text });
        } else if (runtimeEvent.type === "usage") {
          state.emittedUsage = true;
          emit({
            type: "usage",
            ...(runtimeEvent.inputTokens === undefined
              ? {}
              : { inputTokens: runtimeEvent.inputTokens }),
            ...(runtimeEvent.outputTokens === undefined
              ? {}
              : { outputTokens: runtimeEvent.outputTokens }),
            ...(runtimeEvent.cachedInputTokens === undefined
              ? {}
              : { cachedInputTokens: runtimeEvent.cachedInputTokens }),
            ...(runtimeEvent.model ? { model: runtimeEvent.model } : {}),
          });
        }
      },
    }),
    (cause) => (cause instanceof Error ? cause : new Error(String(cause))),
  );

  if (driverOutcome.isOk() && !state.emittedUsage) {
    const resultUsage = extractDriverResultUsage(driverOutcome.value.events);
    if (resultUsage) {
      state.emittedUsage = true;
      emit({
        type: "usage",
        inputTokens: resultUsage.inputTokens,
        outputTokens: resultUsage.outputTokens,
        cachedInputTokens: resultUsage.cachedInputTokens,
        ...(context.resolved.model ? { model: context.resolved.model } : {}),
      });
    }
  }

  await state.delivery;
  if (state.error) throw new ExecutionPromptError(state.error.code, state.error.message);

  if (driverOutcome.isErr()) {
    emit({
      type: "terminal",
      status: context.signal.aborted ? "cancelled" : "failed",
      exitCode: null,
    });
    await state.delivery;
    throw new ExecutionPromptError("PROMPT_EXECUTION_FAILED", driverOutcome.error.message);
  }

  const finalText = driverOutcome.value.text;
  const parsedJson = output.valueType === "json" ? parsePromptJson(finalText) : undefined;
  const gateOutcome = evaluateOperationExpectation({
    outputValueType: output.valueType === "json" ? "json" : "text",
    rawText: finalText,
    parsedJson,
  });
  if (gateOutcome.isErr()) {
    if (context.node.failurePolicy === "required") {
      emit({
        type: "diagnostic",
        level: "error",
        code: gateOutcome.error.code,
        message: gateOutcome.error.message,
      });
      emit({ type: "terminal", status: "failed", exitCode: 0 });
      await state.delivery;
      throw new ExecutionPromptError(
        gateOutcome.error.code,
        gateOutcome.error.message,
        gateOutcome.error.stage,
      );
    }
    emit({
      type: "diagnostic",
      level: "warning",
      code: gateOutcome.error.code,
      message: `${gateOutcome.error.message}（已配置宽松模式，继续推进后续步骤）`,
    });
  }

  const parsedValues = ExecutionPortValuesSchema.safeParse({
    [output.id]: [
      output.valueType === "json"
        ? { kind: "json", value: parsedJson }
        : { kind: "text", value: finalText },
    ],
  });
  if (!parsedValues.success) {
    throw new ExecutionPromptError(
      "PROMPT_OUTPUT_INVALID",
      "Prompt response violates the typed inline output contract.",
    );
  }

  const validated = requirePromptResult(
    await validatePortValues(
      context.operation.outputPorts,
      parsedValues.data,
      async (): Promise<Outcome<never, ExecutionError>> =>
        err({
          code: "PROMPT_CONTRACT_UNSUPPORTED",
          message: "Prompt output cannot contain artifacts.",
          stage: "validation",
          retryable: false,
        }),
    ).mapErr((error) => new ExecutionPromptError(error.code, error.message, error.stage)),
  );

  emit({ type: "terminal", status: "completed", exitCode: 0 });
  await state.delivery;

  return validated;
};
