import { Controller } from "react-hook-form";
import { CheckCircle2, Info } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Textarea } from "@repo/ui/textarea";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@repo/ui/form";
import { toggleObjectType } from "../../../lib/operationExecutorConfig";
import { type useOperationEditForm } from "./useOperationEditForm";

export const OperationIdentityFields = ({
  operationEditForm,
}: {
  operationEditForm: NonNullable<ReturnType<typeof useOperationEditForm>>;
}) => {
  const { t, OBJECT_TYPE_OPTIONS, form } = operationEditForm;

  return (
    <section className="rounded-lg border border-border bg-background">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
          <Info className="h-4 w-4 text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-sm font-semibold">{t("operations.identityAndScope")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("operations.identityAndScopeDescription")}
          </p>
        </div>
      </div>

      <div className="space-y-5 p-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-medium text-muted-foreground">
                  {t("operations.nameLabel")}
                </FormLabel>
                <FormControl>
                  <Input className="h-10 text-sm" placeholder="e.g. Run ESLint" {...field} />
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
                  <Textarea
                    className="min-h-10 resize-none text-sm"
                    placeholder={t("operations.descriptionPlaceholder")}
                    rows={2}
                    {...field}
                  />
                </FormControl>
                <FormMessage className="text-xs" />
              </FormItem>
            )}
          />
        </div>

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
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                    {OBJECT_TYPE_OPTIONS.map(({ value, label, icon: Icon }) => {
                      const selected = field.value.includes(value);

                      return (
                        <Button
                          key={value}
                          className={cn(
                            "flex h-auto min-h-12 items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm font-normal",
                            selected
                              ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                              : "border-border bg-background text-muted-foreground",
                          )}
                          type="button"
                          variant="ghost"
                          onClick={() => handleChange(toggleObjectType(field.value, value))}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate font-medium">{label}</span>
                          </span>
                          {selected && <CheckCircle2 className="h-4 w-4 shrink-0" />}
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
      </div>
    </section>
  );
};
