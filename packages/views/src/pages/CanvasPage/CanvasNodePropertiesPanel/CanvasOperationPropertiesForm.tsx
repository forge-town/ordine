import { useEffect } from "react";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Skeleton } from "@repo/ui/skeleton";
import { OperationPortsEditor } from "../../../components/OperationPortsEditor";
import { type CanvasOperationPropertiesFormProps } from "./canvasExecutorConfig";
import { useCanvasOperationForm } from "./useCanvasOperationForm";
import { CanvasExecutorFields } from "./CanvasExecutorFields";

export const CanvasOperationPropertiesForm = (props: CanvasOperationPropertiesFormProps) => {
  const { saveHandleRef } = props;
  const canvasOperationForm = useCanvasOperationForm(props);
  const {
    t,
    operation,
    isLoading,
    name,
    description,
    acceptedObjectTypes,
    inputPorts,
    outputPorts,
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

  useEffect(() => {
    if (!saveHandleRef) return;
    saveHandleRef.current = {
      save: handleSave,
      hasChanges,
      isSaving,
    };

    return () => {
      saveHandleRef.current = null;
    };
  }, [handleSave, hasChanges, isSaving, saveHandleRef]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-8 w-full rounded-md" />
        </div>
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-8 w-full rounded-md" />
        </div>
        <div className="space-y-1.5">
          <Skeleton className="h-3 w-24" />
          <div className="flex flex-wrap gap-1.5">
            <Skeleton className="h-7 w-16 rounded-md" />
            <Skeleton className="h-7 w-18 rounded-md" />
            <Skeleton className="h-7 w-16 rounded-md" />
          </div>
        </div>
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

      {/* Ports */}
      <div className="space-y-5 border-t border-border pt-4">
        <OperationPortsEditor direction="input" ports={inputPorts} onChange={handleInputsChange} />
        <OperationPortsEditor
          direction="output"
          ports={outputPorts}
          onChange={handleOutputsChange}
        />
      </div>
    </div>
  );
};
