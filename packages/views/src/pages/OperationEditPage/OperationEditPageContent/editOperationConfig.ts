import { z } from "zod/v4";
import {
  type Operation,
  type Skill,
  ObjectNodeTypeSchema,
  OperationExecutorTypeSchema,
  AgentModeSchema,
  ScriptLanguageSchema,
  ScriptOutputModeSchema,
} from "@repo/schemas";
import {
  EditableInputPortsSchema,
  EditableOutputPortsSchema,
} from "../../../components/OperationPortsEditor";

export const editFormSchema = z
  .object({
    name: z.string().min(1, "名称不能为空"),
    description: z.string(),
    acceptedObjectTypes: z.array(ObjectNodeTypeSchema).min(1),
    executorType: OperationExecutorTypeSchema,
    agentMode: AgentModeSchema,
    skillId: z.string(),
    promptText: z.string(),
    scriptCommand: z.string(),
    scriptLanguage: ScriptLanguageSchema,
    scriptOutputMode: z.union([ScriptOutputModeSchema, z.literal("")]),
    inputs: EditableInputPortsSchema,
    outputs: EditableOutputPortsSchema,
  })
  .refine((values) => values.executorType !== "script" || values.scriptOutputMode !== "", {
    message: "请选择 Script 输出模式",
    path: ["scriptOutputMode"],
  });
export type EditFormValues = z.infer<typeof editFormSchema>;
export interface OperationEditFormProps {
  operation: Operation;
  skills: Skill[];
}
