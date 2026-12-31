import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Command } from "commander";
import { Result } from "neverthrow";
import {
  ExecutionOverridesSchema,
  ExecutionPortValuesSchema,
  OperationSchema,
  PipelineDefinitionSchema,
  PipelineSchema,
  RunRequestReceiptSchema,
  type Operation,
  type PipelineData,
} from "@repo/schemas";
import { api } from "./api";
import {
  buildJobPreviewUrl,
  buildPipelinePreviewUrl,
  normalizeOperationForSchema,
  validatePipelineBundle,
} from "./pipelineBundle";

const MAX_BUNDLE_BYTES = 12 * 1024 * 1024;

const readJsonFile = (filePath: string): unknown => {
  const loaded = Result.fromThrowable(
    () => {
      if (statSync(filePath).size > MAX_BUNDLE_BYTES) {
        throw new Error("JSON file exceeds 12 MiB limit.");
      }

      return JSON.parse(readFileSync(filePath, "utf8")) as unknown;
    },
    (cause) =>
      cause instanceof Error
        ? new Error(`Cannot read JSON file "${filePath}": ${cause.message}`)
        : new Error(`Cannot read JSON file "${filePath}".`),
  )();
  if (loaded.isErr()) throw loaded.error;

  return loaded.value;
};

const assertApiOk = <T>(result: Awaited<ReturnType<typeof api.get<T>>>, action: string): T => {
  if (!result.ok) {
    throw new Error(`Failed to ${action} (${result.code} ${result.status}): ${result.message}`);
  }

  return result.data;
};

const serializePipelineForApi = (pipeline: PipelineData) => ({
  ...pipeline,
  createdAt: pipeline.createdAt.toISOString(),
  updatedAt: pipeline.updatedAt.toISOString(),
});

export interface PipelineCliGlobalOptions {
  json?: boolean;
  remote?: string;
  webUrl?: string;
  workspaceId?: string;
}

