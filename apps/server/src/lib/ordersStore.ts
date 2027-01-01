import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { Result, ResultAsync } from "neverthrow";
import { z } from "zod/v4";
import {
  ACTIVE_ORDER_STATUSES,
  OrderEventSchema,
  OrderSchema,
  toOrderSummary,
  type Order,
  type OrderEvent,
  type OrderEventType,
  type OrderSummary,
} from "@repo/schemas";

const OrdersFileSchema = z.object({
  version: z.literal(1),
  orders: z.array(OrderSchema),
});

const OrderEventsFileSchema = z.object({
  version: z.literal(1),
  events: z.array(OrderEventSchema),
});

const MAX_EVENTS_PER_ORDER = 500;
const ACTIVE_SET = new Set<string>(ACTIVE_ORDER_STATUSES);

const defaultOrdersDir = (): string => {
  const dataDir = process.env.ORDINE_DATA_DIR?.trim();
  if (dataDir) return join(dataDir, "orders");

  return join(homedir(), ".ordine", "v2", "authoring", "orders");
};

const writeAtomicJson = async (filePath: string, data: unknown): Promise<void> => {
  await mkdir(dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(data, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  await rename(tempPath, filePath);
};

export type OrderEventListener = (event: OrderEvent) => void;

export interface AppendOrderEventInput {
  type: OrderEventType;
  message: string;
  stepId?: string | null;
  payload?: Record<string, unknown>;
}

export const createOrdersStore = (customDirectory?: string) => {
  const resolveDir = () => customDirectory ?? defaultOrdersDir();
  const ordersFilePath = () => join(resolveDir(), "orders.json");
  const eventsFilePath = (orderId: string) => join(resolveDir(), "events", `${orderId}.json`);
  const workspaceDirFor = (orderId: string) => join(resolveDir(), "workspaces", orderId);

  const queueState = { tail: Promise.resolve() };
  const listeners = new Map<string, Set<OrderEventListener>>();

  const enqueueWrite = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queueState.tail.then(task, task);
    queueState.tail = next.then(
      () => undefined,
      () => undefined,
    );

    return next;
  };

  const readOrdersUnlocked = async (): Promise<Order[]> => {
    const raw = await ResultAsync.fromPromise(readFile(ordersFilePath(), "utf8"), () => null);
    if (raw.isErr()) return [];
    const parsedJson = Result.fromThrowable(
      () => JSON.parse(raw.value) as unknown,
      () => null,
    )();
    if (parsedJson.isErr()) return [];
    const validated = OrdersFileSchema.safeParse(parsedJson.value);

    return validated.success ? validated.data.orders : [];
  };

  const writeOrdersUnlocked = async (orders: Order[]): Promise<void> => {
    await writeAtomicJson(ordersFilePath(), { version: 1, orders });
  };

  const readEventsUnlocked = async (orderId: string): Promise<OrderEvent[]> => {
    const raw = await ResultAsync.fromPromise(
      readFile(eventsFilePath(orderId), "utf8"),
      () => null,
    );
    if (raw.isErr()) return [];
    const parsedJson = Result.fromThrowable(
      () => JSON.parse(raw.value) as unknown,
      () => null,
    )();
    if (parsedJson.isErr()) return [];
    const validated = OrderEventsFileSchema.safeParse(parsedJson.value);

    return validated.success ? validated.data.events : [];
  };

  const writeEventsUnlocked = async (orderId: string, events: OrderEvent[]): Promise<void> => {
    await writeAtomicJson(eventsFilePath(orderId), {
      version: 1,
      events: events.slice(-MAX_EVENTS_PER_ORDER),
    });
  };

  const emitToSubscribers = (orderId: string, event: OrderEvent): void => {
    const bucket = listeners.get(orderId);
    if (!bucket || bucket.size === 0) return;
    for (const listener of bucket) {
      listener(event);
    }
  };

  const list = async (workspaceId?: string): Promise<OrderSummary[]> => {
    const orders = await readOrdersUnlocked();
    const filtered = workspaceId
      ? orders.filter(
          (order) =>
            order.workspaceId === workspaceId || (workspaceId === "default" && !order.workspaceId),
        )
      : orders;

    return [...filtered]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .map(toOrderSummary);
  };

  const getById = async (id: string): Promise<Order | null> => {
    const orders = await readOrdersUnlocked();

    return orders.find((order) => order.id === id) ?? null;
  };

  const getEvents = async (orderId: string, afterSequence = 0): Promise<OrderEvent[]> => {
    const events = await readEventsUnlocked(orderId);

    return afterSequence > 0 ? events.filter((event) => event.sequence > afterSequence) : events;
  };

  const create = async (order: Order): Promise<Order> =>
    enqueueWrite(async () => {
      const validated = OrderSchema.parse(order);
      const orders = await readOrdersUnlocked();
      const next = [validated, ...orders.filter((item) => item.id !== validated.id)];
      await writeOrdersUnlocked(next);

      return validated;
    });

  const update = async (id: string, updater: (current: Order) => Order): Promise<Order | null> =>
    enqueueWrite(async () => {
      const orders = await readOrdersUnlocked();
      const index = orders.findIndex((item) => item.id === id);
      if (index === -1) return null;
      const updated = OrderSchema.parse({
        ...updater(orders[index]!),
        updatedAt: new Date().toISOString(),
      });
      const next = orders.map((item, itemIndex) => (itemIndex === index ? updated : item));
      await writeOrdersUnlocked(next);

      return updated;
    });

  const appendEvent = async (orderId: string, input: AppendOrderEventInput): Promise<OrderEvent> =>
    enqueueWrite(async () => {
      const events = await readEventsUnlocked(orderId);
      const lastSequence = events.at(-1)?.sequence ?? 0;
      const event: OrderEvent = OrderEventSchema.parse({
        id: randomUUID(),
        orderId,
        sequence: lastSequence + 1,
        type: input.type,
        message: input.message,
        ...(input.stepId === undefined ? {} : { stepId: input.stepId }),
        ...(input.payload ? { payload: input.payload } : {}),
        createdAt: new Date().toISOString(),
      });
      await writeEventsUnlocked(orderId, [...events, event]);
      emitToSubscribers(orderId, event);

      return event;
    });

  const remove = async (id: string): Promise<boolean> =>
    enqueueWrite(async () => {
      const orders = await readOrdersUnlocked();
      const next = orders.filter((item) => item.id !== id);
      if (next.length === orders.length) return false;
      await writeOrdersUnlocked(next);
      await ResultAsync.fromPromise(rm(eventsFilePath(id), { force: true }), () => null);
      await ResultAsync.fromPromise(
        rm(workspaceDirFor(id), { recursive: true, force: true }),
        () => null,
      );

      return true;
    });

  const recoverStaleOrders = async (): Promise<number> =>
    enqueueWrite(async () => {
      const orders = await readOrdersUnlocked();
      const staleIds: string[] = [];
      const now = new Date().toISOString();
      const next = orders.map((order) => {
        if (!ACTIVE_SET.has(order.status)) return order;
        staleIds.push(order.id);

        return OrderSchema.parse({
          ...order,
          status: "paused",
          activeStepId: null,
          errorMessage: "服务重启后已自动暂停，点击「继续」可从当前进度恢复执行。",
          steps: order.steps.map((step) =>
            step.status === "running" ? { ...step, status: "pending", finishedAt: null } : step,
          ),
          updatedAt: now,
        });
      });
      if (staleIds.length > 0) {
        await writeOrdersUnlocked(next);
      }

      return staleIds.length;
    });

  const subscribe = (orderId: string, listener: OrderEventListener): (() => void) => {
    const existing = listeners.get(orderId);
    if (existing) {
      existing.add(listener);
    } else {
      listeners.set(orderId, new Set([listener]));
    }

    return () => {
      const bucket = listeners.get(orderId);
      if (!bucket) return;
      bucket.delete(listener);
      if (bucket.size === 0) listeners.delete(orderId);
    };
  };

  return {
    list,
    getById,
    getEvents,
    create,
    update,
    appendEvent,
    delete: remove,
    recoverStaleOrders,
    subscribe,
    workspaceDirFor,
  };
};

export type OrdersStore = ReturnType<typeof createOrdersStore>;

export const ordersStore = createOrdersStore();
