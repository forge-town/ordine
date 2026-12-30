import { randomUUID, timingSafeEqual } from "node:crypto";
import { Hono, type Context } from "hono";
import { Result, ResultAsync } from "neverthrow";
import type { ExecutionPortValues, StartNodeData } from "@repo/schemas";
import { getEnv } from "../integrations/env";
import { executionGateway } from "../integrations/executionGateway";
import { apiKeysStore, extractApiKeyHeader } from "../lib/apiKeysStore";
import { canvasExecutionPublisher, pipelinesService } from "../services";
import { resultJson } from "./result";

const TERMINAL_JOB_STATES = new Set([
  "succeeded",
  "failed",
  "cancelled",
  "timed_out",
  "interrupted",
]);
const DEFAULT_WAIT_TIMEOUT_MS = 60_000;
const MAX_WAIT_TIMEOUT_MS = 300_000;
const POLL_INTERVAL_MS = 500;

const safeTokenEqual = (expected: string, actual: string): boolean => {
  const left = Buffer.from(expected, "utf8");
  const right = Buffer.from(actual, "utf8");
  if (left.length !== right.length) return false;

  return timingSafeEqual(left, right);
};

const extractBearerToken = (headerValue: string | undefined): string => {
  if (!headerValue) return "";
  const match = /^Bearer\s+(.+)$/iu.exec(headerValue.trim());

  return match?.[1]?.trim() ?? "";
};

const isInternalAuthorized = (c: Context): boolean => {
  const env = getEnv();
  const desktopToken = c.req.header("X-Desktop-Token")?.trim();
  if (
    env.DESKTOP_AUTH_TOKEN &&
    desktopToken &&
    safeTokenEqual(env.DESKTOP_AUTH_TOKEN, desktopToken)
  )
    return true;
  const bearerToken = extractBearerToken(c.req.header("Authorization"));
  if (
    env.ORDINE_AGENT_API_TOKEN &&
    bearerToken &&
    safeTokenEqual(env.ORDINE_AGENT_API_TOKEN, bearerToken)
  )
    return true;

  return false;
};

type ExternalAuthOutcome =
  | {
      ok: true;
      actor?: { kind: "desktop" | "agent" | "api_key"; id?: string; name: string };
    }
  | { ok: false; message: string };

