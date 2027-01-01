import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { Result, ResultAsync } from "neverthrow";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const host = process.env.TAURI_DEV_HOST;

const REMOTE_PROXY_PREFIX = "/__ordine_remote_proxy";
const LOCAL_PROXY_PREFIX = "/__ordine_local_proxy";
const DEV_REMOTES_PATH = "/__ordine_dev_remotes";

interface DevLocalSessionRecord {
  baseUrl?: string;
  appToken?: string;
  instanceId?: string;
  workspaceId?: string;
}

const isLoopbackUrl = (value: string): boolean => {
  const parsed = Result.fromThrowable(
    () => new URL(value),
    () => undefined,
  )();
  if (parsed.isErr()) return false;
  const url = parsed.value;
  const loopback =
    url.hostname === "localhost" ||
    url.hostname === "[::1]" ||
    /^127(?:\.\d{1,3}){3}$/u.test(url.hostname);

  return url.protocol === "http:" && loopback && !url.username && !url.password;
};

const readDevLocalSessionFile = (): DevLocalSessionRecord | null => {
  const filePath =
    process.env.ORDINE_DEV_LOCAL_SESSION_FILE?.trim() ||
    path.join(homedir(), ".ordine", "dev-local-session.json");
  if (!existsSync(filePath)) return null;
  const parsed = Result.fromThrowable(
    () => JSON.parse(readFileSync(filePath, "utf8")) as DevLocalSessionRecord,
    () => null,
  )();
  if (parsed.isErr() || !parsed.value) return null;
  const record = parsed.value;
  if (
    typeof record.baseUrl !== "string" ||
    typeof record.appToken !== "string" ||
    !record.appToken.trim() ||
    !isLoopbackUrl(record.baseUrl.trim())
  ) {
    return null;
  }

  return {
    baseUrl: record.baseUrl.trim().replace(/\/+$/u, ""),
    appToken: record.appToken.trim(),
    instanceId: typeof record.instanceId === "string" ? record.instanceId : undefined,
    workspaceId: typeof record.workspaceId === "string" ? record.workspaceId : undefined,
  };
};

const probeDevLocalServer = async (): Promise<{
  available: boolean;
  instanceId: string | null;
}> => {
  const session = readDevLocalSessionFile();
  if (!session?.baseUrl || !session.appToken) {
    return { available: false, instanceId: null };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  const res = await ResultAsync.fromPromise(
    fetch(`${session.baseUrl}/api/execution/readiness`, {
      headers: { "X-Desktop-Token": session.appToken },
      signal: controller.signal,
    }),
    () => null,
  ).unwrapOr(null);
  clearTimeout(timeout);
  if (!res || !res.ok) {
    return { available: false, instanceId: null };
  }
  const payload = await ResultAsync.fromPromise(
    res.json() as Promise<{ status?: string; database?: { reachable?: boolean } }>,
    () => null,
  ).unwrapOr(null);
  if (payload?.status !== "ready" || payload.database?.reachable !== true) {
    return { available: false, instanceId: null };
  }

  return { available: true, instanceId: session.instanceId ?? null };
};

interface CliRemoteRecord {
  name: string;
  url: string;
  apiKey: string;
  workspaceId?: string;
  webUrl?: string;
  updatedAt?: string;
}

interface CliRemoteStoreFile {
  version?: number;
  activeRemote?: string | null;
  remotes?: CliRemoteRecord[];
}

const readCliRemotesFile = (): CliRemoteStoreFile => {
  const filePath =
    process.env.ORDINE_REMOTES_FILE?.trim() || path.join(homedir(), ".ordine", "cli-remotes.json");
  if (!existsSync(filePath)) return { activeRemote: null, remotes: [] };
  const parsed = Result.fromThrowable(
    () => JSON.parse(readFileSync(filePath, "utf8")) as CliRemoteStoreFile,
    () => ({ activeRemote: null, remotes: [] }),
  )();

  return parsed.isOk() && parsed.value && Array.isArray(parsed.value.remotes)
    ? parsed.value
    : { activeRemote: null, remotes: [] };
};

const isSafeProxyTargetBase = (value: string): boolean => {
  const parsed = Result.fromThrowable(
    () => new URL(value),
    () => undefined,
  )();
  if (parsed.isErr()) return false;
  const url = parsed.value;
  const loopback =
    url.hostname === "localhost" ||
    url.hostname === "[::1]" ||
    /^127(?:\.\d{1,3}){3}$/u.test(url.hostname);

  return (
    value === value.trim() &&
    !value.includes("?") &&
    !value.includes("#") &&
    !url.username &&
    !url.password &&
    (url.protocol === "https:" || (url.protocol === "http:" && loopback))
  );
};

const readBodyBuffer = (stream: NodeJS.ReadableStream): Promise<Buffer> =>
  new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer | string) => {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    });
    stream.on("end", () => resolveBody(Buffer.concat(chunks)));
    stream.on("error", rejectBody);
  });

