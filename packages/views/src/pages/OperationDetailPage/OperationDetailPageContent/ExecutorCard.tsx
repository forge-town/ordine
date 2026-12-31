import { useTranslation } from "react-i18next";
import { Terminal, Wand2 } from "lucide-react";
import type { OperationExecutorConfig } from "@repo/schemas";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { CodeBlock } from "../../../components/CodeBlock";
import { SectionHeader } from "../SectionHeader";

const EXECUTOR_ICON: Record<string, React.ElementType> = {
  agent: Wand2,
  script: Terminal,
};

const EXECUTOR_LABEL_KEY: Record<string, string> = {
  agent: "operations.executorAgent",
  script: "operations.executorScript",
};

const AGENT_MODE_LABEL_KEY: Record<string, string> = {
  skill: "operations.agentModeSkill",
  prompt: "operations.agentModePrompt",
};

interface ExecutorCardProps {
  executor: OperationExecutorConfig;
}

export const ExecutorCard = ({ executor }: ExecutorCardProps) => {
  const { t } = useTranslation();
  const Icon = EXECUTOR_ICON[executor.type] ?? Wand2;
  const modeLabelKey = executor.agentMode ? AGENT_MODE_LABEL_KEY[executor.agentMode] : undefined;
  const modeLabel = modeLabelKey ? t(modeLabelKey) : executor.agentMode;
  const label = EXECUTOR_LABEL_KEY[executor.type]
    ? t(EXECUTOR_LABEL_KEY[executor.type])
    : executor.type;
  const displayLabel = modeLabel ? `${label} · ${modeLabel}` : label;

  return (
    <div className={cn(surfaceCardVariants(), "min-w-0 overflow-hidden p-5")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionHeader icon={Icon} label={`${t("operations.executorLabel")} · ${displayLabel}`} />
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {executor.type === "script" && executor.outputMode ? (
            <span className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              outputMode: {executor.outputMode}
            </span>
          ) : null}
          {executor.type === "agent" && executor.agent ? (
            <span className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              {executor.agent}
            </span>
          ) : null}
          {executor.type === "agent" && executor.model ? (
            <span className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              {executor.model}
            </span>
          ) : null}
        </div>
      </div>

      <div className="space-y-3">
        {executor.type === "agent" && executor.agentMode === "skill" && executor.skillId ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">{t("operations.skillId")}</span>
            <code className="rounded border border-border bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
              {executor.skillId}
            </code>
          </div>
        ) : null}

        {executor.type === "agent" && executor.agentMode === "prompt" && executor.prompt ? (
          <CodeBlock
            defaultWrap
            code={executor.prompt}
            language="text"
            maxHeightClassName="max-h-96"
            title={t("operations.systemPrompt")}
          />
        ) : null}

        {executor.type === "script" && executor.command ? (
          <CodeBlock
            code={executor.command}
            language={executor.language ?? "text"}
            maxHeightClassName="max-h-[32rem]"
          />
        ) : null}

        {executor.assignmentReason ? (
          <p className="text-xs text-muted-foreground">{executor.assignmentReason}</p>
        ) : null}
      </div>
    </div>
  );
};
