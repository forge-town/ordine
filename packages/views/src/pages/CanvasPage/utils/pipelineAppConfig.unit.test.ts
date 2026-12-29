import { describe, expect, it } from "vitest";
import type { PipelineAppConfig, PipelineEdge, PipelineNode } from "@repo/schemas";
import {
  deriveDefaultAppConfig,
  extractAppWorkflowSteps,
  parsePipelineAppConfig,
  serializePipelineAppConfig,
} from "./pipelineAppConfig";

const sampleNodes: PipelineNode[] = [
  {
    id: "node-input-folder",
    type: "folder",
    position: { x: 40, y: 80 },
    data: {
      label: "Source Folder",
      nodeType: "folder",
      folderPath: "",
      description: "Input assets folder",
      excludedPaths: [],
    },
  },
  {
    id: "node-input-prompt",
    type: "prompt",
    position: { x: 40, y: 220 },
    data: {
      label: "Requirements",
      nodeType: "prompt",
      prompt: "",
      description: "Additional requirements",
    },
  },
  {
    id: "node-step-1",
    type: "operation",
    position: { x: 320, y: 120 },
    data: {
      label: "Step 1",
      nodeType: "operation",
      operationId: "op-1",
      operationName: "Step 1",
      status: "idle",
      config: {},
      checkpoint: false,
    },
  },
  {
    id: "node-step-2",
    type: "operation",
    position: { x: 600, y: 120 },
    data: {
      label: "Step 2",
      nodeType: "operation",
      operationId: "op-2",
      operationName: "Step 2",
      status: "idle",
      config: {},
      checkpoint: true,
      notes: "Review intermediate output before continuing.",
    },
  },
  {
    id: "node-step-3",
    type: "operation",
    position: { x: 880, y: 120 },
    data: {
      label: "Step 3",
      nodeType: "operation",
      operationId: "op-3",
      operationName: "Step 3",
      status: "idle",
      config: {},
      checkpoint: true,
      notes: "Review final output before delivery.",
    },
  },
];

const sampleEdges: PipelineEdge[] = [
  { id: "e1", source: "node-step-1", target: "node-step-2" },
  { id: "e2", source: "node-step-2", target: "node-step-3" },
];

const sampleAppConfig: PipelineAppConfig = {
  enabled: true,
  title: "Multi-Skill Workflow App",
  summary: "Packages three skills into a single form-driven app.",
  actionLabel: "Run",
  entries: [
    {
      id: "upload",
      label: "Upload",
      hint: "Upload input files",
      actionLabel: "Start",
      fields: [
        {
          id: "f-folder",
          label: "Folder",
          kind: "folder",
          hint: "",
          required: true,
          options: [],
          targetNodeId: "node-input-folder",
        },
      ],
    },
    {
      id: "paste",
      label: "Paste Text",
      hint: "Paste input text",
      actionLabel: "Analyze",
      fields: [
        {
          id: "f-text",
          label: "Input Text",
          kind: "long",
          hint: "",
          required: true,
          options: [],
          targetNodeId: "node-input-prompt",
        },
      ],
    },
  ],
  gates: [
    {
      nodeId: "node-step-2",
      title: "Gate 1",
      hint: "Confirm intermediate result",
      confirmLabel: "Confirm & Continue",
      allowRevision: true,
    },
    {
      nodeId: "node-step-3",
      title: "Gate 2",
      hint: "Confirm final deliverable",
      confirmLabel: "Approve Delivery",
      allowRevision: true,
    },
  ],
};

describe("pipelineAppConfig", () => {
  it("round-trips embedded appConfig while preserving user sharedContext", () => {
    const serialized = serializePipelineAppConfig("User shared notes", sampleAppConfig);
    const parsed = parsePipelineAppConfig(serialized);

    expect(parsed.userContext).toBe("User shared notes");
    expect(parsed.appConfig).toEqual(sampleAppConfig);
  });

  it("derives default form fields and review gates from canvas nodes", () => {
    const derived = deriveDefaultAppConfig({
      pipelineName: "Custom Flow",
      nodes: sampleNodes,
    });

    expect(derived.title).toBe("Custom Flow");
    expect(derived.entries[0]?.fields.map((field) => field.kind)).toEqual(["folder", "long"]);
    expect(derived.gates.map((gate) => gate.nodeId)).toEqual(["node-step-2", "node-step-3"]);
  });

  it("orders multi-skill workflow steps topologically and marks review gates", () => {
    const steps = extractAppWorkflowSteps(sampleNodes, sampleEdges, sampleAppConfig);

    expect(steps.map((step) => step.nodeId)).toEqual(["node-step-1", "node-step-2", "node-step-3"]);
    expect(steps.map((step) => step.isGate)).toEqual([false, true, true]);
    expect(steps[1]?.gate?.confirmLabel).toBe("Confirm & Continue");
    expect(steps[2]?.gate?.confirmLabel).toBe("Approve Delivery");
  });
});
