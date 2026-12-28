import { router } from "./init";
import { agentsRouter } from "./routers/agents";
import { agentRuntimesRouter } from "./routers/agentRuntimes";
import { connectorsRouter } from "./routers/connectors";
import { capabilityCatalogRouter } from "./routers/capabilityCatalog";
import { conversationsRouter } from "./routers/conversations";
import { distillationsRouter } from "./routers/distillations";
import { filesystemRouter } from "./routers/filesystem";
import { githubProjectsRouter } from "./routers/githubProjects";
import { jobsRouter } from "./routers/jobs";
import { pipelineAssetsRouter } from "./routers/pipelineAssets";
import { operationsRouter } from "./routers/operations";
import { pipelinesRouter } from "./routers/pipelines";
import { workspacesRouter } from "./routers/workspaces";
import { refinementsRouter } from "./routers/refinements";
import { routinesRouter } from "./routers/routines";
import { settingsRouter } from "./routers/settings";
import { skillsRouter } from "./routers/skills";
import { operationOutputItemTemplatesRouter } from "./routers/operationOutputItemTemplates";
import { usageRouter } from "./routers/usage";

export const appRouter = router({
  agents: agentsRouter,
  agentRuntimes: agentRuntimesRouter,
  capabilityCatalog: capabilityCatalogRouter,
  connectors: connectorsRouter,
  conversations: conversationsRouter,
  filesystem: filesystemRouter,
  jobs: jobsRouter,
  operations: operationsRouter,
  pipelineAssets: pipelineAssetsRouter,
  pipelines: pipelinesRouter,
  workspaces: workspacesRouter,
  settings: settingsRouter,
  githubProjects: githubProjectsRouter,
  skills: skillsRouter,
  refinements: refinementsRouter,
  routines: routinesRouter,
  distillations: distillationsRouter,
  operationOutputItemTemplates: operationOutputItemTemplatesRouter,
  usage: usageRouter,
});

export type AppRouter = typeof appRouter;