const ordineRemoteProxyPlugin = (): Plugin => ({
  name: "ordine-remote-proxy",
  configureServer(server) {
    // Dev-only metadata endpoint for CLI-configured remotes & auto-discovered local desktop server; NEVER exposes raw keys/tokens.
    server.middlewares.use(DEV_REMOTES_PATH, (_req, res) => {
      void (async () => {
        const store = readCliRemotesFile();
        const remotes = (store.remotes ?? [])
          .filter(
            (entry) => entry && typeof entry.name === "string" && isSafeProxyTargetBase(entry.url),
          )
          .map((entry) => ({
            name: entry.name,
            remoteUrl: entry.url.replace(/\/+$/u, ""),
            workspaceId: entry.workspaceId?.trim() || "default",
            apiKeyPrefix: entry.apiKey.slice(0, Math.min(8, entry.apiKey.length)),
            apiKeyLastFour: entry.apiKey.slice(-Math.min(4, entry.apiKey.length)),
            updatedAt: entry.updatedAt ?? new Date().toISOString(),
          }));
        const localServer = await probeDevLocalServer();
        res.statusCode = 200;
        res.setHeader("content-type", "application/json");
        res.end(
          JSON.stringify({
            activeRemote: store.activeRemote ?? null,
            remotes,
            localServer,
          }),
        );
      })();
    });

    // Dev-only loopback proxy to the running local Ordine desktop server; injects X-Desktop-Token server-side only.
    server.middlewares.use(LOCAL_PROXY_PREFIX, (req, res) => {
      void (async () => {
        const session = readDevLocalSessionFile();
        if (!session?.baseUrl || !session.appToken) {
          res.statusCode = 503;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ error: "Local Ordine desktop server is not running" }));

          return;
        }
        const suffix = req.url ?? "/";
        if (!suffix.startsWith("/")) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "Invalid proxy path" }));

          return;
        }
        const forwardUrl = `${session.baseUrl}${suffix}`;
        const forwardHeaders = new Headers();
        for (const key of ["content-type", "accept", "last-event-id", "x-ordine-api-version"]) {
          const rawValue = req.headers[key];
          if (typeof rawValue === "string" && rawValue.length > 0) {
            forwardHeaders.set(key, rawValue);
          }
        }
        forwardHeaders.set("x-desktop-token", session.appToken);
        const method = (req.method ?? "GET").toUpperCase();
        const hasBody = !["GET", "HEAD"].includes(method);
        const bodyResult = hasBody
          ? await ResultAsync.fromPromise(readBodyBuffer(req), () => null)
          : null;
        if (bodyResult && bodyResult.isErr()) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "Failed to read request body" }));

          return;
        }

        const upstreamResult = await ResultAsync.fromPromise(
          fetch(forwardUrl, {
            method,
            headers: forwardHeaders,
            ...(bodyResult && bodyResult.isOk() && bodyResult.value.length > 0
              ? { body: new Uint8Array(bodyResult.value) }
              : {}),
            redirect: "manual",
          }),
          (cause) => (cause instanceof Error ? cause.message : "Local server request failed"),
        );

        if (upstreamResult.isErr()) {
          res.statusCode = 502;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ error: upstreamResult.error }));

          return;
        }

        const upstream = upstreamResult.value;
        res.statusCode = upstream.status;
        for (const headerName of ["content-type", "cache-control", "content-disposition"]) {
          const headerValue = upstream.headers.get(headerName);
          if (headerValue) res.setHeader(headerName, headerValue);
        }

        if (!upstream.body) {
          res.end();

          return;
        }

        const reader = upstream.body.getReader();
        req.on("close", () => {
          void reader.cancel();
        });
        while (true) {
          const chunkResult = await ResultAsync.fromPromise(reader.read(), () => null);
          if (chunkResult.isErr() || chunkResult.value.done) break;
          res.write(Buffer.from(chunkResult.value.value));
        }
        res.end();
      })();
    });

    server.middlewares.use(REMOTE_PROXY_PREFIX, (req, res) => {
      void (async () => {
        const rawCliRemote = req.headers["x-ordine-cli-remote"];
        const cliRemoteName = (
          Array.isArray(rawCliRemote) ? rawCliRemote[0] : (rawCliRemote ?? "")
        ).trim();
        const matchedCliRemote = cliRemoteName
          ? (readCliRemotesFile().remotes ?? []).find((entry) => entry.name === cliRemoteName)
          : undefined;

        const rawTargetBase = req.headers["x-ordine-target-base"];
        const targetBase = (
          matchedCliRemote?.url ??
          (Array.isArray(rawTargetBase) ? rawTargetBase[0] : (rawTargetBase ?? ""))
        )
          .trim()
          .replace(/\/+$/u, "");
        if (!targetBase || !isSafeProxyTargetBase(targetBase)) {
          res.statusCode = 400;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ error: "Invalid or missing remote target configuration" }));

          return;
        }
        const suffix = req.url ?? "/";
        if (!suffix.startsWith("/")) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "Invalid proxy path" }));

          return;
        }
        const forwardUrl = `${targetBase}${suffix}`;
        const forwardHeaders = new Headers();
        for (const key of [
          "authorization",
          "content-type",
          "accept",
          "last-event-id",
          "x-ordine-api-key",
          "x-ordine-api-version",
        ]) {
          const rawValue = req.headers[key];
          if (typeof rawValue === "string" && rawValue.length > 0) {
            forwardHeaders.set(key, rawValue);
          }
        }
        if (matchedCliRemote?.apiKey) {
          forwardHeaders.set("authorization", `Bearer ${matchedCliRemote.apiKey}`);
          forwardHeaders.set("x-ordine-api-key", matchedCliRemote.apiKey);
        }
        const method = (req.method ?? "GET").toUpperCase();
        const hasBody = !["GET", "HEAD"].includes(method);
        const bodyResult = hasBody
          ? await ResultAsync.fromPromise(readBodyBuffer(req), () => null)
          : null;
        if (bodyResult && bodyResult.isErr()) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "Failed to read request body" }));

          return;
        }

        const upstreamResult = await ResultAsync.fromPromise(
          fetch(forwardUrl, {
            method,
            headers: forwardHeaders,
            ...(bodyResult && bodyResult.isOk() && bodyResult.value.length > 0
              ? { body: new Uint8Array(bodyResult.value) }
              : {}),
            redirect: "manual",
          }),
          (cause) => (cause instanceof Error ? cause.message : "Upstream remote request failed"),
        );

        if (upstreamResult.isErr()) {
          res.statusCode = 502;
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ error: upstreamResult.error }));

          return;
        }

        const upstream = upstreamResult.value;
        res.statusCode = upstream.status;
        for (const headerName of ["content-type", "cache-control", "content-disposition"]) {
          const headerValue = upstream.headers.get(headerName);
          if (headerValue) res.setHeader(headerName, headerValue);
        }

        if (!upstream.body) {
          res.end();

          return;
        }

        const reader = upstream.body.getReader();
        req.on("close", () => {
          void reader.cancel();
        });
        while (true) {
          const chunkResult = await ResultAsync.fromPromise(reader.read(), () => null);
          if (chunkResult.isErr() || chunkResult.value.done) break;
          res.write(Buffer.from(chunkResult.value.value));
        }
        res.end();
      })();
    });
  },
});

