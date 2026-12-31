import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Command } from "commander";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../src/api";
import { resolveApiAuthentication } from "../src/auth";
import { buildPipelinePreviewUrl, validatePipelineBundle } from "../src/pipelineBundle";
import { registerPipelineCommands } from "../src/pipelineCommands";
import {
  applyCliTargetEnvironment,
  loadRemoteStore,
  maskApiKey,
  saveRemoteStore,
} from "../src/remotes";

const originalFetch = globalThis.fetch;
const tempDirs: string[] = [];

const makeTempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "ordine-cli-remote-"));
  tempDirs.push(dir);

  return dir;
};

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("API key auth and remote profiles", () => {
  it("authenticates with ORDINE_API_KEY and rejects conflicting bearer token env vars", async () => {
    const key = "ord_" + "k".repeat(32);
    const resolved = await resolveApiAuthentication({
      ORDINE_API_URL: "https://relay.ordine.ai/nodes/hellomac-mini",
      ORDINE_API_KEY: key,
    });
    expect(resolved.isOk()).toBe(true);
    if (resolved.isOk()) {
      expect(resolved.value.baseUrl).toBe("https://relay.ordine.ai/nodes/hellomac-mini");
      expect(resolved.value.headers).toEqual({ Authorization: `Bearer ${key}` });
    }

    const conflict = await resolveApiAuthentication({
      ORDINE_API_URL: "https://relay.ordine.ai/nodes/hellomac-mini",
      ORDINE_API_KEY: key,
      ORDINE_AGENT_API_TOKEN: "t".repeat(32),
    });
    expect(conflict.isErr()).toBe(true);
    if (conflict.isErr()) {
      expect(conflict.error.code).toBe("AUTH_CONFIG_CONFLICT");
    }
  });

  it("saves remote profiles with 0600 permissions, masks keys, and applies selected remote target", () => {
    const dir = makeTempDir();
    const remotesFile = join(dir, "cli-remotes.json");
    const apiKey = "ord_" + "a".repeat(32);
    const env: NodeJS.ProcessEnv = { ORDINE_REMOTES_FILE: remotesFile };

    const saved = saveRemoteStore(
      {
        version: 1,
        activeRemote: "hellomac-mini",
        remotes: [
          {
            name: "hellomac-mini",
            url: "https://relay.ordine.ai/nodes/hellomac-mini",
            apiKey,
            workspaceId: "default",
            webUrl: "https://app.ordine.ai",
            updatedAt: "2026-12-31T01:00:00.000Z",
          },
        ],
      },
      env,
    );
    expect(saved.isOk()).toBe(true);
    if (process.platform !== "win32") {
      expect(statSync(remotesFile).mode & 0o777).toBe(0o600);
    }
    expect(maskApiKey(apiKey)).toBe("ord_****aaaa");

    const loaded = loadRemoteStore(env);
    expect(loaded.isOk()).toBe(true);

    const applied = applyCliTargetEnvironment({ remote: "hellomac-mini" }, env);
    expect(applied.isOk()).toBe(true);
    expect(env.ORDINE_API_URL).toBe("https://relay.ordine.ai/nodes/hellomac-mini");
    expect(env.ORDINE_API_KEY).toBe(apiKey);
    expect(env.ORDINE_WEB_URL).toBe("https://app.ordine.ai");
  });
});

