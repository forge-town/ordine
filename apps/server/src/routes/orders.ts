import { readFile, realpath, stat } from "node:fs/promises";
import { extname, sep } from "node:path";
import { Hono } from "hono";
import { ResultAsync } from "neverthrow";
import {
  CreateOrderInputSchema,
  ReplyOrderInputSchema,
  TERMINAL_ORDER_STATUSES,
  UpdateOrderInputSchema,
  type OrderDeliverableKind,
  type OrderEvent,
} from "@repo/schemas";
import { executionGateway } from "../integrations/executionGateway";
import { resolveLocalNodeDisplayName } from "../lib/nodeIdentity";
import { createServerOrderOrchestrator } from "../lib/orderOrchestrator";
import { ordersStore } from "../lib/ordersStore";
import {
  agentRunsService,
  agentRuntimesService,
  agentsService,
  canvasExecutionPublisher,
  operationExecutionPublisher,
  operationsService,
  pipelinesService,
  skillsService,
} from "../services";
import { validateJson, validationErrorJson } from "./result";

const TERMINAL_STATUS_SET = new Set<string>(TERMINAL_ORDER_STATUSES);
const MAX_DELIVERABLE_PREVIEW_BYTES = 256 * 1024;

const resolveDeliverablePreviewKind = (
  name: string,
  kind: OrderDeliverableKind,
): OrderDeliverableKind => {
  if (kind !== "file") return kind;
  const ext = extname(name).toLowerCase();
  if (ext === ".html" || ext === ".htm") return "html";
  if (ext === ".md" || ext === ".markdown") return "markdown";
  if (ext === ".json") return "json";
  if (ext === ".txt" || ext === ".csv" || ext === ".log") return "text";

  return kind;
};

const encodeSseEvent = (event: OrderEvent): Uint8Array =>
  new TextEncoder().encode(
    `id: ${event.sequence}\nevent: order_event\ndata: ${JSON.stringify(event)}\n\n`,
  );

export const orderOrchestrator = createServerOrderOrchestrator({
  agentRunsService: agentRunsService as never,
  agentRuntimesService,
  agentsService,
  pipelinesService,
  operationsService,
  skillsService,
  canvasExecutionPublisher: canvasExecutionPublisher as never,
  operationExecutionPublisher: operationExecutionPublisher as never,
  executionGateway: executionGateway as never,
  store: ordersStore,
});

export const ordersRoutes = new Hono();

ordersRoutes.get("/", async (c) => {
  const workspaceId = c.req.query("workspaceId")?.trim() || undefined;
  const orders = await ordersStore.list(workspaceId);

  return c.json({ orders });
});

ordersRoutes.post("/", async (c) => {
  const parsed = await validateJson(c, CreateOrderInputSchema);
  if (!parsed.success) return validationErrorJson(c);

  const viaRelay = c.req.header("X-Ordine-Via-Relay") === "1";
  const order = await orderOrchestrator.createAndStart(parsed.data, {
    kind: viaRelay ? "api_key" : "desktop",
    label: resolveLocalNodeDisplayName(),
    remote: viaRelay,
    viaRelay,
  });

  return c.json({ order }, 201);
});

ordersRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const order = await ordersStore.getById(id);
  if (!order) {
    return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);
  }
  const events = await ordersStore.getEvents(id);

  if (order.planningRunId) {
    return c.json({ order, events });
  }

  const runsOutcome = await ResultAsync.fromPromise(
    agentRunsService.listByOwner("order", id),
    () => [],
  );
  const ownedRuns = runsOutcome.unwrapOr([]);
  const stepRunIds = new Set(
    order.steps.map((step) => step.agentRunId).filter((runId): runId is string => runId !== null),
  );
  const stepStartTimestamps = order.steps
    .map((step) => (step.startedAt ? Date.parse(step.startedAt) : Number.NaN))
    .filter((timestamp) => Number.isFinite(timestamp));
  const earliestStepStartMs =
    stepStartTimestamps.length > 0 ? Math.min(...stepStartTimestamps) : null;
  const recoveredPlanningRun = ownedRuns.find((run) => {
    if (stepRunIds.has(run.id)) return false;
    if (earliestStepStartMs === null) return true;
    const createdMs = Date.parse(run.createdAt);

    return !Number.isFinite(createdMs) || createdMs <= earliestStepStartMs + 5000;
  });

  const resolvedOrder = recoveredPlanningRun
    ? { ...order, planningRunId: recoveredPlanningRun.id }
    : order;

  return c.json({ order: resolvedOrder, events });
});

