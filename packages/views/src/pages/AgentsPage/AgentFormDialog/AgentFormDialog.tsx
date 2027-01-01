import type { FormEvent, KeyboardEvent } from "react";
import { useForm } from "react-hook-form";
import { useCreate, useUpdate } from "@refinedev/core";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { Button } from "@repo/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { Form } from "@repo/ui/form";
import { ResourceName } from "../../../constants";
import { type AgentFormValues, toAgentFormMutationValues, useAgentsPageStore } from "../_store";
import { AgentFormFields } from "./AgentFormFields";

const handleNativeSubmit = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
};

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

  const submitForm = form.handleSubmit(handleFormSubmit);

  const handleFormKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void submitForm();
    }
  };

  const handleSubmitButtonClick = () => {
    void submitForm();
  };

  return (
    <Dialog open onOpenChange={handleDialogOpenChange}>
      <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden rounded-2xl border-border/80 p-0 shadow-xl sm:max-w-[600px]">
        <DialogHeader className="border-b border-border/65 px-5 py-3.5 text-left">
          <DialogTitle className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
            {editing ? t("agents.editTitle") : t("agents.createTitle")}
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
                onClick={handleCancelButtonClick}
              >
                {t("agents.form.cancel")}
              </Button>
              <Button
                className="h-8 rounded-lg px-4 text-xs font-medium"
                size="sm"
                type="button"
                onClick={handleSubmitButtonClick}
              >
                {editing ? t("agents.form.save") : t("agents.form.create")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
