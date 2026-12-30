import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { z } from "zod/v4";
import {
  ApiKeySummarySchema,
  ApiKeysListResponseSchema,
  CreateApiKeyResponseSchema,
  type ApiKeySummary,
  type ApiKeysListResponse,
  type CreateApiKeyResponse,
  type UpdateApiKeyRequest,
} from "@repo/schemas";
import type { PlatformCapabilities } from "../../../../platform";

const DeleteApiKeyResponseSchema = z.object({
  deleted: z.boolean(),
  id: z.string(),
});

const apiKeysBaseUrl = (platform: PlatformCapabilities): string =>
  `${(platform.localApiBaseUrl ?? platform.apiBaseUrl).replace(/\/+$/u, "")}/api-keys`;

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

export const createApiKeysClient = (platform: PlatformCapabilities) => {
  const baseUrl = apiKeysBaseUrl(platform);

  return {
    list: (): ResultAsync<ApiKeysListResponse, string> =>
      requestJson(platform, baseUrl, undefined, ApiKeysListResponseSchema, "无法加载 API 密钥列表"),

    create: (name: string): ResultAsync<CreateApiKeyResponse, string> =>
      requestJson(
        platform,
        baseUrl,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        },
        CreateApiKeyResponseSchema,
        "创建 API 密钥失败",
      ),

    update: (id: string, patch: UpdateApiKeyRequest): ResultAsync<ApiKeySummary, string> =>
      requestJson(
        platform,
        `${baseUrl}/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        },
        z.object({ key: ApiKeySummarySchema }),
        "更新 API 密钥状态失败",
      ).map((data) => data.key),

    remove: (id: string): ResultAsync<void, string> =>
      requestJson(
        platform,
        `${baseUrl}/${encodeURIComponent(id)}`,
        { method: "DELETE" },
        DeleteApiKeyResponseSchema,
        "删除 API 密钥失败",
      ).map(() => undefined),
  };
};
