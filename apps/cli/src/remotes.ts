import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { Command } from "commander";
import { err, ok, Result } from "neverthrow";
import { z } from "zod/v4";
import { createApiClient } from "./api";
import { isSafeApiUrl } from "./integrations/env/envSchema";

const RemoteNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(
    /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/u,
    "Remote name must start with alphanumeric and contain only [a-zA-Z0-9._-]",
  );

const RemoteApiKeySchema = z
  .string()
  .trim()
  .min(32, "API key must be at least 32 characters")
  .max(4096)
  .regex(/^[A-Za-z0-9._~+/-]+=*$/u, "API key contains invalid characters");

export const RemoteProfileSchema = z.object({
  name: RemoteNameSchema,
  url: z
    .string()
    .trim()
    .refine(isSafeApiUrl, "Remote URL must be HTTPS or loopback HTTP without credentials/query"),
  apiKey: RemoteApiKeySchema,
  workspaceId: z.string().trim().min(1).default("default"),
  webUrl: z
    .string()
    .trim()
    .refine(isSafeApiUrl, "Web URL must be HTTPS or loopback HTTP without credentials/query")
    .optional(),
  updatedAt: z.iso.datetime(),
});
export type RemoteProfile = z.infer<typeof RemoteProfileSchema>;

export const RemoteStoreSchema = z.object({
  version: z.literal(1),
  activeRemote: z.string().nullable(),
  remotes: z.array(RemoteProfileSchema),
});
export type RemoteStore = z.infer<typeof RemoteStoreSchema>;

export const maskApiKey = (apiKey: string): string => {
  if (apiKey.length <= 8) return "****";

  return `${apiKey.slice(0, 4)}****${apiKey.slice(-4)}`;
};

export const resolveRemotesFilePath = (environment: NodeJS.ProcessEnv = process.env): string =>
  environment.ORDINE_REMOTES_FILE?.trim() || join(homedir(), ".ordine", "cli-remotes.json");

const emptyRemoteStore = (): RemoteStore => ({
  version: 1,
  activeRemote: null,
  remotes: [],
});

export const loadRemoteStore = (
  environment: NodeJS.ProcessEnv = process.env,
): Result<RemoteStore, Error> => {
  const filePath = resolveRemotesFilePath(environment);
  if (!existsSync(filePath)) return ok(emptyRemoteStore());
  const readResult = Result.fromThrowable(
    () => readFileSync(filePath, "utf8"),
    (cause) => (cause instanceof Error ? cause : new Error("Failed to read remotes file")),
  )();
  if (readResult.isErr()) return err(readResult.error);
  const parsedJson = Result.fromThrowable(
    () => JSON.parse(readResult.value) as unknown,
    () => new Error(`Invalid JSON in remotes file: ${filePath}`),
  )();
  if (parsedJson.isErr()) return err(parsedJson.error);
  const validated = RemoteStoreSchema.safeParse(parsedJson.value);
  if (!validated.success) {
    return err(new Error(`Invalid remotes store format in ${filePath}`));
  }

  return ok(validated.data);
};

export const saveRemoteStore = (
  store: RemoteStore,
  environment: NodeJS.ProcessEnv = process.env,
): Result<string, Error> => {
  const filePath = resolveRemotesFilePath(environment);
  const validated = RemoteStoreSchema.safeParse(store);
  if (!validated.success) {
    return err(new Error("Refusing to write invalid remotes store"));
  }

  return Result.fromThrowable(
    () => {
      const parent = dirname(filePath);
      mkdirSync(parent, { recursive: true, mode: 0o700 });
      writeFileSync(filePath, `${JSON.stringify(validated.data, null, 2)}\n`, {
        encoding: "utf8",
        mode: 0o600,
      });
      chmodSync(filePath, 0o600);

      return filePath;
    },
    (cause) => (cause instanceof Error ? cause : new Error("Failed to save remotes file")),
  )();
};

export const summarizeRemote = (profile: RemoteProfile, activeRemote: string | null) => ({
  name: profile.name,
  url: profile.url,
  workspaceId: profile.workspaceId,
  ...(profile.webUrl ? { webUrl: profile.webUrl } : {}),
  apiKey: maskApiKey(profile.apiKey),
  active: profile.name === activeRemote,
  updatedAt: profile.updatedAt,
});

