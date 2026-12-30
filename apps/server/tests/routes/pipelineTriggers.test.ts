import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { okAsync } from "neverthrow";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiKeysStore } from "../../src/lib/apiKeysStore";

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  prepare: vi.fn(),
  getJob: vi.fn(),
  getJobResult: vi.fn(),
}));

vi.mock("../../src/services", () => ({
  pipelinesService: { getById: mocks.getById },
  canvasExecutionPublisher: { prepare: mocks.prepare },
}));

vi.mock("../../src/integrations/executionGateway", () => ({
  executionGateway: {
    getJob: mocks.getJob,
    getJobResult: mocks.getJobResult,
  },
}));

import { pipelineTriggersRoutes } from "../../src/routes/pipelineTriggers";

describe("pipelineTriggersRoutes API Key enforcement", () => {
  const originalDataDir = process.env.ORDINE_DATA_DIR;
  const tempDirs: string[] = [];

  beforeEach(async () => {
    vi.clearAllMocks();
    const dir = await mkdtemp(join(tmpdir(), "ordine-triggers-auth-"));
    tempDirs.push(dir);
    process.env.ORDINE_DATA_DIR = dir;

    mocks.getById.mockResolvedValue({
      id: "pipe-1",
      name: "Test Pipeline",
      nodes: [
        {
          id: "start-1",
          type: "start",
          data: {
            nodeType: "start",
            label: "Start",
            triggerType: "http",
            httpMethod: "POST",
            httpAuthMode: "none",
            payloadFormat: "json",
          },
        },
      ],
      edges: [],
    });
    mocks.prepare.mockResolvedValue(
      okAsync({
        state: "accepted",
        requestId: "req-1",
        jobId: "job-1",
      }),
    );
    mocks.getJob.mockReturnValue(
      okAsync({
        id: "job-1",
        state: "succeeded",
      }),
    );
    mocks.getJobResult.mockReturnValue(
      okAsync({
        outputs: { summary: "done" },
        artifacts: [],
      }),
    );
  });

  afterEach(async () => {
    if (originalDataDir === undefined) {
      delete process.env.ORDINE_DATA_DIR;
    } else {
      process.env.ORDINE_DATA_DIR = originalDataDir;
    }
    await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });

  it("blocks external triggers when no API Key has been created in Settings", async () => {
    const res = await pipelineTriggersRoutes.request("/pipe-1", {
      method: "POST",
      body: JSON.stringify({ hello: "world" }),
    });

    expect(res.status).toBe(401);
    expect(mocks.prepare).not.toHaveBeenCalled();
  });

  it("rejects missing or disabled API Keys and accepts a valid enabled API Key", async () => {
    const created = await apiKeysStore.createKey("Mac Mini");

    const missingKeyRes = await pipelineTriggersRoutes.request("/pipe-1", {
      method: "POST",
      body: JSON.stringify({ hello: "world" }),
    });
    expect(missingKeyRes.status).toBe(401);

    const wrongKeyRes = await pipelineTriggersRoutes.request("/pipe-1", {
      method: "POST",
      headers: { Authorization: "Bearer ord_sk_invalid" },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(wrongKeyRes.status).toBe(401);

    const okRes = await pipelineTriggersRoutes.request("/pipe-1", {
      method: "POST",
      headers: { Authorization: `Bearer ${created.secret}` },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(okRes.status).toBe(202);
    expect(await okRes.json()).toEqual(
      expect.objectContaining({
        status: "accepted",
        jobId: "job-1",
        statusUrl: "/api/triggers/jobs/job-1",
        resultUrl: "/api/triggers/jobs/job-1/result",
      }),
    );

    const statusRes = await pipelineTriggersRoutes.request("/jobs/job-1", {
      headers: { "X-Ordine-Api-Key": created.secret },
    });
    expect(statusRes.status).toBe(200);

    const resultRes = await pipelineTriggersRoutes.request("/jobs/job-1/result", {
      headers: { Authorization: `Bearer ${created.secret}` },
    });
    expect(resultRes.status).toBe(200);

    await apiKeysStore.updateKey(created.key.id, { enabled: false });
    const disabledRes = await pipelineTriggersRoutes.request("/pipe-1", {
      method: "POST",
      headers: { Authorization: `Bearer ${created.secret}` },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(disabledRes.status).toBe(401);
  });

  it("requires X-Ordine-Webhook-Token when start node uses webhook_token auth mode", async () => {
    const created = await apiKeysStore.createKey("Webhook Caller");
    mocks.getById.mockResolvedValue({
      id: "pipe-webhook",
      name: "Webhook Pipeline",
      nodes: [
        {
          id: "start-1",
          type: "start",
          data: {
            nodeType: "start",
            label: "Start",
            triggerType: "http",
            httpMethod: "POST",
            httpAuthMode: "webhook_token",
            webhookToken: "whsec_expected_token",
            payloadFormat: "json",
          },
        },
      ],
      edges: [],
    });

    const missingWebhookRes = await pipelineTriggersRoutes.request("/pipe-webhook", {
      method: "POST",
      headers: { Authorization: `Bearer ${created.secret}` },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(missingWebhookRes.status).toBe(401);

    const wrongWebhookRes = await pipelineTriggersRoutes.request("/pipe-webhook", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${created.secret}`,
        "X-Ordine-Webhook-Token": "whsec_wrong",
      },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(wrongWebhookRes.status).toBe(401);

    const okWebhookRes = await pipelineTriggersRoutes.request("/pipe-webhook", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${created.secret}`,
        "X-Ordine-Webhook-Token": "whsec_expected_token",
      },
      body: JSON.stringify({ hello: "world" }),
    });
    expect(okWebhookRes.status).toBe(202);
  });
});
