import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { Result, ResultAsync } from "neverthrow";
import { z } from "zod/v4";
import {
  ApiKeySummarySchema,
  type ApiKeySummary,
  type CreateApiKeyResponse,
  type UpdateApiKeyRequest,
} from "@repo/schemas";

const API_KEY_PREFIX = "ord_sk_";
const API_KEY_RANDOM_BYTES = 24;
const LAST_USED_TOUCH_INTERVAL_MS = 10_000;

const StoredApiKeyRecordSchema = ApiKeySummarySchema.extend({
  keyHash: z.string().length(64),
});
type StoredApiKeyRecord = z.infer<typeof StoredApiKeyRecordSchema>;

const StoredApiKeysFileSchema = z.object({
  version: z.literal(1),
  keys: z.array(StoredApiKeyRecordSchema),
});

const hashSecret = (secret: string): string =>
  createHash("sha256").update(secret, "utf8").digest("hex");

const safeHashEqual = (leftHex: string, rightHex: string): boolean => {
  const left = Buffer.from(leftHex, "hex");
  const right = Buffer.from(rightHex, "hex");
  if (left.length !== right.length || left.length === 0) return false;

  return timingSafeEqual(left, right);
};

const toSummary = (record: StoredApiKeyRecord): ApiKeySummary => ({
  id: record.id,
  name: record.name,
  prefix: record.prefix,
  lastFour: record.lastFour,
  enabled: record.enabled,
  createdAt: record.createdAt,
  lastUsedAt: record.lastUsedAt,
});

const defaultStoreFilePath = (): string => {
  const dataDir = process.env.ORDINE_DATA_DIR?.trim();
  if (dataDir) return join(dataDir, "api-keys.json");

  return join(homedir(), ".ordine", "v2", "authoring", "api-keys.json");
};

export const extractApiKeyHeader = (
  apiKeyHeader: string | undefined,
  authorizationHeader: string | undefined,
): string => {
  const direct = apiKeyHeader?.trim();
  if (direct) return direct;

  if (!authorizationHeader) return "";
  const match = /^Bearer\s+(.+)$/iu.exec(authorizationHeader.trim());

  return match?.[1]?.trim() ?? "";
};

export const createApiKeysStore = (customFilePath?: string) => {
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

  const readRecords = async (): Promise<StoredApiKeyRecord[]> => {
    const filePath = resolveFilePath();
    const rawResult = await ResultAsync.fromPromise(readFile(filePath, "utf8"), () => null);
    if (rawResult.isErr()) return [];

    const parsedJson = Result.fromThrowable(
      () => JSON.parse(rawResult.value) as unknown,
      () => null,
    )();
    if (parsedJson.isErr()) return [];

    const validated = StoredApiKeysFileSchema.safeParse(parsedJson.value);
    if (!validated.success) return [];

    return validated.data.keys;
  };

  const persistRecords = async (records: StoredApiKeyRecord[]): Promise<void> => {
    const filePath = resolveFilePath();
    await mkdir(dirname(filePath), { recursive: true, mode: 0o700 });
    const tempPath = `${filePath}.${randomUUID()}.tmp`;
    const payload = JSON.stringify({ version: 1, keys: records }, null, 2);
    await writeFile(tempPath, payload, { encoding: "utf8", mode: 0o600 });
    await rename(tempPath, filePath);
  };

  const touchLastUsed = (id: string) => {
    void enqueueWrite(async () => {
      const records = await readRecords();
      const target = records.find((record) => record.id === id);
      if (!target) return;

      const now = Date.now();
      const lastUsedMs = target.lastUsedAt ? Date.parse(target.lastUsedAt) : 0;
      if (Number.isFinite(lastUsedMs) && now - lastUsedMs < LAST_USED_TOUCH_INTERVAL_MS) {
        return;
      }

      const nextRecords = records.map((record) =>
        record.id === id ? { ...record, lastUsedAt: new Date(now).toISOString() } : record,
      );
      await persistRecords(nextRecords);
    });
  };

  return {
    listKeys: async (): Promise<{ keys: ApiKeySummary[]; hasEnabledKey: boolean }> => {
      const records = await readRecords();
      const sorted = [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      return {
        keys: sorted.map(toSummary),
        hasEnabledKey: sorted.some((record) => record.enabled),
      };
    },

    createKey: async (name: string): Promise<CreateApiKeyResponse> =>
      enqueueWrite(async () => {
        const records = await readRecords();
        const secret = `${API_KEY_PREFIX}${randomBytes(API_KEY_RANDOM_BYTES).toString("hex")}`;
        const now = new Date().toISOString();
        const record: StoredApiKeyRecord = {
          id: `key_${randomUUID()}`,
          name: name.trim(),
          prefix: secret.slice(0, API_KEY_PREFIX.length + 8),
          lastFour: secret.slice(-4),
          keyHash: hashSecret(secret),
          enabled: true,
          createdAt: now,
          lastUsedAt: null,
        };

        await persistRecords([record, ...records]);

        return {
          key: toSummary(record),
          secret,
        };
      }),

    updateKey: async (id: string, patch: UpdateApiKeyRequest): Promise<ApiKeySummary | null> =>
      enqueueWrite(async () => {
        const records = await readRecords();
        const existing = records.find((record) => record.id === id);
        if (!existing) return null;

        const updated: StoredApiKeyRecord = {
          ...existing,
          ...(patch.name === undefined ? {} : { name: patch.name.trim() }),
          ...(patch.enabled === undefined ? {} : { enabled: patch.enabled }),
        };
        const nextRecords = records.map((record) => (record.id === id ? updated : record));
        await persistRecords(nextRecords);

        return toSummary(updated);
      }),

    deleteKey: async (id: string): Promise<boolean> =>
      enqueueWrite(async () => {
        const records = await readRecords();
        const nextRecords = records.filter((record) => record.id !== id);
        if (nextRecords.length === records.length) return false;

        await persistRecords(nextRecords);

        return true;
      }),

    hasEnabledKeys: async (): Promise<boolean> => {
      const records = await readRecords();

      return records.some((record) => record.enabled);
    },

    verifyKey: async (rawSecret: string): Promise<ApiKeySummary | null> => {
      const trimmed = rawSecret.trim();
      if (!trimmed.startsWith(API_KEY_PREFIX)) return null;

      const records = await readRecords();
      const candidateHash = hashSecret(trimmed);
      const matched = records.find(
        (record) => record.enabled && safeHashEqual(record.keyHash, candidateHash),
      );
      if (!matched) return null;

      touchLastUsed(matched.id);

      return toSummary(matched);
    },
  };
};

export const apiKeysStore = createApiKeysStore();
