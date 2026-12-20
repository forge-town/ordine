import {
  FileCode,
  Folder,
  FolderGit2,
  MessageSquareText,
  Puzzle,
  Terminal,
  Wand2,
} from "lucide-react";
import type {
  AgentMode,
  ObjectType,
  OperationConfigInput,
  OperationExecutorConfig,
  OperationExecutorType,
  ScriptOutputMode,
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
type ExecutorFields = {
  executorType: OperationExecutorType;
  agentMode: AgentMode;
  skillId: string;
  promptText: string;
  scriptCommand: string;
  scriptLanguage: NonNullable<OperationExecutorConfig["language"]>;
  scriptOutputMode: ScriptOutputMode | undefined;
};

export const parseExecutorDefaults = ({ executor }: OperationConfigInput): ExecutorFields => ({
  executorType: executor?.type ?? "script",
  agentMode: executor?.type === "agent" ? (executor.agentMode ?? "skill") : "skill",
  skillId: executor?.skillId ?? "",
  promptText: executor?.prompt ?? "",
  scriptCommand: executor?.command ?? "",
  scriptLanguage: executor?.language ?? "bash",
  scriptOutputMode: executor?.outputMode,
});

export const buildConfig = (
  {
    executorType,
    agentMode,
    skillId,
    promptText,
    scriptCommand,
    scriptLanguage,
    scriptOutputMode,
  }: ExecutorFields,
  existingExecutor?: OperationExecutorConfig,
): OperationConfigInput => {
  const assignedAgentFields =
    existingExecutor?.type === "agent"
      ? {
          ...(existingExecutor.agent ? { agent: existingExecutor.agent } : {}),
          ...(existingExecutor.model ? { model: existingExecutor.model } : {}),
          ...(existingExecutor.allowedTools === undefined
            ? {}
            : { allowedTools: existingExecutor.allowedTools }),
          ...(existingExecutor.assignmentReason
            ? { assignmentReason: existingExecutor.assignmentReason }
            : {}),
        }
      : {};

  if (executorType === "agent") {
    if (agentMode === "skill") {
      return {
        executor: {
          ...assignedAgentFields,
          type: "agent",
          agentMode: "skill",
          skillId,
        },
      };
    }

    return {
      executor: {
        ...assignedAgentFields,
        type: "agent",
        agentMode: "prompt",
        prompt: promptText,
      },
    };
  }

  return {
    executor: {
      type: "script",
      command: scriptCommand,
      language: scriptLanguage,
      outputMode: scriptOutputMode,
    },
  };
};
export const toggleObjectType = (current: ObjectType[], type: ObjectType): ObjectType[] => {
  if (current.includes(type)) {
    if (current.length === 1) return current;

    return current.filter((t) => t !== type);
  }

  return [...current, type];
};
