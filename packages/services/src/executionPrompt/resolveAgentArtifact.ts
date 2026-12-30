import { readdir, realpath, stat } from "node:fs/promises";
import { basename, extname, isAbsolute, join, relative, resolve } from "node:path";
import { err, ok, ResultAsync, type Result as Outcome } from "neverthrow";
import { validatePortValues } from "@repo/pipeline-engine";
import {
  ExecutionArtifactNameSchema,
  ExecutionPortValuesSchema,
  type ExecutionError,
  type ExecutionPortDefinition,
  type ExecutionPortValues,
} from "@repo/schemas";
import type { ExecutionActorContext } from "../executionActors";
import { ExecutionPromptError, parsePromptJson, requirePromptResult } from "./errors";
import { evaluateOperationExpectation } from "./evaluateOperationExpectation";
import type { ExecutionPromptDependencies } from "./types";

export const ARTIFACT_FILE_MARKER_NAME = "ORDINE_ARTIFACT_FILE";
const ARTIFACT_FILE_MARKER_REGEX = /\[\[ORDINE_ARTIFACT_FILE:\s*([^\]]+?)\s*\]\]/iu;

const MIME_TO_EXTENSIONS: Record<string, readonly string[]> = {
  "text/html": [".html", ".htm"],
  "text/markdown": [".md", ".markdown"],
  "text/x-markdown": [".md", ".markdown"],
  "application/json": [".json"],
  "text/csv": [".csv"],
  "application/yaml": [".yaml", ".yml"],
  "text/yaml": [".yaml", ".yml"],
  "application/xml": [".xml"],
  "text/xml": [".xml"],
  "text/plain": [".txt", ".md", ".html"],
  "application/pdf": [".pdf"],
  "video/mp4": [".mp4"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
};

const EXTENSION_TO_MIME: Record<string, string> = {
  ".html": "text/html",
  ".htm": "text/html",
  ".md": "text/markdown",
  ".markdown": "text/markdown",
  ".json": "application/json",
  ".csv": "text/csv",
  ".yaml": "application/yaml",
  ".yml": "application/yaml",
  ".xml": "application/xml",
  ".txt": "text/plain",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

const IGNORED_SCAN_DIRS = new Set([
  ".git",
  "node_modules",
  "codex-home",
  "tmp",
  "appdata",
  "__pycache__",
]);

const sanitizeArtifactName = (candidate: string, fallbackExt: string): string => {
  const base = basename(candidate).trim();
  if (ExecutionArtifactNameSchema.safeParse(base).success) return base;
  const cleaned = base
    .replaceAll(/[\\/:*?"<>|\p{Cc}]/gu, "_")
    .replaceAll(/[. ]+$/gu, "")
    .trim();
  const normalized = cleaned.length > 0 ? cleaned : `output${fallbackExt}`;

  return ExecutionArtifactNameSchema.safeParse(normalized).success
    ? normalized
    : `output${fallbackExt}`;
};

export const extractArtifactFileReference = (rawText: string): string | null => {
  const match = ARTIFACT_FILE_MARKER_REGEX.exec(rawText);
  const rawPath = match?.[1]?.trim().replaceAll(/^["'`]|["'`]$/gu, "");

  return rawPath && rawPath.length > 0 ? rawPath : null;
};

export const buildArtifactOutputInstruction = (output: ExecutionPortDefinition): string => {
  if (output.valueType !== "artifact") return "";
  const mimeHint = output.mimeTypes?.length ? output.mimeTypes.join(", ") : "file";

  return [
    "File Artifact Output Contract:",
    `This step delivers a file artifact (${mimeHint}) directly from your working directory (workspace).`,
    "DO NOT paste large file contents, complete HTML documents, or base64 media into your final text reply.",
    "Write the complete deliverable file inside your current working directory, verify it on disk, and declare its workspace-relative path on its own line in your final reply:",
    "[[ORDINE_ARTIFACT_FILE: <relative/path/to/file>]]",
    "Keep your final text reply concise (summary + the marker line above).",
  ].join("\n");
};

const toWorkspaceRelativePath = async (
  workspace: string,
  candidatePath: string,
): Promise<string | null> => {
  const canonicalWorkspace = await ResultAsync.fromPromise(realpath(workspace), () =>
    resolve(workspace),
  ).unwrapOr(resolve(workspace));
  const resolvedCandidate = isAbsolute(candidatePath)
    ? resolve(candidatePath)
    : resolve(canonicalWorkspace, candidatePath);
  const canonicalCandidate = await ResultAsync.fromPromise(
    realpath(resolvedCandidate),
    () => null,
  ).unwrapOr(null);
  if (!canonicalCandidate) return null;

  const rel = relative(canonicalWorkspace, canonicalCandidate);
  if (!rel || rel === "." || rel.startsWith("..") || isAbsolute(rel)) return null;

  const fileStat = await ResultAsync.fromPromise(stat(canonicalCandidate), () => null).unwrapOr(
    null,
  );
  if (!fileStat || !fileStat.isFile() || fileStat.size <= 0) return null;

  return rel.replaceAll("\\", "/");
};

const collectCandidateFiles = async (
  root: string,
  currentDir: string,
  depth: number,
  allowedExtensions: ReadonlySet<string>,
  results: Array<{ relativePath: string; mtimeMs: number; size: number }>,
): Promise<void> => {
  if (depth > 3) return;
  const entries = await ResultAsync.fromPromise(
    readdir(currentDir, { withFileTypes: true }),
    () => [],
  ).unwrapOr([]);

  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const fullPath = join(currentDir, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_SCAN_DIRS.has(entry.name)) continue;
      await collectCandidateFiles(root, fullPath, depth + 1, allowedExtensions, results);
      continue;
    }
    if (!entry.isFile()) continue;
    const ext = extname(entry.name).toLowerCase();
    if (allowedExtensions.size > 0 && !allowedExtensions.has(ext)) continue;
    const info = await ResultAsync.fromPromise(stat(fullPath), () => null).unwrapOr(null);
    if (!info || info.size <= 0) continue;
    results.push({
      relativePath: relative(root, fullPath).replaceAll("\\", "/"),
      mtimeMs: info.mtimeMs,
      size: info.size,
    });
  }
};

const deliverablePriorityScore = (rel: string): number => {
  if (!rel.includes("/")) return 3;
  if (rel.startsWith("deliver/")) return 2;
  if (rel.startsWith("out/") || rel.startsWith("out_")) return 1;

  return 0;
};

const discoverFallbackArtifactFile = async (
  workspace: string,
  mimeTypes: readonly string[] | undefined,
): Promise<string | null> => {
  const allowedExtensions = new Set<string>();
  for (const mime of mimeTypes ?? []) {
    for (const ext of MIME_TO_EXTENSIONS[mime.toLowerCase()] ?? []) {
      allowedExtensions.add(ext);
    }
  }
  const found: Array<{ relativePath: string; mtimeMs: number; size: number }> = [];
  await collectCandidateFiles(workspace, workspace, 0, allowedExtensions, found);
  if (found.length === 0) return null;

  found.sort((a, b) => {
    const scoreDiff =
      deliverablePriorityScore(b.relativePath) - deliverablePriorityScore(a.relativePath);
    if (scoreDiff !== 0) return scoreDiff;
    if (Math.abs(b.mtimeMs - a.mtimeMs) > 500) return b.mtimeMs - a.mtimeMs;

    return b.size - a.size;
  });

  return found[0]?.relativePath ?? null;
};

export const finalizeAgentPromptOutput = async (options: {
  context: ExecutionActorContext;
  dependencies: ExecutionPromptDependencies;
  output: ExecutionPortDefinition;
  workspace: string;
  finalText: string;
  onGateWarning?: (error: ExecutionError) => void;
}): Promise<ExecutionPortValues> => {
  const { context, dependencies, output, workspace, finalText, onGateWarning } = options;

  if (output.valueType === "artifact") {
    const trimmed = finalText.trim();
    if (trimmed.length > 0) {
      const gateOutcome = evaluateOperationExpectation({
        outputValueType: "text",
        rawText: trimmed,
      });
      if (gateOutcome.isErr()) {
        if (context.node.failurePolicy === "required") {
          throw new ExecutionPromptError(
            gateOutcome.error.code,
            gateOutcome.error.message,
            gateOutcome.error.stage,
          );
        }
        onGateWarning?.(gateOutcome.error);
      }
    }

    const declaredRef = extractArtifactFileReference(finalText);
    const resolvedRelativePath = declaredRef
      ? await toWorkspaceRelativePath(workspace, declaredRef)
      : await discoverFallbackArtifactFile(workspace, output.mimeTypes);

    if (declaredRef && !resolvedRelativePath) {
      throw new ExecutionPromptError(
        "ARTIFACT_NOT_FOUND",
        `声明的产物文件不存在或超出当前工作区范围：${declaredRef}`,
        "artifact",
      );
    }

    const preferredMime = output.mimeTypes?.[0] ?? "application/octet-stream";
    const fallbackExt = MIME_TO_EXTENSIONS[preferredMime.toLowerCase()]?.[0] ?? ".txt";

    const registered = resolvedRelativePath
      ? requirePromptResult(
          await dependencies.artifactStore.registerProducedFile(
            { ...context.artifactContext, portId: output.id },
            {
              relativePath: resolvedRelativePath,
              name: sanitizeArtifactName(resolvedRelativePath, fallbackExt),
              mimeType:
                output.mimeTypes?.[0] ??
                EXTENSION_TO_MIME[extname(resolvedRelativePath).toLowerCase()] ??
                "application/octet-stream",
            },
          ),
        )
      : trimmed.length > 0
        ? requirePromptResult(
            await dependencies.artifactStore.writeProduced(
              { ...context.artifactContext, portId: output.id },
              {
                name: sanitizeArtifactName(`${output.id}${fallbackExt}`, fallbackExt),
                mimeType: preferredMime,
                bytes: new TextEncoder().encode(finalText),
              },
            ),
          )
        : null;

    if (!registered) {
      throw new ExecutionPromptError(
        "OPERATION_OUTPUT_EMPTY",
        "未在工作区找到有效的文件产物，请将交付文件写入当前工作区并通过 [[ORDINE_ARTIFACT_FILE: 路径]] 声明。",
        "artifact",
      );
    }

    const parsedValues = ExecutionPortValuesSchema.safeParse({
      [output.id]: [{ kind: "artifact", artifactId: registered.artifactId }],
    });
    if (!parsedValues.success) {
      throw new ExecutionPromptError(
        "PROMPT_OUTPUT_INVALID",
        "Agent artifact output violates the execution port contract.",
      );
    }

    return requirePromptResult(
      await validatePortValues(
        context.operation.outputPorts,
        parsedValues.data,
        async (
          artifactId,
        ): Promise<
          Outcome<
            { artifactId: string; mimeType: string; sizeBytes: number; sha256: string },
            ExecutionError
          >
        > => {
          if (artifactId !== registered.artifactId) {
            return err({
              code: "ARTIFACT_NOT_FOUND",
              message: "Registered artifact identity mismatch.",
              stage: "artifact",
              retryable: false,
            });
          }

          return ok({
            artifactId: registered.artifactId,
            mimeType: registered.mimeType,
            sizeBytes: registered.sizeBytes,
            sha256: registered.sha256,
          });
        },
      ).mapErr((error) => new ExecutionPromptError(error.code, error.message, error.stage)),
    );
  }

  const parsedJson = output.valueType === "json" ? parsePromptJson(finalText) : undefined;
  const gateOutcome = evaluateOperationExpectation({
    outputValueType: output.valueType === "json" ? "json" : "text",
    rawText: finalText,
    parsedJson,
  });
  if (gateOutcome.isErr()) {
    if (context.node.failurePolicy === "required") {
      throw new ExecutionPromptError(
        gateOutcome.error.code,
        gateOutcome.error.message,
        gateOutcome.error.stage,
      );
    }
    onGateWarning?.(gateOutcome.error);
  }

  const parsedValues = ExecutionPortValuesSchema.safeParse({
    [output.id]: [
      output.valueType === "json"
        ? { kind: "json", value: parsedJson }
        : { kind: "text", value: finalText },
    ],
  });
  if (!parsedValues.success) {
    throw new ExecutionPromptError(
      "PROMPT_OUTPUT_INVALID",
      "Prompt response violates the typed inline output contract.",
    );
  }

  return requirePromptResult(
    await validatePortValues(
      context.operation.outputPorts,
      parsedValues.data,
      async (): Promise<Outcome<never, ExecutionError>> =>
        err({
          code: "PROMPT_CONTRACT_UNSUPPORTED",
          message: "Prompt output cannot contain artifacts.",
          stage: "validation",
          retryable: false,
        }),
    ).mapErr((error) => new ExecutionPromptError(error.code, error.message, error.stage)),
  );
};
