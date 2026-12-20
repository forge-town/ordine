import { Bot, Code2, ListChecks } from "lucide-react";
import { Badge } from "@repo/ui/badge";
import { Separator } from "@repo/ui/separator";
import { type useOperationEditForm } from "./useOperationEditForm";

export const OperationSummary = ({
  operationId,
  operationEditForm,
}: {
  operationId: string;
  operationEditForm: NonNullable<ReturnType<typeof useOperationEditForm>>;
}) => {
  const {
    t,
    executorType,
    agentMode,
    acceptedObjectTypes,
    scriptLanguage,
    editableOutputs,
    inputs,
    getObjectTypeLabel,
  } = operationEditForm;

  return (
    <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
      <section className="rounded-lg border border-border bg-background">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <ListChecks className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">{t("operations.operationSummary")}</h2>
        </div>
        <div className="space-y-4 p-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              {t("operations.operationId")}
            </p>
            <p className="mt-1 truncate font-mono text-xs text-foreground">{operationId}</p>
          </div>

          <Separator />

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              {t("operations.currentExecutor")}
            </p>
            <Badge variant="outline">
              {executorType === "agent" ? (
                <Bot className="h-3 w-3" />
              ) : (
                <Code2 className="h-3 w-3" />
              )}
              {executorType === "agent" ? `Agent / ${agentMode}` : `Script / ${scriptLanguage}`}
            </Badge>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              {t("operations.selectedObjects")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {acceptedObjectTypes.map((type) => (
                <Badge key={type} variant="secondary">
                  {getObjectTypeLabel(type)}
                </Badge>
              ))}
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-md border border-border p-3">
              <p className="text-xs text-muted-foreground">{t("operations.configuredInputs")}</p>
              <p className="mt-1 text-lg font-semibold">{inputs.length}</p>
            </div>
            <div className="rounded-md border border-border p-3">
              <p className="text-xs text-muted-foreground">{t("operations.configuredOutputs")}</p>
              <p className="mt-1 text-lg font-semibold">{editableOutputs.length}</p>
            </div>
          </div>

          <p className="rounded-md bg-muted px-3 py-2 text-xs leading-5 text-muted-foreground">
            {t("operations.preservedOnSave")}
          </p>
        </div>
      </section>
    </aside>
  );
};
