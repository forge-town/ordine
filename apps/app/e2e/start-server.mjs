import { db } from "@repo/db";
import { workspacesTable } from "@repo/db-schema";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { executionServerConfig, startExecutionServer } from "../../server/src/executionServer";
import { handleLocalSessionRequest } from "../src/routes/api/local-session";

// Use the actual local account and the authenticated execution API in a separate test schema.
const { DATABASE_URL, VITE_APP_URL } = process.env;
const url = new URL(DATABASE_URL);
if (
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  !/^\/ordine_.*(playwright|_test)$/.test(url.pathname)
)
  throw new Error("Playwright requires a local Ordine test database");
const push = Bun.spawn(["bun", "run", "db:push"], { stdout: "inherit", stderr: "inherit" });
if (await push.exited) throw new Error("Failed to prepare Playwright database");
// Schema push does not run the default workspace insert from migration 0014.
await db.insert(workspacesTable).values({ id: "default", name: "Default" }).onConflictDoNothing();
const session = await handleLocalSessionRequest(
  new Request(new URL("/api/local-session", VITE_APP_URL)),
);
if (!session.ok) throw new Error("Failed to initialize the Playwright account");
const { user } = await session.json();
const directory = await mkdtemp(join(tmpdir(), "ordine-playwright-"));
const launch = async () => {
  const tokenFile = join(directory, "app-token");
  const token = randomBytes(32).toString("hex");
  await writeFile(tokenFile, token, { mode: 0o600 });
  Object.assign(process.env, {
    ORDINE_EXECUTION_DATABASE_URL: DATABASE_URL,
    ORDINE_EXECUTION_SCHEMA: "playwright_execution",
    ORDINE_EXECUTION_INITIALIZE: "true",
    ORDINE_EXECUTION_PORT: "0",
    ORDINE_EXECUTION_HOST: "127.0.0.1",
    ORDINE_EXECUTION_APP_TOKEN: token,
    ORDINE_EXECUTION_DATA_DIR: directory,
    ORDINE_EXECUTION_ALLOWED_ORIGINS: VITE_APP_URL,
  });
  const started = await startExecutionServer(executionServerConfig(false));
  if (started.isErr()) throw new Error(started.error);
  const server = started.value;
  const runVite = async () => {
    const vite = Bun.spawn(
      ["bunx", "vite", "dev", "--strictPort", "--port", new URL(VITE_APP_URL).port],
      {
        env: {
          ...process.env,
          ORDINE_EXECUTION_API_TARGET: "http://127.0.0.1:" + server.port,
          ORDINE_EXECUTION_OWNER_USER_ID: user.id,
          ORDINE_EXECUTION_APP_TOKEN_FILE: tokenFile,
          ORDINE_EXECUTION_AGENT_TOKEN_FILE: join(directory, "agent-token"),
        },
        stdout: "inherit",
        stderr: "inherit",
      },
    );
    process.once("SIGTERM", () => vite.kill());
    process.once("SIGINT", () => vite.kill());
    process.exitCode = await vite.exited;
  };
  await runVite().finally(server.shutdown);
};
await launch().finally(() => rm(directory, { recursive: true, force: true }));
