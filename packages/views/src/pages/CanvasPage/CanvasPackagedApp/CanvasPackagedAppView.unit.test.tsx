import { render } from "../../../test/test-wrapper";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { PipelineAppConfig, PipelineEdge, PipelineNode } from "@repo/schemas";
import { CanvasPageStoreContext, createCanvasPageStore } from "../_store";
import { serializePipelineAppConfig } from "../utils/pipelineAppConfig";
import { CanvasPackagedAppView } from "./CanvasPackagedAppView";

vi.mock("../useCanvasWorkspacePersistence", () => ({
  useCanvasWorkspacePersistence: () => ({
    handleSave: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("../../../components/AgentExecutionPicker", () => ({
  useAgentExecutionChoice: () => ({
    explicitOverrides: null,
  }),
}));

const nodes: PipelineNode[] = [
  {
    id: "input-1",
    type: "prompt",
    position: { x: 0, y: 0 },
    data: { label: "Brief", nodeType: "prompt", prompt: "" },
  },
  {
    id: "step-1",
    type: "operation",
    position: { x: 240, y: 0 },
    data: {
      label: "Skill A",
      nodeType: "operation",
      operationId: "op-a",
      operationName: "Skill A",
      status: "idle",
      config: {},
      checkpoint: false,
    },
  },
  {
    id: "step-2",
    type: "operation",
    position: { x: 480, y: 0 },
    data: {
      label: "Skill B",
      nodeType: "operation",
      operationId: "op-b",
      operationName: "Skill B",
      status: "idle",
      config: {},
      checkpoint: true,
    },
  },
  {
    id: "step-3",
    type: "operation",
    position: { x: 720, y: 0 },
    data: {
      label: "Skill C",
      nodeType: "operation",
      operationId: "op-c",
      operationName: "Skill C",
      status: "idle",
      config: {},
      checkpoint: true,
    },
  },
];

const edges: PipelineEdge[] = [
  { id: "e1", source: "step-1", target: "step-2" },
  { id: "e2", source: "step-2", target: "step-3" },
];

const appConfig: PipelineAppConfig = {
  enabled: true,
  title: "Packaged Skill App",
  summary: "Combines 3 skills into a single form workflow.",
  actionLabel: "Start",
  entries: [
    {
      id: "files",
      label: "Local Files",
      hint: "Upload source files",
      actionLabel: "Run Files",
      fields: [
        {
          id: "file-field",
          label: "Source File",
          kind: "file",
          hint: "",
          required: true,
          options: [],
        },
      ],
    },
    {
      id: "text",
      label: "Text Input",
      hint: "Enter text input",
      actionLabel: "Run Text",
      fields: [
        {
          id: "text-field",
          label: "Input Text",
          kind: "long",
          hint: "",
          required: true,
          options: [],
          targetNodeId: "input-1",
        },
      ],
    },
  ],
  gates: [
    {
      nodeId: "step-2",
      title: "Gate 1",
      hint: "Review intermediate output",
      confirmLabel: "Approve Step 2",
      allowRevision: true,
    },
    {
      nodeId: "step-3",
      title: "Gate 2",
      hint: "Review final output",
      confirmLabel: "Approve Delivery",
      allowRevision: true,
    },
  ],
};

describe("CanvasPackagedAppView", () => {
  it("renders a generic multi-skill packaged app with multi-entry tabs and review gates", async () => {
    const user = userEvent.setup();
    const store = createCanvasPageStore(
      nodes,
      edges,
      "pipe-app-1",
      "Packaged Skill App",
      serializePipelineAppConfig("", appConfig),
      1,
      "app",
    );

    render(
      <CanvasPageStoreContext.Provider value={store}>
        <CanvasPackagedAppView />
      </CanvasPageStoreContext.Provider>,
    );

    expect(screen.getByTestId("canvas-packaged-app-runner")).toBeInTheDocument();
    expect(screen.getByText("Packaged Skill App")).toBeInTheDocument();
    expect(screen.getByText("封装 3 个技能步骤")).toBeInTheDocument();
    expect(screen.getByText("2 道人工确认门")).toBeInTheDocument();

    expect(screen.getByTestId("packaged-app-entry-files")).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByTestId("packaged-app-entry-text"));
    expect(screen.getByTestId("packaged-app-entry-text")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Input Text")).toBeInTheDocument();

    await user.click(screen.getByTestId("packaged-app-run-button"));
    expect(screen.getByText("请先填写「Input Text」")).toBeInTheDocument();

    await user.click(screen.getByTestId("packaged-app-tab-configure"));
    expect(screen.getByTestId("canvas-packaged-app-configurator")).toBeInTheDocument();
    expect(screen.getByTestId("packaged-app-enabled-toggle")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
