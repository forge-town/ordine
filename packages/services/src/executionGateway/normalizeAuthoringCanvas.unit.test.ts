import { describe, expect, it } from "vitest";
import { OperationSchema, PipelineSchema } from "@repo/schemas";
import { compileDefinitionGraph, validatePortValues } from "@repo/pipeline-engine";
import {
  compileCanvasExecution,
  getCanvasExecutionInputs,
  getCanvasExecutionOperationIds,
} from "../canvasExecution";
import { CanvasCompilationError, normalizeAuthoringCanvas } from "./normalizeAuthoringCanvas";

describe("normalizeAuthoringCanvas", () => {
  it("rejects input-only pipelines with a 422 CanvasCompilationError", () => {
    const pipeline = PipelineSchema.parse({
      id: "folder-only",
      name: "Folder only",
      description: "",
      sharedContext: "",
      tags: [],
      timeoutMs: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
      nodes: [
        {
          id: "folder-1",
          type: "folder",
          position: { x: 0, y: 0 },
          data: {
            nodeType: "folder",
            label: "Assets",
            folderPath: "/tmp/assets",
            description: "",
          },
        },
      ],
      edges: [],
    });

    expect(() => normalizeAuthoringCanvas({ pipeline, operations: [] })).toThrow(
      CanvasCompilationError,
    );
  });

  it("compiles folder + prompt + skill operations with empty ports and fan-in + local output into a valid v2 graph", () => {
    const pipeline = PipelineSchema.parse({
      id: "multi-step",
      name: "Multi-step canvas",
      description: "",
      sharedContext: "",
      tags: [],
      timeoutMs: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
      nodes: [
        {
          id: "src-folder",
          type: "folder",
          position: { x: 0, y: 0 },
          data: {
            nodeType: "folder",
            label: "Source Dir",
            folderPath: "/workspace/input",
            excludedPaths: ["node_modules"],
            description: "Input directory",
          },
        },
        {
          id: "src-prompt",
          type: "prompt",
          position: { x: 0, y: 120 },
          data: {
            nodeType: "prompt",
            label: "Requirements",
            prompt: "Focus on core insights",
          },
        },
        {
          id: "step-1",
          type: "operation",
          position: { x: 240, y: 0 },
          data: {
            nodeType: "operation",
            label: "Analyze",
            operationId: "op-skill-1",
            operationName: "Analyze",
            status: "idle",
            config: {},
            executionOverrides: { runtimeConfigId: "local-codex" },
          },
        },
        {
          id: "step-2",
          type: "operation",
          position: { x: 480, y: 60 },
          data: {
            nodeType: "operation",
            label: "Synthesize",
            operationId: "op-skill-2",
            operationName: "Synthesize",
            status: "idle",
            checkpoint: true,
            config: {},
            executionOverrides: { runtimeConfigId: "local-claude-code" },
          },
        },
        {
          id: "out-1",
          type: "output-local-path",
          position: { x: 720, y: 60 },
          data: {
            nodeType: "output-local-path",
            label: "Final Report",
            localPath: "output/reports",
            outputFileName: "summary.html",
            outputMode: "overwrite",
          },
        },
      ],
      edges: [
        {
          id: "e1",
          source: "src-folder",
          target: "step-1",
          sourceHandle: "right-port-0",
          targetHandle: "input:input",
          data: { label: "files" },
        },
        {
          id: "e2",
          source: "step-1",
          target: "step-2",
          sourceHandle: "output:output",
          targetHandle: "input:input",
          data: { handoff: { kind: "handoff", sourcePortId: "output", targetPortId: "input" } },
        },
        {
          id: "e3",
          source: "src-prompt",
          target: "step-2",
          sourceHandle: "output:output",
          targetHandle: "input:input",
          data: { handoff: { kind: "handoff", sourcePortId: "output", targetPortId: "input" } },
        },
        {
          id: "e4",
          source: "step-2",
          target: "out-1",
          sourceHandle: "output:output",
          targetHandle: "input:input",
          data: { handoff: { kind: "handoff", sourcePortId: "output", targetPortId: "input" } },
        },
      ],
    });
    const operations = [
      OperationSchema.parse({
        id: "op-skill-1",
        name: "Analyze",
        config: {
          executor: { type: "agent", agentMode: "skill", skillId: "skill-analyze" },
          inputs: [],
          outputs: [],
        },
      }),
      OperationSchema.parse({
        id: "op-skill-2",
        name: "Synthesize",
        config: {
          executor: { type: "agent", agentMode: "skill", skillId: "skill-synth" },
          inputs: [],
          outputs: [],
        },
      }),
    ];
    const skills = [
      { id: "skill-analyze", name: "analyze", label: "Analyze Skill", description: "Extract data" },
      { id: "skill-synth", name: "synth", label: "Synthesize Skill", description: "Write report" },
    ];

    const normalized = normalizeAuthoringCanvas({ pipeline, operations, skills });
    const operationIds = getCanvasExecutionOperationIds(normalized.pipeline);
    const operationRevisions = Object.fromEntries(operationIds.map((id) => [id, 1]));
    const compiled = compileCanvasExecution({
      pipeline: normalized.pipeline,
      operations: normalized.operations,
      operationRevisions,
    });

    expect(compiled.success).toBe(true);
    if (!compiled.success) return;
    expect(compileDefinitionGraph(compiled.definition.graph, compiled.operations).isOk()).toBe(
      true,
    );
    const inputs = getCanvasExecutionInputs(normalized.pipeline);
    expect(inputs["input-src-folder"]).toEqual([
      { kind: "text", value: expect.stringContaining("/workspace/input") },
    ]);
    expect(inputs["input-src-prompt"]).toEqual([{ kind: "text", value: "Focus on core insights" }]);
    expect(compiled.definition.graph.nodes.map((node) => node.id)).toEqual([
      "step-1",
      "step-2",
      "out-1",
    ]);
    expect(compiled.definition.graph.outputs[0]?.port.valueType).toBe("artifact");
  });

  it("fills non-empty fallback text for blank prompt nodes so port validation never fails with PORT_EMPTY", async () => {
    const pipeline = PipelineSchema.parse({
      id: "blank-prompt",
      name: "Blank prompt",
      description: "",
      sharedContext: "",
      tags: [],
      timeoutMs: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
      nodes: [
        {
          id: "p1",
          type: "prompt",
          position: { x: 0, y: 0 },
          data: {
            nodeType: "prompt",
            label: "Requirements",
            prompt: "",
            description: "Target audience and key selling points",
          },
        },
        {
          id: "op1",
          type: "operation",
          position: { x: 240, y: 0 },
          data: {
            nodeType: "operation",
            label: "Draft",
            operationId: "op-draft",
            operationName: "Draft",
            status: "idle",
          },
        },
      ],
      edges: [
        {
          id: "e1",
          source: "p1",
          target: "op1",
          data: { handoff: { kind: "handoff", sourcePortId: "output", targetPortId: "input" } },
        },
      ],
    });
    const operations = [
      OperationSchema.parse({
        id: "op-draft",
        name: "Draft",
        config: {
          executor: { type: "agent", agentMode: "prompt", prompt: "Write a draft." },
          inputs: [],
          outputs: [],
        },
      }),
    ];

    const normalized = normalizeAuthoringCanvas({ pipeline, operations });
    const compiled = compileCanvasExecution({
      pipeline: normalized.pipeline,
      operations: normalized.operations,
      operationRevisions: { "op-draft": 1 },
    });
    expect(compiled.success).toBe(true);
    if (!compiled.success) return;

    const inputs = getCanvasExecutionInputs(normalized.pipeline);
    const validated = await validatePortValues(
      compiled.definition.graph.inputs,
      inputs,
      async () => {
        throw new Error("No artifacts expected");
      },
    );
    expect(validated.isOk()).toBe(true);
    expect(inputs["input-p1"]).toEqual([
      { kind: "text", value: "[Prompt] Requirements\nTarget audience and key selling points" },
    ]);
  });

  it("lowers a node bound to an Agent by hijacking its base runtime and prepending systemPrompt", () => {
    const pipeline = PipelineSchema.parse({
      id: "pipe-agent-hijack",
      name: "Agent Hijack Pipeline",
      description: "",
      sharedContext: "",
      workspaceId: "default",
      tags: [],
      timeoutMs: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
      nodes: [
        {
          id: "op-vanilla",
          type: "operation",
          position: { x: 0, y: 0 },
          data: {
            nodeType: "operation",
            label: "Vanilla Draft",
            operationId: "op-draft",
            operationName: "Draft",
            status: "idle",
            executionOverrides: { runtimeConfigId: "local-codex" },
          },
        },
        {
          id: "op-hijacked",
          type: "operation",
          position: { x: 260, y: 0 },
          data: {
            nodeType: "operation",
            label: "Agent Review",
            operationId: "op-draft",
            operationName: "Draft",
            status: "idle",
            agentId: "agent-reviewer",
          },
        },
      ],
      edges: [
        {
          id: "e1",
          source: "op-vanilla",
          target: "op-hijacked",
        },
      ],
    });
    const operations = [
      OperationSchema.parse({
        id: "op-draft",
        name: "Draft",
        workspaceId: "default",
        config: {
          executor: {
            type: "agent",
            agentMode: "prompt",
            prompt: "Write a draft.",
            systemPrompt: "Keep it concise.",
          },
          inputs: [],
          outputs: [],
        },
      }),
    ];

    const normalized = normalizeAuthoringCanvas({
      pipeline,
      operations,
      agents: [
        {
          id: "agent-reviewer",
          name: "Strict Reviewer",
          defaultRuntime: "claude-code",
          systemPrompt: "You are a strict principal reviewer.",
        },
      ],
    });

    const vanillaNode = normalized.pipeline.nodes.find((n) => n.id === "op-vanilla");
    const hijackedNode = normalized.pipeline.nodes.find((n) => n.id === "op-hijacked");
    expect(vanillaNode?.data.nodeType === "operation" && vanillaNode.data.operationId).toBe(
      "op-draft",
    );
    expect(hijackedNode?.data.nodeType === "operation" && hijackedNode.data.operationId).toBe(
      "op-draft:agent:agent-reviewer",
    );
    expect(
      hijackedNode?.data.nodeType === "operation" &&
        hijackedNode.data.executionOverrides?.runtimeConfigId,
    ).toBe("local-claude-code");
    expect(
      hijackedNode?.data.nodeType === "operation" && hijackedNode.data.agentId,
    ).toBeUndefined();

    const compiled = compileCanvasExecution({
      pipeline: normalized.pipeline,
      operations: normalized.operations,
      operationRevisions: {
        "op-draft": 1,
        "op-draft:agent:agent-reviewer": 1,
      },
    });
    expect(compiled.success).toBe(true);
    if (!compiled.success) return;

    const vanillaOp = compiled.operations.find((op) => op.id === "op-draft");
    const hijackedOp = compiled.operations.find((op) => op.id === "op-draft:agent:agent-reviewer");
    expect(vanillaOp?.executor.kind === "agent" && vanillaOp.executor.systemPrompt).toBe(
      "Keep it concise.",
    );
    expect(hijackedOp?.executor.kind === "agent" && hijackedOp.executor.systemPrompt).toBe(
      "You are a strict principal reviewer.\n\nKeep it concise.",
    );
  });

  it("rejects compilation when a node references a missing Agent", () => {
    const pipeline = PipelineSchema.parse({
      id: "pipe-missing-agent",
      name: "Missing Agent Pipeline",
      description: "",
      sharedContext: "",
      workspaceId: "default",
      tags: [],
      timeoutMs: null,
      createdAt: new Date(0),
      updatedAt: new Date(0),
      nodes: [
        {
          id: "op-1",
          type: "operation",
          position: { x: 0, y: 0 },
          data: {
            nodeType: "operation",
            label: "Missing Agent Step",
            operationId: "op-draft",
            operationName: "Draft",
            status: "idle",
            agentId: "agent-deleted",
          },
        },
      ],
      edges: [],
    });
    const operations = [
      OperationSchema.parse({
        id: "op-draft",
        name: "Draft",
        config: {
          executor: { type: "agent", agentMode: "prompt", prompt: "Write a draft." },
          inputs: [],
          outputs: [],
        },
      }),
    ];

    expect(() => normalizeAuthoringCanvas({ pipeline, operations, agents: [] })).toThrow(
      /智能体.*不存在/,
    );
  });
});
