import { z } from "zod/v4";

export const DEFAULT_RELAY_SERVER_URL = "https://relay.ordine.ai";

export const normalizeRelayServerUrl = (raw: string): string | null => {
  const trimmed = raw.trim().replace(/\/+$/u, "");
  if (!trimmed) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//iu.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!URL.canParse(candidate)) return null;
  const parsed = new URL(candidate);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.search || parsed.hash) return null;
  const cleanPath = parsed.pathname.replace(/\/+$/u, "");
  if (cleanPath.includes("..") || cleanPath.includes("\\")) return null;

  return `${parsed.origin}${cleanPath}`;
};

export const RelayServerUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .transform((value, ctx) => {
    const normalized = normalizeRelayServerUrl(value);
    if (!normalized) {
      ctx.addIssue({
        code: "custom",
        message: "请输入有效的 Relay 服务地址（例如 https://relay.ordine.ai）。",
      });

      return z.NEVER;
    }

    return normalized;
  });

export const RelayNodeIdSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9_-]{0,63}$/iu, "节点 ID 仅支持字母、数字、连字符和下划线（1-64 位）。");

export const RelayConnectionStateSchema = z.enum([
  "disabled",
  "connecting",
  "connected",
  "reconnecting",
  "error",
]);
export type RelayConnectionState = z.infer<typeof RelayConnectionStateSchema>;

export const RelayConfigSummarySchema = z.object({
  enabled: z.boolean(),
  relayUrl: z.string(),
  nodeId: z.string(),
  hasSecret: z.boolean(),
  secretPrefix: z.string().nullable(),
  secretLastFour: z.string().nullable(),
  updatedAt: z.string().nullable(),
});
export type RelayConfigSummary = z.infer<typeof RelayConfigSummarySchema>;

export const RelayRuntimeStatusSchema = z.object({
  state: RelayConnectionStateSchema,
  publicNodeUrl: z.string().nullable(),
  connectedAt: z.string().nullable(),
  lastHeartbeatAt: z.string().nullable(),
  reconnectAttempts: z.number().int().nonnegative(),
  activeRequests: z.number().int().nonnegative(),
  totalForwardedRequests: z.number().int().nonnegative(),
  lastError: z.string().nullable(),
});
export type RelayRuntimeStatus = z.infer<typeof RelayRuntimeStatusSchema>;

export const RelayStatusResponseSchema = z.object({
  config: RelayConfigSummarySchema,
  status: RelayRuntimeStatusSchema,
});
export type RelayStatusResponse = z.infer<typeof RelayStatusResponseSchema>;

export const UpdateRelayConfigInputSchema = z.object({
  enabled: z.boolean().optional(),
  relayUrl: RelayServerUrlSchema.optional(),
  nodeId: RelayNodeIdSchema.optional(),
  nodeSecret: z.string().trim().min(8).max(512).optional(),
  clearSecret: z.boolean().optional(),
});
export type UpdateRelayConfigInput = z.infer<typeof UpdateRelayConfigInputSchema>;

export const ProbeRelayRequestSchema = z.object({
  relayUrl: RelayServerUrlSchema,
  nodeId: RelayNodeIdSchema.optional(),
});
export type ProbeRelayRequest = z.infer<typeof ProbeRelayRequestSchema>;

export const ProbeRelayResponseSchema = z.object({
  ok: z.boolean(),
  relayUrl: z.string(),
  onlineNodes: z.array(z.string()),
  nodeOnline: z.boolean(),
});
export type ProbeRelayResponse = z.infer<typeof ProbeRelayResponseSchema>;
