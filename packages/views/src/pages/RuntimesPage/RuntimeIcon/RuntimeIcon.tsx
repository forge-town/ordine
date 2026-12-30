import type { ComponentType, SVGProps } from "react";
import { Server } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import {
  ClaudeIcon,
  CodexIcon,
  CopilotIcon,
  DeepSeekIcon,
  HermesAgentIcon,
  KimiIcon,
  KiroIcon,
  MistralIcon,
  OpenClawIcon,
  OpenCodeIcon,
  PiAgentIcon,
  TraeIcon,
  ZCodeIcon,
} from "../../../components/icons";

type RuntimeBrandIcon = ComponentType<SVGProps<SVGSVGElement>>;

const ICON_MAP: Record<string, { icon: RuntimeBrandIcon; color?: string }> = {
  "claude-code": { icon: ClaudeIcon },
  codex: { icon: CodexIcon },
  hermes: { icon: HermesAgentIcon, color: "text-foreground" },
  openclaw: { icon: OpenClawIcon },
  "pi-agent": { icon: PiAgentIcon, color: "text-foreground" },
  opencode: { icon: OpenCodeIcon, color: "text-foreground" },
  "kimi-code": { icon: KimiIcon, color: "text-foreground" },
  "deepseek-harness": { icon: DeepSeekIcon },
  "mistral-vibe": { icon: MistralIcon },
  "deepseek-reasonix": { icon: DeepSeekIcon },
  kiro: { icon: KiroIcon },
  trae: { icon: TraeIcon },
  zcode: { icon: ZCodeIcon, color: "text-foreground" },
  copilot: { icon: CopilotIcon, color: "text-foreground" },
  "github-copilot": { icon: CopilotIcon, color: "text-foreground" },
};

export const RuntimeIcon = ({
  type,
  className,
  ariaHidden,
}: {
  type: string;
  className?: string;
  ariaHidden?: boolean;
}) => {
  const config = ICON_MAP[type];
  if (!config) {
    return <Server aria-hidden={ariaHidden} className={cn("text-muted-foreground", className)} />;
  }

  const Icon = config.icon;

  return <Icon aria-hidden={ariaHidden} className={cn(config.color, className)} />;
};
