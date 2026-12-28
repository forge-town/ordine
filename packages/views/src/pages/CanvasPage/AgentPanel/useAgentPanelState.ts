import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { useStore } from "zustand";
import type { WorkspaceCanvasRef } from "@repo/schemas";
import { useCanvasPageStore } from "../_store";
import { useAgentExecutionChoice } from "../../../components/AgentExecutionPicker";
import { createPipelineAgentSessionsClient } from "../../../lib/pipelineAgentSessionsClient";
import { usePlatform } from "../../../platform";
import { useAgentBarStore } from "./_store";
import { useAgentConversation } from "./useAgentConversation";
import { type AgentPanelProps } from "./agentPanelTypes";

export const useAgentPanelState = (props: AgentPanelProps) => {
  const { onGeneratedPipeline } = props;

  const { t } = useTranslation();

  const navigate = useNavigate();

  const platform = usePlatform();

  const pipelineAgentSessionsClient = useMemo(
    () => createPipelineAgentSessionsClient(platform),
    [platform],
  );

  const store = useCanvasPageStore();

  const agentPanel = useStore(store, (state) => state.agentPanel);

  const handleToggleAgentPanel = useStore(store, (state) => state.toggleAgentPanel);

  const pipelineId = useStore(store, (state) => state.pipelineId);

  const nodes = useStore(store, (state) => state.nodes);

  const edges = useStore(store, (state) => state.edges);

  const [composerDraft, setComposerDraft] = useState<string | null>(null);

  const [isPreparingSend, setIsPreparingSend] = useState(false);

  const [isPreparingUpload, setIsPreparingUpload] = useState(false);

  const [needsRuntimeSetup, setNeedsRuntimeSetup] = useState(false);

  const {
    catalog,
    choice: executionChoice,
    isLoading: isLoadingRuntimes,
    persistChoice: handleExecutionChoiceChange,
    selectRuntime,
    settings,
  } = useAgentExecutionChoice();

  const selectedRuntimeId = executionChoice?.runtimeConfigId ?? null;

  const addMessage = useAgentBarStore((state) => state.addMessage);

  const generateProposal = useAgentBarStore((state) => state.generateProposal);

  const {
    activeRunId,
    applyProposal,
    agentContext,
    discardProposal,
    ensureSession,
    isLoading: isHistoryLoading,
    isSending: isConversationSending,
    isStopping: isConversationStopping,
    messages,
    resetSession,
    streamingAssistantText,
    streamingActivities,
    streamingProgress,
    stopConversation,
    submitMessage,
  } = useAgentConversation({ onGeneratedPipeline, pipelineId });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const attachmentGraphSignatureRef = useRef<string | null>(null);

  const pendingPromptConsumedRef = useRef(false);

  const generateSessionRestoreRef = useRef(false);

  const sendInFlightRef = useRef(false);

  const isSending = isPreparingSend || isConversationSending;

  const isUploadBlocked = isHistoryLoading || isPreparingUpload || isSending;

  const selectedNodeId = useStore(store, (state) => state.selectedNodeId);

  const selectedEdgeId = useStore(store, (state) => state.selectedEdgeId);

  const selectNode = useStore(store, (state) => state.selectNode);

  const selectEdge = useStore(store, (state) => state.selectEdge);

  const focusNode = useStore(store, (state) => state.focusNode);

  const focusEdge = useStore(store, (state) => state.focusEdge);

  const graphSignature = useMemo(
    () => JSON.stringify({ edges, nodes, pipelineId }),
    [edges, nodes, pipelineId],
  );

  const canvasRefs = useMemo<WorkspaceCanvasRef[]>(
    () => [
      ...nodes.map((node) => ({
        baseId: node.id,
        id: node.id,
        kind: node.type,
        label: node.data.label ?? node.id,
        path: [],
        type: "node" as const,
      })),
      ...edges.map((edge) => ({
        baseId: edge.id,
        id: edge.id,
        kind: "edge",
        label: edge.data?.label || `${edge.source} -> ${edge.target}`,
        path: [],
        type: "edge" as const,
      })),
    ],
    [edges, nodes],
  );

  const selectedRefs = useMemo<WorkspaceCanvasRef[]>(
    () =>
      agentContext.selection.map((selection) => {
        const currentRef = canvasRefs.find((ref) => ref.id === selection.refId);
        if (currentRef) {
          return currentRef;
        }

        return {
          baseId: selection.refId,
          id: selection.refId,
          kind: selection.type,
          label: selection.label ?? selection.refId,
          path: [],
          type: selection.type,
        };
      }),
    [agentContext.selection, canvasRefs],
  );

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ block: "end" });
    });
  }, []);

  useEffect(() => {
    if (!isLoadingRuntimes) setNeedsRuntimeSetup(executionChoice === null);
  }, [executionChoice, isLoadingRuntimes]);

  useEffect(() => {
    if (
      attachmentGraphSignatureRef.current &&
      attachmentGraphSignatureRef.current !== graphSignature
    ) {
      attachmentGraphSignatureRef.current = null;
      addMessage({
        content: t("canvas.agentPanel.contextReset"),
        id: `system-context-reset-${Date.now()}`,
        role: "assistant",
      });
      resetSession();
    }
  }, [addMessage, graphSignature, resetSession, t]);

  useEffect(() => {
    scrollToBottom();
  }, [
    messages.length,
    scrollToBottom,
    streamingActivities,
    streamingAssistantText,
    streamingProgress,
  ]);

  return {
    t,
    navigate,
    platform,
    pipelineAgentSessionsClient,
    agentPanel,
    handleToggleAgentPanel,
    pipelineId,
    composerDraft,
    setComposerDraft,
    setIsPreparingSend,
    isPreparingUpload,
    setIsPreparingUpload,
    needsRuntimeSetup,
    setNeedsRuntimeSetup,
    catalog,
    executionChoice,
    isLoadingRuntimes,
    handleExecutionChoiceChange,
    selectRuntime,
    settings,
    selectedRuntimeId,
    addMessage,
    generateProposal,
    activeRunId,
    applyProposal,
    agentContext,
    discardProposal,
    ensureSession,
    isHistoryLoading,
    isConversationStopping,
    messages,
    streamingAssistantText,
    streamingActivities,
    streamingProgress,
    stopConversation,
    submitMessage,
    messagesEndRef,
    attachmentGraphSignatureRef,
    pendingPromptConsumedRef,
    generateSessionRestoreRef,
    sendInFlightRef,
    isSending,
    isUploadBlocked,
    selectedNodeId,
    selectedEdgeId,
    selectNode,
    selectEdge,
    focusNode,
    focusEdge,
    graphSignature,
    canvasRefs,
    selectedRefs,
    scrollToBottom,
  };
};
