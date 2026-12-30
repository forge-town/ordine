import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createApiKeysStore, extractApiKeyHeader } from "../src/lib/apiKeysStore";

describe("apiKeysStore", () => {
  const tempDirs: string[] = [];

  const createTempStore = async () => {
    const dir = await mkdtemp(join(tmpdir(), "ordine-api-keys-test-"));
    tempDirs.push(dir);
    const filePath = join(dir, "api-keys.json");

    return { filePath, store: createApiKeysStore(filePath) };
  };

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  it("creates hashed keys, verifies them, and never stores plaintext secrets on disk", async () => {
    const { filePath, store } = await createTempStore();

    expect(await store.listKeys()).toEqual({ keys: [], hasEnabledKey: false });

    const created = await store.createKey("Mac Mini Tailscale");
    expect(created.secret).toMatch(/^ord_sk_[0-9a-f]{48}$/u);
    expect(created.key.name).toBe("Mac Mini Tailscale");
    expect(created.key.enabled).toBe(true);
    expect(created.key.prefix).toBe(created.secret.slice(0, 15));
    expect(created.key.lastFour).toBe(created.secret.slice(-4));

    const diskText = await readFile(filePath, "utf8");
    expect(diskText).not.toContain(created.secret);

    const verified = await store.verifyKey(created.secret);
    expect(verified?.id).toBe(created.key.id);
    expect(await store.verifyKey("ord_sk_wrong")).toBeNull();
    expect(await store.verifyKey("not-an-ordine-key")).toBeNull();
  });

  it("supports disabling, re-enabling, renaming, and deleting keys", async () => {
    const { store } = await createTempStore();
    const created = await store.createKey("External Agent");

    const disabled = await store.updateKey(created.key.id, { enabled: false });
    expect(disabled?.enabled).toBe(false);
    expect(await store.verifyKey(created.secret)).toBeNull();
    expect(await store.hasEnabledKeys()).toBe(false);

    const renamed = await store.updateKey(created.key.id, {
      name: "Renamed Agent",
      enabled: true,
    });
    expect(renamed?.name).toBe("Renamed Agent");
    expect(renamed?.enabled).toBe(true);
    const reVerified = await store.verifyKey(created.secret);
    expect(reVerified?.id).toBe(created.key.id);

    expect(await store.deleteKey(created.key.id)).toBe(true);
    expect(await store.deleteKey(created.key.id)).toBe(false);
    expect(await store.verifyKey(created.secret)).toBeNull();
  });

  it("extracts API key from X-Ordine-Api-Key or Authorization Bearer header", () => {
    expect(extractApiKeyHeader("ord_sk_direct", "Bearer ord_sk_bearer")).toBe("ord_sk_direct");
    expect(extractApiKeyHeader(undefined, "Bearer ord_sk_bearer")).toBe("ord_sk_bearer");
    expect(extractApiKeyHeader(undefined, "Basic abc")).toBe("");
    expect(extractApiKeyHeader(undefined, undefined)).toBe("");
  });
});
