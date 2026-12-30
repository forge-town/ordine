import { AGENT_RUNTIME_ENUM, type AgentRuntime } from "@repo/schemas";

export interface RuntimeDisplayMeta {
  label: string;
  description: string;
}

export const RUNTIME_DISPLAY_META: Record<AgentRuntime, RuntimeDisplayMeta> = {
  [AGENT_RUNTIME_ENUM.CODEX]: {
    label: "Codex",
    description: "OpenAI Codex CLI",
  },
  [AGENT_RUNTIME_ENUM.CLAUDE_CODE]: {
    label: "Claude Code",
    description: "Anthropic CLI",
  },
  [AGENT_RUNTIME_ENUM.KIMI_CODE]: {
    label: "Kimi Code",
    description: "Moonshot Kimi CLI",
  },
  [AGENT_RUNTIME_ENUM.PI_AGENT]: {
    label: "Pi Agent",
    description: "Pi RPC coding agent",
  },
  [AGENT_RUNTIME_ENUM.OPENCODE]: {
    label: "OpenCode",
    description: "OpenCode CLI",
  },
  [AGENT_RUNTIME_ENUM.DEEPSEEK_HARNESS]: {
    label: "DeepSeek Harness",
    description: "DeepSeek dsh CLI",
  },
  [AGENT_RUNTIME_ENUM.DEEPSEEK_REASONIX]: {
    label: "DeepSeek Reasonix",
    description: "DeepSeek Reasonix CLI",
  },
  [AGENT_RUNTIME_ENUM.ZCODE]: {
    label: "ZCode",
    description: "智谱 ZCode 运行时",
  },
  [AGENT_RUNTIME_ENUM.HERMES]: {
    label: "Hermes Agent",
    description: "Hermes ACP agent",
  },
  [AGENT_RUNTIME_ENUM.OPENCLAW]: {
    label: "OpenClaw",
    description: "OpenClaw runtime",
  },
  [AGENT_RUNTIME_ENUM.MISTRAL_VIBE]: {
    label: "Mistral Vibe",
    description: "Mistral Vibe CLI",
  },
  [AGENT_RUNTIME_ENUM.KIRO]: {
    label: "Kiro",
    description: "Kiro CLI",
  },
  [AGENT_RUNTIME_ENUM.TRAE]: {
    label: "Trae",
    description: "Trae CLI",
  },
};

export const getRuntimeDisplayMeta = (runtime: string): RuntimeDisplayMeta => {
  const meta = RUNTIME_DISPLAY_META[runtime as AgentRuntime];
  if (meta) return meta;

  return {
    label: runtime,
    description: runtime,
  };
};
