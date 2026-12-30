import { useForm } from "react-hook-form";
import { useCreate, useUpdate } from "@refinedev/core";
import { Bot } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { Button } from "@repo/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { Form } from "@repo/ui/form";
import { ResourceName } from "../../../constants";
import { type AgentFormValues, toAgentFormMutationValues, useAgentsPageStore } from "../_store";
import { AgentFormFields } from "./AgentFormFields";

export const AgentFormDialog = () => {
  const { t } = useTranslation();
  const store = useAgentsPageStore();
  const editing = useStore(store, (s) => s.editing);
  const agentFormControl = useStore(store, (s) => s.agentFormControl);
  const handleDialogOpenChange = useStore(store, (s) => s.handleDialogOpenChange);
  const handleCancelButtonClick = useStore(store, (s) => s.handleCancelButtonClick);
  const handleFormSubmitSuccess = useStore(store, (s) => s.handleFormSubmitSuccess);
  const { mutateAsync: createAgent } = useCreate();
  const { mutateAsync: updateAgent } = useUpdate();
  const form = useForm<AgentFormValues>({
    formControl: agentFormControl.formControl,
  });

  const handleFormSubmit = async (values: AgentFormValues) => {
    const mutationValues = toAgentFormMutationValues(values);
    if (editing) {
      await updateAgent({
        resource: ResourceName.agents,
        id: editing.id,
        values: mutationValues,
      });
      handleFormSubmitSuccess();

      return;
    }

    await createAgent({
      resource: ResourceName.agents,
      values: {
        id: crypto.randomUUID(),
        ...mutationValues,
        capabilities: [],
        allowedTools: [],
        allowedSkillIds: [],
      },
    });
    handleFormSubmitSuccess();
  };

  return (
    <Dialog open onOpenChange={handleDialogOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl md:max-w-3xl">
        <DialogHeader className="flex-row items-center gap-3 border-b border-border/70 px-6 py-4">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 ring-1 ring-border/80">
            <Bot className="size-4.5 text-foreground/85" />
          </div>
          <div className="min-w-0 text-left">
            <DialogTitle className="text-[15px] font-semibold tracking-tight">
              {editing ? t("agents.editTitle") : t("agents.createTitle")}
            </DialogTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              配置智能体的角色提示词、标签与默认运行时。
            </p>
          </div>
        </DialogHeader>
        <Form {...form}>
          <form
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
            onSubmit={form.handleSubmit(handleFormSubmit)}
          >
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <AgentFormFields control={form.control} />
            </div>

            <DialogFooter className="border-t border-border/70 bg-surface-2/35 px-6 py-3.5">
              <Button size="sm" type="button" variant="outline" onClick={handleCancelButtonClick}>
                {t("agents.form.cancel")}
              </Button>
              <Button size="sm" type="submit">
                {editing ? t("agents.form.save") : t("agents.form.create")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
