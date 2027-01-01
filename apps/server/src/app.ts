import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { agentsRoutes } from "./routes/agents";
import { agentRunsRoutes } from "./routes/agentRuns";
import { agentRuntimesRoutes } from "./routes/agentRuntimes";
import { agentControlMcpRoutes, internalAgentControlMcpRoutes } from "./routes/agentControlMcp";
import { agentThreadsRoutes } from "./routes/agentThreads";
import { agentControlApiRoutes } from "./routes/agentControlApi";
import { apiKeysRoutes } from "./routes/apiKeys";
import { connectorsRoutes } from "./routes/connectors";
import { conversationsRoutes } from "./routes/conversations";
import { distillationsRoutes } from "./routes/distillations";
import { filesystemRoutes } from "./routes/filesystem";
import { jobsRoutes } from "./routes/jobs";
import { operationsRoutes } from "./routes/operations";
import { ordersRoutes } from "./routes/orders";
import { pipelineAgentSessionsRoutes } from "./routes/pipelineAgentSessions";
import { pipelineAssetsRoutes } from "./routes/pipeline-assets";
import { pipelinesRoutes } from "./routes/pipelines";
import { pipelineTriggersRoutes } from "./routes/pipelineTriggers";
import { relayRoutes } from "./routes/relay";
import { remoteWorkspacesRoutes } from "./routes/remoteWorkspaces";
import { workspacesRoutes } from "./routes/workspaces";
import { routinesRoutes } from "./routes/routines";
import { skillsRoutes } from "./routes/skills";
import { usageRoutes } from "./routes/usage";
import { getEnv } from "./integrations/env";
import { apiKeysStore, extractApiKeyHeader } from "./lib/apiKeysStore";
import { executionAuthoringRoutes } from "./routes/executionAuthoring";
import { productMetadataRoutes } from "./routes/productMetadataRoutes";

const env = getEnv();

export const app = new Hono();

app.use("*", logger());

if (env.DESKTOP_MODE) {
  app.use(
    "*",
    cors({
      origin: env.ORDINE_DESKTOP_ALLOWED_ORIGINS ?? [
        "http://tauri.localhost",
        "tauri://localhost",
        "http://localhost:9431",
      ],
    }),
  );
  app.use("*", async (c, next) => {
    // Health endpoint doesn't require auth (used for startup probe); HTTP triggers enforce API Key auth directly.
    const internalMcpPath = /^\/api\/internal\/agent-runs\/[0-9a-f-]{36}\/mcp$/iu;
    const isTriggerRoute = c.req.path.startsWith("/api/triggers/");
    if (c.req.path === "/health" || internalMcpPath.test(c.req.path) || isTriggerRoute) {
      return next();
    }
    const token = c.req.header("X-Desktop-Token");
    if (env.DESKTOP_AUTH_TOKEN && token === env.DESKTOP_AUTH_TOKEN) {
      return next();
    }

    // API key management routes are restricted to the local Desktop UI only.
    const isLocalOnlyManagementRoute =
      c.req.path === "/api/api-keys" ||
      c.req.path.startsWith("/api/api-keys/") ||
      c.req.path === "/api/remote-workspaces" ||
      c.req.path.startsWith("/api/remote-workspaces/") ||
      c.req.path === "/api/relay" ||
      c.req.path.startsWith("/api/relay/");
    if (!isLocalOnlyManagementRoute) {
      const apiKey = extractApiKeyHeader(
        c.req.header("X-Ordine-Api-Key"),
        c.req.header("Authorization"),
      );
      if (apiKey && (await apiKeysStore.verifyKey(apiKey))) {
        return next();
      }
    }

    return c.json({ error: "Unauthorized" }, 401);
  });
} else {
  app.use(
    "*",
    cors({
      origin: env.ORDINE_DESKTOP_ALLOWED_ORIGINS ?? "*",
      allowHeaders: [
        "Authorization",
        "Content-Type",
        "Accept",
        "Last-Event-ID",
        "X-Ordine-Api-Key",
        "X-Ordine-Api-Version",
      ],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );
  app.use("*", async (c, next) => {
    const isTriggerRoute = c.req.path.startsWith("/api/triggers/");
    if (
      c.req.path === "/health" ||
      /^\/api\/internal\/agent-runs\/[0-9a-f-]{36}\/mcp$/iu.test(c.req.path) ||
      isTriggerRoute
    )
      return next();
    if (
      env.ORDINE_AGENT_API_TOKEN &&
      c.req.header("Authorization") === `Bearer ${env.ORDINE_AGENT_API_TOKEN}`
    )
      return next();

    const isLocalOnlyManagementRoute =
      c.req.path === "/api/api-keys" ||
      c.req.path.startsWith("/api/api-keys/") ||
      c.req.path === "/api/remote-workspaces" ||
      c.req.path.startsWith("/api/remote-workspaces/") ||
      c.req.path === "/api/relay" ||
      c.req.path.startsWith("/api/relay/");
    if (!isLocalOnlyManagementRoute) {
      const apiKey = extractApiKeyHeader(
        c.req.header("X-Ordine-Api-Key"),
        c.req.header("Authorization"),
      );
      if (apiKey && (await apiKeysStore.verifyKey(apiKey))) {
        return next();
      }
    }

    return c.json({ error: "Unauthorized" }, 401);
  });
}

app.route("/api/agents", agentsRoutes);
app.route("/api/execution", executionAuthoringRoutes);
app.route("/api/agent-runs", agentRunsRoutes);
app.route("/api/agent-runtimes", agentRuntimesRoutes);
app.route("/api", productMetadataRoutes);
app.route("/api/agent-threads", agentThreadsRoutes);
app.route("/api/agent-control", agentControlApiRoutes);
app.route("/api/internal/agent-runs", internalAgentControlMcpRoutes);
app.route("/api/mcp", agentControlMcpRoutes);
app.route("/api/api-keys", apiKeysRoutes);
app.route("/api/connectors", connectorsRoutes);
app.route("/api/conversations", conversationsRoutes);
app.route("/api/distillations", distillationsRoutes);
app.route("/api/filesystem", filesystemRoutes);
app.route("/api/jobs", jobsRoutes);
app.route("/api/operations", operationsRoutes);
app.route("/api/orders", ordersRoutes);
app.route("/api/pipeline-agent-sessions", pipelineAgentSessionsRoutes);
app.route("/api/pipeline-assets", pipelineAssetsRoutes);
app.route("/api/pipelines", pipelinesRoutes);
app.route("/api/triggers", pipelineTriggersRoutes);
app.route("/api/relay", relayRoutes);
app.route("/api/remote-workspaces", remoteWorkspacesRoutes);
app.route("/api/workspaces", workspacesRoutes);
app.route("/api/routines", routinesRoutes);
app.route("/api/skills", skillsRoutes);
app.route("/api/usage", usageRoutes);

app.get("/health", (c) => c.json({ status: "ok" }));
