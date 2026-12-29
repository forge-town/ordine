import type { Operation } from "@repo/schemas";

export interface StarterOperationTemplate {
  id: string;
  nameKey: string;
  defaultName: string;
  descriptionKey: string;
  defaultDescription: string;
  acceptedObjectTypes: Operation["acceptedObjectTypes"];
  prompt: string;
}

export const STARTER_OPERATION_TEMPLATES: readonly StarterOperationTemplate[] = [
  {
    id: "starter-ai-process",
    nameKey: "canvas.starterOperations.aiProcess.name",
    defaultName: "AI Task",
    descriptionKey: "canvas.starterOperations.aiProcess.description",
    defaultDescription: "Process inputs with an AI agent prompt",
    acceptedObjectTypes: ["file", "folder", "github-project", "prompt"],
    prompt: "Analyze the provided inputs and produce a clear, structured result.",
  },
  {
    id: "starter-code-review",
    nameKey: "canvas.starterOperations.codeReview.name",
    defaultName: "Code Review",
    descriptionKey: "canvas.starterOperations.codeReview.description",
    defaultDescription: "Review code for correctness, security, and maintainability",
    acceptedObjectTypes: ["file", "folder", "github-project"],
    prompt:
      "Review the provided code for bugs, security risks, and maintainability issues. Return prioritized findings with concrete fixes.",
  },
  {
    id: "starter-summarize",
    nameKey: "canvas.starterOperations.summarize.name",
    defaultName: "Summarize",
    descriptionKey: "canvas.starterOperations.summarize.description",
    defaultDescription: "Distill key points and actionable summary",
    acceptedObjectTypes: ["file", "folder", "github-project", "prompt"],
    prompt: "Summarize the key points, structure, and next steps from the provided input.",
  },
];

export const buildStarterOperation = (
  template: StarterOperationTemplate,
  translate: (key: string, options?: { defaultValue?: string }) => string,
): Operation => ({
  id: template.id,
  name: translate(template.nameKey, { defaultValue: template.defaultName }),
  description: translate(template.descriptionKey, { defaultValue: template.defaultDescription }),
  acceptedObjectTypes: [...template.acceptedObjectTypes],
  config: {
    executor: {
      type: "agent",
      agentMode: "prompt",
      prompt: template.prompt,
    },
    inputs: [
      {
        id: "input",
        name: "Input",
        kind: "prompt",
        accepts: ["text/plain"],
        required: false,
        cardinality: "one",
      },
    ],
    outputs: [
      {
        id: "output",
        name: "Output",
        contentType: "text",
        cardinality: "one",
        required: true,
        templateIds: [],
      },
    ],
  },
});
