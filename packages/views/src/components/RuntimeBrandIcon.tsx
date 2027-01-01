import type { ComponentType, SVGProps } from "react";
import { Cpu } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import {
  ClaudeIcon,
  CodexIcon,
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
} from "./icons";

type BrandIcon = ComponentType<SVGProps<SVGSVGElement>>;

const RUNTIME_ICON_MAP: Record<string, BrandIcon> = {
  codex: CodexIcon,
  "claude-code": ClaudeIcon,
  "pi-agent": PiAgentIcon,
  zcode: ZCodeIcon,
  opencode: OpenCodeIcon,
  openclaw: OpenClawIcon,
  "kimi-code": KimiIcon,
  "deepseek-harness": DeepSeekIcon,
  "mistral-vibe": MistralIcon,
  kiro: KiroIcon,
  trae: TraeIcon,
  hermes: HermesAgentIcon,
};

export const normalizeRuntimeType = (
  runtimeType: string | null | undefined,
  runtimeConfigId?: string | null,
): string | null => {
  const raw = runtimeType?.trim() || runtimeConfigId?.trim();
  if (!raw) return null;
  if (raw.startsWith("local-")) return raw.slice("local-".length);

  return raw;
};

export interface RuntimeBrandIconProps {
  className?: string;
  runtimeConfigId?: string | null;
  runtimeType?: string | null;
}

export const RuntimeBrandIcon = ({
  className = "size-3.5 shrink-0",
  runtimeConfigId,
  runtimeType,
}: RuntimeBrandIconProps) => {
  const resolved = normalizeRuntimeType(runtimeType, runtimeConfigId);
  const Icon = resolved ? RUNTIME_ICON_MAP[resolved] : undefined;
  if (Icon) return <Icon className={cn("shrink-0", className)} />;

  return <Cpu className={cn("shrink-0", className)} />;
};
