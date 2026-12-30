import { Controller } from "react-hook-form";
import { Settings2 } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@repo/ui/form";
import { type OperationEditFormProps } from "./editOperationConfig";
import { type useOperationEditForm } from "./useOperationEditForm";

export const OperationExecutorFields = ({
  operationEditForm,
  skills,
}: {
  operationEditForm: NonNullable<ReturnType<typeof useOperationEditForm>>;
  skills: OperationEditFormProps["skills"];
}) => {
  const {
    t,
    EXECUTOR_TYPE_OPTIONS,
    AGENT_MODE_OPTIONS,
    form,
    executorType,
    agentMode,
    selectedSkill,
    skillOpen,
    handleSkillSelectOpenChange,
    handleSkillSelectTriggerClick,
    scriptLangOpen,
    handleScriptLangSelectOpenChange,
    handleScriptLangSelectTriggerClick,
  } = operationEditForm;

  return (
    <section className="rounded-lg border border-border bg-background">
      <div className="flex items-center gap-3 border-b border-border px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
          <Settings2 className="h-4 w-4 text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-sm font-semibold">{t("operations.executionContract")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("operations.executionContractDescription")}
          </p>
        </div>
      </div>

      <div className="space-y-5 p-5">
        <Controller
          control={form.control}
          name="executorType"
          render={({ field }) => {
            const handleChange = field.onChange;

            return (
              <FormItem>
                <FormLabel className="text-xs font-medium text-muted-foreground">
                  {t("operations.executorType")}
                </FormLabel>
                <FormControl>
                  <div className="grid gap-2 md:grid-cols-2">
                    {EXECUTOR_TYPE_OPTIONS.map(({ value, label, icon: Icon, description }) => {
                      const selected = field.value === value;

                      return (
                        <Button
                          key={value}
                          className={cn(
                            "flex h-auto min-h-20 items-start justify-start gap-3 rounded-md border px-4 py-3 text-left text-sm font-normal",
                            selected
                              ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                              : "border-border bg-background text-muted-foreground",
                          )}
                          type="button"
                          variant="ghost"
                          onClick={() => handleChange(value)}
                        >
                          <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                          <span className="space-y-1">
                            <span className="block font-medium">{label}</span>
                            <span className="block text-xs leading-5 opacity-75">
                              {description}
                            </span>
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                </FormControl>
              </FormItem>
            );
          }}
        />

        {executorType === "agent" && (
          <>
            <Controller
              control={form.control}
              name="agentMode"
              render={({ field }) => {
                const handleChange = field.onChange;

                return (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-muted-foreground">
                      {t("operations.agentMode")}
                    </FormLabel>
                    <FormControl>
                      <div className="grid gap-2 md:grid-cols-2">
                        {AGENT_MODE_OPTIONS.map(({ value, label, icon: Icon, description }) => {
                          const selected = field.value === value;

                          return (
                            <Button
                              key={value}
                              className={cn(
                                "flex h-auto min-h-16 items-start justify-start gap-3 rounded-md border px-4 py-3 text-left text-sm font-normal",
                                selected
                                  ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                                  : "border-border bg-background text-muted-foreground",
                              )}
                              type="button"
                              variant="ghost"
                              onClick={() => handleChange(value)}
                            >
                              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                              <span className="space-y-1">
                                <span className="block font-medium">{label}</span>
                                <span className="block text-xs leading-5 opacity-75">
                                  {description}
                                </span>
                              </span>
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                  </FormItem>
                );
              }}
            />

            {agentMode === "skill" && (
              <FormField
                control={form.control}
                name="skillId"
                render={({ field }) => {
                  const handleChange = (v: string | null) => {
                    if (v) field.onChange(v);
                    handleSkillSelectOpenChange(false);
                  };

                  return (
                    <FormItem>
                      <FormLabel className="text-xs font-medium text-muted-foreground">
                        {t("operations.skillLabel")}
                      </FormLabel>
                      <FormControl>
                        <Select
                          open={skillOpen}
                          value={field.value}
                          onOpenChange={handleSkillSelectOpenChange}
                          onValueChange={handleChange}
                        >
                          <SelectTrigger
                            className="h-10 w-full"
                            onClick={handleSkillSelectTriggerClick}
                          >
                            <SelectValue placeholder={t("operations.selectSkill")} />
                          </SelectTrigger>
                          <SelectContent>
                            {skills.map((s) => (
                              <SelectItem key={s.id} value={s.id}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormControl>
                      {selectedSkill?.description && (
                        <p className="text-xs text-muted-foreground">{selectedSkill.description}</p>
                      )}
                      <FormMessage className="text-xs" />
                    </FormItem>
                  );
                }}
              />
            )}

            {agentMode === "prompt" && (
              <FormField
                control={form.control}
                name="promptText"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-muted-foreground">
                      {t("operations.promptLabel")}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        className="min-h-64 resize-y font-mono text-sm leading-6"
                        placeholder={t("operations.promptPlaceholder")}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                )}
              />
            )}
          </>
        )}

        {executorType === "script" && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_180px]">
            <FormField
              control={form.control}
              name="scriptCommand"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs font-medium text-muted-foreground">
                    {t("operations.scriptCommand")}
                  </FormLabel>
                  <FormControl>
                    <Input
                      className="h-10 font-mono text-sm"
                      placeholder="e.g. eslint src/ --fix"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="scriptLanguage"
              render={({ field }) => {
                const handleChange = (v: string | null) => {
                  if (v) field.onChange(v);
                  handleScriptLangSelectOpenChange(false);
                };

                return (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-muted-foreground">
                      {t("operations.scriptLanguage")}
                    </FormLabel>
                    <FormControl>
                      <Select
                        open={scriptLangOpen}
                        value={field.value}
                        onOpenChange={handleScriptLangSelectOpenChange}
                        onValueChange={handleChange}
                      >
                        <SelectTrigger
                          className="h-10 w-full"
                          onClick={handleScriptLangSelectTriggerClick}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bash">Bash</SelectItem>
                          <SelectItem value="python">Python</SelectItem>
                          <SelectItem value="javascript">JavaScript</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                );
              }}
            />
            <FormField
              control={form.control}
              name="scriptOutputMode"
              render={({ field }) => {
                const handleOutputModeChange = (value: string | null) => {
                  if (value) field.onChange(value);
                };

                return (
                  <FormItem>
                    <FormLabel className="text-xs font-medium text-muted-foreground">
                      {t("executionUi.scriptOutputMode")}
                    </FormLabel>
                    <FormControl>
                      <Select value={field.value || null} onValueChange={handleOutputModeChange}>
                        <SelectTrigger
                          aria-label={t("executionUi.scriptOutputMode")}
                          className="h-10 w-full"
                        >
                          <SelectValue placeholder={t("executionUi.chooseAnOutputMode")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="text">{t("executionUi.textPlainText")}</SelectItem>
                          <SelectItem value="json">
                            {t("executionUi.jsonStructuredValue")}
                          </SelectItem>
                          <SelectItem value="manifest">
                            {t("executionUi.manifestPortList")}
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage className="text-xs" />
                  </FormItem>
                );
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
};
