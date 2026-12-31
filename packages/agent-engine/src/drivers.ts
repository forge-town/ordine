import { rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  hasMcpConnectorInjection,
  runClaude,
  runCodex,
  runDeepSeekHarness,
  runDeepSeekReasonix,
  runHermes,
  runKimiCode,
  runKiro,
  runMistralVibe,
  runOpenclaw,
  runOpencode,
  runPiAgent,
  runTrae,
  type McpConnectorInjection,
  type ToolName,
} from "@repo/agent";
import { logger } from "@repo/logger";
import type { AgentRuntime } from "@repo/schemas";
import type { AgentRunOptions, DriverResult } from "./types";
import { withLegacyRuntimeEvents } from "./runtimeEventBridge";

type DriverFn = (opts: AgentRunOptions) => Promise<DriverResult>;

const toAsyncProgress = (
  onProgress?: AgentRunOptions["onProgress"],
): ((line: string) => Promise<void>) | undefined => {
  if (!onProgress) {
    return undefined;
  }

  return async (line: string) => {
    await onProgress(line);
  };
};

const toAsyncTextDelta = (
  onTextDelta?: AgentRunOptions["onTextDelta"],
): ((text: string) => Promise<void>) | undefined => {
  if (!onTextDelta) {
    return undefined;
  }

  return async (text: string) => {
    await onTextDelta(text);
  };
};

type PreparedClaudeMcpInjection = {
  configPath: string;
  toolNames: readonly string[];
};

const describeConnectorInjection = (injection: McpConnectorInjection): string =>
  injection.toolNames.length > 0
    ? injection.toolNames.join(", ")
    : Object.keys(injection.mcpServers).join(", ");

const selectedConnectorToolNames = (opts: AgentRunOptions): readonly string[] =>
  opts.allowedTools?.filter((toolName) => toolName.startsWith("mcp__")) ?? [];

const runtimeToolNames = (opts: AgentRunOptions): readonly string[] | undefined =>
  opts.allowedTools?.filter((toolName) => !toolName.startsWith("mcp__"));

const loadConnectorInjection = async (
  opts: AgentRunOptions,
): Promise<McpConnectorInjection | undefined> => {
  if (hasMcpConnectorInjection(opts.connectorInjection)) return opts.connectorInjection;
  const selectedTools = selectedConnectorToolNames(opts);
  if (!opts.getMcpConnectorInjection || selectedTools.length === 0) return undefined;

  return (await opts.getMcpConnectorInjection(selectedTools, opts.agent)) ?? undefined;
};

const hasRequestedConnectorInjection = (opts: AgentRunOptions): boolean =>
  hasMcpConnectorInjection(opts.connectorInjection) ||
  (!!opts.getMcpConnectorInjection && selectedConnectorToolNames(opts).length > 0);

const writeClaudeMcpConfig = async (
  injection: McpConnectorInjection,
): Promise<PreparedClaudeMcpInjection> => {
  const configPath = join(tmpdir(), `ordine-claude-mcp-${crypto.randomUUID()}.json`);
  await writeFile(
    configPath,
    `${JSON.stringify({ mcpServers: injection.mcpServers }, null, 2)}\n`,
    { mode: 0o600 },
  );

  return { configPath, toolNames: injection.toolNames };
};

const cleanupClaudeMcpConfig = async ({
  configPath,
  agent,
}: {
  configPath: string;
  agent: AgentRuntime;
}): Promise<void> => {
  const cleanup = await rm(configPath, { force: true }).then(
    () => null,
    (error) => error,
  );
  if (cleanup) {
    logger.warn({ err: cleanup, configPath, agent }, "connector injection: cleanup failed");
  }
};

const reportConnectorInjectionSkipped = async (
  opts: AgentRunOptions,
  reason: string,
): Promise<void> => {
  if (!hasRequestedConnectorInjection(opts)) return;

  logger.warn({ agent: opts.agent, reason }, "connector injection skipped");
  await opts.onProgress?.(`[Connector Injection] ${opts.agent} skipped: ${reason}`);
};

const runLocalClaudeDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const extraEnv =
    opts.environment || opts.githubToken
      ? {
          ...opts.environment,
          ...(opts.githubToken ? { GITHUB_TOKEN: opts.githubToken } : {}),
        }
      : undefined;
  const selectedRuntimeTools = runtimeToolNames(opts);
  const effectiveTools = selectedRuntimeTools as ToolName[] | undefined;

  if (opts.ssh) {
    await reportConnectorInjectionSkipped(
      opts,
      "SSH runtime cannot access a local generated MCP config",
    );
  }

  const connectorInjection = opts.ssh ? undefined : await loadConnectorInjection(opts);
  const preparedMcp = !hasMcpConnectorInjection(connectorInjection)
    ? null
    : await writeClaudeMcpConfig(connectorInjection);

  const runWithMcp = (async () => {
    if (preparedMcp && connectorInjection) {
      await opts.onProgress?.(
        `[Connector Injection] claude-code injected: ${describeConnectorInjection(connectorInjection)}`,
      );
    }

    return runClaude({
      systemPrompt: opts.systemPrompt,
      userPrompt: opts.userPrompt,
      cwd: opts.cwd,
      model: opts.model,
      reasoningEffort: opts.reasoningEffort,
      speed: opts.speed,
      ...(effectiveTools === undefined ? {} : { allowedTools: effectiveTools }),
      onProgress: toAsyncProgress(opts.onProgress),
      onTextDelta: toAsyncTextDelta(opts.onTextDelta),
      onRuntimeEvent: opts.onRuntimeEvent,
      signal: opts.signal,
      executablePath: opts.executablePath,
      permissionMode: opts.permissionMode,
      fullAccessConfirmed: opts.fullAccessConfirmed,
      networkAccess: opts.networkAccess,
      supportsPartialMessages: opts.supportsPartialMessages,
      supportsReasoningEffort: opts.supportsReasoningEffort,
      resumeSessionId: opts.resumeSessionId,
      extraEnv,
      ssh: opts.ssh,
      mcpConfigPath: preparedMcp?.configPath,
      mcpToolNames: preparedMcp ? [...preparedMcp.toolNames] : undefined,
    });
  })();

  const result = await runWithMcp.finally(async () => {
    if (preparedMcp) {
      await cleanupClaudeMcpConfig({ configPath: preparedMcp.configPath, agent: opts.agent });
    }
  });

  return { text: result.text, events: result.events };
};

const runCodexDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  if (opts.ssh) {
    await reportConnectorInjectionSkipped(opts, "Codex SSH runtime is not supported yet");
    throw new Error("Codex SSH runtime is not supported yet");
  }

  const connectorInjection = await loadConnectorInjection(opts);
  if (connectorInjection) {
    await opts.onProgress?.(
      `[Connector Injection] codex injected: ${describeConnectorInjection(connectorInjection)}`,
    );
  }

  const text = await runCodex({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    ...(opts.model ? { model: opts.model } : {}),
    ...(opts.reasoningEffort ? { reasoningEffort: opts.reasoningEffort } : {}),
    ...(opts.speed ? { speed: opts.speed } : {}),
    onProgress: toAsyncProgress(opts.onProgress),
    onTextDelta: toAsyncTextDelta(opts.onTextDelta),
    connectorInjection,
    sandbox:
      (opts.permissionMode ?? "full-access") === "full-access"
        ? "danger-full-access"
        : opts.permissionMode === "read-only"
          ? "read-only"
          : "workspace-write",
    fullAccessConfirmed: opts.fullAccessConfirmed,
    signal: opts.signal,
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
    executablePath: opts.executablePath,
    networkAccess: opts.networkAccess,
    environment: opts.environment,
    agentControlMode: opts.controlMode,
  });

  return { text, events: [] };
};

const runHermesDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const connectorInjection = await loadConnectorInjection(opts);

  const result = await runHermes({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    allowedTools: runtimeToolNames(opts),
    signal: opts.signal,
    connectorInjection,
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
  });

  if (result.isErr()) {
    // Unified error channel: throw like every other driver instead of returning a rejected promise.
    throw result.error;
  }

  return { text: result.value, events: [] };
};

const runOpenclawDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  await reportConnectorInjectionSkipped(
    opts,
    "runtime adapter does not yet support run-level MCP injection",
  );

  const result = await runOpenclaw({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    onProgress: toAsyncProgress(opts.onProgress),
  });

  return { text: result.text, events: [] };
};

const PI_THINKING_LEVELS = new Set(["off", "minimal", "low", "medium", "high", "xhigh"]);

const runPiAgentDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const connectorInjection = await loadConnectorInjection(opts);
  if (connectorInjection) {
    await opts.onProgress?.(
      `[Connector Injection] pi-agent injected: ${describeConnectorInjection(connectorInjection)}`,
    );
  }
  const thinking =
    opts.reasoningEffort && PI_THINKING_LEVELS.has(opts.reasoningEffort)
      ? (opts.reasoningEffort as "off" | "minimal" | "low" | "medium" | "high" | "xhigh")
      : undefined;

  const result = await runPiAgent({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    executablePath: opts.executablePath,
    environment: opts.environment,
    connectorInjection,
    controlMode: opts.controlMode,
    model: opts.model,
    thinking,
    signal: opts.signal,
    attachments: opts.attachments,
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
    onProgress: toAsyncProgress(opts.onProgress),
  });

  if (result.isErr()) {
    // Unified error channel: throw like every other driver instead of returning a rejected promise.
    throw result.error;
  }

  return { text: result.value, events: [] };
};

const runOpencodeDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const connectorInjection = await loadConnectorInjection(opts);

  const result = await runOpencode({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    model: opts.model,
    reasoningEffort: opts.reasoningEffort,
    speed: opts.speed,
    signal: opts.signal,
    resumeSessionId: opts.resumeSessionId,
    connectorInjection,
    onProgress: toAsyncProgress(opts.onProgress),
    onTextDelta: toAsyncTextDelta(opts.onTextDelta),
    onRuntimeEvent: opts.onRuntimeEvent,
    executablePath: opts.executablePath,
    permissionMode: opts.permissionMode,
    fullAccessConfirmed: opts.fullAccessConfirmed,
    networkAccess: opts.networkAccess,
    supportsVariant: opts.supportsVariant,
    supportsAutoPermissions: opts.supportsAutoPermissions,
  });

  if (result.isErr()) {
    // Unified error channel: throw like every other driver instead of returning a rejected promise.
    throw result.error;
  }

  return { text: result.value, events: [] };
};

const runKimiCodeDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const connectorInjection = await loadConnectorInjection(opts);
  if (connectorInjection) {
    await opts.onProgress?.(
      `[Connector Injection] kimi-code injected: ${describeConnectorInjection(connectorInjection)}`,
    );
  }

  const result = await runKimiCode({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    model: opts.model,
    onProgress: toAsyncProgress(opts.onProgress),
    connectorInjection,
    signal: opts.signal,
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
  });

  if (result.isErr()) {
    // Unified error channel: throw like every other driver instead of returning a rejected promise.
    throw result.error;
  }

  return { text: result.value, events: [] };
};

const runDeepSeekReasonixDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const result = await runDeepSeekReasonix({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    model: opts.model,
    signal: opts.signal,
    connectorInjection: await loadConnectorInjection(opts),
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
  });
  if (result.isErr()) throw result.error;

  return { text: result.value, events: [] };
};

const runKiroDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const result = await runKiro({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    model: opts.model,
    signal: opts.signal,
    connectorInjection: await loadConnectorInjection(opts),
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
  });
  if (result.isErr()) throw result.error;

  return { text: result.value, events: [] };
};

const runTraeDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const result = await runTrae({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    model: opts.model,
    signal: opts.signal,
    connectorInjection: await loadConnectorInjection(opts),
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
  });
  if (result.isErr()) throw result.error;

  return { text: result.value, events: [] };
};

const runDeepSeekHarnessDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const connectorInjection = await loadConnectorInjection(opts);
  const result = await runDeepSeekHarness({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    model: opts.model,
    signal: opts.signal,
    connectorInjection,
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
  });
  if (result.isErr()) throw result.error;

  return { text: result.value, events: [] };
};

const runMistralVibeDirect = async (opts: AgentRunOptions): Promise<DriverResult> => {
  const connectorInjection = await loadConnectorInjection(opts);
  const result = await runMistralVibe({
    systemPrompt: opts.systemPrompt,
    userPrompt: opts.userPrompt,
    cwd: opts.cwd,
    model: opts.model,
    signal: opts.signal,
    connectorInjection,
    resumeSessionId: opts.resumeSessionId,
    onRuntimeEvent: opts.onRuntimeEvent,
  });
  if (result.isErr()) throw result.error;

  return { text: result.value, events: [] };
};

export const DRIVERS: Record<AgentRuntime, DriverFn> = {
  "claude-code": runLocalClaudeDirect,
  codex: runCodexDirect,
  "deepseek-harness": runDeepSeekHarnessDirect,
  "deepseek-reasonix": runDeepSeekReasonixDirect,
  hermes: runHermesDirect,
  kiro: runKiroDirect,
  "mistral-vibe": runMistralVibeDirect,
  openclaw: withLegacyRuntimeEvents("openclaw", runOpenclawDirect),
  "pi-agent": runPiAgentDirect,
  opencode: runOpencodeDirect,
  "kimi-code": runKimiCodeDirect,
  trae: runTraeDirect,
  zcode: async () => {
    throw new Error("ZCode 暂不支持作为独立 CLI 直接执行节点，请使用已支持的 CLI 运行时。");
  },
};
