import { Plus, Trash2 } from "lucide-react";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Textarea } from "@repo/ui/textarea";
import { Skeleton } from "@repo/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@repo/ui/form";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";
import { SkillStepListEditor } from "./SkillStepListEditor";
import { templateContentTypes, handleSubmitEmpty } from "./skillOperationForm";
import { useSkillConversion } from "./useSkillConversion";

export interface SkillToOperationDialogProps {
  open: boolean;
  skillId: string | null;
  onClose: () => void;
}
export const SkillToOperationDialog = (props: SkillToOperationDialogProps) => {
  const skillConversion = useSkillConversion(props);
  const { open } = props;
  const {
    t,
    isBusy,
    analysisResult,
    form,
    fields,
    handleOpenChange,
    handleClose,
    handleAddOutput,
    handleRemoveOutput,
    handleSubmit,
    handleSaveAsOperations,
    handleGeneratePipeline,
    isAnalysisLoading,
    isDraftLoading,
    isMultiStep,
  } = skillConversion;

  const renderContent = () => {
    if (isAnalysisLoading) {
      return (
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-16 w-full rounded-md" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-16 w-full rounded-md" />
          </div>
        </div>
      );
    }

    if (isMultiStep && analysisResult) {
      return (
        <SkillStepListEditor
          initialData={analysisResult}
          isSubmitting={isBusy}
          onGeneratePipeline={handleGeneratePipeline}
          onSaveAsOperations={handleSaveAsOperations}
          onSubmit={handleSubmitEmpty}
        />
      );
    }

    // Single-step fallback (includes analysis failure fallback)
    if (isDraftLoading) {
      return (
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-20 w-full rounded-md" />
          </div>
        </div>
      );
    }

    return (
      <Form {...form}>
        <form
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          onSubmit={form.handleSubmit(handleSubmit)}
        >
          <div className="flex-1 space-y-4 overflow-y-auto">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-medium text-muted-foreground">
                    {t("common.name")}
                  </FormLabel>
                  <FormControl>
                    <Input placeholder={t("skills.createOperation.namePlaceholder")} {...field} />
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
                    {t("common.description")}
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      className="resize-none"
                      placeholder={t("skills.createOperation.descriptionPlaceholder")}
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("skills.createOperation.outputs")}
                </span>
                <Button
                  className="h-6 px-2 text-xs"
                  size="sm"
                  type="button"
                  variant="ghost"
                  onClick={handleAddOutput}
                >
                  <Plus className="mr-1 h-3 w-3" />
                  {t("skills.createOperation.addOutput")}
                </Button>
              </div>

              {fields.map((field, index) => (
                <div key={field.id} className="flex gap-2 items-start">
                  <FormField
                    control={form.control}
                    name={`outputs.${index}.name`}
                    render={({ field: f }) => (
                      <FormItem className="flex-1">
                        <FormControl>
                          <Input
                            {...f}
                            className="h-8 text-xs"
                            placeholder={t("skills.createOperation.outputNamePlaceholder")}
                          />
                        </FormControl>
                        <FormMessage className="text-xs" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name={`outputs.${index}.contentType`}
                    render={({ field: f }) => {
                      const handleValueChange = f.onChange;

                      return (
                        <FormItem className="w-28">
                          <FormControl>
                            <Select value={f.value} onValueChange={handleValueChange}>
                              <SelectTrigger className="h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectGroup>
                                  {templateContentTypes.map((type) => (
                                    <SelectItem key={type} className="text-xs" value={type}>
                                      {type}
                                    </SelectItem>
                                  ))}
                                </SelectGroup>
                              </SelectContent>
                            </Select>
                          </FormControl>
                        </FormItem>
                      );
                    }}
                  />
                  <Button
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                    size="sm"
                    type="button"
                    variant="ghost"
                    onClick={() => handleRemoveOutput(index)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button disabled={isBusy} type="button" variant="outline" onClick={handleClose}>
              {t("common.cancel")}
            </Button>
            <Button disabled={isBusy} type="submit">
              {t("skills.createOperation.confirm")}
            </Button>
          </DialogFooter>
        </form>
      </Form>
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("skills.createOperation.dialogTitle")}</DialogTitle>
        </DialogHeader>

        {renderContent()}
      </DialogContent>
    </Dialog>
  );
};
