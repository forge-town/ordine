import { Hono } from "hono";
import { ResultAsync } from "neverthrow";
import { AgentIdSchema, AgentPatchSchema, AgentSchema } from "@repo/schemas";
import { getAgentApiAuthState } from "../integrations/auth";
import { getEnv } from "../integrations/env";
import { apiKeysStore, extractApiKeyHeader } from "../lib/apiKeysStore";
import { agentsService } from "../services";

export const agentsRoutes = new Hono();

const resolveAgentAuth = async (headers: Headers) => {
  const apiKey = extractApiKeyHeader(
    headers.get("X-Ordine-Api-Key") ?? undefined,
    headers.get("Authorization") ?? undefined,
  );
  if (apiKey && (await apiKeysStore.verifyKey(apiKey))) {
    return { configured: true, authenticated: true };
  }

  const env = getEnv();
  if (!env.DESKTOP_MODE) return getAgentApiAuthState(headers);

  const expected = env.DESKTOP_AUTH_TOKEN;

  return {
    configured: Boolean(expected),
    authenticated: Boolean(expected) && headers.get("X-Desktop-Token") === expected,
  };
};

const parseJsonBody = (request: Request) =>
  ResultAsync.fromPromise(request.json() as Promise<unknown>, () => undefined);

const runService = <T>(promise: Promise<T>) => ResultAsync.fromPromise(promise, (error) => error);

const serviceErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Request failed";

agentsRoutes.use("*", async (c, next) => {
  const authState = await resolveAgentAuth(c.req.raw.headers);
  if (!authState.configured) {
    return c.json({ error: "Agent API authentication is not configured" }, 500);
  }
  if (!authState.authenticated) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  return next();
});

agentsRoutes.get("/", async (c) => {
  const agents = await runService(agentsService.getAll());
  if (agents.isErr()) {
    return c.json({ error: serviceErrorMessage(agents.error) }, 500);
  }

  return c.json(agents.value);
});

agentsRoutes.post("/", async (c) => {
  const body = await parseJsonBody(c.req.raw);
  if (body.isErr()) return c.json({ error: "Invalid JSON body" }, 400);

  const parsed = AgentSchema.safeParse(body.value);
  if (!parsed.success) {
    return c.json({ error: parsed.error.message }, 400);
  }

  const agent = await runService(agentsService.create(parsed.data));
  if (agent.isErr()) {
    return c.json({ error: serviceErrorMessage(agent.error) }, 500);
  }

  return c.json(agent.value, 201);
});

agentsRoutes.get("/:id", async (c) => {
  const idParsed = AgentIdSchema.safeParse(c.req.param("id"));
  if (!idParsed.success) return c.json({ error: idParsed.error.message }, 400);

  const agent = await runService(agentsService.getById(idParsed.data));
  if (agent.isErr()) {
    return c.json({ error: serviceErrorMessage(agent.error) }, 500);
  }
  if (!agent.value) return c.json({ error: "Agent not found" }, 404);

  return c.json(agent.value);
});

agentsRoutes.patch("/:id", async (c) => {
  const idParsed = AgentIdSchema.safeParse(c.req.param("id"));
  if (!idParsed.success) return c.json({ error: idParsed.error.message }, 400);

  const body = await parseJsonBody(c.req.raw);
  if (body.isErr()) return c.json({ error: "Invalid JSON body" }, 400);

  const patchParsed = AgentPatchSchema.safeParse(body.value);
  if (!patchParsed.success) return c.json({ error: patchParsed.error.message }, 400);

  const agent = await runService(agentsService.update(idParsed.data, patchParsed.data));
  if (agent.isErr()) {
    return c.json({ error: serviceErrorMessage(agent.error) }, 500);
  }

  return c.json(agent.value);
});

agentsRoutes.delete("/:id", async (c) => {
  const idParsed = AgentIdSchema.safeParse(c.req.param("id"));
  if (!idParsed.success) return c.json({ error: idParsed.error.message }, 400);

  const existing = await runService(agentsService.getById(idParsed.data));
  if (existing.isErr()) {
    return c.json({ error: serviceErrorMessage(existing.error) }, 500);
  }
  if (!existing.value) return c.json({ error: "Agent not found" }, 404);

  const deleted = await runService(agentsService.delete(idParsed.data));
  if (deleted.isErr()) {
    return c.json({ error: serviceErrorMessage(deleted.error) }, 500);
  }

  return c.body(null, 204);
});
