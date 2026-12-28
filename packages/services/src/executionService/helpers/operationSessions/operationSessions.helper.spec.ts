import { describe, it, expect } from "vitest";
import { operationSessions } from "./operationSessions.helper";
import type { PreparedRun, ExecutionArtifact } from "@repo/schemas";

describe("operationSessions", () => {
  it("keeps retries together, separates loop iterations and runs, and uses the frozen revision", () => {
    const prepared = {
      pipeline: {
        graph: { nodes: [{ id: "node", operation: { operationId: "op", revision: 2 } }] },
      },
      operations: [
        {
          id: "op",
          name: "Review",
          description: "Check spelling",
          outputPorts: [
            { id: "verdict", required: true },
            { id: "notes", required: false },
          ],
          revision: 2,
          executor: { kind: "script" },
        },
      ],
    } as unknown as PreparedRun;
    const first = {
      id: "a",
      nodeId: "node",
      iteration: 1,
      attemptNumber: 1,
      state: "failed" as const,
      inputs: { source: [{ kind: "text" as const, value: "private data" }] },
      outputs: null,
      startedAt: null,
      finishedAt: null,
      error: null,
    };
    const attempts = [
      { ...first, id: "b", attemptNumber: 2, state: "succeeded" as const },
      first,
      { ...first, id: "c", iteration: 2 },
    ];
    const artifacts = [
      { artifactId: "report", attemptId: "b", jobId: "job", state: "published" },
      { artifactId: "hidden", attemptId: "a", jobId: "job", state: "staged" },
    ] as ExecutionArtifact[];
    const coordinate = { jobId: "job", nodeId: "node", attemptId: "b" };
    const measured = {
      ...coordinate,
      type: "process_result",
      payload: {
        verificationMs: 11,
        startedAt: "2026-12-20T00:00:00.000Z",
        endedAt: "2026-12-20T00:00:00.029Z",
        stderr: "private data",
      },
    };
    const sessions = operationSessions("job", prepared, attempts, artifacts, [
      measured,
      { ...measured, attemptId: "c", jobId: "other" },
      { ...measured, attemptId: "a", nodeId: "other" },
    ]);
    expect(sessions[0]?.attempts[1]).toMatchObject({ verificationMs: 11, processMs: 29 });
    expect(sessions[0]?.attempts[0]?.processMs).toBeUndefined();
    expect(sessions[1]?.attempts[0]?.processMs).toBeUndefined();
    const agent = {
      ...prepared,
      operations: prepared.operations.map((operation) => ({
        ...operation,
        executor: { kind: "agent" as const, instruction: "Review", allowedTools: [] },
      })),
    };
    const replay = operationSessions(
      "job",
      agent,
      attempts,
      [],
      [
        {
          ...coordinate,
          type: "runtime_event",
          payload: { type: "session", phase: "created", id: "thread-1" },
        },
        { ...coordinate, type: "runtime_event", payload: { type: "text", id: "private data" } },
      ],
    );
    expect(replay[0]?.attempts[1]?.nativeSessionId).toBe("thread-1");
    expect(replay[0]?.attempts[0]?.nativeSessionId).toBeUndefined();
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toMatchObject({
      operationName: "Review",
      purpose: "Check spelling",
      requiredOutputs: ["verdict"],
      operationRevision: 2,
      iteration: 1,
      attempts: [
        { id: "a", state: "failed", artifactIds: [] },
        { id: "b", artifactIds: ["report"] },
      ],
    });
    expect(sessions[1]?.id).not.toEqual(sessions[0]?.id);
    expect(operationSessions("another", prepared, attempts, [])[0]?.id).not.toEqual(
      sessions[0]?.id,
    );
    expect(JSON.stringify(sessions)).not.toContain("private data");
  });
});
