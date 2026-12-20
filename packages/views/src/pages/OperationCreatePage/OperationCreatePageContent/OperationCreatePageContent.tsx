import { Controller } from "react-hook-form";
import { cn } from "@repo/ui/lib/utils";
import { surfaceCardVariants } from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@repo/ui/form";
import { PageHeader } from "../../../components/PageHeader";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { toggleObjectType } from "./createOperationConfig";
import { useCreateOperation } from "./useCreateOperation";
import { NewExecutorFields } from "./NewExecutorFields";

export const OperationCreatePageContent = () => {
  const createOperation = useCreateOperation();
  const { skillsQuery, t, form, OBJECT_TYPE_OPTIONS, handleCancel, onSubmit } = createOperation;

  if (skillsQuery?.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader title={t("operations.createNew")} />
        <PageLoadingState variant="detail" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader backTo="/pipelines/operations" title={t("operations.createNew")} />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
        <div className={cn(surfaceCardVariants(), "mx-auto max-w-2xl p-5")}>
          <Form {...form}>
            <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-muted-foreground">
                      {t("operations.nameLabel")}
                    </FormLabel>
                    <FormControl>
                      <Input className="h-9 text-sm" placeholder="e.g. Run ESLint" {...field} />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-muted-foreground">
                      {t("operations.descriptionLabel")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        className="h-9 text-sm"
                        placeholder={t("operations.descriptionPlaceholder")}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />

              <Controller
                control={form.control}
                name="acceptedObjectTypes"
                render={({ field }) => {
                  const handleChange = field.onChange;

                  return (
                    <FormItem>
                      <FormLabel className="text-xs font-medium text-muted-foreground">
                        {t("operations.acceptedObjectTypes")}
                      </FormLabel>
                      <FormControl>
                        <div className="flex gap-2">
                          {OBJECT_TYPE_OPTIONS.map(({ value, label, icon: Icon }) => {
                            const selected = field.value.includes(value);

                            return (
                              <Button
                                key={value}
                                className={cn(
                                  "flex h-auto items-center gap-2 rounded-lg border px-3 py-2 text-sm font-normal",
                                  selected
                                    ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                                    : "border-border bg-background text-muted-foreground",
                                )}
                                type="button"
                                variant="ghost"
                                onClick={() => handleChange(toggleObjectType(field.value, value))}
                              >
                                <Icon className="h-4 w-4" />
                                {label}
                                {selected && <span className="ml-1 text-xs">✓</span>}
                              </Button>
                            );
                          })}
                        </div>
                      </FormControl>
                      <FormMessage className="text-xs" />
                    </FormItem>
                  );
                }}
              />

              {/* Executor section */}
              <NewExecutorFields createOperation={createOperation} />

              <div className="flex justify-end gap-2 pt-2">
                <Button size="sm" type="button" variant="outline" onClick={handleCancel}>
                  {t("common.cancel")}
                </Button>
                <Button disabled={form.formState.isSubmitting} size="sm" type="submit">
                  {form.formState.isSubmitting ? t("common.saving") : t("common.save")}
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </div>
    </div>
  );
};
