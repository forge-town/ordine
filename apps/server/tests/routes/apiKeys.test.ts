import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createApiKeysStore } from "../../src/lib/apiKeysStore";
import { createApiKeysRoutes } from "../../src/routes/apiKeys";

describe("apiKeysRoutes", () => {
  const tempDirs: string[] = [];

  const createTestApp = async () => {
    const dir = await mkdtemp(join(tmpdir(), "ordine-api-keys-routes-"));
    tempDirs.push(dir);
    const store = createApiKeysStore(join(dir, "api-keys.json"));

    return { app: createApiKeysRoutes(store), store };
  };

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  it("supports listing, creating, toggling, and deleting keys", async () => {
    const { app } = await createTestApp();

    const emptyRes = await app.request("/");
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({ keys: [], hasEnabledKey: false });

    const createRes = await app.request("/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Mac Mini Caller" }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      key: { id: string; enabled: boolean };
      secret: string;
    };
    expect(created.secret).toMatch(/^ord_sk_/u);
    expect(created.key.enabled).toBe(true);

    const patchRes = await app.request(`/${created.key.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: false }),
    });
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as { key: { enabled: boolean } };
    expect(patched.key.enabled).toBe(false);

    const listRes = await app.request("/");
    expect(await listRes.json()).toEqual({
      keys: [expect.objectContaining({ id: created.key.id, enabled: false })],
      hasEnabledKey: false,
    });

    const deleteRes = await app.request(`/${created.key.id}`, { method: "DELETE" });
    expect(deleteRes.status).toBe(200);
    expect(await deleteRes.json()).toEqual({ deleted: true, id: created.key.id });
  });

  it("rejects blank names and missing ids", async () => {
    const { app } = await createTestApp();

    const badCreate = await app.request("/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "   " }),
    });
    expect(badCreate.status).toBe(400);

    const missingPatch = await app.request("/non-existent", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: false }),
    });
    expect(missingPatch.status).toBe(404);
  });
});