export const resolveSelectedRemote = (
  options: { remote?: string; allowActiveDefault?: boolean } = {},
  environment: NodeJS.ProcessEnv = process.env,
): Result<RemoteProfile | null, Error> => {
  const requestedName = options.remote?.trim() || environment.ORDINE_REMOTE?.trim() || null;
  const loaded = loadRemoteStore(environment);
  if (loaded.isErr()) return err(loaded.error);
  const store = loaded.value;

  if (requestedName) {
    const matched = store.remotes.find((entry) => entry.name === requestedName);
    if (!matched) {
      return err(
        new Error(
          `Unknown Ordine remote "${requestedName}". Run "ordine remote list" to see configured remotes.`,
        ),
      );
    }

    return ok(matched);
  }

  if (options.allowActiveDefault && store.activeRemote) {
    const active = store.remotes.find((entry) => entry.name === store.activeRemote) ?? null;

    return ok(active);
  }

  return ok(null);
};

const hasExplicitAuthEnv = (environment: NodeJS.ProcessEnv): boolean =>
  Boolean(
    environment.ORDINE_AGENT_API_TOKEN ||
    environment.ORDINE_AGENT_API_TOKEN_FILE ||
    environment.ORDINE_API_KEY ||
    environment.ORDINE_API_KEY_FILE ||
    environment.ORDINE_DESKTOP_AUTH_TOKEN ||
    environment.ORDINE_DESKTOP_AUTH_TOKEN_FILE,
  );

export const applyCliTargetEnvironment = (
  options: { remote?: string; apiUrl?: string; webUrl?: string },
  environment: NodeJS.ProcessEnv = process.env,
): Result<{ remote: RemoteProfile | null }, Error> => {
  const explicitRemote = Boolean(options.remote?.trim() || environment.ORDINE_REMOTE?.trim());
  const selected = resolveSelectedRemote(
    {
      remote: options.remote,
      allowActiveDefault: !hasExplicitAuthEnv(environment),
    },
    environment,
  );
  if (selected.isErr()) return err(selected.error);
  const profile = selected.value;

  if (profile && (explicitRemote || !hasExplicitAuthEnv(environment))) {
    environment.ORDINE_API_URL = options.apiUrl?.trim() || profile.url;
    environment.ORDINE_AUTH_MODE = "bearer";
    environment.ORDINE_API_KEY = profile.apiKey;
    delete environment.ORDINE_API_KEY_FILE;
    delete environment.ORDINE_AGENT_API_TOKEN;
    delete environment.ORDINE_AGENT_API_TOKEN_FILE;
    if (options.webUrl?.trim()) {
      environment.ORDINE_WEB_URL = options.webUrl.trim();
    } else if (profile.webUrl && !environment.ORDINE_WEB_URL) {
      environment.ORDINE_WEB_URL = profile.webUrl;
    }

    return ok({ remote: profile });
  }

  if (options.apiUrl?.trim()) {
    environment.ORDINE_API_URL = options.apiUrl.trim();
  }
  if (options.webUrl?.trim()) {
    environment.ORDINE_WEB_URL = options.webUrl.trim();
  }

  return ok({ remote: profile });
};

const readApiKeyOption = (
  options: { apiKey?: string; apiKeyFile?: string; apiKeyEnv?: string },
  environment: NodeJS.ProcessEnv = process.env,
): Result<string, Error> => {
  const sources = [
    options.apiKey ? "flag" : null,
    options.apiKeyFile ? "file" : null,
    options.apiKeyEnv ? "env" : null,
  ].filter(Boolean);
  if (sources.length > 1) {
    return err(new Error("Specify only one of --api-key, --api-key-file, or --api-key-env."));
  }
  if (options.apiKey) return ok(options.apiKey.trim());
  if (options.apiKeyFile) {
    const read = Result.fromThrowable(
      () => readFileSync(options.apiKeyFile!, "utf8").replace(/\r?\n$/u, ""),
      () => new Error(`Cannot read API key file: ${options.apiKeyFile}`),
    )();

    return read;
  }
  if (options.apiKeyEnv) {
    const value = environment[options.apiKeyEnv]?.trim();
    if (!value) {
      return err(new Error(`Environment variable ${options.apiKeyEnv} is empty or unset.`));
    }

    return ok(value);
  }
  const fallback = environment.ORDINE_API_KEY?.trim();
  if (fallback) return ok(fallback);

  return err(
    new Error(
      "Provide an API key via --api-key, --api-key-file, --api-key-env, or ORDINE_API_KEY.",
    ),
  );
};

