import { Result, ResultAsync } from "neverthrow";
import type {
  BaseRecord,
  CreateParams,
  CreateResponse,
  CustomParams,
  CustomResponse,
  DataProvider,
  DeleteOneParams,
  DeleteOneResponse,
  GetListParams,
  GetListResponse,
  GetOneParams,
  GetOneResponse,
  UpdateParams,
  UpdateResponse,
} from "@refinedev/core";
import type { PlatformCapabilities } from "@repo/views/platform";

const RESOURCE_PATH: Record<string, string> = {
  agents: "agents",
  agentRuntimes: "agent-runtimes",
  connectors: "connectors",
  conversationMessages: "conversations",
  filesystem: "filesystem",
  operations: "operations",
  pipelineAssets: "pipeline-assets",
  pipelines: "pipelines",
  workspaces: "workspaces",
  routines: "routines",
  jobs: "jobs",
  githubProjects: "github-projects",
  skills: "skills",
  distillations: "distillations",
  refinements: "refinements",
  settings: "settings",
  operationOutputItemTemplates: "operation-output-item-templates",
};

const getPath = (resource: string) => {
  const path = RESOURCE_PATH[resource];
  if (!path) throw new Error(`Unknown resource "${resource}"`);

  return path;
};

type CustomRequest = {
  url: string;
  method: string;
  body?: unknown;
  transform?: (data: unknown) => unknown;
};

const payloadRecord = (payload: unknown) => (payload ?? {}) as Record<string, unknown>;

const payloadWithout = (payload: unknown, ...fields: string[]) => {
  const body = { ...payloadRecord(payload) };
  for (const field of fields) delete body[field];

  return body;
};

