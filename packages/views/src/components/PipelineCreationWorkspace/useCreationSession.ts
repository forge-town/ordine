import { browserStorage } from "@repo/ui/lib/browserStorage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { useDataProvider } from "@refinedev/core";
import type { PipelineAgentProposal } from "@repo/schemas";
import { HOME_PIPELINE_AGENT_SESSION_KEY } from "./sessionKey";
import { usePlatform } from "../../platform";
import { createMaterializeGeneratedPipeline } from "../../lib/materializeGeneratedPipeline";
import { getPipelineAgentErrorMessage } from "../../lib/pipelineAgentErrorMessage";
import {
  createPipelineAgentSessionsClient,
  type PipelineAgentPlanEvent,
  type PipelineAgentSessionClientDetail,
} from "../../lib/pipelineAgentSessionsClient";
import { usePipelineCreationSessionRecovery } from "./usePipelineCreationSessionRecovery";
import { type PipelineCreationAttachment } from "./PipelineCreationAttachments";
import {
  type PipelineCreationMessage,
  type PipelineCreationRuntimeActivity,
} from "./PipelineCreationMessages";
import { type PipelineCreationWorkspaceProps } from "./PipelineCreationWorkspace";

export const useCreationSession = (props: PipelineCreationWorkspaceProps) => {
  const {
    active,
    client: clientProp,
    materializePipeline: materializePipelineProp,
    presentation = "dialog",
  } = props;

  const { t } = useTranslation();

  const navigate = useNavigate();

  const platform = usePlatform();

  const getDataProvider = useDataProvider();

  const client = useMemo(
    () => clientProp ?? createPipelineAgentSessionsClient(platform),
    [clientProp, platform],
  );

  const materializePipeline = useMemo(
    () =>
      materializePipelineProp ??
      createMaterializeGeneratedPipeline({ client, dataProvider: getDataProvider() }),
    [client, getDataProvider, materializePipelineProp],
  );

  const [attachments, setAttachments] = useState<PipelineCreationAttachment[]>([]);

  const [isCancelling, setIsCancelling] = useState(false);

  const [isUploading, setIsUploading] = useState(false);

  const [removingAttachmentId, setRemovingAttachmentId] = useState<string | null>(null);

  const [createdPipelineId, setCreatedPipelineId] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [inputValue, setInputValue] = useState("");

  const [messages, setMessages] = useState<PipelineCreationMessage[]>([]);

  const [phase, setPhase] = useState<
    "conversation" | "planning" | "proposal_ready" | "generating" | "success"
  >("conversation");

  const [proposal, setProposal] = useState<PipelineAgentProposal | null>(null);

  const [proposalId, setProposalId] = useState<string | null>(null);

  const [activityRunId, setActivityRunId] = useState<string | null>(null);

  const [streamingAssistantText, setStreamingAssistantText] = useState("");

  const [runtimeActivity, setRuntimeActivity] = useState<PipelineCreationRuntimeActivity[]>([]);

  const draftInFlight = useRef(false);

  const sessionIdRef = useRef<string | null>(null);

  const activeRequestRef = useRef<AbortController | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const restoredPlanEventRef = useRef<(event: PipelineAgentPlanEvent) => void>(() => undefined);

  const handleRestoredPlanEvent = useCallback(
    (event: PipelineAgentPlanEvent) => restoredPlanEventRef.current(event),
    [],
  );

  const translationRef = useRef(t);

  translationRef.current = t;

  const isHome = presentation === "home";

  const welcomeMessage = t("newPipelineDialog.welcome");

  const handlePipelineAgentError = useCallback(
    (error: Error) => setErrorMessage(getPipelineAgentErrorMessage(error, translationRef.current)),
    [],
  );

  const rememberSessionId = useCallback(
    (sessionId: string | null) => {
      sessionIdRef.current = sessionId;
      if (!isHome || globalThis.window === undefined) {
        return;
      }

      if (sessionId) {
        browserStorage.setItem(HOME_PIPELINE_AGENT_SESSION_KEY, sessionId);
      } else {
        browserStorage.removeItem(HOME_PIPELINE_AGENT_SESSION_KEY);
      }
    },
    [isHome],
  );

  const resetWorkspace = useCallback(
    (forgetPersistedSession = true) => {
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
      sessionIdRef.current = null;
      if (isHome && forgetPersistedSession && globalThis.window !== undefined) {
        browserStorage.removeItem(HOME_PIPELINE_AGENT_SESSION_KEY);
      }
      setAttachments([]);
      setIsCancelling(false);
      setIsUploading(false);
      setRemovingAttachmentId(null);
      setCreatedPipelineId(null);
      setErrorMessage(null);
      setInputValue("");
      setMessages([]);
      setPhase("conversation");
      setProposal(null);
      setProposalId(null);
      setActivityRunId(null);
      setStreamingAssistantText("");
      setRuntimeActivity([]);
    },
    [isHome],
  );

  const displayName = useMemo(() => {
    if (proposal?.mode === "generate") {
      return proposal.purpose;
    }

    return createdPipelineId ?? t("pipelines.createNew");
  }, [createdPipelineId, proposal, t]);

  const isProposalReadyForApproval =
    proposal?.mode === "generate" && proposal.readiness === "ready_for_generation";

  const hasConversation =
    messages.length > 0 ||
    activityRunId !== null ||
    streamingAssistantText.length > 0 ||
    attachments.length > 0 ||
    proposal !== null ||
    runtimeActivity.length > 0;

  useEffect(() => {
    if (!active) {
      resetWorkspace(!isHome);

      return;
    }

    if (!isHome) {
      setMessages((currentMessages) =>
        currentMessages.length === 1 && currentMessages[0]?.content === welcomeMessage
          ? currentMessages
          : [
              {
                id: "welcome",
                role: "assistant",
                content: welcomeMessage,
              },
            ],
      );
    }
  }, [active, isHome, resetWorkspace, welcomeMessage]);

  const applySessionDetail = useCallback((session: PipelineAgentSessionClientDetail) => {
    setMessages(
      (session.messages ?? []).map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
      })),
    );
    setAttachments(
      (session.attachments ?? []).map((attachment) => ({
        id: attachment.id,
        filename: attachment.filename,
        parseError: attachment.parseError,
        parseStatus: attachment.parseStatus ?? "pending",
      })),
    );

    const proposals = session.proposals ?? [];
    const latestProposal =
      proposals.find((candidate) => candidate.id === session.latestProposalId) ??
      [...proposals].reverse().find((candidate) => candidate.status !== "superseded") ??
      null;
    if (latestProposal?.proposal.mode === "generate") {
      setProposal(latestProposal.proposal);
      setProposalId(latestProposal.id);
    } else {
      setProposal(null);
      setProposalId(null);
    }

    setCreatedPipelineId(session.createdPipelineId ?? null);
    if (session.status === "completed" && session.createdPipelineId) {
      setPhase("success");
    } else if (session.status === "generating" || session.status === "approved") {
      setPhase("generating");
    } else if (session.status === "proposal_ready" && latestProposal) {
      setPhase("proposal_ready");
    } else if (session.status === "analyzing") {
      setPhase("planning");
    } else {
      setPhase("conversation");
    }
  }, []);

  const handleRestoredPipeline = useCallback((pipelineId: string) => {
    setCreatedPipelineId(pipelineId);
    setPhase("success");
  }, []);

  const handleRestoreError = useCallback(
    (error: Error) => {
      handlePipelineAgentError(error);
      setPhase("conversation");
    },
    [handlePipelineAgentError],
  );

  const handleMissingSession = useCallback(() => resetWorkspace(true), [resetWorkspace]);

  const isRestoring = usePipelineCreationSessionRecovery({
    active,
    activeRequestRef,
    client,
    isHome,
    materializePipeline,
    sessionIdRef,
    onCompleted: handleRestoredPipeline,
    onError: handleRestoreError,
    onMissing: handleMissingSession,
    onRunId: setActivityRunId,
    onSessionDetail: applySessionDetail,
    onPlanEvent: handleRestoredPlanEvent,
  });

  return {
    t,
    navigate,
    getDataProvider,
    client,
    materializePipeline,
    attachments,
    setAttachments,
    isCancelling,
    setIsCancelling,
    isUploading,
    setIsUploading,
    removingAttachmentId,
    setRemovingAttachmentId,
    createdPipelineId,
    setCreatedPipelineId,
    errorMessage,
    setErrorMessage,
    inputValue,
    setInputValue,
    messages,
    setMessages,
    phase,
    setPhase,
    proposal,
    setProposal,
    proposalId,
    setProposalId,
    activityRunId,
    setActivityRunId,
    streamingAssistantText,
    setStreamingAssistantText,
    runtimeActivity,
    setRuntimeActivity,
    draftInFlight,
    sessionIdRef,
    activeRequestRef,
    fileInputRef,
    restoredPlanEventRef,
    isHome,
    handlePipelineAgentError,
    rememberSessionId,
    resetWorkspace,
    displayName,
    isProposalReadyForApproval,
    hasConversation,
    isRestoring,
  };
};
