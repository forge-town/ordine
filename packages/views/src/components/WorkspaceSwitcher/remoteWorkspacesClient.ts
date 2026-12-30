import { errAsync, okAsync, ResultAsync } from "neverthrow";
import { z } from "zod/v4";
import {
  ProbeRemoteWorkspaceResponseSchema,
  RemoteWorkspaceBindingListResponseSchema,
  RemoteWorkspaceBindingSchema,
  type CreateRemoteWorkspaceBindingInput,
  type ProbeRemoteWorkspaceRequest,
  type ProbeRemoteWorkspaceResponse,
  type RemoteWorkspaceBinding,
  type RemoteWorkspaceBindingListResponse,
} from "@repo/schemas";
import type { PlatformCapabilities } from "../../platform";

const DeleteRemoteWorkspaceResponseSchema = z.object({
  deleted: z.boolean(),
  id: z.string(),
});

const remoteWorkspacesBaseUrl = (platform: PlatformCapabilities): string =>
  `${(platform.localApiBaseUrl ?? platform.apiBaseUrl).replace(/\/+$/u, "")}/remote-workspaces`;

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

export const createRemoteWorkspacesClient = (platform: PlatformCapabilities) => {
  const baseUrl = remoteWorkspacesBaseUrl(platform);

  return {
    list: (): ResultAsync<RemoteWorkspaceBindingListResponse, string> =>
      requestJson(
        platform,
        baseUrl,
        undefined,
        RemoteWorkspaceBindingListResponseSchema,
        "无法加载远程工作区列表",
      ),

    probe: (
      input: ProbeRemoteWorkspaceRequest,
    ): ResultAsync<ProbeRemoteWorkspaceResponse, string> =>
      requestJson(
        platform,
        `${baseUrl}/probe`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        ProbeRemoteWorkspaceResponseSchema,
        "连接远程 Ordine 失败",
      ),

    create: (
      input: CreateRemoteWorkspaceBindingInput,
    ): ResultAsync<RemoteWorkspaceBinding, string> =>
      requestJson(
        platform,
        baseUrl,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        z.object({ binding: RemoteWorkspaceBindingSchema }),
        "保存远程工作区绑定失败",
      ).map((data) => data.binding),

    remove: (id: string): ResultAsync<void, string> =>
      requestJson(
        platform,
        `${baseUrl}/${encodeURIComponent(id)}`,
        { method: "DELETE" },
        DeleteRemoteWorkspaceResponseSchema,
        "解绑远程工作区失败",
      ).map(() => undefined),
  };
};
