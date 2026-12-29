import { invoke } from "@tauri-apps/api/core";
import { ResultAsync } from "neverthrow";
import { z } from "zod";

export const DesktopStatusSchema = z.object({
  phase: z.enum(["idle", "starting", "ready", "failed", "stopping", "stopped"]),
  detail: z.string().nullable().optional(),
  mode: z.enum(["docker", "external"]).nullable().optional(),
  instanceId: z.string(),
  workspaceId: z.string(),
  port: z.number().int().positive().nullable(),
  error: z.string().nullable(),
  databaseConfigured: z.boolean(),
});
export const DockerStatusSchema = z.object({
  installed: z.boolean(),
  running: z.boolean(),
  containerExists: z.boolean(),
  containerRunning: z.boolean(),
  containerName: z.string(),
  image: z.string(),
  error: z.string().nullable(),
});
export const DesktopCredentialsSchema = z.object({
  baseUrl: z.string().url(),
  appToken: z.string().min(64),
  instanceId: z.string().uuid(),
  workspaceId: z.string(),
});
export const DesktopConfigurationSchema = z.object({
  mode: z.enum(["docker", "external"]).optional(),
  databaseUrl: z.string().min(1).optional(),
  schema: z.string().optional(),
  initialize: z.boolean(),
  saveConfiguration: z.boolean(),
});
export type DesktopStatus = z.infer<typeof DesktopStatusSchema>;
export type DockerStatus = z.infer<typeof DockerStatusSchema>;
export type DesktopCredentials = z.infer<typeof DesktopCredentialsSchema>;
export type DesktopConfiguration = z.infer<typeof DesktopConfigurationSchema>;

const nativeError = (error: unknown): Error =>
  new Error(typeof error === "string" ? error : "The native Desktop connection is unavailable.");
export const readNativeStatus = () =>
  ResultAsync.fromPromise(invoke("execution_status").then(DesktopStatusSchema.parse), nativeError);
export const readDockerStatus = () =>
  ResultAsync.fromPromise(
    invoke("docker_environment_status").then(DockerStatusSchema.parse),
    nativeError,
  );
export const readNativeCredentials = () =>
  ResultAsync.fromPromise(
    invoke("execution_credentials").then(DesktopCredentialsSchema.parse),
    nativeError,
  );
export const retryNativeServer = (configuration?: DesktopConfiguration) =>
  ResultAsync.fromPromise(
    invoke("execution_retry", { configuration: configuration ?? null }).then(
      DesktopStatusSchema.parse,
    ),
    nativeError,
  );
export const startLocalDockerServer = (saveConfiguration = true) =>
  retryNativeServer({
    mode: "docker",
    initialize: true,
    saveConfiguration,
  });
export const readMcpConfiguration = () =>
  ResultAsync.fromPromise(invoke("execution_mcp_configuration"), nativeError);
