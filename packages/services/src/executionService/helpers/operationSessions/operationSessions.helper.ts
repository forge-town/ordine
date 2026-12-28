import type { ExecutionNodeAttemptRecord } from "@repo/db-schema";
import type {
  ExecutionArtifact,
  ExecutionEvent,
  OperationSession,
  PreparedRun,
} from "@repo/schemas";

type Attempt = Pick<
  ExecutionNodeAttemptRecord,
  | "id"
  | "nodeId"
  | "iteration"
  | "attemptNumber"
  | "state"
  | "inputs"
  | "outputs"
  | "error"
  | "startedAt"
  | "finishedAt"
>;

type Diagnostic = Pick<ExecutionEvent, "jobId" | "nodeId" | "attemptId" | "type" | "payload">;

const attemptMetrics = (event: Diagnostic | undefined, executor: OperationSession["executor"]) => {
  if (!event) return {};
  const { payload } = event;
  if (
    executor === "agent" &&
    event.type === "runtime_event" &&
    payload["type"] === "session" &&
    payload["phase"] === "created"
  ) {
    const id = payload["id"];

    return typeof id === "string" && id.length > 0 && id.length <= 256
      ? { nativeSessionId: id }
      : {};
  }
  if (executor !== "script" || event.type !== "process_result") return {};
  const start = payload["startedAt"];
  const end = payload["endedAt"];
  const verificationMs = payload["verificationMs"];
  const duration =
    typeof start === "string" && typeof end === "string"
      ? Date.parse(end) - Date.parse(start)
      : Number.NaN;

  return {
    ...(Number.isSafeInteger(duration) && duration >= 0 ? { processMs: duration } : {}),
    ...(typeof verificationMs === "number" &&
    Number.isSafeInteger(verificationMs) &&
    verificationMs >= 0
      ? { verificationMs }
      : {}),
  };
};

export const operationSessions = (
  jobId: string,
  prepared: Pick<PreparedRun, "pipeline" | "operations">,
  attempts: readonly Attempt[],
  artifacts: readonly ExecutionArtifact[],
  diagnostics: readonly Diagnostic[] = [],
): OperationSession[] => {
  const sessions = new Map<string, OperationSession>();
  const nodes = new Map(prepared.pipeline.graph.nodes.map((node) => [node.id, node.operation]));
  const operations = new Map(
    prepared.operations.map((operation) => [operation.id + ":" + operation.revision, operation]),
  );
  const files = new Map<string, string[]>();
  for (const artifact of artifacts) {
    if (artifact.state !== "published" || artifact.jobId !== jobId) continue;
    const ids = files.get(artifact.attemptId) ?? [];
    ids.push(artifact.artifactId);
    files.set(artifact.attemptId, ids);
  }
  const events = new Map<string, Diagnostic>();
  for (const event of diagnostics) {
    if (event.jobId !== jobId || !event.attemptId) continue;
    if (
      event.type === "process_result" ||
      (event.type === "runtime_event" && event.payload["type"] === "session")
    )
      events.set(event.attemptId, event);
  }
  for (const row of attempts) {
    const ref = nodes.get(row.nodeId);
    const operation = ref && operations.get(ref.operationId + ":" + ref.revision);
    if (!operation) throw new Error("Attempt has no operation in the approved snapshot");
    const id = [jobId, row.nodeId, row.iteration].map(String).map(encodeURIComponent).join("/");
    const session: OperationSession = sessions.get(id) ?? {
      id,
      nodeId: row.nodeId,
      iteration: row.iteration,
      operationId: operation.id,
      operationName: operation.name,
      purpose: operation.description,
      requiredOutputs: operation.outputPorts.filter((port) => port.required).map((port) => port.id),
      operationRevision: operation.revision,
      executor: operation.executor.kind,
      attempts: [],
    };
    const event = events.get(row.id);
    session.attempts.push({
      ...attemptMetrics(event?.nodeId === row.nodeId ? event : undefined, session.executor),
      id: row.id,
      number: row.attemptNumber,
      state: row.state,
      startedAt: row.startedAt?.toISOString() ?? null,
      finishedAt: row.finishedAt?.toISOString() ?? null,
      inputPorts: Object.keys(row.inputs),
      outputPorts: Object.keys(row.outputs ?? {}),
      error: row.error,
      artifactIds: files.get(row.id) ?? [],
    });
    sessions.set(id, session);
  }
  const ordered = [...sessions.values()];
  for (const session of ordered) session.attempts.sort((a, b) => a.number - b.number);

  return ordered.sort((a, b) =>
    (a.attempts[0]?.startedAt ?? "~").localeCompare(b.attempts[0]?.startedAt ?? "~"),
  );
};
