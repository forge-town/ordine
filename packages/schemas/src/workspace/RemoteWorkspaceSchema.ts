import { z } from "zod/v4";
import { WorkspaceIdSchema } from "./WorkspaceSchema";

export const normalizeRemoteOrdineUrl = (raw: string): string | null => {
  const trimmed = raw.trim().replace(/\/+$/u, "");
  if (!trimmed) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//iu.test(trimmed) ? trimmed : `http://${trimmed}`;
  if (!URL.canParse(candidate)) return null;
  const parsed = new URL(candidate);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.search || parsed.hash) return null;
  const cleanPath = parsed.pathname.replace(/\/+$/u, "");
  if (cleanPath.includes("..") || cleanPath.includes("\\")) return null;

  return `${parsed.origin}${cleanPath}`;
};

export const RemoteWorkspaceUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .transform((value, ctx) => {
    const normalized = normalizeRemoteOrdineUrl(value);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message:
          "请输入有效的远程 Ordine 地址（例如 https://host.ts.net 或 http://100.x.x.x:19433）。",
      });

      return z.NEVER;
    }

    return normalized;
  });

export const RemoteWorkspaceBindingSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  remoteUrl: z.string().min(1),
  apiKeyPrefix: z.string().min(1),
  apiKeyLastFour: z.string().min(1),
  remoteWorkspaceId: WorkspaceIdSchema,
  remoteWorkspaceName: z.string().default(""),
  remoteInstanceId: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type RemoteWorkspaceBinding = z.infer<typeof RemoteWorkspaceBindingSchema>;

export const RemoteWorkspaceBindingListResponseSchema = z.object({
  bindings: z.array(RemoteWorkspaceBindingSchema),
});
export type RemoteWorkspaceBindingListResponse = z.infer<
  typeof RemoteWorkspaceBindingListResponseSchema
>;

export const CreateRemoteWorkspaceBindingSchema = z.object({
  name: z.string().trim().min(1).max(120),
  remoteUrl: RemoteWorkspaceUrlSchema,
  apiKey: z.string().trim().min(1).max(512),
  remoteWorkspaceId: WorkspaceIdSchema.default("default"),
  remoteWorkspaceName: z.string().trim().max(120).optional().default(""),
  remoteInstanceId: z.string().trim().max(128).nullable().optional().default(null),
});
export type CreateRemoteWorkspaceBindingInput = z.infer<typeof CreateRemoteWorkspaceBindingSchema>;

export const UpdateRemoteWorkspaceBindingSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    remoteUrl: RemoteWorkspaceUrlSchema.optional(),
    apiKey: z.string().trim().min(1).max(512).optional(),
    remoteWorkspaceId: WorkspaceIdSchema.optional(),
    remoteWorkspaceName: z.string().trim().max(120).optional(),
    remoteInstanceId: z.string().trim().max(128).nullable().optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.remoteUrl !== undefined ||
      value.apiKey !== undefined ||
      value.remoteWorkspaceId !== undefined ||
      value.remoteWorkspaceName !== undefined ||
      value.remoteInstanceId !== undefined,
    { message: "至少需要提供一个更新字段。" },
  );
export type UpdateRemoteWorkspaceBindingInput = z.infer<typeof UpdateRemoteWorkspaceBindingSchema>;

export const ProbeRemoteWorkspaceRequestSchema = z.object({
  remoteUrl: RemoteWorkspaceUrlSchema,
  apiKey: z.string().trim().min(1).max(512),
});
export type ProbeRemoteWorkspaceRequest = z.infer<typeof ProbeRemoteWorkspaceRequestSchema>;

export const RemoteWorkspaceCandidateSchema = z.object({
  id: WorkspaceIdSchema,
  name: z.string().min(1),
  description: z.string().default(""),
});
export type RemoteWorkspaceCandidate = z.infer<typeof RemoteWorkspaceCandidateSchema>;

export const ProbeRemoteWorkspaceResponseSchema = z.object({
  ok: z.literal(true),
  remoteUrl: z.string().min(1),
  instanceId: z.string().nullable(),
  localAgentRuntimeIds: z.array(z.string()),
  workspaces: z.array(RemoteWorkspaceCandidateSchema),
});
export type ProbeRemoteWorkspaceResponse = z.infer<typeof ProbeRemoteWorkspaceResponseSchema>;
