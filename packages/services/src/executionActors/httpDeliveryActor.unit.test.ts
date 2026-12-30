import { createServer } from "node:http";
import { okAsync } from "neverthrow";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { OperationRevisionSchema, RuntimeNodeSchema } from "@repo/schemas";
import { createExecutionActors } from "./createExecutionActors";

const makeActor = () => {
  const htmlBytes = new TextEncoder().encode(
    "<!DOCTYPE html><html><body><h1>OK</h1></body></html>",
  );
  const artifactId = "11111111-1111-4111-8111-111111111111";

  return createExecutionActors({
    artifactStore: {
      createAttemptWorkspace: () => okAsync("/tmp"),
      readForExecution: () =>
        okAsync({
          bytes: htmlBytes,
          offset: 0,
          totalSizeBytes: htmlBytes.byteLength,
          metadata: {
            artifactId,
            jobId: "00000000-0000-4000-8000-000000000001",
            nodeId: "output-node",
            portId: "file",
            attemptId: "00000000-0000-4000-8000-000000000002",
            name: "brief.html",
            mimeType: "text/html",
            sizeBytes: htmlBytes.byteLength,
            sha256: "a".repeat(64),
            state: "published",
            createdAt: new Date(0).toISOString(),
          },
        }),
      writeProduced: (() => {
        throw new Error("not used");
      }) as never,
      registerProducedFile: (() => {
        throw new Error("not used");
      }) as never,
    },
  });
};

describe("http_delivery builtin actor", () => {
  const received: Array<{
    method: string;
    headers: Record<string, string | string[] | undefined>;
    body: string;
  }> = [];
  const serverState: { baseUrl: string; close?: () => Promise<void> } = { baseUrl: "" };

  beforeAll(async () => {
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => {
        const body = Buffer.concat(chunks).toString("utf8");
        received.push({ method: req.method ?? "", headers: req.headers, body });
        if (req.url === "/fail") {
          res.writeHead(500, { "Content-Type": "text/plain" });
          res.end("upstream error");

          return;
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ received: true }));
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Server failed to bind");
    serverState.baseUrl = `http://127.0.0.1:${address.port}`;
    serverState.close = () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
  });

  afterAll(async () => {
    await serverState.close?.();
  });

  it("reads an upstream HTML artifact and delivers it via HTTP POST json_envelope", async () => {
    received.length = 0;
    const actor = makeActor();
    const jobId = "00000000-0000-4000-8000-000000000001";
    const attemptId = "00000000-0000-4000-8000-000000000003";
    const signal = new AbortController().signal;

    const operation = OperationRevisionSchema.parse({
      apiVersion: 2,
      id: "end:finish",
      revision: 1,
      name: "Webhook Delivery",
      inputPorts: [{ id: "input", valueType: "artifact", cardinality: "one", required: true }],
      outputPorts: [{ id: "result", valueType: "json", cardinality: "one", required: true }],
      executor: {
        kind: "builtin",
        name: "http_delivery",
        config: {
          deliveryMode: "both",
          httpUrl: `${serverState.baseUrl}/hook`,
          httpMethod: "POST",
          httpHeaders: { "X-Custom-Header": "ordine-e2e" },
          httpBodyMode: "json_envelope",
          httpTimeoutMs: 5000,
        },
      },
    });
    const node = RuntimeNodeSchema.parse({
      id: "finish",
      operation: { operationId: "end:finish", revision: 1 },
      failurePolicy: "required",
    });

    const outcome = await actor.execute({
      jobId,
      node,
      operation,
      resolved: {
        executorKind: "builtin",
        timeouts: {
          activeRunTimeoutMs: 60_000,
          firstOutputTimeoutMs: 10_000,
          inactivityTimeoutMs: 10_000,
          waitingTimeoutMs: 60_000,
        },
        origins: {},
      },
      inputs: {
        input: [{ kind: "artifact", artifactId: "11111111-1111-4111-8111-111111111111" }],
      },
      attemptId,
      iteration: 1,
      attemptNumber: 1,
      sharedContext: "",
      signal,
      artifactContext: {
        lease: {
          workspaceId: "local",
          subjectId: "owner",
          jobId,
          executorId: "exec-1",
          generation: 1,
        },
        nodeId: "finish",
        attemptId,
        signal,
      },
    });

    expect(outcome.isOk()).toBe(true);
    expect(received).toHaveLength(1);
    expect(received[0]!.method).toBe("POST");
    expect(received[0]!.headers["x-custom-header"]).toBe("ordine-e2e");
    const payload = JSON.parse(received[0]!.body) as {
      content: string;
      artifact: { name: string; mimeType: string };
    };
    expect(payload.artifact.name).toBe("brief.html");
    expect(payload.artifact.mimeType).toBe("text/html");
    expect(payload.content).toContain("<h1>OK</h1>");
  });

  it("fails hard when HTTP delivery returns 500 and failurePolicy is required", async () => {
    const actor = makeActor();
    const jobId = "00000000-0000-4000-8000-000000000001";
    const attemptId = "00000000-0000-4000-8000-000000000004";
    const signal = new AbortController().signal;

    const operation = OperationRevisionSchema.parse({
      apiVersion: 2,
      id: "end:finish",
      revision: 1,
      name: "Webhook Delivery",
      inputPorts: [{ id: "input", valueType: "text", cardinality: "one", required: true }],
      outputPorts: [{ id: "result", valueType: "json", cardinality: "one", required: true }],
      executor: {
        kind: "builtin",
        name: "http_delivery",
        config: {
          deliveryMode: "http",
          httpUrl: `${serverState.baseUrl}/fail`,
          httpMethod: "POST",
          httpHeaders: {},
          httpBodyMode: "raw_content",
          httpTimeoutMs: 5000,
        },
      },
    });
    const node = RuntimeNodeSchema.parse({
      id: "finish",
      operation: { operationId: "end:finish", revision: 1 },
      failurePolicy: "required",
    });

    const outcome = await actor.execute({
      jobId,
      node,
      operation,
      resolved: {
        executorKind: "builtin",
        timeouts: {
          activeRunTimeoutMs: 60_000,
          firstOutputTimeoutMs: 10_000,
          inactivityTimeoutMs: 10_000,
          waitingTimeoutMs: 60_000,
        },
        origins: {},
      },
      inputs: { input: [{ kind: "text", value: "hello" }] },
      attemptId,
      iteration: 1,
      attemptNumber: 1,
      sharedContext: "",
      signal,
      artifactContext: {
        lease: {
          workspaceId: "local",
          subjectId: "owner",
          jobId,
          executorId: "exec-1",
          generation: 1,
        },
        nodeId: "finish",
        attemptId,
        signal,
      },
    });

    expect(outcome.isErr()).toBe(true);
    if (outcome.isErr()) {
      expect(outcome.error.code).toBe("HTTP_DELIVERY_FAILED");
    }
  });
});