ordersRoutes.get("/:id/deliverables/:deliverableId/content", async (c) => {
  const id = c.req.param("id");
  const deliverableId = c.req.param("deliverableId");
  const order = await ordersStore.getById(id);
  if (!order) {
    return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);
  }
  const deliverable = order.deliverables.find((item) => item.id === deliverableId);
  if (!deliverable) {
    return c.json({ code: "DELIVERABLE_NOT_FOUND", error: "Deliverable not found" }, 404);
  }
  const kind = resolveDeliverablePreviewKind(deliverable.name, deliverable.kind);
  if (deliverable.content !== undefined) {
    return c.json({
      id: deliverable.id,
      name: deliverable.name,
      kind,
      content: deliverable.content,
    });
  }
  if (!deliverable.path) {
    return c.json(
      { code: "DELIVERABLE_CONTENT_UNAVAILABLE", error: "Deliverable has no previewable content" },
      404,
    );
  }

  const rootResolved = await ResultAsync.fromPromise(
    realpath(ordersStore.workspaceDirFor(id)),
    () => null,
  );
  const fileResolved = await ResultAsync.fromPromise(realpath(deliverable.path), () => null);
  if (rootResolved.isErr() || fileResolved.isErr()) {
    return c.json({ code: "DELIVERABLE_FILE_MISSING", error: "Deliverable file not found" }, 404);
  }
  const insideWorkspace =
    fileResolved.value === rootResolved.value ||
    fileResolved.value.startsWith(`${rootResolved.value}${sep}`);
  if (!insideWorkspace) {
    return c.json(
      { code: "DELIVERABLE_FORBIDDEN", error: "Deliverable path is outside workspace" },
      403,
    );
  }

  const info = await ResultAsync.fromPromise(stat(fileResolved.value), () => null);
  if (info.isErr() || !info.value.isFile()) {
    return c.json({ code: "DELIVERABLE_FILE_MISSING", error: "Deliverable file not found" }, 404);
  }
  if (info.value.size > MAX_DELIVERABLE_PREVIEW_BYTES) {
    return c.json(
      { code: "DELIVERABLE_TOO_LARGE", error: "Deliverable exceeds 256 KB preview limit" },
      413,
    );
  }

  const content = await ResultAsync.fromPromise(readFile(fileResolved.value, "utf8"), () => null);
  if (content.isErr()) {
    return c.json({ code: "DELIVERABLE_READ_FAILED", error: "Failed to read deliverable" }, 500);
  }

  return c.json({
    id: deliverable.id,
    name: deliverable.name,
    kind,
    content: content.value,
  });
});

