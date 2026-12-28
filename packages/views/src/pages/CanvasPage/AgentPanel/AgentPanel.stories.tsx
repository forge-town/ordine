import { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import type {
  AgentContextPayload,
  PipelineActionDiagnostic,
  PipelineActionProposal,
  ProposeAttachment,
  WorkspaceCanvasRef,
} from "@repo/schemas";
import { CanvasPageStoreContext, createCanvasPageStore, type CanvasPageStore } from "../_store";
import { AgentPanel } from "./AgentPanel";
import {
  Assistant,
  Bubble,
  CheckpointCard,
  ClarifyOptions,
  CompletionCard,
  DistillCard,
  ErrorActions,
  ErrorCard,
  MessageActions,
  MessageTurn,
  ProgressList,
  ProposalCard,
  RunStatusCard,
  SelfHealCard,
  SuggestionList,
  UserActionCard,
} from "./messages";
import { AgentBarStoreProvider, type AgentBarMessage } from "./_store";

import { Composer } from "./Composer";
import { setCanvasDataProvider } from "../../../lib/canvasDataProvider";
import { canvasStoryDataProvider } from "../storybookData";

setCanvasDataProvider(canvasStoryDataProvider);

const handleStoryAction = () => undefined;
const handleAttach = async (files: File[]) =>
  files.map((file) => ({ name: file.name, size: file.size, type: file.type }));

const overflowDiagnostics: PipelineActionDiagnostic[] = [
  {
    code: "DUPLICATE_NODE_ID",
    severity: "error",
    message:
      "Generated node id collides with an existing canvas node and must be renamed before applying the proposal.",
  },
  {
    code: "INVALID_CONNECTION",
    severity: "warning",
    message:
      "One proposed operation is missing an upstream object input and needs manual review before the graph can be saved.",
  },
  {
    code: "INVALID_CONNECTION",
    severity: "warning",
    message:
      "The generated reporting branch still needs a final connection to the output node before it can be applied safely.",
  },
  {
    code: "INVALID_NODE_DATA",
    severity: "warning",
    message:
      "Several generated operation labels should be renamed to match the existing workspace naming convention.",
  },
];

const overflowProposal: PipelineActionProposal = {
  summary:
    "Expand the pipeline with review, cleanup, reporting, and verification operations while keeping the existing output path intact.",
  actions: Array.from({ length: 28 }, (_, index) => ({
    type: "addNode",
    node: {
      id: `story-op-${index}`,
      type: "operation",
      position: { x: 240 + index * 64, y: 120 + (index % 3) * 80 },
      data: {
        nodeType: "operation",
        operationId: `story-operation-${index}`,
        operationName: `Story Operation ${index + 1}`,
        label: `Story Operation ${index + 1}`,
        status: "idle",
      },
    },
  })),
};

const AgentPanelStory = ({
  diagnostics = null,
  proposal = null,
}: {
  diagnostics?: PipelineActionDiagnostic[] | null;
  proposal?: PipelineActionProposal | null;
}) => {
  const storeRef = useRef<CanvasPageStore | null>(null);

  if (!storeRef.current) {
    storeRef.current = createCanvasPageStore([], [], "story-pipeline", "Story Pipeline");
    storeRef.current.setState({
      agentPanel: {
        isOpen: true,
        pendingProposal: proposal,
        diagnostics,
        isLoading: false,
      },
    });
  }

  useEffect(() => {
    const store = storeRef.current;
    if (!store) {
      return;
    }

    store.setState({
      agentPanel: {
        isOpen: true,
        pendingProposal: proposal,
        diagnostics,
        isLoading: false,
      },
    });
  }, [diagnostics, proposal]);

  return (
    <CanvasPageStoreContext.Provider value={storeRef.current}>
      <AgentBarStoreProvider pipelineId="story-pipeline">
        <div className="relative h-[540px] w-[420px] overflow-hidden rounded-md border bg-slate-50">
          <AgentPanel />
        </div>
      </AgentBarStoreProvider>
    </CanvasPageStoreContext.Provider>
  );
};

const meta: Meta<typeof AgentPanelStory> = {
  title: "CanvasPage/AgentPanel",
  component: AgentPanelStory,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Canvas conversation baseline reusing Alan's Agent Bar styling: a bg-surface panel with a compact status header, plain assistant text, and foreground user bubbles. Stories also cover diagnostics and proposal review without a backend.",
      },
    },
  },
};

export default meta;

type Story = StoryObj<typeof AgentPanelStory>;

export const Default: Story = {
  args: {},
  parameters: {
    docs: {
      description: {
        story:
          "Baseline conversation flow with Alan-style assistant text, user bubbles, runtime selection, context upload, and the pinned request input.",
      },
    },
  },
};

export const OverflowContent: Story = {
  args: {
    diagnostics: overflowDiagnostics,
    proposal: overflowProposal,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Long diagnostics and many proposal actions force the middle content area to scroll while the input dock stays pinned to the bottom.",
      },
    },
  },
};

const galleryMessage: AgentBarMessage = {
  content: "Add a review step after the existing transform.",
  id: "gallery-user",
  role: "user",
};