const requiredPayloadString = (payload: unknown, field: string) => {
  const value = payloadRecord(payload)[field];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Custom request requires payload.${field}`);
  }

  return value;
};

const requiredPayloadNumber = (payload: unknown, field: string) => {
  const value = payloadRecord(payload)[field];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`Custom request requires numeric payload.${field}`);
  }

  return value;
};

const readResponseErrorMessage = async (response: Response, fallback: string) => {
  const parsed = await ResultAsync.fromPromise(
    response.text().then((text) => {
      if (!text.trim()) return null;

      return Result.fromThrowable(
        () => JSON.parse(text) as unknown,
        () => text.trim(),
      )().match(
        (value) => value,
        (fallbackText) => fallbackText,
      );
    }),
    () => null,
  );
  const body = parsed.unwrapOr(null);
  if (typeof body === "string" && body.length > 0) return body;
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record.error === "string" && record.error.trim().length > 0) {
      return record.error.trim();
    }
    if (record.error && typeof record.error === "object") {
      const nestedMessage = (record.error as Record<string, unknown>).message;
      if (typeof nestedMessage === "string" && nestedMessage.trim().length > 0) {
        return nestedMessage.trim();
      }
    }
    if (typeof record.message === "string" && record.message.trim().length > 0) {
      return record.message.trim();
    }
  }

  return fallback;
};

const throwHttpError = async (response: Response, fallback: string): Promise<never> => {
  const message = await readResponseErrorMessage(response, fallback);
  throw Object.assign(new Error(message), { statusCode: response.status });
};

export const createDesktopAuthoringDataProvider = (options: {
  baseUrl: string;
  localBaseUrl?: string;
  request: PlatformCapabilities["request"];
}): DataProvider => {
  const DESKTOP_API_BASE = `${options.baseUrl.replace(/\/+$/, "")}/api`;
  const LOCAL_API_BASE = `${(options.localBaseUrl ?? options.baseUrl).replace(/\/+$/, "")}/api`;
  const apiBaseFor = (resource: string) =>
    resource === "workspaces" ? LOCAL_API_BASE : DESKTOP_API_BASE;
  const desktopRequest = options.request;
  const usageRequest = (path: string, payload: unknown): CustomRequest => {
    const values = payloadRecord(payload);
    const url = new URL(`${DESKTOP_API_BASE}/usage/${path}`);
    if (values.from !== undefined) url.searchParams.set("from", String(values.from));
    if (values.to !== undefined) url.searchParams.set("to", String(values.to));
    if (typeof values.workspaceId === "string" && values.workspaceId.trim().length > 0) {
      url.searchParams.set("workspaceId", values.workspaceId.trim());
    }

    return { url: url.toString(), method: "GET" };
  };

  const resolveCustomRequest = (url: string, _method: string, payload: unknown): CustomRequest => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("/"))
      throw new Error("Desktop custom endpoints must use registered relative names.");

    switch (url) {
      case "skills/previewImport": {
        return {
          url: `${DESKTOP_API_BASE}/skills/preview-import`,
          method: "POST",
          body: payloadRecord(payload),
        };
      }
      case "skills/importCandidates": {
        return {
          url: `${DESKTOP_API_BASE}/skills/import-candidates`,
          method: "POST",
          body: payloadRecord(payload),
        };
      }
      case "agentRuntimes/syncAll": {
        return {
          url: `${DESKTOP_API_BASE}/agent-runtimes/sync-all`,
          method: "POST",
          body: payloadRecord(payload),
        };
      }
      case "execution/publish-canvas":
      case "execution/publish-operation": {
        return { url: `${DESKTOP_API_BASE}/${url}`, method: "POST", body: payloadRecord(payload) };
      }
      case "pipelines/analyzeIntent": {
        return {
          url: `${DESKTOP_API_BASE}/pipelines/analyze-intent`,
          method: "POST",
          body: payloadRecord(payload),
        };
      }
      case "pipelines/generateStructure": {
        return {
          url: `${DESKTOP_API_BASE}/pipelines/generate-structure`,
          method: "POST",
          body: payloadRecord(payload),
        };
      }
      case "pipelines/proposeActions": {
        const id = requiredPayloadString(payload, "id");

        return {
          url: `${DESKTOP_API_BASE}/pipelines/${id}/propose-actions`,
          method: "POST",
          body: payloadWithout(payload, "id"),
        };
      }
      case "connectors/connect": {
        return {
          url: `${DESKTOP_API_BASE}/connectors/${requiredPayloadString(payload, "id")}/connect`,
          method: "POST",
        };
      }
      case "conversations/clearAll": {
        return { url: `${DESKTOP_API_BASE}/conversations`, method: "DELETE" };
      }
      case "pipelineAssets/getUsageCount": {
        return {
          url: `${DESKTOP_API_BASE}/pipeline-assets/${requiredPayloadString(payload, "id")}/usage-count`,
          method: "GET",
        };
      }
      case "pipelineAssets/incrementRunStats": {
        return {
          url: `${DESKTOP_API_BASE}/pipeline-assets/${requiredPayloadString(payload, "id")}/increment-run-stats`,
          method: "POST",
          body: payloadRecord(payload).stats,
        };
      }
      case "pipelineAssets/distillFromPipeline": {
        return {
          url: `${DESKTOP_API_BASE}/pipeline-assets/distill/${requiredPayloadString(payload, "pipelineId")}`,
          method: "POST",
        };
      }
      case "routines/occurrences": {
        const values = payloadRecord(payload);
        const url = new URL(`${DESKTOP_API_BASE}/routines/occurrences`);
        url.searchParams.set("from", requiredPayloadString(values, "from"));
        url.searchParams.set("to", requiredPayloadString(values, "to"));

        return { url: url.toString(), method: "GET" };
      }
      case "usage/analytics": {
        return usageRequest("analytics", payload);
      }
      case "usage/summary": {
        return usageRequest("summary", payload);
      }
      case "usage/dailyTokenSeries": {
        return usageRequest("daily-token-series", payload);
      }
      case "usage/byPipeline": {
        return usageRequest("by-pipeline", payload);
      }
      case "usage/byAgent": {
        return usageRequest("by-agent", payload);
      }
      case "jobs/traces": {
        return {
          url: `${DESKTOP_API_BASE}/jobs/${requiredPayloadString(payload, "jobId")}/traces`,
          method: "GET",
          transform: (traces) => ({ traces }),
        };
      }
      case "jobs/agentRuns": {
        return {
          url: `${DESKTOP_API_BASE}/jobs/${requiredPayloadString(payload, "jobId")}/agent-runs`,
          method: "GET",
          transform: (agentRuns) => ({ agentRuns }),
        };
      }
      case "jobs/agentRunSpans": {
        const jobId = requiredPayloadString(payload, "jobId");
        const rawExportId = requiredPayloadNumber(payload, "rawExportId");

        return {
          url: `${DESKTOP_API_BASE}/jobs/${jobId}/agent-runs/${rawExportId}/spans`,
          method: "GET",
          transform: (spans) => ({ spans }),
        };
      }
      case "distillations/run": {
        return {
          url: `${DESKTOP_API_BASE}/distillations/${requiredPayloadString(payload, "id")}/run`,
          method: "POST",
        };
      }
      case "agentRuntimes/getCatalog": {
        return {
          url: `${DESKTOP_API_BASE}/agent-runtimes/catalog`,
          method: "GET",
        };
      }
      case "agentRuntimes/rescanCatalog": {
        return {
          url: `${DESKTOP_API_BASE}/agent-runtimes/rescan`,
          method: "POST",
        };
      }
      case "pipelines/optimizeFromDistillation":
      case "refinements/start":
      case "settings/scanRuntimes":
      case "agentRuntimes/scanAndSync": {
        throw new Error(`Unsupported Desktop custom endpoint "${url}"`);
      }
      default: {
        throw new Error(`Unknown Desktop custom endpoint "${url}"`);
      }
    }
  };

  const LIST_FILTERS: Partial<Record<string, string[]>> = {
    operations: ["workspaceId"],
    pipelines: ["workspaceId"],
    conversationMessages: ["pipelineId", "limit"],
    filesystem: ["path"],
    pipelineAssets: ["pipelineId"],
    routines: ["pipelineId", "enabled"],
  };

  const getListUrl = (params: GetListParams) => {
    const path = params.resource === "filesystem" ? "filesystem/browse" : getPath(params.resource);
    const url = new URL(`${apiBaseFor(params.resource)}/${path}`);
    const allowedFields = LIST_FILTERS[params.resource] ?? [];
    for (const filter of params.filters ?? []) {
      if (!("field" in filter) || !("value" in filter) || !allowedFields.includes(filter.field)) {
        continue;
      }
      if (filter.value !== undefined && filter.value !== null) {
        url.searchParams.set(filter.field, String(filter.value));
      }
    }

    return url.toString();
  };

  const executeCustomRequest = async (request: CustomRequest) => {
    const hasBody = request.body !== undefined;
    const response = await desktopRequest(request.url, {
      method: request.method,
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(request.body) : undefined,
    });
    if (!response.ok) {
      await throwHttpError(
        response,
        `Custom request failed: ${request.method} ${request.url} ${response.status}`,
      );
    }

    const data = response.status === 204 ? {} : await response.json();

    return request.transform ? request.transform(data) : data;
  };

  const executeJobAnalysis = async (payload: unknown) => {
    const jobId = requiredPayloadString(payload, "jobId");
    const [tracesResult, agentRunsResult] = await Promise.all([
      executeCustomRequest(resolveCustomRequest("jobs/traces", "GET", { jobId })),
      executeCustomRequest(resolveCustomRequest("jobs/agentRuns", "GET", { jobId })),
    ]);
    const traces = payloadRecord(tracesResult).traces;
    const agentRunsValue = payloadRecord(agentRunsResult).agentRuns;
    const agentRuns = Array.isArray(agentRunsValue) ? agentRunsValue : [];
    const spansByRunEntries = await Promise.all(
      agentRuns.map(async (run) => {
        const rawExportId = requiredPayloadNumber(run, "id");
        const result = await executeCustomRequest(
          resolveCustomRequest("jobs/agentRunSpans", "GET", { jobId, rawExportId }),
        );

        return [rawExportId, payloadRecord(result).spans] as const;
      }),
    );

    return { traces, agentRuns, spansByRun: Object.fromEntries(spansByRunEntries) };
  };

  return {
    getList: async <TData extends BaseRecord = BaseRecord>(
      params: GetListParams,
    ): Promise<GetListResponse<TData>> => {
      const response = await desktopRequest(getListUrl(params));
      if (!response.ok) {
        throw new Error(`Failed to list ${params.resource}: ${response.status}`);
      }
      const data = (await response.json()) as TData[];

      return { data, total: data.length };
    },

    getOne: async <TData extends BaseRecord = BaseRecord>(
      params: GetOneParams,
    ): Promise<GetOneResponse<TData>> => {
      const { resource, id } = params;
      const url =
        resource === "skillDraftOperations"
          ? `${DESKTOP_API_BASE}/skills/${id}/draft-operation`
          : resource === "skillAnalyses"
            ? `${DESKTOP_API_BASE}/skills/${id}/analyze`
            : `${apiBaseFor(resource)}/${getPath(resource)}/${id}`;

      const response = await desktopRequest(url);
      if (!response.ok) {
        throw Object.assign(new Error(`Failed to fetch ${resource}/${id}: ${response.status}`), {
          statusCode: response.status,
        });
      }
      const data = (await response.json()) as TData;

      return { data };
    },

    create: async <TData extends BaseRecord = BaseRecord, TVariables = object>(
      params: CreateParams<TVariables>,
    ): Promise<CreateResponse<TData>> => {
      const { resource, variables } = params;
      const path = getPath(resource);

      const response = await desktopRequest(`${apiBaseFor(resource)}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(variables),
      });
      if (!response.ok) {
        await throwHttpError(response, `Failed to create ${resource}: ${response.status}`);
      }
      const data = (await response.json()) as TData;

      return { data };
    },

    update: async <TData extends BaseRecord = BaseRecord, TVariables = object>(
      params: UpdateParams<TVariables>,
    ): Promise<UpdateResponse<TData>> => {
      const { resource, id, variables } = params;
      const path = getPath(resource);

      const response = await desktopRequest(`${apiBaseFor(resource)}/${path}/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(variables),
      });
      if (!response.ok) {
        await throwHttpError(response, `Failed to update ${resource}/${id}: ${response.status}`);
      }
      const data = (await response.json()) as TData;

      return { data };
    },

    deleteOne: async <TData extends BaseRecord = BaseRecord, TVariables = object>(
      params: DeleteOneParams<TVariables>,
    ): Promise<DeleteOneResponse<TData>> => {
      const { resource, id } = params;
      const path = getPath(resource);

      const response = await desktopRequest(`${apiBaseFor(resource)}/${path}/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        await throwHttpError(response, `Failed to delete ${resource}/${id}: ${response.status}`);
      }
      const data =
        response.status === 204
          ? ({ id: String(id) } as unknown as TData)
          : ((await response.json()) as TData);

      return { data };
    },

    getApiUrl: () => DESKTOP_API_BASE,

    custom: async <TData extends BaseRecord = BaseRecord>(
      params: CustomParams,
    ): Promise<CustomResponse<TData>> => {
      const { url, method = "get", payload } = params;
      if (url === "jobs/analysis") {
        return { data: (await executeJobAnalysis(payload)) as unknown as TData };
      }

      const request = resolveCustomRequest(url, method.toUpperCase(), payload);
      const data = (await executeCustomRequest(request)) as TData;

      return { data };
    },
  };
};
