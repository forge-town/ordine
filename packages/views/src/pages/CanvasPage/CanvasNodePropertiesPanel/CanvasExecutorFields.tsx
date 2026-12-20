import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";
import { type useCanvasOperationForm } from "./useCanvasOperationForm";

export const CanvasExecutorFields = ({
  canvasOperationForm,
}: {
  canvasOperationForm: NonNullable<ReturnType<typeof useCanvasOperationForm>>;
}) => {
  const {
    t,
    skills,
    executorType,
    agentMode,
    skillId,
    promptText,
    scriptCommand,
    scriptLanguage,
    scriptOutputMode,
    handleExecutorTypeChange,
    handleAgentModeChange,
    handleSkillChange,
    handlePromptChange,
    handleScriptCommandChange,
    handleScriptLanguageChange,
    handleOutputModeChange,
    EXECUTOR_TYPE_OPTIONS,
    AGENT_MODE_OPTIONS,
  } = canvasOperationForm;

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-3">
      <Label className="text-xs font-semibold text-foreground">
        {t("operations.executorType")}
      </Label>
      <div className="grid grid-cols-2 gap-2">
        {EXECUTOR_TYPE_OPTIONS.map(({ value, label, icon: Icon, description }) => {
          const selected = executorType === value;

          return (
            <Button
              key={value}
              className={cn(
                "flex h-auto flex-col items-start gap-0.5 rounded-md border px-2.5 py-2 text-left text-xs font-normal transition-colors",
                selected
                  ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                  : "border-border bg-background text-muted-foreground hover:bg-muted/60",
              )}
              type="button"
              variant="ghost"
              onClick={() => handleExecutorTypeChange(value)}
            >
              <span className="flex items-center gap-1 font-medium">
                <Icon className="h-3 w-3" />
                {label}
              </span>
              <span className="text-[10px] opacity-70">{description}</span>
            </Button>
          );
        })}
      </div>

      {/* Agent Mode */}
      {executorType === "agent" && (
        <>
          <Label className="text-xs font-medium text-muted-foreground">
            {t("operations.agentMode")}
          </Label>
          <div className="grid grid-cols-2 gap-2">
            {AGENT_MODE_OPTIONS.map(({ value, label, icon: Icon, description }) => {
              const selected = agentMode === value;

              return (
                <Button
                  key={value}
                  className={cn(
                    "flex h-auto flex-col items-start gap-0.5 rounded-md border px-2.5 py-2 text-left text-xs font-normal transition-colors",
                    selected
                      ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
                      : "border-border bg-background text-muted-foreground hover:bg-muted/60",
                  )}
                  type="button"
                  variant="ghost"
                  onClick={() => handleAgentModeChange(value)}
                >
                  <span className="flex items-center gap-1 font-medium">
                    <Icon className="h-3 w-3" />
                    {label}
                  </span>
                  <span className="text-[10px] opacity-70">{description}</span>
                </Button>
              );
            })}
          </div>

          {/* Skill Select */}
          {agentMode === "skill" && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("operations.skillLabel")}
              </Label>
              <Select value={skillId} onValueChange={handleSkillChange}>
                <SelectTrigger className="h-8 text-xs bg-background">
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
            </div>
          )}

          {/* Prompt */}
          {agentMode === "prompt" && (
            <div className="space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("operations.promptLabel")}
              </Label>
              <Textarea
                className="min-h-20 resize-y bg-background text-xs"
                placeholder={t("operations.promptPlaceholder")}
                rows={4}
                value={promptText}
                onChange={handlePromptChange}
              />
            </div>
          )}
        </>
      )}

      {/* Script */}
      {executorType === "script" && (
        <div className="space-y-2">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("operations.scriptCommand")}
            </Label>
            <Input
              className="h-8 bg-background font-mono text-xs"
              placeholder="e.g. eslint src/ --fix"
              value={scriptCommand}
              onChange={handleScriptCommandChange}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-1 space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("operations.scriptLanguage")}
              </Label>
              <Select value={scriptLanguage} onValueChange={handleScriptLanguageChange}>
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bash">Bash</SelectItem>
                  <SelectItem value="python">Python</SelectItem>
                  <SelectItem value="javascript">JavaScript</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">
                {t("executionUi.scriptOutputMode")}
              </Label>
              <Select value={scriptOutputMode ?? null} onValueChange={handleOutputModeChange}>
                <SelectTrigger className="h-8 bg-background text-xs">
                  <SelectValue placeholder={t("executionUi.chooseAnOutputMode")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">{t("executionUi.textPlainText")}</SelectItem>
                  <SelectItem value="json">{t("executionUi.jsonStructuredValue")}</SelectItem>
                  <SelectItem value="manifest">{t("executionUi.manifestPortList")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
