import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { Result, ResultAsync } from "neverthrow";
import { z } from "zod/v4";
import {
  RemoteWorkspaceBindingSchema,
  type CreateRemoteWorkspaceBindingInput,
  type RemoteWorkspaceBinding,
  type RemoteWorkspaceBindingListResponse,
  type UpdateRemoteWorkspaceBindingInput,
} from "@repo/schemas";

const StoredRemoteWorkspaceRecordSchema = RemoteWorkspaceBindingSchema.extend({
  apiKey: z.string().min(1),
});
export type StoredRemoteWorkspaceRecord = z.infer<typeof StoredRemoteWorkspaceRecordSchema>;

const StoredRemoteWorkspacesFileSchema = z.object({
  version: z.literal(1),
  bindings: z.array(StoredRemoteWorkspaceRecordSchema),
});

const maskApiKey = (apiKey: string): { prefix: string; lastFour: string } => {
  const trimmed = apiKey.trim();
  const prefix =
    trimmed.length > 15 ? trimmed.slice(0, 15) : trimmed.slice(0, Math.min(8, trimmed.length));
  const lastFour = trimmed.slice(-4);

  return { prefix, lastFour };
};

const toPublicBinding = (record: StoredRemoteWorkspaceRecord): RemoteWorkspaceBinding => ({
  id: record.id,
  name: record.name,
  remoteUrl: record.remoteUrl,
  apiKeyPrefix: record.apiKeyPrefix,
  apiKeyLastFour: record.apiKeyLastFour,
  remoteWorkspaceId: record.remoteWorkspaceId,
  remoteWorkspaceName: record.remoteWorkspaceName,
  remoteInstanceId: record.remoteInstanceId,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

const defaultStoreFilePath = (): string => {
  const dataDir = process.env.ORDINE_DATA_DIR?.trim();
  if (dataDir) return join(dataDir, "remote-workspaces.json");

  return join(homedir(), ".ordine", "v2", "authoring", "remote-workspaces.json");
};

export const createRemoteWorkspacesStore = (customFilePath?: string) => {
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

  const readRecords = async (): Promise<StoredRemoteWorkspaceRecord[]> => {
    const filePath = resolveFilePath();
    const rawResult = await ResultAsync.fromPromise(readFile(filePath, "utf8"), () => null);
    if (rawResult.isErr()) return [];

    const parsedJson = Result.fromThrowable(
      () => JSON.parse(rawResult.value) as unknown,
      () => null,
    )();
    if (parsedJson.isErr()) return [];

    const validated = StoredRemoteWorkspacesFileSchema.safeParse(parsedJson.value);
    if (!validated.success) return [];

    return validated.data.bindings;
  };

  const persistRecords = async (records: StoredRemoteWorkspaceRecord[]): Promise<void> => {
    const filePath = resolveFilePath();
    await mkdir(dirname(filePath), { recursive: true });
    const tempPath = `${filePath}.${randomUUID()}.tmp`;
    const payload = JSON.stringify({ version: 1, bindings: records }, null, 2);
    await writeFile(tempPath, `${payload}\n`, { encoding: "utf8", mode: 0o600 });
    await rename(tempPath, filePath);
  };

  const listBindings = async (): Promise<RemoteWorkspaceBindingListResponse> => {
    const records = await readRecords();

    return { bindings: records.map(toPublicBinding) };
  };

  const getBindingWithSecret = async (id: string): Promise<StoredRemoteWorkspaceRecord | null> => {
    const records = await readRecords();

    return records.find((record) => record.id === id) ?? null;
  };

  const createBinding = async (
    input: CreateRemoteWorkspaceBindingInput,
  ): Promise<RemoteWorkspaceBinding> =>
    enqueueWrite(async () => {
      const records = await readRecords();
      const now = new Date().toISOString();
      const { prefix, lastFour } = maskApiKey(input.apiKey);
      const record: StoredRemoteWorkspaceRecord = {
        id: `remote_${randomUUID()}`,
        name: input.name.trim(),
        remoteUrl: input.remoteUrl,
        apiKey: input.apiKey.trim(),
        apiKeyPrefix: prefix,
        apiKeyLastFour: lastFour,
        remoteWorkspaceId: input.remoteWorkspaceId,
        remoteWorkspaceName: input.remoteWorkspaceName,
        remoteInstanceId: input.remoteInstanceId ?? null,
        createdAt: now,
        updatedAt: now,
      };
      await persistRecords([...records, record]);

      return toPublicBinding(record);
    });

  const updateBinding = async (
    id: string,
    patch: UpdateRemoteWorkspaceBindingInput,
  ): Promise<RemoteWorkspaceBinding | null> =>
    enqueueWrite(async () => {
      const records = await readRecords();
      const index = records.findIndex((record) => record.id === id);
      if (index === -1) return null;

      const current = records[index]!;
      const nextApiKey = patch.apiKey?.trim() ?? current.apiKey;
      const masked = patch.apiKey ? maskApiKey(nextApiKey) : null;
      const updated: StoredRemoteWorkspaceRecord = {
        ...current,
        name: patch.name?.trim() ?? current.name,
        remoteUrl: patch.remoteUrl ?? current.remoteUrl,
        apiKey: nextApiKey,
        apiKeyPrefix: masked?.prefix ?? current.apiKeyPrefix,
        apiKeyLastFour: masked?.lastFour ?? current.apiKeyLastFour,
        remoteWorkspaceId: patch.remoteWorkspaceId ?? current.remoteWorkspaceId,
        remoteWorkspaceName: patch.remoteWorkspaceName ?? current.remoteWorkspaceName,
        remoteInstanceId:
          patch.remoteInstanceId === undefined ? current.remoteInstanceId : patch.remoteInstanceId,
        updatedAt: new Date().toISOString(),
      };
      const nextRecords = [...records];
      nextRecords[index] = updated;
      await persistRecords(nextRecords);

      return toPublicBinding(updated);
    });

  const deleteBinding = async (id: string): Promise<boolean> =>
    enqueueWrite(async () => {
      const records = await readRecords();
      const nextRecords = records.filter((record) => record.id !== id);
      if (nextRecords.length === records.length) return false;
      await persistRecords(nextRecords);

      return true;
    });

  return {
    listBindings,
    getBindingWithSecret,
    createBinding,
    updateBinding,
    deleteBinding,
  };
};

export const remoteWorkspacesStore = createRemoteWorkspacesStore();
