import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useOne, useDelete, useUpdate } from "@refinedev/core";
import { ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import {
  AgentRunSchema,
  type AgentRun,
  type AgentRuntimeConfig,
  type LocalExecutionCapabilities,
} from "@repo/schemas";
import { notifyExecutionJobsChanged } from "../../../execution/executionActivity";
import { usePlatform } from "../../../platform";
import { toastStore } from "../../../store/toastStore";
import { type McpSetupResult } from "./runtimeSetupTypes";

export interface UseRuntimeDetailsOptions {
  runtimeIdOverride?: string;
  onBack?: () => void;
  onEdit?: () => void;
}

export const useRuntimeDetails = (options: UseRuntimeDetailsOptions = {}) => {
  const { t } = useTranslation();

  const navigate = useNavigate();

  const platform = usePlatform();

  const routeParams = useParams({ strict: false }) as { runtimeId?: string };
  const runtimeId = options.runtimeIdOverride ?? routeParams.runtimeId ?? "";

  const { result, query: runtimeQuery } = useOne<AgentRuntimeConfig>({
    resource: "agentRuntimes",
    id: runtimeId,
  });

  const { mutate: deleteRuntime, mutation: deleteMutation } = useDelete();
  const { mutateAsync: updateRuntime, mutation: updateMutation } = useUpdate<AgentRuntimeConfig>({
    mutationOptions: { retry: false },
  });

  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const [connectionTestOpen, setConnectionTestOpen] = useState(false);

  const [connectionTestRun, setConnectionTestRun] = useState<AgentRun | null>(null);

  const [connectionTestRunId, setConnectionTestRunId] = useState<string | null>(null);

  const [connectionTestError, setConnectionTestError] = useState<string | null>(null);

  const [mcpOpen, setMcpOpen] = useState(false);

  const [mcpBusy, setMcpBusy] = useState(false);

  const [mcpResult, setMcpResult] = useState<McpSetupResult | null>(null);

  const runtime = result ?? null;

  const supportsProductConnectionTest =
    runtime?.connection.mode === "local" &&
    ["codex", "claude-code", "opencode"].includes(runtime.type);

  useEffect(() => {
    if (!connectionTestRunId) return;
    const controller = new AbortController();
    const terminal = new Set(["completed", "failed", "cancelled", "timed_out", "interrupted"]);
    const poll = async () => {
      const response = await platform.request(
        `${platform.apiBaseUrl}/agent-runs/${encodeURIComponent(connectionTestRunId)}`,
        { signal: controller.signal },
      );
      if (!response.ok) {
        setConnectionTestError(`Connection test status request failed (${response.status})`);

        return;
      }
      const parsed = AgentRunSchema.safeParse(await response.json());
      if (!parsed.success) {
        setConnectionTestError("Connection test returned an invalid run record");

        return;
      }
      setConnectionTestRun(parsed.data);
      if (!terminal.has(parsed.data.status)) {
        globalThis.setTimeout(() => void poll(), 500);
      }
    };
    void poll();

    return () => controller.abort();
  }, [connectionTestRunId, platform]);

  const handleConnectionTest = useCallback(async () => {
    setConnectionTestOpen(true);
    setConnectionTestRun(null);
    setConnectionTestError(null);
    setConnectionTestRunId(null);
    const response = await platform.request(
      `${platform.apiBaseUrl}/agent-runtimes/${encodeURIComponent(runtimeId)}/connection-tests`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      },
    );
    if (!response.ok) {
      const body = (await response.json()) as { error?: string };
      setConnectionTestError(body.error ?? `Connection test failed to start (${response.status})`);

      return;
    }
    const body = (await response.json()) as { runId?: string };
    if (!body.runId) {
      setConnectionTestError("Connection test did not return a run ID");

      return;
    }
    setConnectionTestRunId(body.runId);
  }, [platform, runtimeId]);

  const runMcpAction = useCallback(
    async (action: "install" | "status" | "doctor" | "uninstall") => {
      setMcpOpen(true);
      setMcpBusy(true);
      const response = await platform.request(
        `${platform.apiBaseUrl}/agent-runtimes/${encodeURIComponent(runtimeId)}/mcp`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      const body = (await response.json()) as McpSetupResult;
      setMcpResult(body);
      setMcpBusy(false);
    },
    [platform, runtimeId],
  );

  const handleEdit = useCallback(() => {
    if (options.onEdit) {
      options.onEdit();

      return;
    }
    navigate({ to: "/runtimes/$runtimeId/edit", params: { runtimeId } });
  }, [navigate, options, runtimeId]);

  const handleDeleteBlur = useCallback(() => {
    setDeleteConfirm(false);
  }, []);

  const handleCapabilitiesChange = useCallback(
    async (capabilities: LocalExecutionCapabilities) => {
      if (!runtime || runtime.connection.mode !== "local") return;
      const outcome = await ResultAsync.fromPromise(
        updateRuntime({
          resource: "agentRuntimes",
          id: runtime.id,
          values: {
            name: runtime.name,
            type: runtime.type,
            connection: {
              ...runtime.connection,
              capabilities,
            },
          },
          successNotification: false,
          errorNotification: false,
        }),
        (cause) => (cause instanceof Error ? cause.message : "更新运行能力配置失败"),
      );
      outcome.match(
        () => {
          toastStore.getState().addToast({
            type: "success",
            title: "已更新运行时能力开关",
          });
          void runtimeQuery.refetch?.();
        },
        (message) => {
          toastStore.getState().addToast({
            type: "error",
            title: "更新运行能力配置失败",
            description: message,
          });
        },
      );
    },
    [runtime, runtimeQuery, updateRuntime],
  );

  const handleEnvChange = useCallback(
    async (env: Record<string, string>) => {
      if (!runtime || runtime.connection.mode !== "local") return;
      const outcome = await ResultAsync.fromPromise(
        updateRuntime({
          resource: "agentRuntimes",
          id: runtime.id,
          values: {
            name: runtime.name,
            type: runtime.type,
            connection: {
              ...runtime.connection,
              env,
            },
          },
          successNotification: false,
          errorNotification: false,
        }),
        (cause) => (cause instanceof Error ? cause.message : "保存环境变量失败"),
      );
      outcome.match(
        () => {
          toastStore.getState().addToast({
            type: "success",
            title: "已保存运行时环境变量",
          });
          notifyExecutionJobsChanged();
          void runtimeQuery.refetch?.();
        },
        (message) => {
          toastStore.getState().addToast({
            type: "error",
            title: "保存环境变量失败",
            description: message,
          });
        },
      );
    },
    [runtime, runtimeQuery, updateRuntime],
  );

  const handleDeleteClick = useCallback(() => {
    if (!deleteConfirm) {
      setDeleteConfirm(true);

      return;
    }
    if (!runtime || deleteMutation.isPending) return;
    deleteRuntime(
      { resource: "agentRuntimes", id: runtime.id },
      {
        onSuccess: () => {
          if (options.onBack) {
            options.onBack();

            return;
          }
          void navigate({ to: "/runtimes" });
        },
      },
    );
  }, [deleteConfirm, runtime, deleteRuntime, deleteMutation.isPending, navigate, options]);

  return {
    t,
    platform,
    runtimeQuery,
    deleteMutation,
    deleteConfirm,
    connectionTestOpen,
    setConnectionTestOpen,
    connectionTestRun,
    connectionTestRunId,
    connectionTestError,
    mcpOpen,
    setMcpOpen,
    mcpBusy,
    mcpResult,
    runtime,
    supportsProductConnectionTest,
    handleConnectionTest,
    runMcpAction,
    handleEdit,
    handleCapabilitiesChange,
    handleEnvChange,
    isSavingCapabilities: updateMutation.isPending,
    handleDeleteBlur,
    handleDeleteClick,
  };
};
