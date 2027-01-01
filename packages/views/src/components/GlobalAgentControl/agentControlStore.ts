import { ResultAsync } from "neverthrow";
import { createStore, type StoreApi } from "zustand/vanilla";
import type {
  AgentAction,
  AgentApproval,
  AgentChangeSet,
  AgentContextEnvelope,
  AgentControlCapabilities,
  AgentExecutionChoice,
  AgentResourceRef,
  AgentRunEventEnvelope,
  AgentThread,
  PipelineAction,
  PipelineGraphSnapshot,
} from "@repo/schemas";
import type {
  AgentControlClient,
  AgentThreadMessageClient,
  ChangeSetOperation,
} from "./agentControlClient";
import { adaptAgentControlEventToAgUi, type AgentControlAgUiEvent } from "./agUiEventAdapter";
import { takePendingPipelinePrompt } from "../../lib/pendingPipelinePrompt";
import {
  applyRunEventToSegments,
  buildSegmentsByRunIdFromActions,
  buildSegmentsFromRunEvents,
  closeActiveThinkingSegments,
  mergeActionsIntoSegments,
  settleRunningToolSegments,
  type LiveToolCall,
  type LiveTurnSegment,
} from "./turnSegments";

export type { LiveToolCall, LiveTurnSegment } from "./turnSegments";

const MAX_VISIBLE_EVENTS = 240;
const MAX_HYDRATED_RUN_HISTORY = 12;
const FOLLOW_UP_POLL_ATTEMPTS = 20;
const FOLLOW_UP_POLL_INTERVAL_MS = 500;

const toError = (error: unknown): Error =>
  error instanceof Error ? error : new Error(String(error));

const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => globalThis.setTimeout(resolve, milliseconds));

const emptyContext = (): AgentContextEnvelope => ({
  route: { pathname: globalThis.location?.pathname || "/" },
  workspaceId: null,
  pipelineId: null,
  selectedResources: [],
  selectedNodeIds: [],
  attachments: [],
  activeRun: null,
  capturedAt: new Date().toISOString(),
});

const contextChipKey = (resource: AgentResourceRef): string =>
  `resource:${resource.type}:${resource.id}`;

const filterContext = (
  context: AgentContextEnvelope,
  removed: ReadonlySet<string>,
): AgentContextEnvelope => ({
  ...context,
  route: removed.has("route") ? { pathname: "/" } : context.route,
  workspaceId: removed.has("workspace") ? null : context.workspaceId,
  pipelineId: removed.has("pipeline") ? null : context.pipelineId,
  selectedResources: context.selectedResources.filter(
    (resource) => !removed.has(contextChipKey(resource)),
  ),
  selectedNodeIds: removed.has("nodes") ? [] : context.selectedNodeIds,
  attachments: context.attachments.filter(
    (attachment) => !removed.has(`attachment:${attachment.id}`),
  ),
  capturedAt: new Date().toISOString(),
});

export type AgentControlCanvasSurface = {
  pipelineId: string;
  isOpen: boolean;
  openPanel: () => void;
  hydrateChangeSet: (changeSet: AgentChangeSet, appliedActionIds: string[]) => void;
  applyDraftAction: (input: {
    actionId: string;
    changeSetId: string;
    action: PipelineAction;
  }) => Promise<void> | void;
  rollbackChangeSet: (changeSetId: string) => void;
  commitChangeSet: (input: {
    changeSetId: string;
    previousVersion: number;
    newVersion: number;
  }) => void;
};

type ResourceInvalidator = (resources: AgentResourceRef[]) => Promise<void> | void;
type AgentNavigator = (pathname: string) => Promise<void> | void;

