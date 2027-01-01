import type { FormEvent, KeyboardEvent } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useInvalidate, useUpdate } from "@refinedev/core";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { DEFAULT_AGENT_AVATAR_ID, type Agent } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { Form } from "@repo/ui/form";
import { ResourceName } from "../../constants";
import {
  agentFormSchema,
  type AgentFormValues,
  toAgentFormMutationValues,
} from "../AgentsPage/_store";
import { AgentFormFields } from "../AgentsPage/AgentFormDialog/AgentFormFields";

interface AgentEditDialogProps {
  agent: Agent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated: () => Promise<void>;
}

const handleNativeSubmit = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
};

export const AgentEditDialog = ({ agent, open, onOpenChange, onUpdated }: AgentEditDialogProps) => {
  const { t } = useTranslation();
  const { mutateAsync: updateAgent } = useUpdate();
  const invalidate = useInvalidate();
  const form = useForm<AgentFormValues>({
    resolver: zodResolver(agentFormSchema),
    defaultValues: {
      name: agent.name,
      avatar: agent.avatar ?? DEFAULT_AGENT_AVATAR_ID,
      description: agent.description ?? "",
      defaultRuntime: agent.defaultRuntime ?? "",
      systemPrompt: agent.systemPrompt ?? "",
      tags: agent.tags.join(", "),
    },
  });

  const handleSubmit = async (values: AgentFormValues) => {
    await updateAgent({
      resource: ResourceName.agents,
      id: agent.id,
      values: toAgentFormMutationValues(values),
    });
    await invalidate({
      resource: ResourceName.agents,
      id: agent.id,
      invalidates: ["detail", "list"],
    });
    await onUpdated();
  };

  const submitForm = form.handleSubmit(handleSubmit);

  const handleOpenChange = onOpenChange;
  const handleCancel = () => onOpenChange(false);
  const handleFormKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void submitForm();
    }
  };
  const handleSaveButtonClick = () => {
    void submitForm();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden rounded-2xl border-border/80 p-0 shadow-xl sm:max-w-[600px]">
        <DialogHeader className="border-b border-border/65 px-5 py-3.5 text-left">
          <DialogTitle className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            {t("agents.editTitle")}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
            onKeyDown={handleFormKeyDown}
            onSubmit={handleNativeSubmit}
          >
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <AgentFormFields control={form.control} />
            </div>
            <DialogFooter className="mx-0 mb-0 flex items-center justify-end gap-2 rounded-b-2xl border-t border-border/65 bg-surface-2/35 px-5 py-3">
              <Button
                className="h-8 rounded-lg px-3.5 text-xs"
                size="sm"
                type="button"
                variant="outline"
                onClick={handleCancel}
              >
                {t("agents.form.cancel")}
              </Button>
              <Button
                className="h-8 rounded-lg px-4 text-xs font-medium"
                size="sm"
                type="button"
                onClick={handleSaveButtonClick}
              >
                {t("agents.form.save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
