import type { BuiltinNodeType, PipelineNodeData } from "@repo/schemas";

export const makeDefaultNodeData = (
  type: BuiltinNodeType,
  options?: { label?: string },
): PipelineNodeData => {
  switch (type) {
    case "start": {
      return {
        label: options?.label ?? "Start",
        nodeType: "start",
        triggerType: "manual",
        httpMethod: "POST",
        httpAuthMode: "webhook_token",
        webhookToken: `ord_wh_${crypto.randomUUID().replaceAll("-", "")}`,
        defaultPayload: "",
        payloadFormat: "text",
        description: "",
      };
    }
    case "end": {
      return {
        label: options?.label ?? "End",
        nodeType: "end",
        deliveryMode: "return",
        httpUrl: "",
        httpMethod: "POST",
        httpHeaders: {},
        httpBodyMode: "json_envelope",
        httpTimeoutMs: 15_000,
        failurePolicy: "required",
        description: "",
      };
    }
    case "operation": {
      return {
        label: options?.label ?? "Operation",
        nodeType: "operation",
        operationId: "",
        operationName: "",
        status: "idle",
        config: {},
      };
    }
    case "file": {
      return {
        label: options?.label ?? "Code file",
        nodeType: "file",
        filePath: "",
        language: "typescript",
        description: "",
      };
    }
    case "folder": {
      return {
        label: options?.label ?? "Folder",
        nodeType: "folder",
        folderPath: "",
        description: "",
      };
    }
    case "github-project": {
      return {
        label: options?.label ?? "GitHub project",
        nodeType: "github-project",
        owner: "",
        repo: "",
        branch: "main",
        description: "",
      };
    }
    case "output-project-path": {
      return {
        label: options?.label ?? "Project output",
        nodeType: "output-project-path",
        projectId: "",
        path: "",
        description: "",
      };
    }
    case "output-local-path": {
      return {
        label: options?.label ?? "Local output",
        nodeType: "output-local-path",
        storage: "artifact",
        localPath: "",
        outputFileName: "output.md",
        description: "",
      };
    }
    case "compound": {
      return {
        label: options?.label ?? "Compound node",
        nodeType: "compound",
        childNodeIds: [],
        description: "",
      };
    }
    case "prompt": {
      return {
        label: options?.label ?? "Prompt",
        nodeType: "prompt",
        prompt: "",
      };
    }
    case "decision": {
      return {
        label: options?.label ?? "Decision",
        nodeType: "decision",
        selectMode: "single",
      };
    }
  }
};