export type AgentControlState = {
  capabilities: AgentControlCapabilities | null;
  threads: AgentThread[];
  activeThreadId: string | null;
  messages: AgentThreadMessageClient[];
  events: AgentRunEventEnvelope[];
  agUiEvents: AgentControlAgUiEvent[];
  actions: AgentAction[];
  changeSets: AgentChangeSet[];
  approvals: AgentApproval[];
  context: AgentContextEnvelope;
  removedContextChips: string[];
  executionChoice: AgentExecutionChoice | null;
  sessionExecutionChoice: AgentExecutionChoice | null;
  selectedRuntimeId: string | null;
  currentRunId: string | null;
  streamingText: string;
  streamingThinking: string;
  isThinking: boolean;
  liveTools: LiveToolCall[];
  liveSegments: LiveTurnSegment[];
  runSegmentsByRunId: Record<string, LiveTurnSegment[]>;
  livePhase: string | null;
  suggestedNavigationPath: string | null;
  draft: string;
  isBootstrapping: boolean;
  isRunning: boolean;
  isDrawerOpen: boolean;
  error: string | null;
  canvasSurface: AgentControlCanvasSurface | null;
  isCanvasSurfaceOpen: boolean;
  bootstrap: (refresh?: boolean) => Promise<void>;
  selectThread: (threadId: string) => Promise<void>;
  newThread: () => void;
  consumePipelinePrompt: () => void;
  setDraft: (draft: string) => void;
  setDrawerOpen: (open: boolean) => void;
  setExecutionChoice: (choice: AgentExecutionChoice) => void;
  setSessionExecutionChoice: (choice: AgentExecutionChoice | null) => void;
  setSelectedRuntimeId: (runtimeId: string) => void;
  updateContext: (patch: Partial<AgentContextEnvelope>) => void;
  removeContextChip: (key: string) => void;
  restoreContextChips: () => void;
  registerCanvasSurface: (surface: AgentControlCanvasSurface | null) => void;
  setCanvasSurfaceOpen: (open: boolean) => void;
  registerInvalidator: (invalidator: ResourceInvalidator | null) => void;
  registerNavigator: (navigate: AgentNavigator | null) => void;
  openSuggestedNavigation: () => Promise<void>;
  dismissSuggestedNavigation: () => void;
  openPreferredSurface: () => void;
  submit: () => Promise<void>;
  stop: () => Promise<void>;
  approve: (approvalId: string) => Promise<void>;
  rejectApproval: (approvalId: string) => Promise<void>;
  applyChangeSet: (changeSetId: string, expectedVersion: number) => Promise<void>;
  rejectChangeSet: (changeSetId: string) => Promise<void>;
  revertChangeSet: (
    changeSetId: string,
    expectedVersion: number,
  ) => Promise<{ snapshot: PipelineGraphSnapshot; newVersion: number }>;
  redoChangeSet: (
    changeSetId: string,
    expectedVersion: number,
  ) => Promise<{ snapshot: PipelineGraphSnapshot; newVersion: number }>;
};

export type AgentControlStore = StoreApi<AgentControlState>;

const runChangeSetOperation = async (
  operation: Promise<ChangeSetOperation>,
): Promise<{ snapshot: PipelineGraphSnapshot; newVersion: number }> => {
  const result = await operation;
  if (result.type !== "applied") {
    const detail =
      result.type === "version_conflict"
        ? `Pipeline version conflict (actual ${result.actualVersion ?? "missing"})`
        : result.type === "invalid_state"
          ? `Change Set is ${result.status}`
          : result.type === "history_diverged"
            ? "Pipeline history diverged; automatic rebase is disabled"
            : "Change Set was not found";
    throw new Error(detail);
  }
  const snapshot = result.changeSet.draftSnapshot;
  if (!snapshot) throw new Error("Server Change Set did not return its committed snapshot");

  return { snapshot, newVersion: result.newVersion };
};

const upsertLiveTool = (
  tools: LiveToolCall[],
  patch: Partial<LiveToolCall> & { id: string },
): LiveToolCall[] => {
  const existingIndex = tools.findIndex((tool) => tool.id === patch.id);
  if (existingIndex === -1) {
    return [
      ...tools,
      {
        id: patch.id,
        name: patch.name ?? "tool",
        status: patch.status ?? "running",
        ...(patch.input === undefined ? {} : { input: patch.input }),
        ...(patch.output === undefined ? {} : { output: patch.output }),
      },
    ];
  }

  return tools.map((tool, index) =>
    index === existingIndex
      ? {
          ...tool,
          ...(patch.name ? { name: patch.name } : {}),
          ...(patch.status ? { status: patch.status } : {}),
          ...(patch.input === undefined ? {} : { input: patch.input }),
          ...(patch.output === undefined ? {} : { output: patch.output }),
        }
      : tool,
  );
};

