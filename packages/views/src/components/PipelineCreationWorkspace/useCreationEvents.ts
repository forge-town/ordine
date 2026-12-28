import { type ChangeEvent } from "react";
import { type PipelineAgentPlanEvent } from "../../lib/pipelineAgentSessionsClient";
import { type useCreationSession } from "./useCreationSession";

export const useCreationEvents = (creationSession: ReturnType<typeof useCreationSession>) => {
  const {
    client,
    setInputValue,
    setMessages,
    setPhase,
    setProposal,
    setProposalId,
    setStreamingAssistantText,
    setRuntimeActivity,
    sessionIdRef,
    restoredPlanEventRef,
    handlePipelineAgentError,
    rememberSessionId,
  } = creationSession;

  const handleMessageInputChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(event.target.value);
  };

  const ensureSession = async (signal?: AbortSignal) => {
    if (sessionIdRef.current) {
      return sessionIdRef.current;
    }

    const session = await client.createSession(
      {
        entrypoint: "new-pipeline-dialog",
        mode: "generate",
      },
      { signal },
    );
    rememberSessionId(session.id);

    return session.id;
  };

  const handleEvent = (event: PipelineAgentPlanEvent) => {
    if (event.type === "phase" || event.type === "progress" || event.type === "done") {
      return;
    }

    if (event.type === "assistant_chunk") {
      setStreamingAssistantText((current) => `${current}${event.text}`);

      return;
    }

    if (event.type === "thinking") {
      setRuntimeActivity((current) => [
        ...current.slice(-39),
        {
          id: `thinking-${Date.now()}-${current.length}`,
          kind: "thinking",
          title: "Thinking",
          detail: event.text,
        },
      ]);

      return;
    }

    if (event.type === "tool") {
      const detail =
        typeof event.output === "string"
          ? event.output
          : event.output === undefined
            ? undefined
            : JSON.stringify(event.output);
      setRuntimeActivity((current) => [
        ...current.slice(-39),
        {
          id: `tool-${event.id}-${event.phase}-${Date.now()}`,
          kind: "tool",
          title: `${event.name ?? "Tool"} · ${event.phase}`,
          detail,
          tone: event.status === "failed" ? "error" : "default",
        },
      ]);

      return;
    }

    if (event.type === "diagnostic") {
      setRuntimeActivity((current) => [
        ...current.slice(-39),
        {
          id: `diagnostic-${Date.now()}-${current.length}`,
          kind: "diagnostic",
          title: event.code,
          detail: event.message,
          tone:
            event.level === "error" ? "error" : event.level === "warning" ? "warning" : "default",
        },
      ]);

      return;
    }

    if (event.type === "retry") {
      setRuntimeActivity((current) => [
        ...current.slice(-39),
        {
          id: `retry-${Date.now()}-${current.length}`,
          kind: "retry",
          title: `Retry ${event.phase}${event.attempt ? ` · ${event.attempt}` : ""}`,
          detail: event.message,
          tone: event.phase === "failed" || event.phase === "exhausted" ? "warning" : "default",
        },
      ]);

      return;
    }

    if (event.type === "usage") {
      setRuntimeActivity((current) => [
        ...current.slice(-39),
        {
          id: `usage-${Date.now()}-${current.length}`,
          kind: "usage",
          title: "Usage",
          detail: `input ${event.inputTokens ?? "—"} · output ${event.outputTokens ?? "—"}${event.costUsd === undefined ? "" : ` · $${event.costUsd.toFixed(4)}`}`,
        },
      ]);

      return;
    }

    if (event.type === "terminal") {
      setRuntimeActivity((current) => [
        ...current.slice(-39),
        {
          id: `terminal-${Date.now()}`,
          kind: "terminal",
          title: `Run ${event.status}`,
          tone: event.status === "completed" ? "default" : "error",
        },
      ]);

      return;
    }

    if (event.type === "question") {
      setStreamingAssistantText("");
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `assistant-question-${Date.now()}`,
          role: "assistant",
          content: event.question,
        },
      ]);
      setPhase("conversation");

      return;
    }

    if (event.type === "proposal_ready") {
      setStreamingAssistantText("");
      setProposal(event.proposal);
      setProposalId(event.proposalId);
      const assistantReply =
        event.proposal.assistantReply ??
        (event.proposal.mode === "generate" ? event.proposal.purpose : event.proposal.summary);
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `assistant-proposal-${event.proposalId}`,
          role: "assistant",
          content: assistantReply,
        },
      ]);
      setPhase("proposal_ready");

      return;
    }

    if (event.type === "error") {
      setStreamingAssistantText("");
      handlePipelineAgentError(
        Object.assign(new Error(event.message), event.code ? { code: event.code } : {}),
      );
      setPhase("conversation");
    }
  };

  restoredPlanEventRef.current = handleEvent;

  return { handleMessageInputChange, ensureSession, handleEvent };
};
