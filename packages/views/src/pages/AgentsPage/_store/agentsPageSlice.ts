import type { ChangeEvent } from "react";
import type { StateCreator } from "zustand";
import { createFormControl } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod/v4";
import { DEFAULT_AGENT_AVATAR_ID, type Agent } from "@repo/schemas";

export const agentFormSchema = z.object({
  name: z.string().min(1, "请输入智能体名称"),
  avatar: z.string(),
  description: z.string(),
  defaultRuntime: z.string(),
  systemPrompt: z.string(),
  tags: z.string(),
});

export type AgentFormValues = z.infer<typeof agentFormSchema>;
export type AgentFormMutationValues = {
  name: string;
  avatar: string | null;
  description: string | null;
  defaultRuntime: string | null;
  defaultModel: null;
  systemPrompt: string | null;
  tags: string[];
};

type AgentFormControl = ReturnType<typeof createFormControl<AgentFormValues>>;

const emptyAgentFormValues: AgentFormValues = {
  name: "",
  avatar: DEFAULT_AGENT_AVATAR_ID,
  description: "",
  defaultRuntime: "",
  systemPrompt: "",
  tags: "",
};

export const toAgentFormMutationValues = (values: AgentFormValues): AgentFormMutationValues => ({
  name: values.name.trim(),
  avatar: values.avatar.trim() || null,
  description: values.description.trim() || null,
  defaultRuntime: values.defaultRuntime || null,
  defaultModel: null,
  systemPrompt: values.systemPrompt.trim() || null,
  tags: [
    ...new Set(
      values.tags
        .split(/[,，]/u)
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ],
});

export interface AgentsPageSlice {
  search: string;
  showForm: boolean;
  editing: Agent | null;
  agentFormControl: AgentFormControl;

  handleSearchInputChange: (event: ChangeEvent<HTMLInputElement>) => void;
  handleAddAgentButtonClick: () => void;
  handleDialogOpenChange: (open: boolean) => void;
  handleCancelButtonClick: () => void;
  handleFormSubmitSuccess: () => void;
}

export const createAgentsPageSlice: StateCreator<AgentsPageSlice> = (set) => {
  const agentFormControl = createFormControl<AgentFormValues>({
    defaultValues: emptyAgentFormValues,
    resolver: zodResolver(agentFormSchema),
  });

  const closeForm = () => {
    agentFormControl.reset(emptyAgentFormValues);
    set({ showForm: false, editing: null });
  };

  return {
    search: "",
    showForm: false,
    editing: null,
    agentFormControl,

    handleSearchInputChange: (event) => set({ search: event.target.value }),
    handleAddAgentButtonClick: () => {
      agentFormControl.reset(emptyAgentFormValues);
      set({ editing: null, showForm: true });
    },
    handleDialogOpenChange: (open) => {
      if (!open) closeForm();
    },
    handleCancelButtonClick: closeForm,
    handleFormSubmitSuccess: closeForm,
  };
};
