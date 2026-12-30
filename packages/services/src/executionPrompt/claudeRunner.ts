import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { Result, ResultAsync, err, ok, type Result as Outcome } from "neverthrow";
import { z } from "zod/v4";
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

const CLAUDE_AUTH_ENV_KEYS = [
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_BASE_URL",
  "CLAUDE_CODE_OAUTH_TOKEN",
  "CLAUDE_CONFIG_DIR",
] as const;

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
] as const;

type RuntimeEventPayload = RuntimeEvent extends infer T
  ? T extends RuntimeEvent
    ? Omit<T, "runtime" | "timestamp" | "sequence">
    : never
  : never;

const readClaudeSettingsEnv = async (): Promise<Record<string, string>> => {
  const settingsPath = join(homedir(), ".claude", "settings.json");
  const raw = await ResultAsync.fromPromise(readFile(settingsPath, "utf8"), () => null);
  if (raw.isErr()) return {};
  const decoded = Result.fromThrowable(
    (value: string) => JSON.parse(value) as unknown,
    () => null,
  )(raw.value);
  if (decoded.isErr()) return {};
  const parsed = z
    .object({ env: z.record(z.string(), z.string()).optional() })
    .passthrough()
    .safeParse(decoded.value);
  if (!parsed.success) return {};

  return Object.fromEntries(
    CLAUDE_AUTH_ENV_KEYS.flatMap((key) => {
      const value = parsed.data.env?.[key];

      return value ? [[key, value] as const] : [];
    }),
  );
};

export const inspectClaudeCredentialRef = async (): Promise<string> => {
  const settingsEnv = await readClaudeSettingsEnv();
  const credentials = await ResultAsync.fromPromise(
    readFile(join(homedir(), ".claude", ".credentials.json"), "utf8"),
    () => "",
  );
  const envSummary = CLAUDE_AUTH_ENV_KEYS.map(
    (key) => `${key}=${settingsEnv[key] ?? process.env[key] ?? ""}`,
  ).join("\n");
  const digest = createHash("sha256")
    .update(envSummary)
    .update("\n")
    .update(credentials.unwrapOr(""))
    .digest("hex");

  return `claude-${digest}`;
};

const extractAssistantText = (record: Record<string, unknown>): string => {
  if (typeof record.result === "string" && record.result.length > 0) {
    return record.result;
  }
  const message = record.message;
  if (message && typeof message === "object") {
    const content = (message as Record<string, unknown>).content;
    if (Array.isArray(content)) {
      return content
        .flatMap((block) => {
          if (!block || typeof block !== "object") return [];
          const item = block as Record<string, unknown>;

          return item.type === "text" && typeof item.text === "string" ? [item.text] : [];
        })
        .join("");
    }
  }

  return "";
};

export const executeClaudePrompt = async (options: {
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
  const settingsEnv = await readClaudeSettingsEnv();
  const environment: Record<string, string> = {};
  for (const key of PASS_THROUGH_ENV_KEYS) {
    const value = process.env[key];
    if (value) environment[key] = value;
  }
  for (const key of CLAUDE_AUTH_ENV_KEYS) {
    const value = settingsEnv[key] ?? process.env[key];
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

  const disallowedTools = [
    ...(capabilities.allowShellTools ? [] : ["Bash", "Edit", "Write", "NotebookEdit"]),
    ...(capabilities.allowWebSearch ? [] : ["WebSearch", "WebFetch"]),
  ];
  const args = [
    "-p",
    "--output-format",
    "stream-json",
    "--verbose",
    "--permission-mode",
    capabilities.sandboxMode === "read-only" ? "plan" : "bypassPermissions",
    "--no-session-persistence",
    ...accessibleDirs.flatMap((dir) => ["--add-dir", dir]),
    ...(disallowedTools.length > 0 ? ["--disallowedTools", disallowedTools.join(",")] : []),
  ];
  if (context.resolved.model && context.resolved.model !== "default") {
    args.push("--model", context.resolved.model);
  }
  if (context.resolved.reasoningEffort) {
    args.push("--effort", context.resolved.reasoningEffort);
  }

  const state: {
    sequence: number;
    pending: string;
    sessionId?: string;
    resultText?: string;
    assistantText: string;
    providerError?: string;
    hasOutput: boolean;
    delivery: Promise<void>;
    error?: ExecutionError;
  } = {
    sequence: 0,
    pending: "",
    assistantText: "",
    hasOutput: false,
    delivery: Promise.resolve(),
  };

  const emit = (payload: RuntimeEventPayload) => {
    if (state.error || !dependencies.onRuntimeEvent) return;
    const event = RuntimeEventSchema.parse({
      ...payload,
      runtime: "claude-code",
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
    if (typeof record.session_id === "string" && record.session_id.length > 0) {
      state.sessionId = record.session_id;
    }
    if (record.type === "assistant") {
      if (typeof record.error === "string" && record.error.trim().length > 0) {
        state.providerError = record.error.trim();
        state.hasOutput = true;
        control.abort();

        return;
      }
      const text = extractAssistantText(record);
      if (text) {
        state.assistantText = text;
        state.providerError = undefined;
        state.hasOutput = true;
        emit({ type: "message", text });
      }
    } else if (record.type === "result") {
      const usageRecord =
        record.usage && typeof record.usage === "object"
          ? (record.usage as Record<string, unknown>)
          : undefined;
      if (usageRecord) {
        const rawInput =
          typeof usageRecord.input_tokens === "number" ? usageRecord.input_tokens : 0;
        const cacheRead =
          typeof usageRecord.cache_read_input_tokens === "number"
            ? usageRecord.cache_read_input_tokens
            : 0;
        const cacheCreation =
          typeof usageRecord.cache_creation_input_tokens === "number"
            ? usageRecord.cache_creation_input_tokens
            : 0;
        const inputTokens = rawInput + cacheRead + cacheCreation;
        const outputTokens =
          typeof usageRecord.output_tokens === "number" ? usageRecord.output_tokens : undefined;
        if (inputTokens > 0 || (outputTokens !== undefined && outputTokens > 0)) {
          emit({
            type: "usage",
            ...(inputTokens > 0 ? { inputTokens } : {}),
            ...(outputTokens === undefined ? {} : { outputTokens }),
            ...(cacheRead > 0 ? { cachedInputTokens: cacheRead } : {}),
          });
        }
      }
      const isError =
        record.is_error === true ||
        (typeof record.subtype === "string" && record.subtype.startsWith("error"));
      if (isError) {
        const message =
          typeof record.result === "string" && record.result.trim().length > 0
            ? record.result.trim()
            : Array.isArray(record.errors)
              ? record.errors.filter((item): item is string => typeof item === "string").join("; ")
              : "Claude Code returned an error result.";
        state.providerError = message || "Claude Code returned an error result.";
        state.hasOutput = true;
        control.abort();
      } else if (typeof record.result === "string") {
        state.resultText = record.result;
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
    message: `sandbox=${capabilities.sandboxMode} · shell=${capabilities.allowShellTools ? "on" : "off"} · skills=${capabilities.allowSkillDiscovery ? "on" : "off"} · web=${capabilities.allowWebSearch ? "on" : "off"} · mcp=${capabilities.allowMcpAndPlugins ? "on" : "off"} · browser=${capabilities.allowBrowserTools ? "on" : "off"}`,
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
