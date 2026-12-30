import { Controller } from "react-hook-form";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@repo/ui/form";
import { type useCreateOperation } from "./useCreateOperation";

export const NewExecutorFields = ({
  createOperation,
}: {
  createOperation: NonNullable<ReturnType<typeof useCreateOperation>>;
}) => {
  const {
    skills,
    t,
    form,
    executorType,
    agentMode,
    skillOpen,
    handleSkillSelectOpenChange,
    handleSkillSelectTriggerClick,
    scriptLangOpen,
    handleScriptLangSelectOpenChange,
    handleScriptLangSelectTriggerClick,
    EXECUTOR_TYPE_OPTIONS,
    AGENT_MODE_OPTIONS,
  } = createOperation;

  return (
    <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
      <FormLabel className="text-xs font-semibold text-foreground">
        {t("operations.executorType")}
      </FormLabel>

      <Controller
        control={form.control}
        name="executorType"
        render={({ field }) => {
          const handleChange = field.onChange;

          return (
            <div className="flex gap-2">
              {EXECUTOR_TYPE_OPTIONS.map(({ value, label, icon: Icon, description }) => {
                const selected = field.value === value;

                return (
                  <Button
                    key={value}
                    className={cn(
                      "flex h-auto flex-1 flex-col items-start gap-1 rounded-lg border px-3 py-2.5 text-left text-sm font-normal",
                      selected
                        ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                        : "border-border bg-background text-muted-foreground",
                    )}
                    type="button"
                    variant="ghost"
                    onClick={() => handleChange(value)}
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </span>
                    <span className="text-[11px] opacity-70">{description}</span>
                  </Button>
                );
              })}
            </div>
          );
        }}
      />

      {executorType === "agent" && (
        <>
          <FormLabel className="text-xs font-medium text-muted-foreground">
            {t("operations.agentMode")}
          </FormLabel>
          <Controller
            control={form.control}
            name="agentMode"
            render={({ field }) => {
              const handleChange = field.onChange;

              return (
                <div className="flex gap-2">
                  {AGENT_MODE_OPTIONS.map(({ value, label, icon: Icon, description }) => {
                    const selected = field.value === value;

                    return (
                      <Button
                        key={value}
                        className={cn(
                          "flex h-auto flex-1 flex-col items-start gap-1 rounded-lg border px-3 py-2 text-left text-sm font-normal",
                          selected
                            ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                            : "border-border bg-background text-muted-foreground",
                        )}
                        type="button"
                        variant="ghost"
                        onClick={() => handleChange(value)}
                      >
                        <span className="flex items-center gap-1.5 font-medium">
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </span>
                        <span className="text-[11px] opacity-70">{description}</span>
                      </Button>
                    );
                  })}
                </div>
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
                          className="h-9 w-full"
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
                      className="resize-none text-sm"
                      placeholder={t("operations.promptPlaceholder")}
                      rows={5}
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
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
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
                      className="h-9 font-mono text-sm"
                      placeholder="e.g. eslint src/ --fix"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />
          </div>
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
                        className="h-9 w-full"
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
                <FormItem className="col-span-3">
                  <FormLabel className="text-xs font-medium text-muted-foreground">
                    {t("executionUi.scriptOutputMode")}
                  </FormLabel>
                  <FormControl>
                    <Select value={field.value} onValueChange={handleOutputModeChange}>
                      <SelectTrigger
                        aria-label={t("executionUi.scriptOutputMode")}
                        className="h-9 w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="text">{t("executionUi.textPlainText")}</SelectItem>
                        <SelectItem value="json">{t("executionUi.jsonStructuredValue")}</SelectItem>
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
  );
};