export default defineConfig({
  plugins: [
    ordineRemoteProxyPlugin(),
    tanstackRouter({ routesDirectory: "./src/routes", autoCodeSplitting: true }),
    tailwindcss(),
    react(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const dependency = id.split("/node_modules/").at(-1);
          if (!dependency || !id.includes("/node_modules/")) return;
          if (/^(react|react-dom|scheduler|react-is)\//.test(dependency)) return "framework";
          if (/^(@tanstack|@refinedev|@trpc|@remix-run)\//.test(dependency)) return "data";
          if (/^(framer-motion|motion|motion-dom|motion-utils|@animate-ui)\//.test(dependency))
            return "motion";
          if (/^(@base-ui|@floating-ui|@radix-ui|react-hook-form|@hookform)\//.test(dependency))
            return "controls";
          if (/^(zod)\//.test(dependency)) return "validation";
          if (
            /^(react-markdown|remark-[^/]+|micromark[^/]*|mdast-[^/]+|unified|hast-[^/]+|unist-[^/]+)\//.test(
              dependency,
            )
          )
            return "markdown";
          if (/^(i18next|react-i18next|i18next-browser-languagedetector)\//.test(dependency))
            return "locales";
        },
      },
    },
  },
  clearScreen: false,
  server: {
    port: 9431,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 9432 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
