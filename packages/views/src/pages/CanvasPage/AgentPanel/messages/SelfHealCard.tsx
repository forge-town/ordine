import { Button } from "@repo/ui/button";
import { useState } from "react";
import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import { Icon } from "../../../../components/primitives";

export type SelfHealStep = {
  label: string;
  tone?: "muted" | "success";
};

export type SelfHealCardProps = {
  open?: boolean;
  steps: SelfHealStep[];
  subtitle: string;
  title: string;
};

/** Minimal self-heal row — one collapsible line, left-border steps when open. */
export const SelfHealCard = ({ open = false, steps, subtitle, title }: SelfHealCardProps) => {
  const [expanded, setExpanded] = useState(open);

  const handleToggleExpanded = () => setExpanded((value) => !value);

  return (
    <div data-testid="agent-self-heal">
      <Button
        unstyled
        aria-expanded={expanded}
        className="inline-flex items-center gap-1.5 text-left text-[11px] text-muted-foreground transition-colors hover:text-foreground"
        data-testid="agent-self-heal-toggle"
        type="button"
        onClick={handleToggleExpanded}
      >
        <Icon icon={RefreshCw} size={11} />
        <span className="truncate">
          {title} · {subtitle}
        </span>
        <Icon icon={expanded ? ChevronDown : ChevronRight} size={11} />
      </Button>
      {expanded ? (
        <ol className="mt-1.5 space-y-1 border-l border-border pl-3 text-[11px] text-muted-foreground">
          {steps.map((step, index) => (
            <li
              key={`${index}-${step.label}`}
              className={step.tone === "success" ? "text-foreground" : undefined}
            >
              {step.label}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
};
