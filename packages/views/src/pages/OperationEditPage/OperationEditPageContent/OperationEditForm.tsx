import { FileOutput, Save, X } from "lucide-react";
import { Button } from "@repo/ui/button";
import { Form, FormField, FormItem, FormMessage } from "@repo/ui/form";
import { PageHeader } from "../../../components/PageHeader";
import { OperationPortsEditor } from "../../../components/OperationPortsEditor";
import { type OperationEditFormProps } from "./editOperationConfig";
import { useOperationEditForm } from "./useOperationEditForm";
import { OperationIdentityFields } from "./OperationIdentityFields";
import { OperationExecutorFields } from "./OperationExecutorFields";
import { OperationSummary } from "./OperationSummary";

export const OperationEditForm = (props: OperationEditFormProps) => {
  const operationEditForm = useOperationEditForm(props);
  const { operation, skills } = props;
  const { t, form, handleCancel, onSubmit } = operationEditForm;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <PageHeader
        backTo={`/pipelines/operations/${operation.id}`}
        title={t("operations.editOperation")}
      />

      <Form {...form}>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto grid w-full max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-5">
                <OperationIdentityFields operationEditForm={operationEditForm} />

                <OperationExecutorFields operationEditForm={operationEditForm} skills={skills} />

                <section className="rounded-lg border border-border bg-background">
                  <div className="flex items-center gap-3 border-b border-border px-5 py-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                      <FileOutput className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold">{t("operations.dataContract")}</h2>
                      <p className="text-xs text-muted-foreground">
                        {t("operations.dataContractDescription")}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-5 p-5 lg:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="inputs"
                      render={({ field }) => {
                        const handleInputsChange = field.onChange;

                        return (
                          <FormItem>
                            <OperationPortsEditor
                              direction="input"
                              ports={field.value}
                              onChange={handleInputsChange}
                            />
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                    <FormField
                      control={form.control}
                      name="outputs"
                      render={({ field }) => {
                        const handleOutputsChange = field.onChange;

                        return (
                          <FormItem>
                            <OperationPortsEditor
                              direction="output"
                              ports={field.value}
                              onChange={handleOutputsChange}
                            />
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />
                  </div>
                </section>
              </div>

              <OperationSummary operationEditForm={operationEditForm} operationId={operation.id} />
            </div>
          </div>

          <div className="border-t border-border bg-background/95 px-6 py-3">
            <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3">
              <p className="hidden text-xs text-muted-foreground sm:block">
                {form.formState.isDirty
                  ? t("operations.unsavedChanges")
                  : t("operations.noUnsavedChanges")}
              </p>
              <div className="ml-auto flex items-center gap-2">
                <Button size="sm" type="button" variant="outline" onClick={handleCancel}>
                  <X className="h-4 w-4" />
                  {t("common.cancel")}
                </Button>
                <Button disabled={form.formState.isSubmitting} size="sm" type="submit">
                  <Save className="h-4 w-4" />
                  {form.formState.isSubmitting ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
};