describe("pipeline bundle validation and remote push/pull", () => {
  it("validates the shipped ordine-pipeline example bundle with zero errors or warnings", () => {
    const examplePath = resolve(
      process.cwd(),
      "../../skills/ordine-pipeline/references/example-bundle.json",
    );
    const raw = JSON.parse(readFileSync(examplePath, "utf8")) as unknown;
    const result = validatePipelineBundle(raw, { requireOperationsResolved: true });

    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.summary).toMatchObject({
      pipelineId: "pipeline-example-copy-check",
      nodeCount: 5,
      edgeCount: 4,
      bundledOperationCount: 1,
      missingOperationIds: [],
    });
  });

  it("reports cycles, type mismatches, missing operations, and empty script commands", () => {
    const broken = {
      schemaVersion: 1,
      operations: [
        {
          id: "op-empty-script",
          name: "Empty Script",
          config: {
            executor: { type: "script", language: "javascript", command: "   " },
            inputs: [],
            outputs: [],
          },
        },
      ],
      pipeline: {
        id: "pipe-broken",
        name: "Broken",
        nodes: [
          {
            id: "n1",
            type: "operation",
            position: { x: 0, y: 0 },
            data: {
              nodeType: "operation",
              label: "Op 1",
              operationId: "op-missing",
              operationName: "Missing",
              status: "idle",
            },
          },
          {
            id: "n2",
            type: "end",
            position: { x: 200, y: 0 },
            data: { nodeType: "start", label: "Mismatched" },
          },
        ],
        edges: [
          { id: "e1", source: "n1", target: "n2" },
          { id: "e2", source: "n2", target: "n1" },
        ],
      },
    };

    const result = validatePipelineBundle(broken, { requireOperationsResolved: true });
    expect(result.ok).toBe(false);
    const codes = new Set(result.issues.map((issue) => issue.code));
    expect(codes.has("SCRIPT_COMMAND_REQUIRED")).toBe(true);
    expect(codes.has("NODE_TYPE_MISMATCH")).toBe(true);
    expect(codes.has("GRAPH_CYCLE")).toBe(true);
    expect(codes.has("OPERATION_NOT_IN_BUNDLE")).toBe(true);
  });

  it("pushes operations then pipeline idempotently and returns a previewUrl", async () => {
    vi.stubEnv("ORDINE_API_URL", "https://relay.ordine.ai/nodes/hellomac-mini");
    vi.stubEnv("ORDINE_API_KEY", "ord_" + "z".repeat(32));
    const examplePath = resolve(
      process.cwd(),
      "../../skills/ordine-pipeline/references/example-bundle.json",
    );

    const calls: Array<{ method: string; url: string; body: unknown }> = [];
    globalThis.fetch = vi.fn(async (url, init) => {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      calls.push({ method: init?.method ?? "GET", url: String(url), body });

      return new Response(JSON.stringify({ ...body, version: 2 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const logs: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line?: unknown) => {
      logs.push(String(line ?? ""));
    });

    const program = new Command();
    registerPipelineCommands(program, () => ({
      json: true,
      remote: "hellomac-mini",
      webUrl: "https://app.ordine.ai",
    }));

    await program.parseAsync(["node", "ordine", "pipeline", "push", examplePath]);

    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "PUT /nodes/hellomac-mini/api/operations",
      "PUT /nodes/hellomac-mini/api/pipelines",
    ]);
    const output = JSON.parse(logs.at(-1) ?? "{}") as Record<string, unknown>;
    expect(output).toMatchObject({
      ok: true,
      pipelineId: "pipeline-example-copy-check",
      version: 2,
      previewUrl:
        "https://app.ordine.ai/canvas?id=pipeline-example-copy-check&remote=hellomac-mini",
    });
    expect(
      buildPipelinePreviewUrl("p-1", {
        webUrl: "https://app.ordine.ai/",
        remoteName: "hellomac-mini",
      }),
    ).toBe("https://app.ordine.ai/canvas?id=p-1&remote=hellomac-mini");
    // Ensure api singleton still uses current stubbed env cleanly
    expect((await api.get("/health")).ok).toBe(true);
  });
});

describe("pipeline run", () => {
  const setupRun = () => {
    const program = new Command();
    registerPipelineCommands(program, () => ({
      json: true,
      remote: "hellomac-mini",
      webUrl: "https://app.ordine.ai",
    }));

    return program;
  };

  it.each(["{", "[]"])("rejects invalid inputs before publishing (%s)", async (value) => {
    const post = vi.spyOn(api, "post");
    await expect(
      setupRun().parseAsync(["node", "ordine", "pipeline", "run", "pipeline-1", "--inputs", value]),
    ).rejects.toThrow();
    expect(post).not.toHaveBeenCalled();
  });

  it.each(["accepted", "awaiting_approval"])(
    "submits the published revision once and reports %s",
    async (state) => {
      const pipeline = {
        apiVersion: 2,
        id: "pipeline-1",
        revision: 7,
        name: "Pipeline",
        graph: {
          schemaVersion: 2,
          inputs: [],
          nodes: [{ id: "node-1", operation: { operationId: "operation-1", revision: 1 } }],
          edges: [],
          outputs: [],
        },
      };
      const timestamp = "2026-12-31T01:00:00Z";
      const post = vi
        .spyOn(api, "post")
        .mockResolvedValueOnce({ ok: true, data: { pipeline } })
        .mockImplementationOnce(async (_path, body) => ({
          ok: true,
          data: {
            apiVersion: 2,
            state,
            requestId: (body as { requestId: string }).requestId,
            preparedRunId: "prepared-1",
            ...(state === "accepted"
              ? { jobId: "job-1", acceptedAt: timestamp }
              : { approvalId: "approval-1", expiresAt: timestamp }),
          },
        }));
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      await setupRun().parseAsync(["node", "ordine", "pipeline", "run", pipeline.id]);
      expect(post).toHaveBeenCalledTimes(2);
      expect(post).toHaveBeenNthCalledWith(
        1,
        "/api/execution/publish-canvas",
        expect.objectContaining({ pipelineId: pipeline.id }),
      );
      expect(post).toHaveBeenNthCalledWith(
        2,
        "/api/execution/run-requests",
        expect.objectContaining({ pipelineId: pipeline.id, apiVersion: 2, expectedRevision: 7 }),
      );
      expect(JSON.parse(String(log.mock.calls[0]?.[0]))).toEqual({
        ok: state === "accepted",
        pipelineId: pipeline.id,
        state,
        requestId: expect.any(String),
        ...(state === "accepted"
          ? {
              jobId: "job-1",
              jobUrl: "https://app.ordine.ai/pipelines/jobs/job-1?remote=hellomac-mini",
            }
          : {}),
      });
    },
  );
});