const CardsGallery = () => (
  <div className="flex w-[360px] max-w-full flex-col gap-3 overflow-hidden border bg-surface p-3 text-sm">
    <Assistant>Here is a compact review of the proposed pipeline change.</Assistant>
    <Bubble>Keep the current output path unchanged.</Bubble>
    <MessageActions alwaysVisible content="Copy this assistant message" />
    <MessageTurn
      isLast
      isSending={false}
      message={galleryMessage}
      refs={[]}
      runtimeId="story-runtime"
      visibleMessages={[galleryMessage]}
      onEditDraft={handleStoryAction}
      onOpenSettings={handleStoryAction}
      onSubmit={handleStoryAction}
    />
    <ClarifyOptions
      options={["Use the existing review operation", "Create a new review operation"]}
      onSelect={handleStoryAction}
    />
    <ProgressList
      showStatus
      items={[
        { detail: "Review", done: true, id: "progress-1", title: "Inspect pipeline" },
        { detail: "Draft", id: "progress-2", title: "Prepare change" },
      ]}
    />
    <ProposalCard
      items={[
        { detail: "Review step", title: "Add node" },
        { detail: "review -> output", title: "Add edge" },
      ]}
      subtitle="2 operations"
      title="Add a review branch"
      onApply={handleStoryAction}
      onReject={handleStoryAction}
      onRevise={handleStoryAction}
    />
    <RunStatusCard isLive subtitle="Step 2 of 4 - Review" title="Running - job_story" />
    <CheckpointCard
      isWaiting
      nodeLabel="Review"
      onPause={handleStoryAction}
      onResume={handleStoryAction}
      onReview={handleStoryAction}
    />
    <SelfHealCard
      open
      steps={[{ label: "Retry succeeded", tone: "success" }]}
      subtitle="1 retry"
      title="Self-heal"
    />
    <UserActionCard
      nodeLabelById={{ review: "Review" }}
      requests={[{ kind: "credential", message: "Add the service credential.", nodeId: "review" }]}
      onAskAgent={handleStoryAction}
      onOpenConfig={handleStoryAction}
    />
    <ErrorCard
      title="Run failed"
      tryLabel="Open the failed node"
      what="The review step failed."
      why="The runtime returned an invalid response."
      onAction={handleStoryAction}
    />
    <ErrorActions
      code="AGENT_FAILED"
      onOpenSettings={handleStoryAction}
      onRetry={handleStoryAction}
    />
    <CompletionCard subtitle="41.3s" title="Completed">
      The pipeline is ready.
    </CompletionCard>
    <DistillCard
      subtitle="Open in Components"
      title="Saved as a skill"
      onOpen={handleStoryAction}
    />
    <SuggestionList items={[{ id: "suggestion-1", label: "Add a validation step" }]} />
  </div>
);

export const AllCards: Story = {
  render: () => <CardsGallery />,
  parameters: {
    docs: {
      description: {
        story: "Stable 360px gallery containing every AgentPanel message card.",
      },
    },
  },
};

const composerContext: AgentContextPayload = {
  anchors: [{ count: 2, label: "Review", refId: "review-node" }],
  pipeline: { pipelineId: "story-pipeline", pipelineName: "Story Pipeline" },
  selection: [{ label: "Review", refId: "review-node", type: "node" }],
  snapshotIncluded: true,
  threadWindow: { enabled: true, limit: 20 },
};

const composerRefs: WorkspaceCanvasRef[] = [
  {
    baseId: "review-node",
    id: "review-node",
    kind: "operation",
    label: "Review",
    path: [],
    type: "node",
  },
  {
    baseId: "output-edge",
    id: "output-edge",
    kind: "edge",
    label: "Review -> Output",
    path: [],
    type: "edge",
  },
];

const composerAttachments: ProposeAttachment[] = [
  { name: "requirements.md", size: 1842, type: "text/markdown" },
  { name: "pipeline.json", size: 5830, type: "application/json" },
];

const ComposerGallery = () => (
  <div className="flex w-[420px] max-w-full flex-col gap-4 border bg-surface p-3">
    <Composer
      agentContext={composerContext}
      canRemoveAttachments={false}
      clearAttachmentsOnSubmit={false}
      defaultAttachments={composerAttachments}
      refs={composerRefs}
      runtimeId="story-runtime"
      onAttach={handleAttach}
      onRemoveRef={handleStoryAction}
      onSubmit={handleStoryAction}
    />
    <Composer
      contextDefaultOpen
      disabled
      agentContext={{ ...composerContext, selection: [] }}
      refs={[]}
      runtimeId="story-runtime"
      onAttach={handleStoryAction}
      onRemoveRef={handleStoryAction}
    />
  </div>
);

export const ComposerBaseline: Story = {
  render: () => <ComposerGallery />,
  parameters: {
    docs: {
      description: {
        story:
          "COD-133 focused gallery for the collapsed and expanded context strip, current references, attachment chips, multiline composer, and disabled state.",
      },
    },
  },
};