export const registerRemoteCommands = (
  program: Command,
  getOutputOptions: () => { json?: boolean },
): void => {
  const remoteCmd = program
    .command("remote")
    .description("Manage remote Ordine server profiles (e.g. Relay nodes like Mac mini)");

  remoteCmd
    .command("add <name>")
    .description("Add or update a remote Ordine server profile")
    .requiredOption(
      "--url <url>",
      "Remote API base URL (e.g. https://relay.ordine.ai/nodes/my-mac)",
    )
    .option("--api-key <key>", "Remote Ordine API key (stored with 0600 permissions)")
    .option("--api-key-file <path>", "Read API key from a local file")
    .option("--api-key-env <var>", "Read API key from an environment variable")
    .option("--workspace <id>", "Default workspace ID on the remote node", "default")
    .option("--web-url <url>", "Web client base URL for preview links (e.g. https://app.ordine.ai)")
    .option("--use", "Set this remote as the active default")
    .action(
      (
        name: string,
        opts: {
          url: string;
          apiKey?: string;
          apiKeyFile?: string;
          apiKeyEnv?: string;
          workspace: string;
          webUrl?: string;
          use?: boolean;
        },
      ) => {
        const keyResult = readApiKeyOption(opts);
        if (keyResult.isErr()) throw keyResult.error;
        const parsedProfile = RemoteProfileSchema.safeParse({
          name,
          url: opts.url.replace(/\/+$/u, ""),
          apiKey: keyResult.value,
          workspaceId: opts.workspace,
          ...(opts.webUrl ? { webUrl: opts.webUrl.replace(/\/+$/u, "") } : {}),
          updatedAt: new Date().toISOString(),
        });
        if (!parsedProfile.success) {
          throw new Error(parsedProfile.error.issues.map((issue) => issue.message).join("; "));
        }
        const loaded = loadRemoteStore();
        if (loaded.isErr()) throw loaded.error;
        const current = loaded.value;
        const nextRemotes = [
          ...current.remotes.filter((entry) => entry.name !== parsedProfile.data.name),
          parsedProfile.data,
        ];
        const nextActive =
          opts.use || current.activeRemote === null
            ? parsedProfile.data.name
            : current.activeRemote;
        const saved = saveRemoteStore({
          version: 1,
          activeRemote: nextActive,
          remotes: nextRemotes,
        });
        if (saved.isErr()) throw saved.error;

        const summary = summarizeRemote(parsedProfile.data, nextActive);
        if (getOutputOptions().json) {
          console.log(JSON.stringify({ ok: true, remote: summary, file: saved.value }, null, 2));
        } else {
          console.log(
            `Saved remote "${summary.name}" -> ${summary.url} (key: ${summary.apiKey}${summary.active ? ", active" : ""})`,
          );
        }
      },
    );

  remoteCmd
    .command("list")
    .alias("ls")
    .description("List configured remote Ordine servers")
    .action(() => {
      const loaded = loadRemoteStore();
      if (loaded.isErr()) throw loaded.error;
      const items = loaded.value.remotes.map((entry) =>
        summarizeRemote(entry, loaded.value.activeRemote),
      );
      if (getOutputOptions().json) {
        console.log(
          JSON.stringify({ activeRemote: loaded.value.activeRemote, remotes: items }, null, 2),
        );

        return;
      }
      if (items.length === 0) {
        console.log(
          "No remote Ordine servers configured. Add one with: ordine remote add <name> --url <url> --api-key <key>",
        );

        return;
      }
      for (const item of items) {
        const marker = item.active ? "*" : " ";
        console.log(
          `${marker} ${item.name}  ${item.url}  workspace=${item.workspaceId}  key=${item.apiKey}`,
        );
      }
    });

  remoteCmd
    .command("use <name>")
    .description("Switch the active default remote Ordine server")
    .action((name: string) => {
      const loaded = loadRemoteStore();
      if (loaded.isErr()) throw loaded.error;
      const found = loaded.value.remotes.find((entry) => entry.name === name);
      if (!found) {
        throw new Error(`Unknown remote "${name}".`);
      }
      const saved = saveRemoteStore({
        ...loaded.value,
        activeRemote: found.name,
      });
      if (saved.isErr()) throw saved.error;
      const summary = summarizeRemote(found, found.name);
      if (getOutputOptions().json) {
        console.log(
          JSON.stringify({ ok: true, activeRemote: found.name, remote: summary }, null, 2),
        );
      } else {
        console.log(`Active remote set to "${found.name}" (${found.url})`);
      }
    });

  remoteCmd
    .command("remove <name>")
    .alias("rm")
    .description("Remove a saved remote Ordine server profile")
    .action((name: string) => {
      const loaded = loadRemoteStore();
      if (loaded.isErr()) throw loaded.error;
      const remaining = loaded.value.remotes.filter((entry) => entry.name !== name);
      if (remaining.length === loaded.value.remotes.length) {
        throw new Error(`Unknown remote "${name}".`);
      }
      const nextActive =
        loaded.value.activeRemote === name
          ? (remaining[0]?.name ?? null)
          : loaded.value.activeRemote;
      const saved = saveRemoteStore({
        version: 1,
        activeRemote: nextActive,
        remotes: remaining,
      });
      if (saved.isErr()) throw saved.error;
      if (getOutputOptions().json) {
        console.log(JSON.stringify({ ok: true, removed: name, activeRemote: nextActive }, null, 2));
      } else {
        console.log(`Removed remote "${name}".`);
      }
    });

  remoteCmd
    .command("check [name]")
    .description("Verify connectivity and API key authentication against a remote server")
    .action(async (name?: string) => {
      const selected = resolveSelectedRemote({ remote: name, allowActiveDefault: true });
      if (selected.isErr()) throw selected.error;
      const targetEnv: NodeJS.ProcessEnv = selected.value
        ? {
            ...process.env,
            ORDINE_API_URL: selected.value.url,
            ORDINE_AUTH_MODE: "bearer",
            ORDINE_API_KEY: selected.value.apiKey,
          }
        : { ...process.env };
      if (selected.value) {
        delete targetEnv.ORDINE_AGENT_API_TOKEN;
        delete targetEnv.ORDINE_AGENT_API_TOKEN_FILE;
        delete targetEnv.ORDINE_API_KEY_FILE;
      }
      const client = createApiClient({ environment: () => targetEnv });
      const [health, workspaces] = await Promise.all([
        client.get<Record<string, unknown>>("/health"),
        client.get<Array<{ id: string; name?: string }>>("/api/workspaces"),
      ]);
      const okResult = health.ok && workspaces.ok;
      const payload = {
        ok: okResult,
        remote: selected.value?.name ?? null,
        url: targetEnv.ORDINE_API_URL ?? "http://localhost:19433",
        health: health.ok ? health.data : { error: health.message, status: health.status },
        workspaces: workspaces.ok
          ? workspaces.data.map((workspace) => ({
              id: workspace.id,
              name: workspace.name ?? workspace.id,
            }))
          : { error: workspaces.message, status: workspaces.status },
      };
      if (getOutputOptions().json) {
        console.log(JSON.stringify(payload, null, 2));
      } else if (okResult) {
        console.log(
          `Connected to ${payload.url} (${workspaces.data.length} workspace(s): ${workspaces.data.map((w) => w.id).join(", ")})`,
        );
      } else {
        console.error(`Connection check failed for ${payload.url}`);
      }
      if (!health.ok) {
        throw new Error(`Health check failed (${health.code}): ${health.message}`);
      }
      if (!workspaces.ok) {
        throw new Error(`Auth check failed (${workspaces.code}): ${workspaces.message}`);
      }
    });
};
