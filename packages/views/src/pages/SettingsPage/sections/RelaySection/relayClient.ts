import { errAsync, okAsync, ResultAsync } from "neverthrow";
import type { z } from "zod/v4";
import {
  ProbeRelayResponseSchema,
  RelayStatusResponseSchema,
  type ProbeRelayRequest,
  type ProbeRelayResponse,
  type RelayStatusResponse,
  type UpdateRelayConfigInput,
} from "@repo/schemas";
import type { PlatformCapabilities } from "../../../../platform";

const relayBaseUrl = (platform: PlatformCapabilities): string =>
  `${(platform.localApiBaseUrl ?? platform.apiBaseUrl).replace(/\/+$/u, "")}/relay`;

const readErrorMessage = async (response: Response, fallback: string): Promise<string> => {
  const textResult = await ResultAsync.fromPromise(response.text(), () => "");
  if (textResult.isErr() || !textResult.value.trim()) return fallback;

  const parsed = ResultAsync.fromPromise(
    Promise.resolve().then(() => JSON.parse(textResult.value) as unknown),
    () => null,
  );
  const body = await parsed.unwrapOr(null);
  if (body && typeof body === "object" && "error" in body) {
    const errorValue = (body as { error?: unknown }).error;
    if (typeof errorValue === "string" && errorValue.trim()) return errorValue.trim();
  }

  return fallback;
};

const requestJson = <T>(
  platform: PlatformCapabilities,
  url: string,
  init: RequestInit | undefined,
  schema: z.ZodType<T>,
  fallbackError: string,
): ResultAsync<T, string> =>
  ResultAsync.fromPromise(platform.request(url, init), () => fallbackError).andThen((response) => {
    if (!response.ok) {
      return ResultAsync.fromPromise(
        readErrorMessage(response, fallbackError),
        () => fallbackError,
      ).andThen((message) => errAsync(message));
    }

    return ResultAsync.fromPromise(
      response.json() as Promise<unknown>,
      () => fallbackError,
    ).andThen((payload) => {
      const parsed = schema.safeParse(payload);
      if (!parsed.success) return errAsync(fallbackError);

      return okAsync(parsed.data);
    });
  });

export const createRelayClient = (platform: PlatformCapabilities) => {
  const baseUrl = relayBaseUrl(platform);

  return {
    getStatus: (): ResultAsync<RelayStatusResponse, string> =>
      requestJson(platform, baseUrl, undefined, RelayStatusResponseSchema, "无法获取中继连接状态"),

    updateConfig: (input: UpdateRelayConfigInput): ResultAsync<RelayStatusResponse, string> =>
      requestJson(
        platform,
        baseUrl,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        RelayStatusResponseSchema,
        "保存中继配置失败",
      ),

    connect: (): ResultAsync<RelayStatusResponse, string> =>
      requestJson(
        platform,
        `${baseUrl}/connect`,
        { method: "POST" },
        RelayStatusResponseSchema,
        "启动中继连接失败",
      ),

    disconnect: (): ResultAsync<RelayStatusResponse, string> =>
      requestJson(
        platform,
        `${baseUrl}/disconnect`,
        { method: "POST" },
        RelayStatusResponseSchema,
        "断开中继连接失败",
      ),

    probe: (input: ProbeRelayRequest): ResultAsync<ProbeRelayResponse, string> =>
      requestJson(
        platform,
        `${baseUrl}/probe`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        ProbeRelayResponseSchema,
        "探测中继服务失败",
      ),
  };
};