export const createAgentControlStore = (client: AgentControlClient): AgentControlStore => {
  const activitySubscriptions = new Map<string, () => void>();
  const bootstrapState = { threadsLoaded: false };
  const integration = {
    invalidator: null as ResourceInvalidator | null,
    navigator: null as AgentNavigator | null,
  };

  const hydrateCanvas = () => {
    const state = store.getState();
    const surface = state.canvasSurface;
    if (!surface) return;
    const changeSet = state.changeSets.find(
      (entry) =>
        entry.target.type === "pipeline" &&
        entry.target.id === surface.pipelineId &&
        ["drafting", "ready", "conflicted"].includes(entry.status),
    );
    if (changeSet) {
      surface.hydrateChangeSet(
        changeSet,
        state.actions
          .filter(
            (action) =>
              action.changeSetId === changeSet.id &&
              (action.status === "succeeded" || action.status === "replayed"),
          )
          .map((action) => action.id),
      );
    }
  };

  const refreshThreadData = async (threadId: string) => {
    const [messages, actions, changeSets, approvals] = await Promise.all([
      client.listMessages(threadId),
      client.listActions(threadId),
      client.listChangeSets(threadId),
      client.listApprovals(threadId),
    ]);
    if (store.getState().activeThreadId !== threadId) return;
    const sortedActions = [...actions].sort((left, right) => left.sequence - right.sequence);
    const actionFallbackByRunId = buildSegmentsByRunIdFromActions(sortedActions);
    store.setState((state) => {
      const mergedRunSegments: Record<string, LiveTurnSegment[]> = { ...state.runSegmentsByRunId };
      for (const [runId, fallbackSegments] of Object.entries(actionFallbackByRunId)) {
        const existing = mergedRunSegments[runId];
        mergedRunSegments[runId] = existing
          ? mergeActionsIntoSegments(
              existing,
              sortedActions.filter((action) => action.runId === runId),
            )
          : fallbackSegments;
      }

      return {
        messages,
        actions: sortedActions,
        changeSets,
        approvals,
        runSegmentsByRunId: mergedRunSegments,
      };
    });
    hydrateCanvas();
  };

  const hydrateRunSegments = async (
    threadId: string,
    messages: readonly AgentThreadMessageClient[],
    actions: readonly AgentAction[],
  ) => {
    if (typeof client.listRunEvents !== "function") return;
    const runIds = [
      ...new Set(
        messages
          .filter((message) => message.role === "assistant" && message.runId)
          .map((message) => message.runId!),
      ),
    ].slice(-MAX_HYDRATED_RUN_HISTORY);
    if (runIds.length === 0) return;

    const hydratedEntries = await Promise.all(
      runIds.map(async (runId) => {
        const eventsResult = await ResultAsync.fromPromise(client.listRunEvents(runId), toError);
        if (eventsResult.isErr() || eventsResult.value.length === 0) return null;
        const runActions = actions.filter((action) => action.runId === runId);

        return [runId, buildSegmentsFromRunEvents(eventsResult.value, runActions)] as const;
      }),
    );
    if (store.getState().activeThreadId !== threadId) return;
    const validEntries = hydratedEntries.filter(
      (entry): entry is readonly [string, LiveTurnSegment[]] => entry !== null,
    );
    if (validEntries.length === 0) return;
    store.setState((state) => ({
      runSegmentsByRunId: {
        ...state.runSegmentsByRunId,
        ...Object.fromEntries(validEntries),
      },
    }));
  };

  const refreshActions = async (threadId: string) => {
    const actions = await client.listActions(threadId);
    if (store.getState().activeThreadId !== threadId) return;
    store.setState({ actions: [...actions].sort((left, right) => left.sequence - right.sequence) });
  };

  const pollForFollowUp = async (threadId: string, previousRunId: string, attempt = 0) => {
    if (attempt >= FOLLOW_UP_POLL_ATTEMPTS) return;
    await wait(FOLLOW_UP_POLL_INTERVAL_MS);
    if (store.getState().activeThreadId !== threadId) return;
    const latest = await client.getLatestRun(threadId);
    if (latest && latest.id !== previousRunId) {
      const isRunning = !["completed", "failed", "cancelled", "timed_out", "interrupted"].includes(
        latest.status,
      );
      store.setState({
        currentRunId: latest.id,
        isRunning,
        context: {
          ...store.getState().context,
          activeRun: isRunning ? { runId: latest.id, status: latest.status } : null,
          capturedAt: new Date().toISOString(),
        },
      });
      startEventStream(threadId, latest.id);

      return;
    }

    return pollForFollowUp(threadId, previousRunId, attempt + 1);
  };

  const processEnvelope = async (threadId: string, envelope: AgentRunEventEnvelope) => {
    if (store.getState().activeThreadId !== threadId) return;
    store.setState((state) => ({
      events: [
        ...state.events.filter(
          (entry) => entry.runId !== envelope.runId || entry.sequence !== envelope.sequence,
        ),
        envelope,
      ].slice(-MAX_VISIBLE_EVENTS),
      agUiEvents: [...state.agUiEvents, ...adaptAgentControlEventToAgUi(envelope)].slice(
        -MAX_VISIBLE_EVENTS,
      ),
    }));
    const event = envelope.event;
    if (event.type === "thinking") {
      store.setState((state) => ({
        isThinking: event.phase === "started",
        livePhase: event.phase === "started" ? "thinking" : state.livePhase,
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "thinking_delta") {
      store.setState((state) => ({
        isThinking: true,
        livePhase: "thinking",
        streamingThinking: `${state.streamingThinking}${event.text}`,
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "text_delta") {
      store.setState((state) => ({
        isThinking: false,
        livePhase: "streaming",
        streamingText: `${state.streamingText}${event.text}`,
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "message") {
      store.setState((state) => ({
        isThinking: false,
        livePhase: "streaming",
        streamingText: event.text,
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "tool_start") {
      const toolPatch = {
        id: event.id,
        name: event.name,
        status: "running" as const,
        input: event.input,
      };
      store.setState((state) => ({
        isThinking: false,
        livePhase: "tool",
        liveTools: upsertLiveTool(state.liveTools, toolPatch),
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "tool_update") {
      const toolPatch = {
        id: event.id,
        name: event.name,
        status: (event.status === "failed"
          ? "failed"
          : event.status === "completed"
            ? "completed"
            : "running") as LiveToolCall["status"],
        input: event.input,
        output: event.output,
      };
      store.setState((state) => ({
        isThinking: false,
        livePhase: "tool",
        liveTools: upsertLiveTool(state.liveTools, toolPatch),
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "tool_result") {
      const toolPatch = {
        id: event.id,
        status: (event.isError ? "failed" : "completed") as LiveToolCall["status"],
        output: event.output,
      };
      store.setState((state) => ({
        liveTools: upsertLiveTool(state.liveTools, toolPatch),
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "action_started") {
      const toolPatch = {
        id: `action:${event.actionId}`,
        name: event.toolName,
        status: "running" as const,
      };
      store.setState((state) => ({
        isThinking: false,
        livePhase: "tool",
        liveTools: upsertLiveTool(state.liveTools, toolPatch),
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "action_succeeded") {
      const toolPatch = {
        id: `action:${event.actionId}`,
        status: "completed" as const,
        output: event.result.summary,
      };
      store.setState((state) => ({
        liveTools: upsertLiveTool(state.liveTools, toolPatch),
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
      await integration.invalidator?.(event.result.resources);
    } else if (event.type === "action_failed") {
      const toolPatch = {
        id: `action:${event.actionId}`,
        status: "failed" as const,
        output: event.error.message,
      };
      store.setState((state) => ({
        liveTools: upsertLiveTool(state.liveTools, toolPatch),
        liveSegments: applyRunEventToSegments(state.liveSegments, event),
      }));
    } else if (event.type === "retry") {
      store.setState({
        isThinking: false,
        livePhase: event.phase === "starting" ? "retrying" : store.getState().livePhase,
      });
    } else if (event.type === "diagnostic" && event.level === "error") {
      store.setState({ error: event.message });
    } else if (event.type === "draft_applied") {
      await store.getState().canvasSurface?.applyDraftAction({
        actionId: event.actionId,
        changeSetId: event.changeSetId,
        action: event.action,
      });
    } else if (event.type === "change_set_rolled_back") {
      store.getState().canvasSurface?.rollbackChangeSet(event.changeSetId);
    } else if (event.type === "change_set_committed") {
      store.getState().canvasSurface?.commitChangeSet({
        changeSetId: event.changeSetId,
        previousVersion: event.previousVersion,
        newVersion: event.newVersion,
      });
    } else if (event.type === "navigation_requested" && !store.getState().canvasSurface) {
      // Offer a clickable link instead of hijacking the user's active screen mid-chat.
      store.setState({ suggestedNavigationPath: event.pathname });
    }

    if (
      event.type === "action_started" ||
      event.type === "action_succeeded" ||
      event.type === "action_failed"
    ) {
      await refreshActions(threadId);
    }

    if (
      event.type === "approval_required" ||
      event.type === "change_set_ready" ||
      event.type === "change_set_committed" ||
      event.type === "change_set_rolled_back"
    ) {
      await refreshThreadData(threadId);
    }
    if (event.type === "terminal") {
      const wasRunning = store.getState().isRunning;
      await wait(250);
      await refreshThreadData(threadId);
      const completedNormally = event.status === "completed";
      const currentAfterRefresh = store.getState();
      const persistedAssistantForRun = currentAfterRefresh.messages.some(
        (entry) => entry.role === "assistant" && entry.runId === envelope.runId,
      );
      const runActions = currentAfterRefresh.actions.filter(
        (action) => action.runId === envelope.runId,
      );
      const terminalToolStatus = completedNormally ? "completed" : "failed";
      const archivedSegments = settleRunningToolSegments(
        mergeActionsIntoSegments(currentAfterRefresh.liveSegments, runActions),
        terminalToolStatus,
      );
      store.setState((state) => ({
        isRunning: false,
        isThinking: false,
        livePhase: null,
        currentRunId: null,
        streamingText: completedNormally || persistedAssistantForRun ? "" : state.streamingText,
        streamingThinking:
          completedNormally || persistedAssistantForRun ? "" : state.streamingThinking,
        liveTools: completedNormally || persistedAssistantForRun ? [] : state.liveTools,
        runSegmentsByRunId:
          archivedSegments.length > 0
            ? {
                ...state.runSegmentsByRunId,
                [envelope.runId]: archivedSegments,
              }
            : state.runSegmentsByRunId,
        liveSegments:
          completedNormally || persistedAssistantForRun
            ? []
            : settleRunningToolSegments(
                closeActiveThinkingSegments(state.liveSegments),
                terminalToolStatus,
              ),
        context: {
          ...state.context,
          activeRun: null,
          capturedAt: new Date().toISOString(),
        },
      }));
      if (wasRunning && event.status === "completed") {
        void ResultAsync.fromPromise(pollForFollowUp(threadId, envelope.runId), toError).match(
          () => undefined,
          (error) => store.setState({ error: error.message }),
        );
      }
    }
  };

  const startEventStream = (threadId: string, runId: string) => {
    if (activitySubscriptions.has(runId)) return;
    const release = client.subscribeActivity(runId, (envelope) =>
      processEnvelope(threadId, envelope),
    );
    activitySubscriptions.set(runId, release);
  };

  const loadThread = async (threadId: string) => {
    for (const release of activitySubscriptions.values()) release();
    activitySubscriptions.clear();
    store.setState({
      activeThreadId: threadId,
      messages: [],
      events: [],
      agUiEvents: [],
      actions: [],
      changeSets: [],
      approvals: [],
      streamingText: "",
      streamingThinking: "",
      isThinking: false,
      liveTools: [],
      liveSegments: [],
      runSegmentsByRunId: {},
      livePhase: null,
      suggestedNavigationPath: null,
      error: null,
    });
    const [, latest] = await Promise.all([
      refreshThreadData(threadId),
      client.getLatestRun(threadId),
    ]);
    if (store.getState().activeThreadId !== threadId) return;
    void hydrateRunSegments(threadId, store.getState().messages, store.getState().actions);
    if (!latest) return;
    const terminal = ["completed", "failed", "cancelled", "timed_out", "interrupted"].includes(
      latest.status,
    );
    const capabilities = store.getState().capabilities;
    const restoredSupported =
      !capabilities ||
      capabilities.runtimes.some(
        (runtime) => runtime.runtimeConfigId === latest.runtimeConfigId && runtime.supported,
      );
    const restoredChoice: AgentExecutionChoice | null = restoredSupported
      ? {
          runtimeConfigId: latest.runtimeConfigId,
          ...(latest.model ? { model: latest.model } : {}),
          ...(latest.reasoningEffort ? { reasoningEffort: latest.reasoningEffort } : {}),
          ...(latest.speed ? { speed: latest.speed } : {}),
        }
      : null;
    store.setState((state) => ({
      currentRunId: terminal ? null : latest.id,
      isRunning: !terminal,
      livePhase: terminal ? null : "starting",
      ...(restoredChoice
        ? {
            sessionExecutionChoice: restoredChoice,
            executionChoice: restoredChoice,
            selectedRuntimeId: restoredChoice.runtimeConfigId,
          }
        : {}),
      error:
        latest.status === "failed" ||
        latest.status === "timed_out" ||
        latest.status === "interrupted"
          ? (latest.errorMessage ?? `Agent run ended with status ${latest.status}.`)
          : null,
      context: {
        ...state.context,
        activeRun: terminal ? null : { runId: latest.id, status: latest.status },
        capturedAt: new Date().toISOString(),
      },
    }));
    if (!terminal) {
      startEventStream(threadId, latest.id);
    }
  };

  const store: AgentControlStore = createStore<AgentControlState>((set, get) => ({
    capabilities: null,
    threads: [],
    activeThreadId: null,
    messages: [],
    events: [],
    agUiEvents: [],
    actions: [],
    changeSets: [],
    approvals: [],
    context: emptyContext(),
    removedContextChips: [],
    executionChoice: null,
    sessionExecutionChoice: null,
    selectedRuntimeId: null,
    currentRunId: null,
    streamingText: "",
    streamingThinking: "",
    isThinking: false,
    liveTools: [],
    liveSegments: [],
    runSegmentsByRunId: {},
    livePhase: null,
    suggestedNavigationPath: null,
    draft: "",
    isBootstrapping: false,
    isRunning: false,
    isDrawerOpen: false,
    error: null,
    canvasSurface: null,
    isCanvasSurfaceOpen: false,

    bootstrap: async (refresh = false) => {
      const previous = get().capabilities;
      if (get().isBootstrapping || (previous && bootstrapState.threadsLoaded && !refresh)) return;
      set({ isBootstrapping: true, error: null });
      const initialize = async () => {
        const capabilities = await client.getCapabilities();
        const choice = get().executionChoice;
        const supported = capabilities.enabled
          ? capabilities.runtimes.filter((runtime) => runtime.supported)
          : [];
        const first =
          supported.find((runtime) => runtime.runtime === "codex") ??
          supported.find((runtime) => runtime.runtime === "pi-agent") ??
          supported[0];
        const executionChoice = supported.some(
          (runtime) => runtime.runtimeConfigId === choice?.runtimeConfigId,
        )
          ? choice
          : first
            ? {
                runtimeConfigId: first.runtimeConfigId,
                ...(first.controlModel ? { model: first.controlModel } : {}),
                ...(first.controlReasoningEffort
                  ? { reasoningEffort: first.controlReasoningEffort }
                  : {}),
              }
            : null;
        set({
          capabilities,
          executionChoice,
          selectedRuntimeId: executionChoice?.runtimeConfigId ?? null,
        });
        if (capabilities.enabled && !bootstrapState.threadsLoaded) {
          const threads = await client.listThreads();
          set({ threads });
          const activeThread = threads.find((thread) => thread.status === "active");
          if (activeThread && !get().isRunning) await loadThread(activeThread.id);
          bootstrapState.threadsLoaded = true;
        } else if (!capabilities.enabled) {
          bootstrapState.threadsLoaded = false;
        }
      };
      await ResultAsync.fromPromise(initialize(), toError).match(
        () => set({ isBootstrapping: false }),
        (error) => set({ error: error.message, isBootstrapping: false }),
      );
    },

    selectThread: async (threadId) => loadThread(threadId),
    newThread: () => {
      if (get().isRunning) return;
      for (const release of activitySubscriptions.values()) release();
      activitySubscriptions.clear();
      set({
        activeThreadId: null,
        messages: [],
        events: [],
        agUiEvents: [],
        actions: [],
        changeSets: [],
        approvals: [],
        currentRunId: null,
        sessionExecutionChoice: null,
        streamingText: "",
        streamingThinking: "",
        isThinking: false,
        liveTools: [],
        liveSegments: [],
        runSegmentsByRunId: {},
        livePhase: null,
        suggestedNavigationPath: null,
        draft: "",
        error: null,
        removedContextChips: [],
        context: { ...get().context, activeRun: null },
      });
    },
    consumePipelinePrompt: () => {
      const state = get();
      if (!state.canvasSurface || !state.capabilities || state.isBootstrapping || state.isRunning)
        return;
      const pending = takePendingPipelinePrompt(state.canvasSurface.pipelineId);
      if (!pending) return;
      state.newThread();
      if (pending.runtimeId) {
        const { prompt: _, runtimeId, ...choice } = pending;
        get().setExecutionChoice({ runtimeConfigId: runtimeId, ...choice });
      }
      get().setDraft(pending.prompt);
      get().openPreferredSurface();
      void get().submit();
    },
    setDraft: (draft) => set({ draft }),
    setDrawerOpen: (isDrawerOpen) => set({ isDrawerOpen }),
    setExecutionChoice: (executionChoice) =>
      set({ executionChoice, selectedRuntimeId: executionChoice.runtimeConfigId }),
    setSessionExecutionChoice: (sessionExecutionChoice) =>
      set((current) => ({
        sessionExecutionChoice,
        ...(sessionExecutionChoice
          ? {
              executionChoice: sessionExecutionChoice,
              selectedRuntimeId: sessionExecutionChoice.runtimeConfigId,
            }
          : {
              executionChoice: current.executionChoice,
            }),
      })),
    setSelectedRuntimeId: (selectedRuntimeId) =>
      set((state) => ({
        executionChoice: state.executionChoice
          ? { ...state.executionChoice, runtimeConfigId: selectedRuntimeId }
          : { runtimeConfigId: selectedRuntimeId },
        selectedRuntimeId,
      })),
    updateContext: (patch) =>
      set((state) => ({
        context: {
          ...state.context,
          ...patch,
          route: patch.route ?? state.context.route,
          selectedResources: patch.selectedResources ?? state.context.selectedResources,
          selectedNodeIds: patch.selectedNodeIds ?? state.context.selectedNodeIds,
          attachments: patch.attachments ?? state.context.attachments,
          activeRun: Object.prototype.hasOwnProperty.call(patch, "activeRun")
            ? (patch.activeRun ?? null)
            : state.context.activeRun,
          capturedAt: new Date().toISOString(),
        },
      })),
    removeContextChip: (key) =>
      set((state) => ({
        removedContextChips: state.removedContextChips.includes(key)
          ? state.removedContextChips
          : [...state.removedContextChips, key],
      })),
    restoreContextChips: () => set({ removedContextChips: [] }),
    registerCanvasSurface: (canvasSurface) => {
      set({
        canvasSurface,
        isCanvasSurfaceOpen: canvasSurface?.isOpen ?? false,
      });
      if (canvasSurface) hydrateCanvas();
    },
    setCanvasSurfaceOpen: (isCanvasSurfaceOpen) => set({ isCanvasSurfaceOpen }),
    registerInvalidator: (invalidator) => {
      integration.invalidator = invalidator;
    },
    registerNavigator: (navigate) => {
      integration.navigator = navigate;
    },
    openSuggestedNavigation: async () => {
      const target = get().suggestedNavigationPath;
      if (!target) return;
      set({ suggestedNavigationPath: null });
      await integration.navigator?.(target);
    },
    dismissSuggestedNavigation: () => set({ suggestedNavigationPath: null }),
    openPreferredSurface: () => {
      const surface = get().canvasSurface;
      if (surface) {
        surface.openPanel();

        return;
      }
      set({ isDrawerOpen: true });
    },

    submit: async () => {
      const state = get();
      const message = state.draft.trim();
      if (!message || state.isRunning) return;
      if (!state.capabilities?.enabled) {
        set({ error: "ORDINE Agent Control is disabled." });

        return;
      }
      const executionChoice = state.executionChoice;
      if (!executionChoice) {
        set({ error: "No runtime has passed the MCP-only control mode verification." });

        return;
      }
      const context = filterContext(state.context, new Set(state.removedContextChips));
      const optimisticId = `optimistic-${crypto.randomUUID()}`;
      const optimisticCreatedAt = new Date().toISOString();
      set((current) => ({
        draft: "",
        error: null,
        streamingText: "",
        streamingThinking: "",
        isThinking: false,
        liveTools: [],
        liveSegments: [],
        livePhase: "starting",
        suggestedNavigationPath: null,
        isRunning: true,
        removedContextChips: [],
        messages: [
          ...current.messages,
          {
            id: optimisticId,
            sessionId: current.activeThreadId ?? "pending",
            role: "user",
            kind: "text",
            content: message,
            context,
            runId: null,
            createdAt: optimisticCreatedAt,
          },
        ],
      }));
      await ResultAsync.fromPromise(
        (async () => {
          const thread = state.activeThreadId
            ? (state.threads.find((entry) => entry.id === state.activeThreadId) ?? null)
            : null;
          const activeThread = thread ?? (await client.createThread(context, message.slice(0, 80)));
          if (!thread) {
            set((current) => ({
              threads: [activeThread, ...current.threads],
              activeThreadId: activeThread.id,
              messages: current.messages.map((entry) =>
                entry.id === optimisticId ? { ...entry, sessionId: activeThread.id } : entry,
              ),
            }));
          }
          await client.updateThreadContext(activeThread.id, context);
          const started = await client.startRun(activeThread.id, {
            message,
            context,
            runtimeId: executionChoice.runtimeConfigId,
            ...(executionChoice.model ? { model: executionChoice.model } : {}),
            ...(executionChoice.reasoningEffort
              ? { reasoningEffort: executionChoice.reasoningEffort }
              : {}),
            ...(executionChoice.speed ? { speed: executionChoice.speed } : {}),
            ...(executionChoice.firstOutputTimeoutSeconds === undefined
              ? {}
              : { firstOutputTimeoutSeconds: executionChoice.firstOutputTimeoutSeconds }),
          });
          set((current) => ({
            currentRunId: started.runId,
            context: {
              ...current.context,
              activeRun: { runId: started.runId, status: "running" },
              capturedAt: new Date().toISOString(),
            },
          }));
          startEventStream(activeThread.id, started.runId);
        })(),
        toError,
      ).match(
        () => undefined,
        (error) =>
          set((current) => ({
            draft: current.draft || message,
            messages: current.messages.filter((entry) => entry.id !== optimisticId),
            error: error.message,
            isRunning: false,
            isThinking: false,
            livePhase: null,
            streamingText: "",
            streamingThinking: "",
            liveTools: [],
            liveSegments: [],
            context: {
              ...current.context,
              activeRun: null,
              capturedAt: new Date().toISOString(),
            },
          })),
      );
    },

    stop: async () => {
      const runId = get().currentRunId;
      if (!runId) return;
      await ResultAsync.fromPromise(client.cancelRun(runId), toError).match(
        () =>
          set((state) => ({
            isRunning: false,
            context: {
              ...state.context,
              activeRun: null,
              capturedAt: new Date().toISOString(),
            },
          })),
        (error) => set({ error: error.message }),
      );
    },

    approve: async (approvalId) => {
      const threadId = get().activeThreadId;
      if (!threadId) return;
      await ResultAsync.fromPromise(client.approve(threadId, approvalId), toError).match(
        async (result) => {
          if (result.resumedRunId) {
            set((state) => ({
              currentRunId: result.resumedRunId,
              isRunning: true,
              context: {
                ...state.context,
                activeRun: { runId: result.resumedRunId!, status: "running" },
                capturedAt: new Date().toISOString(),
              },
            }));
            startEventStream(threadId, result.resumedRunId);
          }
          if (result.resumeError) set({ error: result.resumeError });
          await refreshThreadData(threadId);
        },
        (error) => set({ error: error.message }),
      );
    },
    rejectApproval: async (approvalId) => {
      const threadId = get().activeThreadId;
      if (!threadId) return;
      await ResultAsync.fromPromise(client.rejectApproval(threadId, approvalId), toError).match(
        async () => refreshThreadData(threadId),
        (error) => set({ error: error.message }),
      );
    },
    applyChangeSet: async (changeSetId, expectedVersion) => {
      const threadId = get().activeThreadId;
      if (!threadId) return;
      await ResultAsync.fromPromise(
        client.applyChangeSet(threadId, changeSetId, expectedVersion),
        toError,
      ).match(
        async (result) => {
          if (result.type !== "applied") {
            set({
              error:
                result.type === "version_conflict"
                  ? `Version conflict: Pipeline is ${result.actualVersion ?? "missing"}; the draft was preserved.`
                  : `Change Set cannot be applied (${result.type}).`,
            });

            return;
          }
          get().canvasSurface?.commitChangeSet({
            changeSetId,
            previousVersion: result.previousVersion,
            newVersion: result.newVersion,
          });
          await refreshThreadData(threadId);
        },
        (error) => set({ error: error.message }),
      );
    },
    rejectChangeSet: async (changeSetId) => {
      const threadId = get().activeThreadId;
      if (!threadId) return;
      await ResultAsync.fromPromise(client.rejectChangeSet(threadId, changeSetId), toError).match(
        async () => {
          get().canvasSurface?.rollbackChangeSet(changeSetId);
          await refreshThreadData(threadId);
        },
        (error) => set({ error: error.message }),
      );
    },
    revertChangeSet: async (changeSetId, expectedVersion) => {
      const threadId = get().activeThreadId;
      if (!threadId) throw new Error("No active Agent thread");
      const result = await runChangeSetOperation(
        client.revertChangeSet(threadId, changeSetId, expectedVersion),
      );
      await refreshThreadData(threadId);

      return result;
    },
    redoChangeSet: async (changeSetId, expectedVersion) => {
      const threadId = get().activeThreadId;
      if (!threadId) throw new Error("No active Agent thread");
      const result = await runChangeSetOperation(
        client.redoChangeSet(threadId, changeSetId, expectedVersion),
      );
      await refreshThreadData(threadId);

      return result;
    },
  }));

  return store;
};
