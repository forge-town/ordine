import { Hono } from "hono";
import { CreateApiKeyRequestSchema, UpdateApiKeyRequestSchema } from "@repo/schemas";
import { apiKeysStore, type createApiKeysStore } from "../lib/apiKeysStore";
import { validateJson, validationErrorJson } from "./result";

type ApiKeysStore = ReturnType<typeof createApiKeysStore>;

export const createApiKeysRoutes = (store: ApiKeysStore = apiKeysStore) => {
  const router = new Hono();

  router.get("/", async (c) => {
    const result = await store.listKeys();

    return c.json(result);
  });

  router.post("/", async (c) => {
    const parsed = await validateJson(c, CreateApiKeyRequestSchema);
    if (!parsed.success) return validationErrorJson(c);

    const created = await store.createKey(parsed.data.name);

    return c.json(created, 201);
  });

  router.patch("/:id", async (c) => {
    const id = c.req.param("id")?.trim();
    if (!id) return c.json({ error: "缺少密钥 ID。" }, 400);

    const parsed = await validateJson(c, UpdateApiKeyRequestSchema);
    if (!parsed.success) return validationErrorJson(c);

    const updated = await store.updateKey(id, parsed.data);
    if (!updated) return c.json({ error: "未找到对应的 API Key。" }, 404);

    return c.json({ key: updated });
  });

  router.delete("/:id", async (c) => {
    const id = c.req.param("id")?.trim();
    if (!id) return c.json({ error: "缺少密钥 ID。" }, 400);

    const deleted = await store.deleteKey(id);
    if (!deleted) return c.json({ error: "未找到对应的 API Key。" }, 404);

    return c.json({ deleted: true, id });
  });

  return router;
};

export const apiKeysRoutes = createApiKeysRoutes();
