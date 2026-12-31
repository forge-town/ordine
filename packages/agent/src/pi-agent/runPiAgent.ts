import type { RuntimeEvent } from "@repo/schemas";
import { ResultAsync } from "neverthrow";
import type { McpConnectorInjection } from "../mcp/connectorInjection";
import { runPiRpcSession, type PiRpcImage } from "../runtime/runPiRpcSession";
import { preparePiMcpExtension } from "./piMcpExtension";

export type PiAgentImageAttachment = {
  kind: "image";
  mediaType: string;
  dataBase64: string;
};

export type RunPiAgentOptions = {
  systemPrompt: string;
  userPrompt: string;
  cwd: string;
  executablePath?: string;
  environment?: Readonly<Record<string, string>>;
  connectorInjection?: McpConnectorInjection;
  controlMode?: boolean;
  model?: string;
  thinking?: "off" | "minimal" | "low" | "medium" | "high" | "xhigh";
  timeoutMs?: number;
  signal?: AbortSignal;
  attachments?: readonly PiAgentImageAttachment[];
  resumeSessionId?: string;
  onProgress?: (line: string) => Promise<void> | void;
  onRuntimeEvent?: (event: RuntimeEvent) => Promise<void> | void;
};

const toError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));

const toPiImages = (attachments: readonly PiAgentImageAttachment[] | undefined): PiRpcImage[] =>
  (attachments ?? []).map((attachment) => ({
    type: "image",
    data: attachment.dataBase64,
    mimeType: attachment.mediaType,
  }));

export const runPiAgent = (options: RunPiAgentOptions): ResultAsync<string, Error> =>
  ResultAsync.fromPromise(
    (async () => {
      const preparedMcp = await preparePiMcpExtension(options.connectorInjection);
      const args = ["--mode", "rpc"];
      if (options.controlMode) {
        args.push(
          "--no-builtin-tools",
          "--no-extensions",
          "--no-skills",
          "--no-prompt-templates",
          "--no-context-files",
        );
      }
      if (preparedMcp) {
        args.push("--extension", preparedMcp.extensionPath);
      }
      if (options.model && options.model !== "default") args.push("--model", options.model);
      if (options.thinking) args.push("--thinking", options.thinking);

      return runPiRpcSession({
        command: options.executablePath ?? process.env.PI_BIN ?? "pi",
        args,
        cwd: options.cwd,
        env: options.environment ? { ...process.env, ...options.environment } : undefined,
        prompt: options.systemPrompt
          ? `${options.systemPrompt}\n\n${options.userPrompt}`
          : options.userPrompt,
        timeoutMs: options.timeoutMs ?? 10 * 60 * 1000,
        signal: options.signal,
        images: toPiImages(options.attachments),
        parentSession: options.resumeSessionId,
        onEvent: options.onRuntimeEvent,
      }).finally(() => preparedMcp?.cleanup());
    })(),
    toError,
  ).andThen((result) => result.map((value) => value.text));
