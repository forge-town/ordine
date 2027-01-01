import { Result } from "neverthrow";
import { z } from "zod/v4";
import {
  AgentRunEventEnvelopeSchema,
  OrderDeliverableKindSchema,
  OrderDetailResponseSchema,
  OrderEventSchema,
  OrderListResponseSchema,
  OrderSchema,
  type AgentRunEventEnvelope,
  type CreateOrderInput,
  type Order,
  type OrderDeliverableKind,
  type OrderDetailResponse,
  type OrderEvent,
  type OrderSummary,
} from "@repo/schemas";
import type { PlatformCapabilities } from "../../platform";

const SingleOrderResponseSchema = z.object({
  order: OrderSchema,
});

const PollEventsResponseSchema = z.object({
  events: z.array(OrderEventSchema),
  order: OrderSchema,
  terminal: z.boolean(),
});

const DeliverableContentResponseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: OrderDeliverableKindSchema,
  content: z.string(),
});

const AgentRunEventsPageSchema = z.object({
  events: z.array(AgentRunEventEnvelopeSchema),
  nextCursor: z.string().min(1).optional(),
  terminal: z.boolean().optional(),
});

const AGENT_EVENT_PAGE_LIMIT = 500;
const MAX_AGENT_EVENT_PAGES = 12;

const parseJson = Result.fromThrowable(
  (raw: string) => JSON.parse(raw) as unknown,
  () => null,
);

const buildErrorMessage = (status: number, raw: string): string => {
  if (status === 404 && !raw.includes("ORDER_NOT_FOUND")) {
    return "当前节点尚未启用指令编排接口，请确认服务端已更新到最新版本。";
  }
  const parsed = parseJson(raw).unwrapOr(null);
  if (
    parsed &&
    typeof parsed === "object" &&
    "error" in parsed &&
    typeof parsed.error === "string"
  ) {
    return parsed.error;
  }

  return raw.trim() || `请求失败（HTTP ${status}）`;
};

const readJson = async <T>(response: Response, schema: z.ZodType<T>): Promise<T> => {
  const raw = await response.text();
  if (!response.ok) {
    throw new Error(buildErrorMessage(response.status, raw));
  }
  const parsed = parseJson(raw);
  if (parsed.isErr()) {
    throw new Error("指令服务返回了无效 JSON。");
  }

  return schema.parse(parsed.value);
};

export type OrdersTransport = Pick<PlatformCapabilities, "apiBaseUrl" | "request">;

export const createOrdersClient = (platform: OrdersTransport) => {
  const baseUrl = `${platform.apiBaseUrl}/orders`;

  const postJson = async <T>(url: string, body: unknown, schema: z.ZodType<T>): Promise<T> => {
    const response = await platform.request(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

    return readJson(response, schema);
  };

  return {
    listOrders: async (workspaceId: string): Promise<OrderSummary[]> => {
      const url = `${baseUrl}?workspaceId=${encodeURIComponent(workspaceId)}`;
      const data = await readJson(await platform.request(url), OrderListResponseSchema);

      return data.orders;
    },

    createOrder: async (input: CreateOrderInput): Promise<Order> => {
      const data = await postJson(baseUrl, input, SingleOrderResponseSchema);

      return data.order;
    },

    getOrder: async (orderId: string): Promise<OrderDetailResponse> =>
      readJson(
        await platform.request(`${baseUrl}/${encodeURIComponent(orderId)}`),
        OrderDetailResponseSchema,
      ),

    pollOrderEvents: async (
      orderId: string,
      afterSequence = 0,
    ): Promise<{ events: OrderEvent[]; order: Order; terminal: boolean }> =>
      readJson(
        await platform.request(
          `${baseUrl}/${encodeURIComponent(orderId)}/events?after=${afterSequence}`,
          { headers: { Accept: "application/json" } },
        ),
        PollEventsResponseSchema,
      ),

    pauseOrder: async (orderId: string): Promise<Order> => {
      const data = await postJson(
        `${baseUrl}/${encodeURIComponent(orderId)}/pause`,
        {},
        SingleOrderResponseSchema,
      );

      return data.order;
    },

    resumeOrder: async (orderId: string): Promise<Order> => {
      const data = await postJson(
        `${baseUrl}/${encodeURIComponent(orderId)}/resume`,
        {},
        SingleOrderResponseSchema,
      );

      return data.order;
    },

    cancelOrder: async (orderId: string): Promise<Order> => {
      const data = await postJson(
        `${baseUrl}/${encodeURIComponent(orderId)}/cancel`,
        {},
        SingleOrderResponseSchema,
      );

      return data.order;
    },

    retryOrder: async (orderId: string): Promise<Order> => {
      const data = await postJson(
        `${baseUrl}/${encodeURIComponent(orderId)}/retry`,
        {},
        SingleOrderResponseSchema,
      );

      return data.order;
    },

    replyOrder: async (orderId: string, message: string): Promise<Order> => {
      const data = await postJson(
        `${baseUrl}/${encodeURIComponent(orderId)}/reply`,
        { message },
        SingleOrderResponseSchema,
      );

      return data.order;
    },

    renameOrder: async (orderId: string, title: string): Promise<Order> => {
      const response = await platform.request(`${baseUrl}/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await readJson(response, SingleOrderResponseSchema);

      return data.order;
    },

    deleteOrder: async (orderId: string): Promise<void> => {
      const response = await platform.request(`${baseUrl}/${encodeURIComponent(orderId)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const raw = await response.text();
        throw new Error(buildErrorMessage(response.status, raw));
      }
    },

    getDeliverableContent: async (
      orderId: string,
      deliverableId: string,
    ): Promise<{ id: string; name: string; kind: OrderDeliverableKind; content: string }> =>
      readJson(
        await platform.request(
          `${baseUrl}/${encodeURIComponent(orderId)}/deliverables/${encodeURIComponent(deliverableId)}/content`,
        ),
        DeliverableContentResponseSchema,
      ),

    listAgentRunEvents: async (runId: string): Promise<AgentRunEventEnvelope[]> => {
      const collected: AgentRunEventEnvelope[] = [];
      const fetchPage = async (cursor: string | null, pageIndex: number): Promise<void> => {
        if (pageIndex >= MAX_AGENT_EVENT_PAGES) return;
        const query = cursor
          ? `?limit=${AGENT_EVENT_PAGE_LIMIT}&after=${encodeURIComponent(cursor)}`
          : `?limit=${AGENT_EVENT_PAGE_LIMIT}`;
        const response = await platform.request(
          `${platform.apiBaseUrl}/agent-runs/${encodeURIComponent(runId)}/events${query}`,
          { headers: { Accept: "application/json" } },
        );
        if (response.status === 404) return;
        const page = await readJson(response, AgentRunEventsPageSchema);
        collected.push(...page.events);
        if (
          page.events.length < AGENT_EVENT_PAGE_LIMIT ||
          !page.nextCursor ||
          page.nextCursor === cursor
        ) {
          return;
        }
        await fetchPage(page.nextCursor, pageIndex + 1);
      };
      await fetchPage(null, 0);

      return collected;
    },
  };
};
