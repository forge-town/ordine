import { Result, ResultAsync } from "neverthrow";
import type {
  RelayConnectionState,
  RelayRuntimeStatus,
  RelayStatusResponse,
  UpdateRelayConfigInput,
} from "@repo/schemas";
import {
  relayConfigStore,
  toPublicRelayConfig,
  type RelayConfigStore,
  type StoredRelayConfig,
} from "./relayConfigStore";

const HEARTBEAT_INTERVAL_MS = 20_000;
const HEARTBEAT_STALE_MS = 65_000;
const INITIAL_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 15_000;
const RESPONSE_CHUNK_BYTES = 256 * 1024;

const BLOCKED_INBOUND_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "content-length",
  "upgrade",
  "accept-encoding",
  "x-desktop-token",
  "x-ordine-relay-forwarded",
  "x-ordine-trigger-kind",
  "x-ordine-trigger-label",
  "x-ordine-trigger-actor",
  "x-ordine-trigger-remote",
  "x-ordine-trigger-via-relay",
]);

const BLOCKED_RESPONSE_HEADERS = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "content-length",
]);

export const isAllowedRelayForwardPath = (pathOnly: string): boolean => {
  if (pathOnly.includes("..") || pathOnly.includes("\\")) return false;
  if (pathOnly === "/health") return true;
  if (!(pathOnly === "/api" || pathOnly.startsWith("/api/"))) return false;
  if (pathOnly === "/api/api-keys" || pathOnly.startsWith("/api/api-keys/")) return false;
  if (pathOnly === "/api/remote-workspaces" || pathOnly.startsWith("/api/remote-workspaces/")) {
    return false;
  }
  if (pathOnly === "/api/relay" || pathOnly.startsWith("/api/relay/")) return false;

  return true;
};

export const buildRelayTunnelWsUrl = (relayUrl: string, nodeId: string): string | null => {
  const parsed = Result.fromThrowable(
    () => new URL(relayUrl),
    () => null,
  )();
  if (parsed.isErr() || !parsed.value) return null;

  const url = parsed.value;
  if (url.protocol === "https:") {
    url.protocol = "wss:";
  } else if (url.protocol === "http:") {
    url.protocol = "ws:";
  } else {
    return null;
  }
  const basePath = url.pathname.replace(/\/+$/u, "");
  url.pathname = `${basePath}/tunnel`;
  url.search = "";
  url.searchParams.set("nodeId", nodeId);

  return url.toString();
};

export const buildRelayPublicNodeUrl = (relayUrl: string, nodeId: string): string | null => {
  const cleanUrl = relayUrl.trim().replace(/\/+$/u, "");
  const cleanNode = nodeId.trim();
  if (!cleanUrl || !cleanNode) return null;

  return `${cleanUrl}/nodes/${encodeURIComponent(cleanNode)}`;
};

export type RelaySocketLike = {
  readyState: number;
  send: (data: string) => void;
  close: (code?: number, reason?: string) => void;
  addEventListener: (
    type: "open" | "message" | "close" | "error",
    listener: (event: unknown) => void,
  ) => void;
};

export type CreateRelayWebSocket = (
  url: string,
  headers: Record<string, string>,
) => RelaySocketLike;

const defaultCreateWebSocket: CreateRelayWebSocket = (url, headers) => {
  // Bun's native WebSocket accepts `{ headers }` as its second argument.
  const WebSocketCtor = WebSocket as unknown as new (
    url: string,
    options: { headers: Record<string, string> },
  ) => RelaySocketLike;

  return new WebSocketCtor(url, { headers });
};

type ActiveInboundRequest = {
  abortController: AbortController;
  bodyController: ReadableStreamDefaultController<Uint8Array> | null;
  bodyClosed: boolean;
};

export type RelayTunnelClientOptions = {
  store?: RelayConfigStore;
  resolveLocalTarget?: () => string;
  fetcher?: typeof fetch;
  createWebSocket?: CreateRelayWebSocket;
  heartbeatIntervalMs?: number;
  heartbeatStaleMs?: number;
  initialReconnectDelayMs?: number;
  maxReconnectDelayMs?: number;
};

const defaultResolveLocalTarget = (): string => {
  const explicit = process.env.ORDINE_EXECUTION_API_TARGET?.trim();
  if (explicit) return explicit.replace(/\/+$/u, "");
  const port = process.env.PORT?.trim() || "19433";

  return `http://127.0.0.1:${port}`;
};

