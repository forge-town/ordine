import { logger } from "@repo/logger";
import { ResultAsync } from "neverthrow";

import { getEnv } from "../integrations/env";

export interface AgentInputAttachment {
  kind: "image";
  filename: string;
  mediaType: string;
  dataBase64: string;
}

export interface RunMastraOptions {
  systemPrompt: string;
  userPrompt: string;
  cwd: string;
  attachments?: AgentInputAttachment[];
  model?: string;
  apiKey?: string;
  timeoutMs?: number;
  onProgress?: (line: string) => Promise<void> | void;
}

export const runMastra = async ({
  systemPrompt,
  userPrompt,
  cwd,
  attachments,
  model,
  apiKey,
  timeoutMs = 10 * 60 * 1000,
  onProgress,
}: RunMastraOptions): Promise<{ text: string; events: [] }> => {
  const env = getEnv();

  if (apiKey) {
    process.env["KIMI_API_KEY"] = apiKey;
  }

  const resolvedModel = model ?? "kimi-for-coding/k2p6";

  // Kimi models need KIMI_API_KEY. Without this guard the SDK throws
  // "Could not find API key" much later, which the UI mislabels as
  // "Network error, please try again" — often after burning many minutes of
  // upstream compute. Fail fast with an actionable message instead.
  const needsKimiKey = typeof resolvedModel === "string" && resolvedModel.startsWith("kimi");
  if (needsKimiKey && !apiKey && !env.KIMI_API_KEY && !process.env["KIMI_API_KEY"]) {
    throw new Error(
      `KIMI_API_KEY is not configured: model "${resolvedModel}" requires a Kimi API key. ` +
        `Configure one in Settings, or switch this operation (or the default runtime) to claude-code (local CLI, no external key needed).`,
    );
  }

  logger.info(
    { cwd, model: typeof resolvedModel === "string" ? resolvedModel : "custom" },
    "runMastra: starting",
  );
  await onProgress?.(
    `[Mastra] Starting agent (cwd=${cwd}, model=${typeof resolvedModel === "string" ? resolvedModel : "custom"})...`,
  );

  // Keep the model SDK out of server startup and local CLI runs.
  const [{ Agent }, { Mastra }, { DefaultExporter, Observability }, { PostgresStore }] =
    await Promise.all([
      import("@mastra/core/agent"),
      import("@mastra/core/mastra"),
      import("@mastra/observability"),
      import("@mastra/pg"),
    ]);
  const agent = new Agent({
    id: "ordine-mastra-agent",
    name: "Ordine Mastra Agent",
    instructions: systemPrompt,
    model: resolvedModel,
  });

  const observability = new Observability({
    configs: {
      default: {
        serviceName: "ordine",
        exporters: [new DefaultExporter()],
      },
    },
  });

  const mastra = new Mastra({
    agents: { "ordine-mastra-agent": agent },
    observability,
    ...(env.DATABASE_URL
      ? {
          storage: new PostgresStore({
            id: "ordine-storage",
            connectionString: env.DATABASE_URL,
          }),
        }
      : {}),
  });
  const tracedAgent = mastra.getAgent("ordine-mastra-agent");

  const startTime = Date.now();
  const promptInput =
    attachments && attachments.length > 0
      ? [
          {
            role: "user",
            content: [
              { type: "text", text: userPrompt },
              ...attachments.map((attachment) => ({
                type: "image",
                mediaType: attachment.mediaType,
                image: `data:${attachment.mediaType};base64,${attachment.dataBase64}`,
              })),
            ],
          },
        ]
      : userPrompt;

  const result = await Promise.race([
    tracedAgent.generate(promptInput),
    new Promise<never>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`mastra timed out after ${timeoutMs / 1000}s`));
      }, timeoutMs);
    }),
  ]);

  const durationMs = Date.now() - startTime;
  logger.info({ len: result.text.length, durationMs }, "runMastra: complete");
  await onProgress?.(`[Mastra] Complete (${result.text.length} chars, ${durationMs}ms)`);

  // Flush traces before returning
  const shutdownResult = await ResultAsync.fromPromise(observability.shutdown(), (error) => error);

  if (shutdownResult.isErr()) {
    logger.warn({ error: shutdownResult.error }, "runMastra: failed to flush observability");
  }

  return { text: result.text, events: [] };
};
