import { z } from "zod/v4";
import { RuntimeModelSchema } from "./RuntimeModelSchema";
import { RuntimeModelSourceSchema } from "./AgentRuntimeCatalogSchema";

export const RuntimeSandboxModeSchema = z.enum([
  "workspace-write",
  "danger-full-access",
  "read-only",
]);
export type RuntimeSandboxMode = z.infer<typeof RuntimeSandboxModeSchema>;

export const LocalExecutionCapabilitiesSchema = z.strictObject({
  sandboxMode: RuntimeSandboxModeSchema.default("workspace-write"),
  allowShellTools: z.boolean().default(true),
  allowSkillDiscovery: z.boolean().default(true),
  allowWebSearch: z.boolean().default(true),
  allowBrowserTools: z.boolean().default(false),
  allowMcpAndPlugins: z.boolean().default(true),
});
export type LocalExecutionCapabilities = z.infer<typeof LocalExecutionCapabilitiesSchema>;

export const DEFAULT_LOCAL_EXECUTION_CAPABILITIES: LocalExecutionCapabilities = Object.freeze({
  sandboxMode: "workspace-write",
  allowShellTools: true,
  allowSkillDiscovery: true,
  allowWebSearch: true,
  allowBrowserTools: false,
  allowMcpAndPlugins: true,
});

export const LocalConnectionSchema = z.object({
  mode: z.literal("local"),
  binaryName: z.string().min(1).optional(),
  path: z.string().min(1).optional(),
  version: z.string().min(1).optional(),
  detectedAt: z.iso.datetime().optional(),
  models: z.array(RuntimeModelSchema).optional(),
  modelsSource: RuntimeModelSourceSchema.optional(),
  capabilities: LocalExecutionCapabilitiesSchema.optional(),
  env: z.record(z.string().min(1), z.string()).optional(),
});
export type LocalConnection = z.infer<typeof LocalConnectionSchema>;