const decodeSocketMessageData = (event: unknown): string | null => {
  if (!event || typeof event !== "object" || !("data" in event)) return null;
  const raw = (event as { data: unknown }).data;
  if (typeof raw === "string") return raw;
  if (raw instanceof ArrayBuffer) return Buffer.from(raw).toString("utf8");
  if (ArrayBuffer.isView(raw)) {
    return Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength).toString("utf8");
  }

  return null;
};

const extractCloseDetails = (event: unknown): { code?: number; reason?: string } => {
  if (!event || typeof event !== "object") return {};
  const record = event as { code?: unknown; reason?: unknown };

  return {
    code: typeof record.code === "number" ? record.code : undefined,
    reason:
      typeof record.reason === "string" && record.reason.trim() ? record.reason.trim() : undefined,
  };
};

const safeSend = (socket: RelaySocketLike, payload: Record<string, unknown>): boolean => {
  if (socket.readyState !== 1) return false;
  const sent = Result.fromThrowable(
    () => {
      socket.send(JSON.stringify(payload));
    },
    () => false,
  )();

  return sent.isOk();
};

export const createRelayTunnelClient = (options: RelayTunnelClientOptions = {}) => {
  const store = options.store ?? relayConfigStore;
  const resolveLocalTarget = options.resolveLocalTarget ?? defaultResolveLocalTarget;
  const fetcher = options.fetcher ?? globalThis.fetch;
  const createWebSocket = options.createWebSocket ?? defaultCreateWebSocket;
  const heartbeatIntervalMs = options.heartbeatIntervalMs ?? HEARTBEAT_INTERVAL_MS;
  const heartbeatStaleMs = options.heartbeatStaleMs ?? HEARTBEAT_STALE_MS;
  const initialReconnectDelayMs = options.initialReconnectDelayMs ?? INITIAL_RECONNECT_DELAY_MS;
  const maxReconnectDelayMs = options.maxReconnectDelayMs ?? MAX_RECONNECT_DELAY_MS;

  const state: {
    stopped: boolean;
    config: StoredRelayConfig | null;
    socket: RelaySocketLike | null;
    connectionState: RelayConnectionState;
    connectedAt: string | null;
    lastHeartbeatAt: string | null;
    lastActivityMs: number;
    reconnectAttempts: number;
    totalForwardedRequests: number;
    lastError: string | null;
    reconnectTimer: ReturnType<typeof setTimeout> | null;
    heartbeatTimer: ReturnType<typeof setInterval> | null;
    generation: number;
    activeRequests: Map<string, ActiveInboundRequest>;
  } = {
    stopped: false,
    config: null,
    socket: null,
    connectionState: "disabled",
    connectedAt: null,
    lastHeartbeatAt: null,
    lastActivityMs: 0,
    reconnectAttempts: 0,
    totalForwardedRequests: 0,
    lastError: null,
    reconnectTimer: null,
    heartbeatTimer: null,
    generation: 0,
    activeRequests: new Map(),
  };

  const clearTimers = () => {
    if (state.reconnectTimer) {
      clearTimeout(state.reconnectTimer);
      state.reconnectTimer = null;
    }
    if (state.heartbeatTimer) {
      clearInterval(state.heartbeatTimer);
      state.heartbeatTimer = null;
    }
  };

  const abortAllActiveRequests = () => {
    for (const [reqId, entry] of state.activeRequests.entries()) {
      entry.abortController.abort();
      if (entry.bodyController && !entry.bodyClosed) {
        entry.bodyClosed = true;
        Result.fromThrowable(
          () => entry.bodyController?.error(new Error("Relay tunnel disconnected")),
          () => undefined,
        )();
      }
      state.activeRequests.delete(reqId);
    }
  };

  const closeCurrentSocket = (code = 1000, reason = "Client closing") => {
    const socket = state.socket;
    state.socket = null;
    clearTimers();
    abortAllActiveRequests();
    if (socket) {
      Result.fromThrowable(
        () => socket.close(code, reason),
        () => undefined,
      )();
    }
  };

  const handleInboundRequestStart = (
    socket: RelaySocketLike,
    generation: number,
    msg: Record<string, unknown>,
  ) => {
    const reqId = typeof msg.id === "string" ? msg.id : "";
    const method = typeof msg.method === "string" ? msg.method.toUpperCase() : "GET";
    const targetPath = typeof msg.path === "string" ? msg.path : "";
    const hasBody = Boolean(msg.hasBody);

    if (!reqId || !targetPath) return;

    const pathOnly = targetPath.split("?")[0] ?? "";
    if (!isAllowedRelayForwardPath(pathOnly)) {
      safeSend(socket, { t: "res_error", id: reqId, status: 403, message: "Forbidden path" });

      return;
    }

    const headers = new Headers();
    if (Array.isArray(msg.headers)) {
      for (const pair of msg.headers) {
        if (
          Array.isArray(pair) &&
          typeof pair[0] === "string" &&
          typeof pair[1] === "string" &&
          !BLOCKED_INBOUND_HEADERS.has(pair[0].toLowerCase())
        ) {
          headers.append(pair[0], pair[1]);
        }
      }
    }
    headers.set("X-Ordine-Relay-Forwarded", "1");

    const abortController = new AbortController();
    const entry: ActiveInboundRequest = {
      abortController,
      bodyController: null,
      bodyClosed: !hasBody,
    };

    const requestBody = hasBody
      ? new ReadableStream<Uint8Array>({
          start(controller) {
            entry.bodyController = controller;
          },
          cancel() {
            entry.bodyClosed = true;
            abortController.abort();
          },
        })
      : undefined;

    state.activeRequests.set(reqId, entry);
    state.totalForwardedRequests += 1;

    const targetUrl = `${resolveLocalTarget()}${targetPath}`;
    const init: RequestInit = {
      method,
      headers,
      redirect: "manual",
      signal: abortController.signal,
      ...(hasBody && requestBody ? ({ body: requestBody, duplex: "half" } as RequestInit) : {}),
    };

    void (async () => {
      const responseResult = await ResultAsync.fromPromise(fetcher(targetUrl, init), (cause) =>
        cause instanceof Error ? cause.message : "Local upstream request failed",
      );

      if (state.generation !== generation || state.socket !== socket) {
        state.activeRequests.delete(reqId);

        return;
      }

      if (responseResult.isErr()) {
        state.activeRequests.delete(reqId);
        if (!abortController.signal.aborted) {
          safeSend(socket, {
            t: "res_error",
            id: reqId,
            status: 502,
            message: responseResult.error,
          });
        }

        return;
      }

      const response = responseResult.value;
      const responseHeaders: Array<[string, string]> = [];
      response.headers.forEach((value, key) => {
        if (!BLOCKED_RESPONSE_HEADERS.has(key.toLowerCase())) {
          responseHeaders.push([key, value]);
        }
      });

      const started = safeSend(socket, {
        t: "res_start",
        id: reqId,
        status: response.status,
        headers: responseHeaders,
      });
      if (!started) {
        state.activeRequests.delete(reqId);

        return;
      }

      if (!response.body) {
        state.activeRequests.delete(reqId);
        safeSend(socket, { t: "res_end", id: reqId });

        return;
      }

      const reader = response.body.getReader();
      while (true) {
        const readOutcome = await ResultAsync.fromPromise(reader.read(), (cause) =>
          cause instanceof Error ? cause.message : "Upstream stream read failed",
        );
        if (state.generation !== generation || state.socket !== socket) {
          await ResultAsync.fromPromise(reader.cancel(), () => undefined);
          state.activeRequests.delete(reqId);

          return;
        }
        if (readOutcome.isErr()) {
          state.activeRequests.delete(reqId);
          if (!abortController.signal.aborted) {
            safeSend(socket, {
              t: "res_error",
              id: reqId,
              status: 502,
              message: readOutcome.error,
            });
          }

          return;
        }
        if (readOutcome.value.done) break;
        const chunk = readOutcome.value.value;
        if (!chunk || chunk.byteLength === 0) continue;

        const chunkCount = Math.ceil(chunk.byteLength / RESPONSE_CHUNK_BYTES);
        for (const chunkIndex of Array.from({ length: chunkCount }, (_, index) => index)) {
          const offset = chunkIndex * RESPONSE_CHUNK_BYTES;
          const slice = chunk.subarray(offset, offset + RESPONSE_CHUNK_BYTES);
          const sent = safeSend(socket, {
            t: "res_chunk",
            id: reqId,
            data: Buffer.from(slice).toString("base64"),
          });
          if (!sent) {
            await ResultAsync.fromPromise(reader.cancel(), () => undefined);
            state.activeRequests.delete(reqId);

            return;
          }
        }
      }

      state.activeRequests.delete(reqId);
      safeSend(socket, { t: "res_end", id: reqId });
    })();
  };

  const handleSocketMessage = (socket: RelaySocketLike, generation: number, event: unknown) => {
    if (state.generation !== generation || state.socket !== socket) return;

    state.lastActivityMs = Date.now();
    const raw = decodeSocketMessageData(event);
    if (!raw) return;

    const parsed = Result.fromThrowable(
      () => JSON.parse(raw) as Record<string, unknown>,
      () => null,
    )();
    if (parsed.isErr() || !parsed.value || typeof parsed.value !== "object") return;

    const msg = parsed.value;
    const type = msg.t;

    if (type === "ping") {
      state.lastHeartbeatAt = new Date().toISOString();
      safeSend(socket, { t: "pong", ts: msg.ts ?? Date.now() });

      return;
    }

    if (type === "pong") {
      state.lastHeartbeatAt = new Date().toISOString();

      return;
    }

    if (type === "req_start") {
      handleInboundRequestStart(socket, generation, msg);

      return;
    }

    const reqId = typeof msg.id === "string" ? msg.id : "";
    if (!reqId) return;
    const active = state.activeRequests.get(reqId);
    if (!active) return;

    if (type === "req_chunk") {
      if (active.bodyController && !active.bodyClosed && typeof msg.data === "string" && msg.data) {
        const bytes = new Uint8Array(Buffer.from(msg.data, "base64"));
        Result.fromThrowable(
          () => active.bodyController?.enqueue(bytes),
          () => undefined,
        )();
      }

      return;
    }

    if (type === "req_end") {
      if (active.bodyController && !active.bodyClosed) {
        active.bodyClosed = true;
        Result.fromThrowable(
          () => active.bodyController?.close(),
          () => undefined,
        )();
      }

      return;
    }

    if (type === "req_abort") {
      active.abortController.abort();
      if (active.bodyController && !active.bodyClosed) {
        active.bodyClosed = true;
        Result.fromThrowable(
          () => active.bodyController?.error(new Error("Relay aborted request")),
          () => undefined,
        )();
      }
      state.activeRequests.delete(reqId);
    }
  };

  const scheduleReconnect = (generation: number, errorMessage?: string) => {
    if (state.stopped || state.generation !== generation) return;
    const config = state.config;
    if (!config || !config.enabled) {
      state.connectionState = "disabled";

      return;
    }

    state.reconnectAttempts += 1;
    state.connectionState = "reconnecting";
    if (errorMessage) state.lastError = errorMessage;

    const exponent = Math.min(state.reconnectAttempts - 1, 5);
    const delayMs = Math.min(initialReconnectDelayMs * 2 ** exponent, maxReconnectDelayMs);
    clearTimers();
    state.reconnectTimer = setTimeout(() => {
      if (state.stopped || state.generation !== generation) return;
      openSocket(config, generation);
    }, delayMs);
  };

  const openSocket = (config: StoredRelayConfig, generation: number) => {
    if (state.stopped || state.generation !== generation) return;

    const wsUrl = buildRelayTunnelWsUrl(config.relayUrl, config.nodeId);
    if (!wsUrl) {
      state.connectionState = "error";
      state.lastError = "Relay 地址无效，无法建立隧道连接。";

      return;
    }

    closeCurrentSocket(1000, "Reconnecting");
    state.connectionState = state.reconnectAttempts > 0 ? "reconnecting" : "connecting";
    state.connectedAt = null;

    const socketOutcome = Result.fromThrowable(
      () => createWebSocket(wsUrl, { Authorization: `Bearer ${config.nodeSecret}` }),
      (cause) => (cause instanceof Error ? cause.message : "无法初始化 Relay WebSocket 连接。"),
    )();

    if (socketOutcome.isErr()) {
      scheduleReconnect(generation, socketOutcome.error);

      return;
    }

    const socket = socketOutcome.value;
    state.socket = socket;
    state.lastActivityMs = Date.now();

    socket.addEventListener("open", () => {
      if (state.generation !== generation || state.socket !== socket) return;
      const now = new Date().toISOString();
      state.connectionState = "connected";
      state.connectedAt = now;
      state.lastHeartbeatAt = now;
      state.lastActivityMs = Date.now();
      state.reconnectAttempts = 0;
      state.lastError = null;

      clearTimers();
      state.heartbeatTimer = setInterval(() => {
        if (state.generation !== generation || state.socket !== socket) return;
        const nowMs = Date.now();
        if (nowMs - state.lastActivityMs > heartbeatStaleMs) {
          closeCurrentSocket(1001, "Heartbeat timeout");
          scheduleReconnect(generation, "Relay 心跳超时，正在自动重连。");

          return;
        }
        safeSend(socket, { t: "ping", ts: nowMs });
      }, heartbeatIntervalMs);
    });

    socket.addEventListener("message", (event) => {
      handleSocketMessage(socket, generation, event);
    });

    socket.addEventListener("error", () => {
      if (state.generation !== generation || state.socket !== socket) return;
      state.lastError = "无法连接到 Relay 服务，请检查地址、节点密钥或网络状态。";
    });

    socket.addEventListener("close", (event) => {
      if (state.generation !== generation || state.socket !== socket) return;
      state.socket = null;
      clearTimers();
      abortAllActiveRequests();
      state.connectedAt = null;
      const details = extractCloseDetails(event);
      const reason = details.reason
        ? `隧道连接已断开（${details.code ?? "closed"}: ${details.reason}）`
        : (state.lastError ?? "隧道连接已断开，正在重连。");
      scheduleReconnect(generation, reason);
    });
  };

  const applyConfig = (config: StoredRelayConfig, forceReconnect = false) => {
    state.config = config;
    state.generation += 1;
    const generation = state.generation;

    if (!config.enabled) {
      closeCurrentSocket(1000, "Disabled by user");
      state.connectionState = "disabled";
      state.connectedAt = null;
      state.reconnectAttempts = 0;
      state.lastError = null;

      return;
    }

    if (!config.relayUrl.trim() || !config.nodeId.trim() || !config.nodeSecret.trim()) {
      closeCurrentSocket(1000, "Incomplete config");
      state.connectionState = "error";
      state.connectedAt = null;
      state.lastError = "请完整填写 Relay 地址、节点 ID 和节点密钥后再启用连接。";

      return;
    }

    if (forceReconnect) {
      state.reconnectAttempts = 0;
      state.lastError = null;
    }
    openSocket(config, generation);
  };

  const buildStatus = (config: StoredRelayConfig): RelayRuntimeStatus => ({
    state: state.connectionState,
    publicNodeUrl: buildRelayPublicNodeUrl(config.relayUrl, config.nodeId),
    connectedAt: state.connectedAt,
    lastHeartbeatAt: state.lastHeartbeatAt,
    reconnectAttempts: state.reconnectAttempts,
    activeRequests: state.activeRequests.size,
    totalForwardedRequests: state.totalForwardedRequests,
    lastError: state.lastError,
  });

  const getStatus = async (): Promise<RelayStatusResponse> => {
    const config = state.config ?? (await store.getConfigWithSecret());
    state.config = config;

    return {
      config: toPublicRelayConfig(config),
      status: buildStatus(config),
    };
  };

  const start = async (): Promise<RelayStatusResponse> => {
    state.stopped = false;
    const config = await store.getConfigWithSecret();
    applyConfig(config, true);

    return {
      config: toPublicRelayConfig(config),
      status: buildStatus(config),
    };
  };

  const updateConfig = async (patch: UpdateRelayConfigInput): Promise<RelayStatusResponse> => {
    state.stopped = false;
    const next = await store.updateConfig(patch);
    applyConfig(next, true);

    return {
      config: toPublicRelayConfig(next),
      status: buildStatus(next),
    };
  };

  const connect = async (): Promise<RelayStatusResponse> => updateConfig({ enabled: true });

  const disconnect = async (): Promise<RelayStatusResponse> => updateConfig({ enabled: false });

  const stop = () => {
    state.stopped = true;
    state.generation += 1;
    closeCurrentSocket(1000, "Server shutting down");
    state.connectedAt = null;
  };

  return {
    start,
    stop,
    getStatus,
    updateConfig,
    connect,
    disconnect,
  };
};

export type RelayTunnelClient = ReturnType<typeof createRelayTunnelClient>;

export const relayTunnelClient = createRelayTunnelClient();
