import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { okAsync } from "neverthrow";
import type { ExecutionPortDefinition } from "@repo/schemas";
import type { ExecutionActorContext } from "../executionActors";
import {
  buildArtifactOutputInstruction,
  extractArtifactFileReference,
  finalizeAgentPromptOutput,
} from "./resolveAgentArtifact";
import type { ExecutionPromptDependencies } from "./types";

const makeOutputPort = (overrides?: Partial<ExecutionPortDefinition>): ExecutionPortDefinition => ({
  id: "output",
  valueType: "artifact",
  cardinality: "one",
  required: true,
  allowEmpty: false,
  mimeTypes: ["text/html"],
  ...overrides,
});

const makeContext = (output: ExecutionPortDefinition): ExecutionActorContext =>
  ({
    jobId: "job-1",
    attemptId: "attempt-1",
    iteration: 1,
    attemptNumber: 1,
    node: { id: "deliver", failurePolicy: "required" },
    operation: {
      apiVersion: 2,
      id: "op-deliver",
      revision: 1,
      name: "Brief Deliver",
      inputPorts: [],
      outputPorts: [output],
      executor: { kind: "agent", instruction: "deliver", allowedTools: [] },
    },
    artifactContext: {
      lease: { jobId: "job-1", leaseToken: "tok", generation: 1 },
      nodeId: "deliver",
      attemptId: "attempt-1",
      signal: new AbortController().signal,
    },
  }) as unknown as ExecutionActorContext;

describe("resolveAgentArtifact", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    for (const dir of tempDirs.splice(0)) {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("extracts declared marker and registers workspace HTML file directly without LLM token truncation", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ordine-agent-artifact-"));
    tempDirs.push(workspace);
    const largeHtml = `<!DOCTYPE html><html><body>${"A".repeat(120_000)}</body></html>`;
    await writeFile(join(workspace, "本品拍摄建议_单文件版.html"), largeHtml, "utf8");

    const registerProducedFile = vi.fn(() =>
      okAsync({
        artifactId: "art-html-1",
        name: "本品拍摄建议_单文件版.html",
        mimeType: "text/html",
        sizeBytes: Buffer.byteLength(largeHtml),
        sha256: "a".repeat(64),
      }),
    );
    const deps = {
      artifactStore: {
        registerProducedFile,
        writeProduced: vi.fn(),
      },
    } as unknown as ExecutionPromptDependencies;

    const output = makeOutputPort();
    expect(buildArtifactOutputInstruction(output)).toContain("[[ORDINE_ARTIFACT_FILE:");
    expect(
      extractArtifactFileReference(
        "已完成 QA 108/108。\n[[ORDINE_ARTIFACT_FILE: 本品拍摄建议_单文件版.html]]",
      ),
    ).toBe("本品拍摄建议_单文件版.html");

    const values = await finalizeAgentPromptOutput({
      context: makeContext(output),
      dependencies: deps,
      output,
      workspace,
      finalText: "已完成 QA 108/108。\n[[ORDINE_ARTIFACT_FILE: 本品拍摄建议_单文件版.html]]",
    });

    expect(registerProducedFile).toHaveBeenCalledWith(
      expect.objectContaining({ portId: "output" }),
      expect.objectContaining({
        relativePath: "本品拍摄建议_单文件版.html",
        name: "本品拍摄建议_单文件版.html",
        mimeType: "text/html",
      }),
    );
    expect(values).toEqual({
      output: [{ kind: "artifact", artifactId: "art-html-1" }],
    });
  });

  it("discovers workspace deliverable when marker is omitted and rejects path traversal", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "ordine-agent-artifact-fallback-"));
    tempDirs.push(workspace);
    await mkdir(join(workspace, "deliver"), { recursive: true });
    await writeFile(join(workspace, "deliver", "brief.html"), "<!DOCTYPE html></html>", "utf8");

    const registerProducedFile = vi.fn(() =>
      okAsync({
        artifactId: "art-html-2",
        name: "brief.html",
        mimeType: "text/html",
        sizeBytes: 22,
        sha256: "b".repeat(64),
      }),
    );
    const deps = {
      artifactStore: {
        registerProducedFile,
        writeProduced: vi.fn(),
      },
    } as unknown as ExecutionPromptDependencies;

    const output = makeOutputPort();
    const values = await finalizeAgentPromptOutput({
      context: makeContext(output),
      dependencies: deps,
      output,
      workspace,
      finalText: "已完成交付并写入 deliver/brief.html",
    });
    expect(registerProducedFile).toHaveBeenCalledWith(
      expect.objectContaining({ portId: "output" }),
      expect.objectContaining({ relativePath: "deliver/brief.html", name: "brief.html" }),
    );
    expect(values).toEqual({ output: [{ kind: "artifact", artifactId: "art-html-2" }] });

    await expect(
      finalizeAgentPromptOutput({
        context: makeContext(output),
        dependencies: deps,
        output,
        workspace,
        finalText: "[[ORDINE_ARTIFACT_FILE: ../../etc/passwd]]",
      }),
    ).rejects.toThrow("声明的产物文件不存在或超出当前工作区范围");
  });
});
