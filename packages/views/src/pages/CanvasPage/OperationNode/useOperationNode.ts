import { useWorkspaceFilters } from "../../../hooks/useWorkspace";
import { useEffect, type SyntheticEvent } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useShallow } from "zustand/shallow";
import { useCanvasPageStore, selectNodeRunState, selectNodePortCounts } from "../_store";
import { getLocalAgentRuntimeId, type Operation } from "@repo/schemas";
import { useList } from "@refinedev/core";
import { ResourceName } from "../../../constants";
import { usePlatform } from "../../../platform";
import { useNodeCardActions } from "../NodeCard";
import { useSelectableAgents } from "../utils/useSelectableAgents";
import { useSelectableLocalRuntimes } from "../utils/useSelectableLocalRuntimes";
import { statusConfig, stopCanvasInteraction } from "./operationStatus";
import { type OperationNodeProps } from "./OperationNode";

export const useOperationNode = (props: OperationNodeProps) => {
  const { id, data } = props;

  const { t } = useTranslation();

  const platform = usePlatform();

  const store = useCanvasPageStore();

  const nodeCardActions = useNodeCardActions(id);

  const { runStatus: nodeRunStatus, dimmed } = useStore(store, useShallow(selectNodeRunState(id)));

  const nodeCardMode = useStore(store, (s) => s.nodeCardMode);

  const { result: operationsResult } = useList<Operation>({
    filters: useWorkspaceFilters(),
    resource: ResourceName.operations,
  });

  const operations = operationsResult.data;

  const runtimes = useSelectableLocalRuntimes();
  const agents = useSelectableAgents();

  const {
    isTestRunning,
    nodeAgentRunIds,
    nodeLlmContent,
    operationAgentDropdownNodeId,
    handleOperationLabelChange,
    handleOperationRuntimeChange,
    handleOperationAgentChange,
    handleOperationLoopToggle,
    handleOperationMaxLoopChange,
    handleOperationConditionChange,
    handleOperationCardClick,
    handleOperationAgentDropdownOpenChange,
  } = useStore(
    store,
    useShallow((s) => ({
      isTestRunning: s.isTestRunning,
      nodeAgentRunIds: s.nodeAgentRunIds,
      nodeLlmContent: s.nodeLlmContent,
      operationAgentDropdownNodeId: s.operationAgentDropdownNodeId,
      handleOperationLabelChange: s.handleOperationLabelChange,
      handleOperationRuntimeChange: s.handleOperationRuntimeChange,
      handleOperationAgentChange: s.handleOperationAgentChange,
      handleOperationLoopToggle: s.handleOperationLoopToggle,
      handleOperationMaxLoopChange: s.handleOperationMaxLoopChange,
      handleOperationConditionChange: s.handleOperationConditionChange,
      handleOperationCardClick: s.handleOperationCardClick,
      handleOperationAgentDropdownOpenChange: s.handleOperationAgentDropdownOpenChange,
    })),
  );

  const {
    leftActivePortCount,
    leftActivePortMask,
    leftConnectedPortCount,
    leftPortCount,
    rightActivePortCount,
    rightActivePortMask,
    rightConnectedPortCount,
    rightPortCount,
  } = useStore(store, useShallow(selectNodePortCounts(id)));

  const agentOpen = operationAgentDropdownNodeId === id;

  const effectiveStatus = nodeRunStatus ?? data.status ?? "idle";

  const { icon: StatusIcon, color, labelKey } = statusConfig[effectiveStatus];

  const statusLabel = t(labelKey);

  const operation = operations.find((op: Operation) => op.id === data.operationId);

  const semanticEdges = useStore(store, (state) => state.edges);

  const declaredInputPortIds =
    operation?.config.inputs?.flatMap((port) => (port.id ? [port.id] : [])) ?? [];

  const declaredOutputPortIds =
    operation?.config.outputs?.flatMap((port) => (port.id ? [port.id] : [])) ?? [];

  const inputPortIds = declaredInputPortIds.length > 0 ? declaredInputPortIds : ["input"];

  const outputPortIds = declaredOutputPortIds.length > 0 ? declaredOutputPortIds : ["output"];

  const selectedAgent = data.agentId
    ? (agents.find((agent) => agent.id === data.agentId) ?? null)
    : null;

  const hasMissingAgent = Boolean(data.agentId && !selectedAgent);

  const hasLegacyRuntime = Boolean(!data.agentId && data.agentRuntime);

  const selectedRuntimeId =
    data.executionOverrides?.runtimeConfigId ??
    (data.agentId || hasLegacyRuntime ? "" : (runtimes[0]?.id ?? ""));

  const selectedRuntime = runtimes.find((runtime) => runtime.id === selectedRuntimeId);

  const selectedExecutorValue = data.agentId
    ? `agent:${data.agentId}`
    : hasLegacyRuntime
      ? "__legacy__"
      : selectedRuntimeId
        ? `runtime:${selectedRuntimeId}`
        : "";

  useEffect(() => {
    if (
      !data.agentId &&
      !hasLegacyRuntime &&
      !data.executionOverrides?.runtimeConfigId &&
      runtimes[0]
    ) {
      handleOperationRuntimeChange(id, runtimes[0].id);
    }
  }, [
    data.agentId,
    data.executionOverrides?.runtimeConfigId,
    handleOperationRuntimeChange,
    hasLegacyRuntime,
    id,
    runtimes,
  ]);

  const selectedRuntimeLabel = selectedAgent
    ? selectedAgent.name
    : hasMissingAgent
      ? `${data.agentId}（智能体未找到）`
      : hasLegacyRuntime
        ? "旧运行时配置，请重新选择"
        : selectedRuntime
          ? selectedRuntime.name
          : selectedRuntimeId
            ? `${selectedRuntimeId}（未找到）`
            : "请选择运行时或智能体";

  const hasLlmContent = !!nodeLlmContent[id];

  const activeRunId = nodeAgentRunIds[id]?.at(-1) ?? null;

  const canInspect = isTestRunning || hasLlmContent || !!nodeAgentRunIds[id]?.length;

  const objectTypeLabels: Record<string, string> = {
    file: t("nodes.operation.objectTypes.file"),
    folder: t("nodes.operation.objectTypes.folder"),
    project: t("nodes.operation.objectTypes.project"),
  };

  const canvasInteractionHandlers = {
    onPointerDown: stopCanvasInteraction,
    onMouseDown: stopCanvasInteraction,
    onClick: stopCanvasInteraction,
    onKeyDown: stopCanvasInteraction,
  };

  const handleCardClick = () => {
    handleOperationCardClick(id);
  };

  const handleLabelChange = (value: string) => {
    handleOperationLabelChange(id, value);
  };

  const handleAgentDropdownChange = (open: boolean) => {
    handleOperationAgentDropdownOpenChange(id, open);
  };

  const handleAgentValueChange = (value: string | null) => {
    if (!value) return;
    if (value.startsWith("agent:")) {
      const agentId = value.slice("agent:".length);
      const agent = agents.find((item) => item.id === agentId);
      const runtimeConfigId = agent?.defaultRuntime
        ? getLocalAgentRuntimeId(agent.defaultRuntime)
        : null;
      handleOperationAgentChange(id, agentId, runtimeConfigId);

      return;
    }
    if (value.startsWith("runtime:")) {
      handleOperationRuntimeChange(id, value.slice("runtime:".length));

      return;
    }
    handleOperationRuntimeChange(id, value);
  };

  const handleLoopButtonClick = (event: SyntheticEvent) => {
    stopCanvasInteraction(event);
    handleOperationLoopToggle(id);
  };

  return {
    t,
    platform,
    nodeCardActions,
    nodeRunStatus,
    dimmed,
    nodeCardMode,
    runtimes,
    agents,
    handleOperationMaxLoopChange,
    handleOperationConditionChange,
    leftActivePortCount,
    leftActivePortMask,
    leftConnectedPortCount,
    leftPortCount,
    rightActivePortCount,
    rightActivePortMask,
    rightConnectedPortCount,
    rightPortCount,
    agentOpen,
    effectiveStatus,
    StatusIcon,
    color,
    statusLabel,
    operation,
    semanticEdges,
    inputPortIds,
    outputPortIds,
    hasLegacyRuntime,
    hasMissingAgent,
    selectedAgent,
    selectedExecutorValue,
    selectedRuntimeId,
    selectedRuntime,
    selectedRuntimeLabel,
    hasLlmContent,
    activeRunId,
    canInspect,
    objectTypeLabels,
    canvasInteractionHandlers,
    handleCardClick,
    handleLabelChange,
    handleAgentDropdownChange,
    handleAgentValueChange,
    handleLoopButtonClick,
  };
};
