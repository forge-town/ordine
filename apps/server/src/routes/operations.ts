import { legacyExecutionDisabled } from "./legacyExecutionDisabled.js";
import { Hono } from "hono";
import { operationsService } from "../services.js";

export const operationsRoutes = new Hono();

const isOperationValidationError = (error: Error): error is Error & { issues: unknown[] } =>
  error.name === "CapabilityCatalogValidationError" ||
  error.name === "OperationConfigValidationError";

operationsRoutes.get("/", async (c) => {
  const operations = await operationsService.getAll(c.req.query("workspaceId"));

  return c.json(operations);
});

operationsRoutes.post("/", async (c) => {
  const body = await c.req.json();
  const result = await operationsService.create(body);
  if (result.isErr()) {
    return isOperationValidationError(result.error)
      ? c.json({ error: result.error.message, issues: result.error.issues }, 422)
      : c.json({ error: "Failed to create operation" }, 500);
  }

  return c.json(result.value, 201);
});

operationsRoutes.put("/", async (c) => {
  const body = await c.req.json();
  const existing = await operationsService.getById(body.id);
  if (existing) {
    if (Object.hasOwn(body, "workspaceId") && body.workspaceId !== existing.workspaceId)
      return c.json({ error: "Workspace cannot be changed." }, 409);
    const { id: _, ...patch } = body;
    const result = await operationsService.update(body.id, patch);
    if (result.isErr()) {
      return isOperationValidationError(result.error)
        ? c.json({ error: result.error.message, issues: result.error.issues }, 422)
        : c.json({ error: "Failed to update operation" }, 500);
    }

    return c.json(result.value);
  }
  const result = await operationsService.create(body);
  if (result.isErr()) {
    return isOperationValidationError(result.error)
      ? c.json({ error: result.error.message, issues: result.error.issues }, 422)
      : c.json({ error: "Failed to create operation" }, 500);
  }

  return c.json(result.value, 201);
});

operationsRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const operation = await operationsService.getById(id);
  if (!operation) return c.json({ error: "Operation not found" }, 404);

  return c.json(operation);
});

operationsRoutes.patch("/:id", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json();
  if (Object.hasOwn(body, "workspaceId") || Object.hasOwn(body, "id"))
    return c.json({ error: "Identity and workspace cannot be patched." }, 409);
  const result = await operationsService.update(id, body);
  if (result.isErr()) {
    return isOperationValidationError(result.error)
      ? c.json({ error: result.error.message, issues: result.error.issues }, 422)
      : c.json({ error: "Failed to update operation" }, 500);
  }

  return c.json(result.value);
});

operationsRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const existing = await operationsService.getById(id);
  if (!existing) return c.json({ error: "Operation not found" }, 404);
  const result = await operationsService.delete(id);
  if (result.isErr()) {
    const error = result.error as Error & {
      code?: string;
      operationId?: string;
      pipelineIds?: string[];
    };
    if (error.code === "OPERATION_IN_USE") {
      return c.json(
        {
          error: error.message,
          code: error.code,
          operationId: error.operationId,
          pipelineIds: error.pipelineIds,
        },
        409,
      );
    }

    return c.json({ error: "Failed to delete operation" }, 500);
  }

  return c.body(null, 204);
});

operationsRoutes.post("/:id/run", legacyExecutionDisabled);
