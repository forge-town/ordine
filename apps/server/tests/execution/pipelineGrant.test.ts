import { describe, expect, it } from "vitest";
import { type PreparedRun } from "@repo/schemas";
import {
  checkPipelineGrant,
  pipelineFingerprint,
  PipelineGrantSchema,
} from "../../src/execution/pipelineGrant";

const run = {
  apiVersion: 2,
  subjectId: "service",
  workspaceId: "local",
  pipeline: { id: "inspect", revision: 1, graph: {} },
  operations: [{ id: "analysis", revision: 1, executor: { kind: "script", source: "safe" } }],
  resolvedNodes: { node: { model: "vision", executableSha256: "abc" } },
  credentialRefs: ["company"],
  deliveryRequirements: [],
  inputs: {},
  inputArtifacts: [],
} as unknown as PreparedRun;
const grant = PipelineGrantSchema.parse({
  subjectId: "service",
  workspaceId: "local",
  token: "a".repeat(43),
  pipelines: [{ id: "inspect", revision: 1, fingerprint: pipelineFingerprint(run) }],
});
describe("application grant", () => {
  it("allows fresh material for the same prepared configuration", () => {
    expect(
      checkPipelineGrant(grant, {
        ...run,
        inputs: { video: [{ kind: "artifact", artifactId: "new" }] },
      }),
    ).toBe(pipelineFingerprint(run));
  });
  it("keeps the original approval flow for other identities", () => {
    expect(checkPipelineGrant(grant, { ...run, subjectId: "owner" })).toBeUndefined();
  });
  it.each([
    { workspaceId: "other" },
    { pipeline: { ...run.pipeline, revision: 2 } },
    { pipeline: { ...run.pipeline, id: "other" } },
    { operations: [] },
    { credentialRefs: ["other"] },
    { resolvedNodes: { node: { model: "different" } } },
    { resolvedNodes: { node: { model: "vision", executableSha256: "xyz" } } },
  ])("rejects drift %#", (change) => {
    expect(checkPipelineGrant(grant, { ...run, ...change } as PreparedRun)).toBe(false);
  });
});
