import { z } from "zod/v4";
import {
  FileCode,
  Folder,
  FolderGit2,
  MessageSquareText,
  Puzzle,
  Terminal,
  Wand2,
} from "lucide-react";
import {
  ObjectNodeTypeSchema,
  type ObjectType,
  OperationExecutorTypeSchema,
  AgentModeSchema,
  ScriptLanguageSchema,
  ScriptOutputModeSchema,
  type OperationConfigInput,
} from "@repo/schemas";

export const EXECUTOR_ICONS = {
  agent: Wand2,
  script: Terminal,
} as const satisfies Record<string, React.ElementType>;
export const AGENT_MODE_ICONS = {
  skill: Puzzle,
  prompt: Wand2,
} as const satisfies Record<string, React.ElementType>;
export const OBJECT_TYPE_ICONS: Record<ObjectType, React.ElementType> = {
  file: FileCode,
  folder: Folder,
  "github-project": FolderGit2,
  prompt: MessageSquareText,
};
export const createFormSchema = z.object({
  name: z.string().min(1, "名称不能为空"),
  description: z.string(),
  acceptedObjectTypes: z.array(ObjectNodeTypeSchema).min(1),
  executorType: OperationExecutorTypeSchema,
  agentMode: AgentModeSchema,
  skillId: z.string(),
  promptText: z.string(),
  scriptCommand: z.string(),
  scriptLanguage: ScriptLanguageSchema,
  scriptOutputMode: ScriptOutputModeSchema,
});
export const buildConfig = (values: CreateFormValues): OperationConfigInput => {
  if (values.executorType === "agent") {
    if (values.agentMode === "skill") {
      return {
        executor: {
          type: "agent",
          agentMode: "skill",
          skillId: values.skillId,
        },
      };
    }

    return {
      executor: {
        type: "agent",
        agentMode: "prompt",
        prompt: values.promptText,
      },
    };
  }

  return {
    executor: {
      type: "script",
      command: values.scriptCommand,
      language: values.scriptLanguage,
      outputMode: values.scriptOutputMode,
    },
    outputs:
      values.scriptOutputMode === "manifest"
        ? []
        : [
            {
              id: "result",
              name: "result",
              contentType: values.scriptOutputMode,
              produces: [values.scriptOutputMode === "json" ? "application/json" : "text/plain"],
              required: true,
              cardinality: "one",
              delivery: "inline",
            },
          ],
  };
};
export type CreateFormValues = z.infer<typeof createFormSchema>;
export const toggleObjectType = (current: ObjectType[], type: ObjectType): ObjectType[] => {
  if (current.includes(type)) {
    if (current.length === 1) return current;

    return current.filter((t) => t !== type);
  }

  return [...current, type];
};
