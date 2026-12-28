import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { z } from "zod/v4";
import { CreateWorkspaceSchema, UpdateWorkspaceSchema } from "@repo/schemas";
import { workspacesService } from "../services.js";
import { resultJson, resultNoContent, validateJson, validationErrorJson } from "./result.js";

export const workspacesRoutes = new Hono();

const CreateWorkspaceRouteSchema = CreateWorkspaceSchema.extend({
  id: z.string().default(() => randomUUID()),
});

workspacesRoutes.get("/", async (c) => {
  const result = await workspacesService.getAll();

  return resultJson(c, result);
});

workspacesRoutes.post("/", async (c) => {
  const parsed = await validateJson(c, CreateWorkspaceRouteSchema);
  if (!parsed.success) return validationErrorJson(c);

  const result = await workspacesService.create(parsed.data);

  return resultJson(c, result, 201);
});

workspacesRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const result = await workspacesService.getById(id);

  return resultJson(c, result);
});

workspacesRoutes.patch("/:id", async (c) => {
  const parsed = await validateJson(c, UpdateWorkspaceSchema);
  if (!parsed.success) return validationErrorJson(c);

  const id = c.req.param("id");
  const result = await workspacesService.update(id, parsed.data);

  return resultJson(c, result);
});

workspacesRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const result = await workspacesService.delete(id);

  return resultNoContent(c, result);
});
