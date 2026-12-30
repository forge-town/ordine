import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { Result, ResultAsync } from "neverthrow";
import { z } from "zod/v4";
import {
  DEFAULT_RELAY_SERVER_URL,
  type RelayConfigSummary,
  type UpdateRelayConfigInput,
} from "@repo/schemas";

const StoredRelayConfigSchema = z.object({
  version: z.literal(1),
  enabled: z.boolean(),
  relayUrl: z.string(),
  nodeId: z.string(),
  nodeSecret: z.string(),
  updatedAt: z.string().nullable(),
});
export type StoredRelayConfig = z.infer<typeof StoredRelayConfigSchema>;

const DEFAULT_STORED_CONFIG: StoredRelayConfig = {
  version: 1,
  enabled: false,
  relayUrl: DEFAULT_RELAY_SERVER_URL,
  nodeId: "",
  nodeSecret: "",
  updatedAt: null,
};

const maskSecret = (
  secret: string,
): { hasSecret: boolean; secretPrefix: string | null; secretLastFour: string | null } => {
  const trimmed = secret.trim();
  if (!trimmed) {
    return { hasSecret: false, secretPrefix: null, secretLastFour: null };
  }
  const prefix =
    trimmed.length > 10 ? trimmed.slice(0, 10) : trimmed.slice(0, Math.min(4, trimmed.length));
  const lastFour = trimmed.length >= 4 ? trimmed.slice(-4) : trimmed;

  return { hasSecret: true, secretPrefix: prefix, secretLastFour: lastFour };
};

export const toPublicRelayConfig = (record: StoredRelayConfig): RelayConfigSummary => {
  const masked = maskSecret(record.nodeSecret);

  return {
    enabled: record.enabled,
    relayUrl: record.relayUrl || DEFAULT_RELAY_SERVER_URL,
    nodeId: record.nodeId,
    hasSecret: masked.hasSecret,
    secretPrefix: masked.secretPrefix,
    secretLastFour: masked.secretLastFour,
    updatedAt: record.updatedAt,
  };
};

const defaultStoreFilePath = (): string => {
  const dataDir = process.env.ORDINE_DATA_DIR?.trim();
  if (dataDir) return join(dataDir, "relay-config.json");

  return join(homedir(), ".ordine", "v2", "authoring", "relay-config.json");
};

export const createRelayConfigStore = (customFilePath?: string) => {
  const resolveFilePath = () => customFilePath ?? defaultStoreFilePath();
  const queueState = { tail: Promise.resolve() };

  const enqueueWrite = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queueState.tail.then(task, task);
    queueState.tail = next.then(
      () => undefined,
      () => undefined,
    );

    return next;
  };

  const readConfig = async (): Promise<StoredRelayConfig> => {
    const filePath = resolveFilePath();
    const rawResult = await ResultAsync.fromPromise(readFile(filePath, "utf8"), () => null);
    if (rawResult.isErr()) return { ...DEFAULT_STORED_CONFIG };

    const parsedJson = Result.fromThrowable(
      () => JSON.parse(rawResult.value) as unknown,
      () => null,
    )();
    if (parsedJson.isErr()) return { ...DEFAULT_STORED_CONFIG };

    const validated = StoredRelayConfigSchema.safeParse(parsedJson.value);
    if (!validated.success) return { ...DEFAULT_STORED_CONFIG };

    return validated.data;
  };

  const persistConfig = async (record: StoredRelayConfig): Promise<void> => {
    const filePath = resolveFilePath();
    await mkdir(dirname(filePath), { recursive: true });
    const tempPath = `${filePath}.${randomUUID()}.tmp`;
    const payload = JSON.stringify(record, null, 2);
    await writeFile(tempPath, `${payload}\n`, { encoding: "utf8", mode: 0o600 });
    await rename(tempPath, filePath);
  };

  const getConfigWithSecret = async (): Promise<StoredRelayConfig> => readConfig();

  const getPublicConfig = async (): Promise<RelayConfigSummary> =>
    toPublicRelayConfig(await readConfig());

  const updateConfig = async (patch: UpdateRelayConfigInput): Promise<StoredRelayConfig> =>
    enqueueWrite(async () => {
      const current = await readConfig();
      const nextSecret = patch.clearSecret
        ? ""
        : patch.nodeSecret === undefined
          ? current.nodeSecret
          : patch.nodeSecret.trim();
      const next: StoredRelayConfig = {
        version: 1,
        enabled: patch.enabled ?? current.enabled,
        relayUrl: patch.relayUrl ?? (current.relayUrl || DEFAULT_RELAY_SERVER_URL),
        nodeId: patch.nodeId === undefined ? current.nodeId : patch.nodeId.trim(),
        nodeSecret: nextSecret,
        updatedAt: new Date().toISOString(),
      };
      await persistConfig(next);

      return next;
    });

  return {
    getConfigWithSecret,
    getPublicConfig,
    updateConfig,
  };
};

export type RelayConfigStore = ReturnType<typeof createRelayConfigStore>;

export const relayConfigStore = createRelayConfigStore();
