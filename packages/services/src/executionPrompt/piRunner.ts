import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { Result, ResultAsync, err, ok, type Result as Outcome } from "neverthrow";
import { validatePortValues } from "@repo/pipeline-engine";
import {
  DEFAULT_LOCAL_EXECUTION_CAPABILITIES,
  ExecutionPortValuesSchema,
  RuntimeEventSchema,
  type ExecutionError,
  type ExecutionPortDefinition,
  type ExecutionPortValues,
  type RuntimeEvent,
} from "@repo/schemas";
import {
  ExecutionActorLimitsSchema,
  runNativeProcess,
  verifyPreparedExecutable,
  type ExecutionActorContext,
} from "../executionActors";
import { ExecutionPromptError, parsePromptJson, promptError, requirePromptResult } from "./errors";
import {
  buildGatePromptInstruction,
  evaluateOperationExpectation,
} from "./evaluateOperationExpectation";
import { mergeSafeRuntimeEnv } from "./mergeSafeRuntimeEnv";
import type { ExecutionPromptDependencies, ExecutionPromptLimits } from "./types";

const PASS_THROUGH_ENV_KEYS = [
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "LANG",
  "LC_ALL",
  "TMPDIR",
  "TERM",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "ALL_PROXY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "DEEPSEEK_API_KEY",
  "GEMINI_API_KEY",
  "OPENROUTER_API_KEY",
  "KIMI_API_KEY",
  "MOONSHOT_API_KEY",
] as const;

type RuntimeEventPayload = RuntimeEvent extends infer T
  ? T extends RuntimeEvent
    ? Omit<T, "runtime" | "timestamp" | "sequence">
    : never
  : never;

export const inspectPiCredentialRef = async (): Promise<string> => {
  const piDir = join(homedir(), ".pi", "agent");
  const auth = await ResultAsync.fromPromise(readFile(join(piDir, "auth.json"), "utf8"), () => "");
  const settings = await ResultAsync.fromPromise(
    readFile(join(piDir, "settings.json"), "utf8"),
    () => "",
  );
  const digest = createHash("sha256")
    .update(auth.unwrapOr(""))
    .update("\n")
    .update(settings.unwrapOr(""))
    .digest("hex");

  return `pi-${digest}`;
};

const extractMessageText = (message: unknown): string => {
  if (!message || typeof message !== "object") return "";
  const record = message as Record<string, unknown>;
  if (record.role !== "assistant") return "";
  const content = record.content;
  if (!Array.isArray(content)) return "";

  return content
    .flatMap((block) => {
      if (!block || typeof block !== "object") return [];
      const item = block as Record<string, unknown>;

      return item.type === "text" && typeof item.text === "string" ? [item.text] : [];
    })
    .join("");
};

const isFatalProviderError = (message: string): boolean =>
  /(?:\b429\b|\b401\b|\b403\b|exceeded_current_quota_error|insufficient_quota|quota|rate_limit|invalid_api_key|authentication_error|unauthorized|billing)/iu.test(
    message,
  );

const nonNegativeInt = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;

type PiTokenUsage = {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  model?: string;
};

const extractMessageUsage = (message: unknown): PiTokenUsage | null => {
  if (!message || typeof message !== "object") return null;
  const record = message as Record<string, unknown>;
  if (record.role !== "assistant") return null;
  const usage = record.usage;
  if (!usage || typeof usage !== "object") return null;
  const u = usage as Record<string, unknown>;
  const hasPiFields =
    u.input !== undefined ||
    u.output !== undefined ||
    u.cacheRead !== undefined ||
    u.cacheWrite !== undefined;
  const rawInput = hasPiFields ? nonNegativeInt(u.input) : nonNegativeInt(u.input_tokens);
  const cacheRead = hasPiFields
    ? nonNegativeInt(u.cacheRead)
    : nonNegativeInt(u.cached_input_tokens ?? u.cache_read_input_tokens);
  const cacheWrite = hasPiFields
    ? nonNegativeInt(u.cacheWrite)
    : nonNegativeInt(u.cache_creation_input_tokens);
  const inputTokens = hasPiFields ? rawInput + cacheRead + cacheWrite : rawInput;
  const outputTokens = hasPiFields ? nonNegativeInt(u.output) : nonNegativeInt(u.output_tokens);
  if (inputTokens === 0 && outputTokens === 0) return null;
  const model =
    typeof record.model === "string" && record.model.trim() ? record.model.trim() : undefined;

  return { inputTokens, outputTokens, cachedInputTokens: cacheRead, model };
};