export const registerPipelineCommands = (
  program: Command,
  getGlobalOptions: () => PipelineCliGlobalOptions,
): void => {
  // ─── Operations ────────────────────────────────────────────────────

  const opsCmd = program
    .command("operation")
    .alias("op")
    .description("Manage authoring Operations on local or remote Ordine servers");

  opsCmd
    .command("list")
    .alias("ls")
    .description("List operations in a workspace")
    .option("--workspace <id>", "Filter by workspace ID")
    .action(async (opts: { workspace?: string }) => {
      const workspaceId = opts.workspace ?? getGlobalOptions().workspaceId ?? "default";
      const path = `/api/operations?workspaceId=${encodeURIComponent(workspaceId)}`;
      const operations = assertApiOk(await api.get<Operation[]>(path), "list operations");
      if (getGlobalOptions().json) {
        console.log(JSON.stringify(operations, null, 2));

        return;
      }
      if (operations.length === 0) {
        console.log(`No operations found in workspace "${workspaceId}".`);

        return;
      }
      for (const op of operations) {
        const kind = op.config?.executor?.type ?? "unconfigured";
        console.log(`  ${op.id}  [${kind}]  ${op.name}`);
      }
    });

  opsCmd
    .command("get <id>")
    .description("Get an operation definition as JSON")
    .action(async (id: string) => {
      const operation = assertApiOk(
        await api.get<Operation>(`/api/operations/${encodeURIComponent(id)}`),
        `get operation ${id}`,
      );
      console.log(JSON.stringify(operation, null, 2));
    });

  opsCmd
    .command("push <jsonFile>")
    .description("Validate and idempotently upsert an Operation JSON file to the target server")
    .option("--workspace <id>", "Override workspace ID")
    .action(async (filePath: string, opts: { workspace?: string }) => {
      const raw = readJsonFile(filePath);
      const record =
        raw && typeof raw === "object" && !Array.isArray(raw)
          ? {
              description: "",
              ...(raw as Record<string, unknown>),
              ...(opts.workspace ? { workspaceId: opts.workspace } : {}),
            }
          : raw;
      const parsed = OperationSchema.safeParse(record);
      if (!parsed.success) {
        const detail = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "$"}: ${issue.message}`)
          .join("\n");
        throw new Error(`Invalid operation JSON:\n${detail}`);
      }
      const saved = assertApiOk(
        await api.put<Operation>("/api/operations", parsed.data),
        `push operation ${parsed.data.id}`,
      );
      if (getGlobalOptions().json) {
        console.log(JSON.stringify({ ok: true, operation: saved }, null, 2));
      } else {
        console.log(`Pushed operation: ${saved.id} (${saved.name})`);
      }
    });

  // ─── Pipelines ─────────────────────────────────────────────────────

  const pipelinesCmd = program
    .command("pipeline")
    .alias("pipe")
    .description("Author, validate, pull, and push Pipelines on local or remote Ordine servers");

  pipelinesCmd
    .command("list")
    .alias("ls")
    .description("List pipelines in a workspace")
    .option("--workspace <id>", "Filter by workspace ID")
    .action(async (opts: { workspace?: string }) => {
      const workspaceId = opts.workspace ?? getGlobalOptions().workspaceId ?? "default";
      const path = `/api/pipelines?workspaceId=${encodeURIComponent(workspaceId)}`;
      const pipelines = assertApiOk(await api.get<PipelineData[]>(path), "list pipelines");
      if (getGlobalOptions().json) {
        console.log(JSON.stringify(pipelines, null, 2));

        return;
      }
      if (pipelines.length === 0) {
        console.log(`No pipelines found in workspace "${workspaceId}".`);

        return;
      }
      for (const pipeline of pipelines) {
        const version = pipeline.version ? `v${pipeline.version}` : "v1";
        const status = pipeline.status ?? "draft";
        console.log(
          `  ${pipeline.id}  [${status} ${version}]  ${pipeline.name} (${pipeline.nodes?.length ?? 0} nodes)`,
        );
      }
    });

  pipelinesCmd
    .command("get <id>")
    .description("Get a pipeline definition as JSON")
    .action(async (id: string) => {
      const pipeline = assertApiOk(
        await api.get<PipelineData>(`/api/pipelines/${encodeURIComponent(id)}`),
        `get pipeline ${id}`,
      );
      console.log(JSON.stringify(pipeline, null, 2));
    });

  pipelinesCmd
    .command("pull <id>")
    .description(
      "Export a pipeline and all its referenced operations as a portable Pipeline Bundle",
    )
    .option("-o, --out <file>", "Write bundle JSON to a file instead of stdout")
    .action(async (id: string, opts: { out?: string }) => {
      const rawPipeline = assertApiOk(
        await api.get<unknown>(`/api/pipelines/${encodeURIComponent(id)}`),
        `pull pipeline ${id}`,
      );
      const parsedPipeline = PipelineSchema.parse(rawPipeline);
      const referencedIds = [
        ...new Set(
          parsedPipeline.nodes.flatMap((node) =>
            node.data.nodeType === "operation" ? [node.data.operationId] : [],
          ),
        ),
      ];
      const operations = await Promise.all(
        referencedIds.map(async (opId) => {
          const rawOp = assertApiOk(
            await api.get<unknown>(`/api/operations/${encodeURIComponent(opId)}`),
            `pull referenced operation ${opId}`,
          );

          return OperationSchema.parse(normalizeOperationForSchema(rawOp));
        }),
      );
      const bundle = {
        schemaVersion: 1 as const,
        operations,
        pipeline: serializePipelineForApi(parsedPipeline),
      };
      const serialized = `${JSON.stringify(bundle, null, 2)}\n`;
      if (opts.out) {
        const writeResult = Result.fromThrowable(
          () => {
            mkdirSync(dirname(opts.out!), { recursive: true });
            writeFileSync(opts.out!, serialized, "utf8");
          },
          (cause) =>
            cause instanceof Error ? cause : new Error(`Failed to write bundle to ${opts.out}`),
        )();
        if (writeResult.isErr()) throw writeResult.error;
        if (getGlobalOptions().json) {
          console.log(
            JSON.stringify(
              {
                ok: true,
                outFile: opts.out,
                pipelineId: parsedPipeline.id,
                operationCount: operations.length,
              },
              null,
              2,
            ),
          );
        } else {
          console.log(
            `Pulled "${parsedPipeline.name}" (${operations.length} operation(s)) -> ${opts.out}`,
          );
        }

        return;
      }
      console.log(serialized.trimEnd());
    });

  pipelinesCmd
    .command("validate <jsonFile>")
    .description("Validate a Pipeline or Pipeline Bundle JSON file offline before pushing")
    .option("--workspace <id>", "Target workspace ID override")
    .option(
      "--strict-operations",
      "Fail if any referenced operationId is missing from bundle.operations",
    )
    .action((filePath: string, opts: { workspace?: string; strictOperations?: boolean }) => {
      const raw = readJsonFile(filePath);
      const report = validatePipelineBundle(raw, {
        workspaceId: opts.workspace,
        requireOperationsResolved: opts.strictOperations === true,
      });
      if (getGlobalOptions().json) {
        console.log(
          JSON.stringify(
            {
              ok: report.ok,
              summary: report.summary,
              issues: report.issues,
            },
            null,
            2,
          ),
        );
      } else {
        if (report.ok) {
          console.log(
            `Valid pipeline "${report.summary.pipelineName}" (${report.summary.pipelineId}): ${report.summary.nodeCount} nodes, ${report.summary.edgeCount} edges, ${report.summary.bundledOperationCount} bundled operation(s).`,
          );
        } else {
          console.error(`Validation failed for ${filePath}:`);
        }
        for (const issue of report.issues) {
          const prefix = issue.severity === "error" ? "ERROR" : "WARN ";
          console.error(`  [${prefix}] ${issue.code} (${issue.path}): ${issue.message}`);
        }
      }
      if (!report.ok) {
        throw new Error(
          `Pipeline validation failed with ${report.issues.filter((i) => i.severity === "error").length} error(s).`,
        );
      }
    });

  pipelinesCmd
    .command("push <jsonFile>")
    .description(
      "Validate and push a Pipeline (or Pipeline Bundle with Operations) to the target Ordine server",
    )
    .option("--workspace <id>", "Target workspace ID override")
    .option("--web-url <url>", "Web client base URL for the returned preview link")
    .option("--dry-run", "Validate against the target server without writing any changes")
    .action(
      async (filePath: string, opts: { workspace?: string; webUrl?: string; dryRun?: boolean }) => {
        const raw = readJsonFile(filePath);
        const targetWorkspaceOverride = opts.workspace ?? getGlobalOptions().workspaceId;
        const preCheck = validatePipelineBundle(raw, {
          workspaceId: targetWorkspaceOverride,
          requireOperationsResolved: false,
        });
        if (!preCheck.ok || !preCheck.bundle) {
          if (getGlobalOptions().json) {
            console.log(
              JSON.stringify(
                {
                  ok: false,
                  stage: "validate",
                  summary: preCheck.summary,
                  issues: preCheck.issues,
                },
                null,
                2,
              ),
            );
          }
          const errors = preCheck.issues
            .filter((issue) => issue.severity === "error")
            .map((issue) => `[${issue.code}] ${issue.path}: ${issue.message}`)
            .join("\n");
          throw new Error(`Pipeline validation failed:\n${errors}`);
        }

        const workspaceId = preCheck.bundle.pipeline.workspaceId ?? "default";
        const remoteOperations =
          preCheck.summary.missingOperationIds.length > 0
            ? assertApiOk(
                await api.get<Array<{ id: string }>>(
                  `/api/operations?workspaceId=${encodeURIComponent(workspaceId)}`,
                ),
                "check remote operations",
              )
            : [];
        const knownRemoteIds = new Set(remoteOperations.map((operation) => operation.id));

        const finalCheck = validatePipelineBundle(raw, {
          workspaceId,
          knownRemoteOperationIds: knownRemoteIds,
          requireOperationsResolved: true,
        });
        if (!finalCheck.ok || !finalCheck.bundle) {
          if (getGlobalOptions().json) {
            console.log(
              JSON.stringify(
                {
                  ok: false,
                  stage: "resolve-operations",
                  summary: finalCheck.summary,
                  issues: finalCheck.issues,
                },
                null,
                2,
              ),
            );
          }
          const errors = finalCheck.issues
            .filter((issue) => issue.severity === "error")
            .map((issue) => `[${issue.code}] ${issue.path}: ${issue.message}`)
            .join("\n");
          throw new Error(`Cannot push pipeline — unresolved operations:\n${errors}`);
        }

        const { operations, pipeline } = finalCheck.bundle;
        const globalOpts = getGlobalOptions();
        const previewUrl = buildPipelinePreviewUrl(pipeline.id, {
          webUrl: opts.webUrl ?? globalOpts.webUrl,
          remoteName: globalOpts.remote,
        });

        if (opts.dryRun) {
          const dryPayload = {
            ok: true,
            dryRun: true,
            pipelineId: pipeline.id,
            workspaceId,
            operationsToPush: operations.map((operation) => operation.id),
            warnings: finalCheck.issues.filter((issue) => issue.severity === "warning"),
            previewUrl,
          };
          if (globalOpts.json) {
            console.log(JSON.stringify(dryPayload, null, 2));
          } else {
            console.log(
              `Dry-run passed for "${pipeline.name}" (${pipeline.id}): would push ${operations.length} operation(s) and 1 pipeline to workspace "${workspaceId}".`,
            );
            console.log(`Preview URL: ${previewUrl}`);
          }

          return;
        }

        const pushedOperations: Array<{ id: string; name: string }> = [];
        for (const operation of operations) {
          const savedOp = assertApiOk(
            await api.put<Operation>("/api/operations", operation),
            `push operation ${operation.id}`,
          );
          pushedOperations.push({ id: savedOp.id, name: savedOp.name });
        }

        const savedPipeline = assertApiOk(
          await api.put<PipelineData>("/api/pipelines", serializePipelineForApi(pipeline)),
          `push pipeline ${pipeline.id}`,
        );

        const payload = {
          ok: true,
          pipelineId: savedPipeline.id,
          name: savedPipeline.name,
          version: savedPipeline.version ?? 1,
          status: savedPipeline.status ?? "draft",
          workspaceId: savedPipeline.workspaceId ?? workspaceId,
          operationsPushed: pushedOperations,
          previewUrl,
        };
        if (globalOpts.json) {
          console.log(JSON.stringify(payload, null, 2));
        } else {
          console.log(
            `Pushed pipeline "${payload.name}" (${payload.pipelineId}, v${payload.version}) with ${pushedOperations.length} operation(s).`,
          );
          console.log(`Preview URL: ${payload.previewUrl}`);
        }
      },
    );

  pipelinesCmd
    .command("run <id>")
    .description("Publish a pipeline and submit a run using the configured API key")
    .option("--inputs <json>", "Inline JSON map of port values (overrides saved defaults)")
    .option("--web-url <url>", "Web client base URL for the returned job URL")
    .action(async (id: string, opts: { inputs?: string; webUrl?: string }) => {
      const overrideInputs = Result.fromThrowable(
        () => JSON.parse(opts.inputs ?? "{}") as unknown,
        () => new Error("Invalid JSON passed to --inputs"),
      )();
      if (overrideInputs.isErr()) throw overrideInputs.error;
      const inputs = ExecutionPortValuesSchema.parse(overrideInputs.value);
      const publishedRaw = assertApiOk<{
        pipeline: unknown;
        inputs?: unknown;
        executionOverrides?: unknown;
      }>(
        await api.post("/api/execution/publish-canvas", { pipelineId: id, executionOverrides: {} }),
        `publish pipeline ${id}`,
      );
      const publishedPipeline = PipelineDefinitionSchema.parse(publishedRaw.pipeline);
      const mergedInputs = ExecutionPortValuesSchema.parse({
        ...ExecutionPortValuesSchema.parse(publishedRaw.inputs ?? {}),
        ...inputs,
      });
      const executionOverrides = ExecutionOverridesSchema.parse(
        publishedRaw.executionOverrides ?? {},
      );
      const requestId = randomUUID();
      const receipt = RunRequestReceiptSchema.parse(
        assertApiOk(
          await api.post("/api/execution/run-requests", {
            apiVersion: publishedPipeline.apiVersion,
            requestId,
            pipelineId: publishedPipeline.id,
            expectedRevision: publishedPipeline.revision,
            inputs: mergedInputs,
            executionOverrides,
            deliveryRequirements: [],
          }),
          `run pipeline ${id}`,
        ),
      );
      const globalOpts = getGlobalOptions();
      const jobUrl =
        receipt.state === "accepted"
          ? buildJobPreviewUrl(receipt.jobId, {
              webUrl: opts.webUrl ?? globalOpts.webUrl,
              remoteName: globalOpts.remote,
            })
          : null;
      const payload = {
        ok: receipt.state === "accepted",
        pipelineId: publishedPipeline.id,
        requestId: receipt.requestId,
        state: receipt.state,
        ...(receipt.state === "accepted" ? { jobId: receipt.jobId, jobUrl } : {}),
      };
      if (globalOpts.json) {
        console.log(JSON.stringify(payload, null, 2));
      } else if (receipt.state === "accepted") {
        console.log(`Started pipeline "${publishedPipeline.name}" -> job ${receipt.jobId}`);
        console.log(`Job URL: ${jobUrl}`);
      } else {
        console.log(`Run request ${receipt.requestId} returned state: ${receipt.state}`);
      }
    });

  pipelinesCmd
    .command("url <id>")
    .description("Print the Web/Desktop canvas preview URL for a pipeline")
    .option("--web-url <url>", "Web client base URL override")
    .action((id: string, opts: { webUrl?: string }) => {
      const globalOpts = getGlobalOptions();
      const previewUrl = buildPipelinePreviewUrl(id, {
        webUrl: opts.webUrl ?? globalOpts.webUrl,
        remoteName: globalOpts.remote,
      });
      if (globalOpts.json) {
        console.log(JSON.stringify({ pipelineId: id, previewUrl }, null, 2));
      } else {
        console.log(previewUrl);
      }
    });
};