const authorizeExternalAccess = async (
  c: Context,
  startData?: StartNodeData,
): Promise<ExternalAuthOutcome> => {
  if (isInternalAuthorized(c)) {
    const isDesktop = Boolean(c.req.header("X-Desktop-Token")?.trim());

    return {
      ok: true,
      actor: isDesktop
        ? { kind: "desktop", name: "桌面端触发" }
        : { kind: "agent", name: "智能体调用" },
    };
  }

  const hasEnabledKeys = await apiKeysStore.hasEnabledKeys();
  if (!hasEnabledKeys) {
    return {
      ok: false,
      message: "尚未配置可用的外部访问 API Key，请先在「设置 → API 密钥」中创建并启用密钥。",
    };
  }

  const providedApiKey = extractApiKeyHeader(
    c.req.header("X-Ordine-Api-Key"),
    c.req.header("Authorization"),
  );
  if (!providedApiKey) {
    return {
      ok: false,
      message:
        "缺少 API Key。请通过 Authorization: Bearer <API_KEY> 或 X-Ordine-Api-Key 请求头提供密钥。",
    };
  }

  const matchedKey = await apiKeysStore.verifyKey(providedApiKey);
  if (!matchedKey) {
    return { ok: false, message: "无效或已停用的 API Key。" };
  }

  if (startData?.httpAuthMode === "webhook_token") {
    const configuredWebhookToken = startData.webhookToken?.trim();
    const providedWebhookToken = c.req.header("X-Ordine-Webhook-Token")?.trim();
    if (
      configuredWebhookToken &&
      (!providedWebhookToken || !safeTokenEqual(configuredWebhookToken, providedWebhookToken))
    ) {
      return { ok: false, message: "缺少或无效的 X-Ordine-Webhook-Token。" };
    }
  }

  return {
    ok: true,
    actor: { kind: "api_key", id: matchedKey.id, name: matchedKey.name },
  };
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const handleGetExternalJobStatus = async (c: Context) => {
  const auth = await authorizeExternalAccess(c);
  if (!auth.ok) return c.json({ error: auth.message }, 401);

  const jobId = c.req.param("jobId")?.trim();
  if (!jobId) return c.json({ error: "缺少任务 ID。" }, 400);

  return resultJson(c, await executionGateway.getJob(jobId));
};

const handleGetExternalJobResult = async (c: Context) => {
  const auth = await authorizeExternalAccess(c);
  if (!auth.ok) return c.json({ error: auth.message }, 401);

  const jobId = c.req.param("jobId")?.trim();
  if (!jobId) return c.json({ error: "缺少任务 ID。" }, 400);

  return resultJson(c, await executionGateway.getJobResult(jobId));
};

const handleTrigger = async (c: Context) => {
  const pipelineId = c.req.param("pipelineId")?.trim();
  if (!pipelineId) {
    return c.json({ error: "缺少流水线 ID。" }, 400);
  }

  const baseAuth = await authorizeExternalAccess(c);
  if (!baseAuth.ok) {
    return c.json({ error: baseAuth.message }, 401);
  }

  const pipeline = await pipelinesService.getById(pipelineId);
  if (!pipeline) {
    return c.json({ error: "未找到对应的流水线。" }, 404);
  }

  const startNode = pipeline.nodes.find((node) => node.data.nodeType === "start");
  if (!startNode || startNode.data.nodeType !== "start") {
    return c.json({ error: "该流水线尚未配置 Start 触发节点。" }, 400);
  }

  const startData = startNode.data;
  if (startData.triggerType !== "http") {
    return c.json({ error: "该流水线的 Start 节点未启用 HTTP 接口触发。" }, 403);
  }

  const expectedMethod = startData.httpMethod ?? "POST";
  if (c.req.method.toUpperCase() !== expectedMethod) {
    return c.json({ error: `该触发器仅接受 ${expectedMethod} 请求。` }, 405);
  }

  const nodeAuth = await authorizeExternalAccess(c, startData);
  if (!nodeAuth.ok) {
    return c.json({ error: nodeAuth.message }, 401);
  }

  const rawBodyResult = await ResultAsync.fromPromise(c.req.text(), () => "");
  const rawBody = rawBodyResult.isOk() ? rawBodyResult.value : "";
  const format = startData.payloadFormat ?? "text";

  const payloadInput =
    format === "json"
      ? Result.fromThrowable(
          () => JSON.parse(rawBody.trim() ? rawBody : startData.defaultPayload?.trim() || "{}"),
          () => "请求体不是合法的 JSON。",
        )()
      : Result.fromThrowable(
          () => rawBody || startData.defaultPayload || "",
          () => "无法读取请求体。",
        )();

  if (payloadInput.isErr()) {
    return c.json({ error: payloadInput.error }, 400);
  }

  const inputs: ExecutionPortValues = {
    [`input-${startNode.id}`]: [
      format === "json"
        ? { kind: "json", value: payloadInput.value }
        : { kind: "text", value: String(payloadInput.value) },
    ],
  };

  const requestId = randomUUID();
  const viaRelay = c.req.header("X-Ordine-Relay-Forwarded") === "1";
  const submitted = await canvasExecutionPublisher.prepare({
    pipelineId,
    requestId,
    inputs,
    triggeredBy: {
      kind: "http_trigger",
      label: nodeAuth.actor?.name ?? "HTTP 接口",
      ...(nodeAuth.actor?.id ? { actorId: nodeAuth.actor.id } : {}),
      remote: true,
      viaRelay,
    },
  });

  if (submitted.isErr()) {
    return c.json({ error: submitted.error.message }, 422);
  }

  const receipt = submitted.value;
  if (receipt.state !== "accepted") {
    return c.json(
      {
        status: receipt.state,
        pipelineId,
        requestId: receipt.requestId,
        ...("approvalId" in receipt ? { approvalId: receipt.approvalId } : {}),
      },
      202,
    );
  }

  const jobId = receipt.jobId;
  const waitParam = c.req.query("wait")?.toLowerCase();
  const shouldWait = waitParam === "true" || waitParam === "1";

  if (!shouldWait) {
    return c.json(
      {
        status: "accepted",
        pipelineId,
        requestId: receipt.requestId,
        jobId,
        statusUrl: `/api/triggers/jobs/${jobId}`,
        resultUrl: `/api/triggers/jobs/${jobId}/result`,
      },
      202,
    );
  }

  const requestedTimeout = Number(c.req.query("timeoutMs"));
  const waitTimeoutMs =
    Number.isFinite(requestedTimeout) && requestedTimeout > 0
      ? Math.min(Math.max(Math.trunc(requestedTimeout), 1000), MAX_WAIT_TIMEOUT_MS)
      : DEFAULT_WAIT_TIMEOUT_MS;
  const deadline = Date.now() + waitTimeoutMs;

  while (Date.now() < deadline) {
    const jobResult = await executionGateway.getJob(jobId);
    if (jobResult.isOk() && TERMINAL_JOB_STATES.has(jobResult.value.state)) {
      const resultPayload = await executionGateway.getJobResult(jobId);
      const resultData = resultPayload.isOk() ? resultPayload.value : null;

      return c.json(
        {
          status: jobResult.value.state,
          pipelineId,
          requestId: receipt.requestId,
          jobId,
          outputs: resultData?.outputs ?? {},
          artifacts: resultData?.artifacts ?? [],
          error: jobResult.value.error ?? null,
        },
        jobResult.value.state === "succeeded" ? 200 : 500,
      );
    }
    await sleep(POLL_INTERVAL_MS);
  }

  return c.json(
    {
      status: "running",
      timedOutWaiting: true,
      pipelineId,
      requestId: receipt.requestId,
      jobId,
      statusUrl: `/api/triggers/jobs/${jobId}`,
      resultUrl: `/api/triggers/jobs/${jobId}/result`,
    },
    202,
  );
};

export const pipelineTriggersRoutes = new Hono();
pipelineTriggersRoutes.get("/jobs/:jobId", handleGetExternalJobStatus);
pipelineTriggersRoutes.get("/jobs/:jobId/result", handleGetExternalJobResult);
pipelineTriggersRoutes.post("/:pipelineId", handleTrigger);
pipelineTriggersRoutes.put("/:pipelineId", handleTrigger);