const sumPiTokenUsages = (items: ReadonlyArray<PiTokenUsage>): PiTokenUsage | null => {
  if (items.length === 0) return null;
  const totals = items.reduce(
    (acc, item) => ({
      inputTokens: acc.inputTokens + item.inputTokens,
      outputTokens: acc.outputTokens + item.outputTokens,
      cachedInputTokens: acc.cachedInputTokens + item.cachedInputTokens,
      model: item.model ?? acc.model,
    }),
    {
      inputTokens: 0,
      outputTokens: 0,
      cachedInputTokens: 0,
      model: undefined as string | undefined,
    },
  );

  return totals.inputTokens === 0 && totals.outputTokens === 0 ? null : totals;
};

const extractMessageError = (message: unknown): string | undefined => {
  if (!message || typeof message !== "object") return undefined;
  const record = message as Record<string, unknown>;
  if (record.stopReason !== "error") return undefined;

  return typeof record.errorMessage === "string" && record.errorMessage.trim().length > 0
    ? record.errorMessage.trim()
    : "Pi agent returned an error response.";
};

export const executePiPrompt = async (options: {
  context: ExecutionActorContext;
  dependencies: ExecutionPromptDependencies;
  output: ExecutionPortDefinition;
  executor: { instruction: string; systemPrompt?: string };
  limits: ExecutionPromptLimits;
  artifactInputs: Record<string, unknown>;
}): Promise<ExecutionPortValues> => {
  const { context, dependencies, output, executor, limits, artifactInputs } = options;
  await verifyPreparedExecutable(context);
  const workspace = requirePromptResult(
    await dependencies.artifactStore.createAttemptWorkspace(context.artifactContext),
  );
  const environment: Record<string, string> = {};
  for (const key of PASS_THROUGH_ENV_KEYS) {
    const value = process.env[key];
    if (value) environment[key] = value;
  }
  if (context.resolved.runtimeConfigId && dependencies.resolveRuntimeEnv) {
    const runtimeEnv = await ResultAsync.fromPromise(
      dependencies.resolveRuntimeEnv(context.resolved.runtimeConfigId),
      () => undefined,
    ).unwrapOr(undefined);
    mergeSafeRuntimeEnv(environment, runtimeEnv);
  }

  const capabilities = context.resolved.capabilities ?? DEFAULT_LOCAL_EXECUTION_CAPABILITIES;
  const accessibleDirs: string[] = [];
  const skillPaths: string[] = [];
  const pathLineRegex = /^(?:Path|Skill directory|Skill definition file):\s*(.+)$/gmu;
  const skillLineRegex = /^(?:Skill directory|Skill definition file):\s*(.+)$/gmu;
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
    for (const match of block.matchAll(skillLineRegex)) {
      const rawPath = match[1]?.trim();
      if (!rawPath || rawPath === "(unspecified)" || !isAbsolute(rawPath)) continue;
      const info = await ResultAsync.fromPromise(stat(rawPath), () => null);
      if (info.isErr() || !info.value) continue;
      const dir = info.value.isDirectory()
        ? rawPath
        : info.value.isFile()
          ? dirname(rawPath)
          : null;
      if (dir && !skillPaths.includes(dir)) skillPaths.push(dir);
    }
  }

  const gateInstruction = buildGatePromptInstruction({
    outputValueType: output.valueType === "json" ? "json" : "text",
    gateCriteria: context.node.gateCriteria,
  });
  const promptPayload = JSON.stringify({
    apiVersion: 2,
    mode: capabilities.allowShellTools ? "agent" : "prompt-only",
    capabilities,
    systemPrompt: [executor.systemPrompt ?? "", gateInstruction].filter(Boolean).join("\n\n"),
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
  const promptText = [
    executor.systemPrompt?.trim() ? `System:\n${executor.systemPrompt.trim()}\n` : "",
    "Execute the following Ordine pipeline step and return the final output content.",
    output.valueType === "json" ? "Return valid JSON only." : "",
    "",
    promptPayload,
  ]
    .filter(Boolean)
    .join("\n");
  const stdin = Buffer.from(promptText, "utf8");
  if (stdin.byteLength > limits.maxPromptBytes) {
    throw new ExecutionPromptError(
      "PROMPT_INPUT_LIMIT",
      "Complete prompt exceeds its byte limit; no content was truncated.",
      "validation",
    );
  }

  const args = ["-p", "--mode", "json", "--no-session"];
  if (context.resolved.model && context.resolved.model !== "default") {
    args.push("--model", context.resolved.model);
  }
  if (context.resolved.reasoningEffort) {
    args.push("--thinking", context.resolved.reasoningEffort);
  }
  if (!capabilities.allowShellTools) {
    args.push("--no-tools");
  }
  for (const skillPath of skillPaths) {
    args.push("--skill", skillPath);
  }

  const state: {
    sequence: number;
    pending: string;
    sessionId?: string;
    resultText?: string;
    assistantText: string;
    providerError?: string;
    hasOutput: boolean;
    messageUsages: PiTokenUsage[];
    finalUsages: PiTokenUsage[] | null;
    usageEmitted: boolean;
    delivery: Promise<void>;
    error?: ExecutionError;
  } = {
    sequence: 0,
    pending: "",
    assistantText: "",
    hasOutput: false,
    messageUsages: [],
    finalUsages: null,
    usageEmitted: false,
    delivery: Promise.resolve(),
  };

  const emit = (payload: RuntimeEventPayload) => {
    if (state.error || !dependencies.onRuntimeEvent) return;
    const event = RuntimeEventSchema.parse({
      ...payload,
      runtime: "pi-agent",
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
      if (delivered.isErr()) {
        state.error = delivered.error;
      }
    });
  };

  const control = new AbortController();
  const decoder = new TextDecoder("utf-8");
  const consumeLine = (rawLine: string) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;
    const parsed = Result.fromThrowable(
      () => JSON.parse(trimmed) as unknown,
      () => null,
    )();
    if (parsed.isErr() || !parsed.value || typeof parsed.value !== "object") return;
    const record = parsed.value as Record<string, unknown>;
    if (record.type === "session" && typeof record.id === "string" && record.id.length > 0) {
      state.sessionId = record.id;
      state.hasOutput = true;
    } else if (record.type === "auto_retry_start") {
      const retryError = typeof record.errorMessage === "string" ? record.errorMessage.trim() : "";
      if (retryError && isFatalProviderError(retryError)) {
        state.providerError = retryError;
        state.hasOutput = true;
        control.abort();
      }
    } else if (record.type === "message_end") {
      const usage = extractMessageUsage(record.message);
      if (usage) state.messageUsages.push(usage);
      const errorMessage = extractMessageError(record.message);
      if (errorMessage) {
        state.providerError = errorMessage;
        state.hasOutput = true;
        if (isFatalProviderError(errorMessage)) {
          control.abort();
        }
      }
      const text = extractMessageText(record.message);
      if (text && !errorMessage) {
        state.assistantText = text;
        state.providerError = undefined;
        state.hasOutput = true;
        emit({ type: "message", text });
      }
    } else if (record.type === "agent_end" && Array.isArray(record.messages)) {
      const assistantMessages = record.messages.filter(
        (message) =>
          Boolean(message) &&
          typeof message === "object" &&
          (message as Record<string, unknown>).role === "assistant",
      );
      const agentEndUsages = assistantMessages
        .map((message) => extractMessageUsage(message))
        .filter((item): item is PiTokenUsage => item !== null);
      if (agentEndUsages.length > 0) {
        state.finalUsages = agentEndUsages;
      }
      const lastAssistant = assistantMessages.at(-1);
      const lastAssistantError = extractMessageError(lastAssistant);
      if (lastAssistantError) {
        state.providerError = lastAssistantError;
        state.hasOutput = true;

        return;
      }
      const assistantTexts = assistantMessages
        .map((message) => extractMessageText(message))
        .filter((text) => text.length > 0);
      const last = assistantTexts.at(-1);
      if (last) {
        state.resultText = last;
        state.providerError = undefined;
        state.hasOutput = true;
      }
    }
  };

  const signal = AbortSignal.any([context.signal, control.signal]);
  const runtimeContext = {
    ...context,
    signal,
    artifactContext: { ...context.artifactContext, signal },
  };
  const streamByteBudget = Math.max(limits.maxStreamBytes, 64 * 1024 * 1024);
  const processLimits = ExecutionActorLimitsSchema.parse({
    maxStdoutBytes: streamByteBudget,
    maxOutputBytes: streamByteBudget + 1024 * 1024,
    maxDurationMs: Math.min(context.resolved.timeouts.activeRunTimeoutMs, 86_400_000),
  });

  emit({
    type: "status",
    phase: "starting",
    message: `sandbox=${capabilities.sandboxMode} · shell=${capabilities.allowShellTools ? "on" : "off"} · skills=${capabilities.allowSkillDiscovery ? "on" : "off"}`,
  });
  const outcome = await runNativeProcess({
    context: runtimeContext,
    workspace,
    environment,
    stdin,
    arguments: args,
    limits: processLimits,
    onStdout: (chunk: Uint8Array) => {
      state.pending += decoder.decode(chunk, { stream: true });
      const lines = state.pending.split(/\r?\n/u);
      state.pending = lines.pop() ?? "";
      for (const line of lines) consumeLine(line);

      return ok(undefined);
    },
    hasFirstOutput: () => state.hasOutput,
  });
  state.pending += decoder.decode();
  if (state.pending.trim()) consumeLine(state.pending);
  const aggregatedUsage = sumPiTokenUsages(state.finalUsages ?? state.messageUsages);
  if (aggregatedUsage && !state.usageEmitted) {
    state.usageEmitted = true;
    emit({
      type: "usage",
      inputTokens: aggregatedUsage.inputTokens,
      outputTokens: aggregatedUsage.outputTokens,
      cachedInputTokens: aggregatedUsage.cachedInputTokens,
      ...((aggregatedUsage.model ?? context.resolved.model)
        ? { model: aggregatedUsage.model ?? context.resolved.model }
        : {}),
    });
  }
  await state.delivery;
  if (state.error) throw new ExecutionPromptError(state.error.code, state.error.message);

  if (state.providerError) {
    emit({
      type: "diagnostic",
      level: "error",
      code: "PROMPT_EXECUTION_FAILED",
      message: state.providerError,
    });
    emit({
      type: "terminal",
      status: "failed",
      exitCode: outcome.report.exitCode,
      ...(state.sessionId ? { sessionId: state.sessionId } : {}),
    });
    await state.delivery;
    throw new ExecutionPromptError("PROMPT_EXECUTION_FAILED", state.providerError);
  }

  if (outcome.error) {
    emit({
      type: "terminal",
      status: context.signal.aborted ? "cancelled" : "failed",
      exitCode: outcome.report.exitCode,
      ...(state.sessionId ? { sessionId: state.sessionId } : {}),
    });
    await state.delivery;
    throw new ExecutionPromptError(outcome.error.code, outcome.error.message, outcome.error.stage);
  }

  const finalText = state.resultText ?? state.assistantText;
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
      emit({
        type: "terminal",
        status: "failed",
        exitCode: outcome.report.exitCode,
        ...(state.sessionId ? { sessionId: state.sessionId } : {}),
      });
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
  emit({
    type: "terminal",
    status: "completed",
    exitCode: outcome.report.exitCode,
    ...(state.sessionId ? { sessionId: state.sessionId } : {}),
  });
  await state.delivery;

  return validated;
};
