import { Save } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { OperationPortsEditor } from "../../../components/OperationPortsEditor";
import { type CanvasOperationPropertiesFormProps } from "./canvasExecutorConfig";
import { useCanvasOperationForm } from "./useCanvasOperationForm";
import { CanvasExecutorFields } from "./CanvasExecutorFields";

export const CanvasOperationPropertiesForm = (props: CanvasOperationPropertiesFormProps) => {
  const canvasOperationForm = useCanvasOperationForm(props);
  const {
    t,
    operation,
    isLoading,
    name,
    description,
    acceptedObjectTypes,
    executorType,
    scriptOutputMode,
    inputPorts,
    outputPorts,
    portsValid,
    hasChanges,
    isSaving,
    handleNameChange,
    handleDescriptionChange,
    handleObjectTypeToggle,
    handleSave,
    handleInputsChange,
    handleOutputsChange,
    OBJECT_TYPE_OPTIONS,
  } = canvasOperationForm;

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="h-8 animate-pulse rounded bg-muted" />
        <div className="h-8 animate-pulse rounded bg-muted" />
        <div className="h-8 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  if (!operation) {
    return <p className="text-xs text-muted-foreground">{t("operations.operationNotFound")}</p>;
  }

  return (
    <div className="space-y-4">
      {/* Name */}
      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-muted-foreground">
          {t("operations.nameLabel")}
        </Label>
        <Input className="h-8 text-sm" value={name} onChange={handleNameChange} />
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-muted-foreground">
          {t("operations.descriptionLabel")}
        </Label>
        <Input
          className="h-8 text-sm"
          placeholder={t("operations.descriptionPlaceholder")}
          value={description}
          onChange={handleDescriptionChange}
        />
      </div>

      {/* Accepted Object Types */}
      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-muted-foreground">
          {t("operations.acceptedObjectTypes")}
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {OBJECT_TYPE_OPTIONS.map(({ value, label, icon: Icon }) => {
            const selected = acceptedObjectTypes.includes(value);

            return (
              <Button
                key={value}
                className={cn(
                  "flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-normal transition-colors",
                  selected
                    ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/60",
                )}
                type="button"
                variant="ghost"
                onClick={() => handleObjectTypeToggle(value)}
              >
                <Icon className="h-3 w-3" />
                {label}
                {selected && <span className="ml-0.5 text-[10px]">✓</span>}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Executor section */}
      <CanvasExecutorFields canvasOperationForm={canvasOperationForm} />

      {/* Save Button */}
      <div className="space-y-5 border-t border-border pt-4">
        <OperationPortsEditor direction="input" ports={inputPorts} onChange={handleInputsChange} />
        <OperationPortsEditor
          direction="output"
          ports={outputPorts}
          onChange={handleOutputsChange}
        />
      </div>

      {hasChanges && (
        <Button
          className="w-full transition-all duration-200"
          disabled={
            isSaving ||
            !name.trim() ||
            !portsValid ||
            (executorType === "script" && !scriptOutputMode)
          }
          size="sm"
          type="button"
          onClick={handleSave}
        >
          <Save className="mr-1.5 h-3.5 w-3.5" />
          {isSaving ? t("common.saving") : t("common.save")}
        </Button>
      )}
    </div>
  );
};
