import { createHash, timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { Result, ResultAsync } from "neverthrow";
import { z } from "zod/v4";
import {
  ExecutionPrincipalSchema,
  ExecutionTriggerKindSchema,
  ExecutionTriggerMetadataSchema,
  type ExecutionPrincipal,
  type ExecutionTriggerMetadata,
} from "@repo/schemas";
import { extractApiKeyHeader } from "../lib/apiKeysStore";
import { resolveLocalNodeDisplayName } from "../lib/nodeIdentity";
import { executionError } from "./errors";

export type ExecutionAuthEnv = {
  Variables: { principal: ExecutionPrincipal; credentialAudience: "app" | "agent" };
};
const TokenSchema = z
  .string()
  .min(32)
  .max(4096)
  .regex(/^[A-Za-z0-9._~+/-]+=*$/u);
const TokenReaderSchema = z.custom<
  (signal: AbortSignal) => Promise<string | undefined> | string | undefined
>((value) => typeof value === "function");
export const ExecutionCredentialSchema = ExecutionPrincipalSchema.extend({
  audience: z.enum(["app", "agent"]),
  transport: z.enum(["desktop", "bearer"]),
  token: TokenSchema.optional(),
  readToken: TokenReaderSchema.optional(),
  triggerKind: ExecutionTriggerKindSchema.optional(),
  triggerLabel: z.string().min(1).max(120).optional(),
  isRemote: z.boolean().optional(),
}).superRefine((value, context) => {
  if ((value.token === undefined) === (value.readToken === undefined))
    context.addIssue({ code: "custom", message: "Exactly one credential source is required" });
  if (value.audience === "agent" && value.scopes.includes("execution:approve"))
    context.addIssue({
      code: "custom",
      message: "Agent credentials cannot grant approval authority",
    });
});
export const desktopWebviewOrigin = "tauri://localhost";
export type VerifiedApiKeyIdentity = boolean | { id: string; name: string } | null;

export const ExecutionAuthOptionsSchema = z
  .strictObject({
    mode: z.enum(["desktop", "service"]),
    allowedOrigins: z
      .array(
        z.url().refine((value) => {
          if (value === desktopWebviewOrigin) return true;
          const parsed = Result.fromThrowable(
            () => new URL(value),
            () => undefined,
          )();

          return (
            parsed.isOk() &&
            ["http:", "https:"].includes(parsed.value.protocol) &&
            parsed.value.origin === value
          );
        }),
      )
      .max(64)
      .default([]),
    dependencyTimeoutMs: z.number().int().min(1).max(10_000).default(1500),
    credentials: z.array(ExecutionCredentialSchema).min(1).max(16),
    apiKeyAuth: z
      .strictObject({
        directApiKeyId: z
          .string()
          .regex(/^key_[a-f0-9-]{36}$/u)
          .optional(),
        principal: ExecutionPrincipalSchema,
        audience: z.enum(["app", "agent"]).default("app"),
        verify: z.custom<(key: string) => Promise<VerifiedApiKeyIdentity> | VerifiedApiKeyIdentity>(
          (value) => typeof value === "function",
        ),
      })
      .optional(),
  })
  .refine(
    ({ mode, allowedOrigins }) =>
      mode === "desktop" || !allowedOrigins.includes(desktopWebviewOrigin),
  );
export type ExecutionAuthOptions = z.input<typeof ExecutionAuthOptionsSchema>;
const digest = (token: string) => createHash("sha256").update(token, "utf8").digest();
const duplicates = (digests: Buffer[]) => {
  const state = { repeated: false };
  for (const [left, leftDigest] of digests.entries()) {
    for (const rightDigest of digests.slice(left + 1)) {
      state.repeated = timingSafeEqual(leftDigest, rightDigest) || state.repeated;
    }
  }

  return state.repeated;
};
const readCredential = async (readToken: z.infer<typeof TokenReaderSchema>, timeoutMs: number) => {
  const controller = new AbortController();
  const timer: { current?: ReturnType<typeof setTimeout> } = {};
  const pending = Promise.resolve().then(() => readToken(controller.signal));
  const timeout = new Promise<never>((_resolve, reject) => {
    timer.current = setTimeout(() => {
      controller.abort();
      reject(new Error("Credential read deadline exceeded"));
    }, timeoutMs);
  });
  const result = await ResultAsync.fromPromise(Promise.race([pending, timeout]), () => undefined);
  clearTimeout(timer.current);

  return result;
};

const decodeHeaderText = (raw: string | undefined): string | undefined => {
  if (!raw?.trim()) return undefined;
  const decoded = Result.fromThrowable(
    () => decodeURIComponent(raw.trim()),
    () => raw.trim(),
  )();

  return decoded.isOk() ? decoded.value.slice(0, 120) : raw.trim().slice(0, 120);
};

const parseTrustedInternalTrigger = (
  headers: {
    kind?: string;
    label?: string;
    actor?: string;
    remote?: string;
  },
  viaRelay: boolean,
): ExecutionTriggerMetadata | undefined => {
  const kindParsed = ExecutionTriggerKindSchema.safeParse(headers.kind?.trim());
  if (!kindParsed.success) return undefined;
  const label = decodeHeaderText(headers.label) ?? kindParsed.data;
  const actorId = decodeHeaderText(headers.actor);
  const remote = headers.remote === "1" || headers.remote === "true" || viaRelay;
  const parsed = ExecutionTriggerMetadataSchema.safeParse({
    kind: kindParsed.data,
    label,
    ...(actorId ? { actorId } : {}),
    remote,
    viaRelay,
  });

  return parsed.success ? parsed.data : undefined;
};

/** Credential slots are supplied by the composition root, never by request bodies or Origin. */
export const createExecutionAuthMiddleware = (
  options: ExecutionAuthOptions,
): MiddlewareHandler<ExecutionAuthEnv> => {
  const configuration = ExecutionAuthOptionsSchema.safeParse(options);
  if (
    !configuration.success ||
    duplicates(
      configuration.data.credentials.flatMap((slot) => (slot.token ? [digest(slot.token)] : [])),
    )
  )
    throw new Error("Execution authentication configuration is invalid.");
  const config = configuration.data;

  return async (context, next) => {
    context.header("Cache-Control", "no-store");
    const origin = context.req.header("Origin");
    if (origin !== undefined && !config.allowedOrigins.includes(origin))
      return context.json(
        {
          error: executionError(
            "EXECUTION_ORIGIN_DENIED",
            "Request origin is not trusted.",
            "authentication",
          ),
        },
        403,
      );
    const credentials = await Promise.all(
      config.credentials.map((slot) =>
        readCredential(slot.readToken ?? (() => slot.token), config.dependencyTimeoutMs),
      ),
    );
    if (credentials.some((credential) => credential.isErr()))
      return context.json(
        {
          error: executionError(
            "EXECUTION_AUTH_UNAVAILABLE",
            "Execution authentication is temporarily unavailable.",
            "authentication",
            true,
          ),
        },
        503,
      );
    const tokens = credentials.map((credential) =>
      TokenSchema.safeParse(credential.isOk() ? credential.value : undefined),
    );
    if (tokens.some((token) => !token.success))
      return context.json(
        {
          error: executionError(
            "EXECUTION_AUTH_NOT_CONFIGURED",
            "Execution authentication is not configured correctly.",
            "authentication",
          ),
        },
        503,
      );
    const expectedDigests = tokens.map((token) => digest(token.success ? token.data : ""));
    if (duplicates(expectedDigests))
      return context.json(
        {
          error: executionError(
            "EXECUTION_AUTH_CONFIG_INVALID",
            "Execution authentication configuration is invalid.",
            "authentication",
          ),
        },
        503,
      );
    const bearer = context.req.header("Authorization");
    const submitted = {
      desktop: TokenSchema.safeParse(context.req.header("X-Desktop-Token")),
      bearer: TokenSchema.safeParse(bearer?.startsWith("Bearer ") ? bearer.slice(7) : undefined),
    };
    const actualDigests = {
      desktop: digest(submitted.desktop.success ? submitted.desktop.data : ""),
      bearer: digest(submitted.bearer.success ? submitted.bearer.data : ""),
    };
    const matches = config.credentials.filter((slot, index) => {
      const equal = timingSafeEqual(expectedDigests[index]!, actualDigests[slot.transport]);

      return equal && submitted[slot.transport].success;
    });
    const viaRelay = context.req.header("X-Ordine-Relay-Forwarded") === "1";

    if (matches.length === 1) {
      const selected = matches[0]!;
      const trustedInternalTrigger =
        !selected.isRemote && !viaRelay
          ? parseTrustedInternalTrigger(
              {
                kind: context.req.header("X-Ordine-Trigger-Kind"),
                label: context.req.header("X-Ordine-Trigger-Label"),
                actor: context.req.header("X-Ordine-Trigger-Actor"),
                remote: context.req.header("X-Ordine-Trigger-Remote"),
              },
              context.req.header("X-Ordine-Trigger-Via-Relay") === "1",
            )
          : undefined;
      const localNodeName = resolveLocalNodeDisplayName();
      const defaultTrigger: ExecutionTriggerMetadata = selected.triggerKind
        ? {
            kind: selected.triggerKind,
            label: selected.triggerLabel ?? selected.subjectId,
            ...(selected.isRemote ? { actorId: selected.subjectId } : {}),
            remote: Boolean(selected.isRemote) || viaRelay,
            viaRelay,
          }
        : selected.audience === "app"
          ? {
              kind: "desktop",
              label: localNodeName,
              remote: viaRelay,
              viaRelay,
            }
          : {
              kind: "agent",
              label: localNodeName,
              remote: viaRelay,
              viaRelay,
            };
      const isWorkspaceOwner =
        selected.audience === "app" && selected.scopes.includes("execution:approve");
      context.set(
        "principal",
        ExecutionPrincipalSchema.parse({
          subjectId: selected.subjectId,
          workspaceId: selected.workspaceId,
          scopes: selected.scopes,
          ...(isWorkspaceOwner ? { includeWorkspaceSubjects: true } : {}),
          triggeredBy: trustedInternalTrigger ?? defaultTrigger,
        }),
      );
      context.set("credentialAudience", selected.audience);
      await next();

      return;
    }

    if (matches.length === 0 && config.apiKeyAuth) {
      const apiKey = extractApiKeyHeader(
        context.req.header("X-Ordine-Api-Key"),
        context.req.header("Authorization"),
      );
      if (apiKey) {
        const verified = await ResultAsync.fromPromise(
          Promise.resolve().then(() => config.apiKeyAuth!.verify(apiKey)),
          () => false as VerifiedApiKeyIdentity,
        );
        if (verified.isOk() && verified.value) {
          const identity =
            typeof verified.value === "object" && verified.value !== null ? verified.value : null;
          const isWorkspaceOwner =
            config.apiKeyAuth.audience === "app" &&
            config.apiKeyAuth.principal.scopes.includes("execution:approve");
          const callerClient = context.req.header("X-Ordine-Caller-Client")?.trim();
          const callerHost = decodeHeaderText(context.req.header("X-Ordine-Caller-Host"));
          const isRemoteDesktopCaller = callerClient === "ordine-desktop" && Boolean(callerHost);
          const directRunAllowed =
            isWorkspaceOwner &&
            Boolean(identity?.id && identity.id === config.apiKeyAuth.directApiKeyId);
          context.set(
            "principal",
            ExecutionPrincipalSchema.parse({
              ...config.apiKeyAuth.principal,
              // Only an explicitly configured and verified key ID can run unattended.
              directPipelineRun: directRunAllowed ? true : undefined,
              ...(isWorkspaceOwner ? { includeWorkspaceSubjects: true } : {}),
              triggeredBy: isRemoteDesktopCaller
                ? {
                    kind: "desktop",
                    label: callerHost!,
                    ...(identity?.id ? { actorId: identity.id } : {}),
                    remote: true,
                    viaRelay,
                  }
                : {
                    kind: "api_key",
                    label: identity?.name?.trim() || "API 密钥",
                    ...(identity?.id ? { actorId: identity.id } : {}),
                    remote: true,
                    viaRelay,
                  },
            }),
          );
          context.set("credentialAudience", config.apiKeyAuth.audience);
          await next();

          return;
        }
      }
    }

    return context.json(
      {
        error: executionError(
          "EXECUTION_UNAUTHORIZED",
          "Unauthorized or ambiguous execution credentials.",
          "authentication",
        ),
      },
      401,
    );
  };
};