ordersRoutes.get("/:id/events", async (c) => {
  const id = c.req.param("id");
  const order = await ordersStore.getById(id);
  if (!order) {
    return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);
  }
  const rawAfter = c.req.query("after") ?? c.req.header("Last-Event-ID") ?? "0";
  const afterSequence = Number.isFinite(Number(rawAfter))
    ? Math.max(0, Math.trunc(Number(rawAfter)))
    : 0;

  const acceptsJson = (c.req.header("Accept") ?? "")
    .split(",")
    .some((value) => value.trim().toLowerCase().startsWith("application/json"));
  if (acceptsJson) {
    const events = await ordersStore.getEvents(id, afterSequence);
    const latestOrder = (await ordersStore.getById(id)) ?? order;

    return c.json({
      events,
      order: latestOrder,
      terminal: TERMINAL_STATUS_SET.has(latestOrder.status),
    });
  }

  const stream = new ReadableStream<Uint8Array>({
    start: async (controller) => {
      const state = {
        closed: false,
        replaying: true,
        lastSequence: afterSequence,
        pending: new Map<number, OrderEvent>(),
        heartbeat: undefined as ReturnType<typeof setInterval> | undefined,
        unsubscribe: undefined as (() => void) | undefined,
      };
      const close = () => {
        if (state.closed) return;
        state.closed = true;
        if (state.heartbeat) clearInterval(state.heartbeat);
        state.unsubscribe?.();
        controller.close();
      };
      const send = (event: OrderEvent) => {
        if (state.closed || event.sequence <= state.lastSequence) return;
        state.lastSequence = event.sequence;
        controller.enqueue(encodeSseEvent(event));
        if (event.type === "terminal") close();
      };

      state.unsubscribe = ordersStore.subscribe(id, (event) => {
        if (state.replaying) {
          state.pending.set(event.sequence, event);

          return;
        }
        send(event);
      });

      const replay = await ordersStore.getEvents(id, afterSequence);
      for (const event of replay) send(event);
      while (!state.closed && state.pending.size > 0) {
        const ordered = [...state.pending.values()].sort(
          (left, right) => left.sequence - right.sequence,
        );
        state.pending.clear();
        for (const event of ordered) send(event);
      }
      state.replaying = false;
      if (state.closed) return;

      const latest = await ordersStore.getById(id);
      if (!latest || TERMINAL_STATUS_SET.has(latest.status)) {
        close();

        return;
      }

      state.heartbeat = setInterval(() => {
        if (!state.closed) controller.enqueue(new TextEncoder().encode(": heartbeat\n\n"));
      }, 15_000);
      c.req.raw.signal.addEventListener("abort", close, { once: true });
    },
  });

  return new Response(stream, {
    headers: {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream",
      "X-Accel-Buffering": "no",
    },
  });
});

ordersRoutes.post("/:id/pause", async (c) => {
  const updated = await orderOrchestrator.pause(c.req.param("id"));
  if (!updated) return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);

  return c.json({ order: updated });
});

ordersRoutes.post("/:id/resume", async (c) => {
  const updated = await orderOrchestrator.resume(c.req.param("id"));
  if (!updated) return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);

  return c.json({ order: updated });
});

ordersRoutes.post("/:id/cancel", async (c) => {
  const updated = await orderOrchestrator.cancel(c.req.param("id"));
  if (!updated) return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);

  return c.json({ order: updated });
});

ordersRoutes.post("/:id/reply", async (c) => {
  const parsed = await validateJson(c, ReplyOrderInputSchema);
  if (!parsed.success) return validationErrorJson(c);
  const updated = await orderOrchestrator.reply(c.req.param("id"), parsed.data.message);
  if (!updated) return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);

  return c.json({ order: updated });
});

ordersRoutes.post("/:id/retry", async (c) => {
  const updated = await orderOrchestrator.retry(c.req.param("id"));
  if (!updated) return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);

  return c.json({ order: updated });
});

ordersRoutes.patch("/:id", async (c) => {
  const parsed = await validateJson(c, UpdateOrderInputSchema);
  if (!parsed.success) return validationErrorJson(c);
  const updated = await ordersStore.update(c.req.param("id"), (current) => ({
    ...current,
    title: parsed.data.title,
  }));
  if (!updated) return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);

  return c.json({ order: updated });
});

ordersRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  await orderOrchestrator.cancel(id);
  const deleted = await ordersStore.delete(id);
  if (!deleted) return c.json({ code: "ORDER_NOT_FOUND", error: "Order not found" }, 404);

  return c.body(null, 204);
});
