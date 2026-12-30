import { zodResolver } from "@hookform/resolvers/zod";
import { useInvalidate, useUpdate } from "@refinedev/core";
import { Bot } from "lucide-react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { Agent } from "@repo/schemas";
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

export const AgentEditDialog = ({ agent, open, onOpenChange, onUpdated }: AgentEditDialogProps) => {
  const { t } = useTranslation();
  const { mutateAsync: updateAgent } = useUpdate();
  const invalidate = useInvalidate();
  const form = useForm<AgentFormValues>({
    resolver: zodResolver(agentFormSchema),
    defaultValues: {
      name: agent.name,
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

  const handleOpenChange = onOpenChange;
  const handleCancel = () => onOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl md:max-w-3xl">
        <DialogHeader className="flex-row items-center gap-3 border-b border-border/70 px-6 py-4">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 ring-1 ring-border/80">
            <Bot className="size-4.5 text-foreground/85" />
          </div>
          <div className="min-w-0 text-left">
            <DialogTitle className="text-[15px] font-semibold tracking-tight">
              {t("agents.editTitle")}
            </DialogTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              调整智能体的角色提示词、标签与默认运行时。
            </p>
          </div>
        </DialogHeader>
        <Form {...form}>
          <form
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
            onSubmit={form.handleSubmit(handleSubmit)}
          >
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <AgentFormFields control={form.control} />
            </div>
            <DialogFooter className="border-t border-border/70 bg-surface-2/35 px-6 py-3.5">
              <Button size="sm" type="button" variant="outline" onClick={handleCancel}>
                {t("agents.form.cancel")}
              </Button>
              <Button size="sm" type="submit">
                {t("agents.form.save")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
