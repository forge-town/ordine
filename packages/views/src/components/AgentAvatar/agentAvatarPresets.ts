import {
  AGENT_AVATAR_PRESET_IDS,
  DEFAULT_AGENT_AVATAR_ID,
  isAgentAvatarPresetId,
  type AgentAvatarPresetId,
} from "@repo/schemas";

export interface AgentAvatarPreset {
  id: AgentAvatarPresetId;
  label: string;
  background: string;
  border: string;
  ink: string;
  accent: string;
  secondaryAccent: string;
}

export const MOBAO_BODY_PATH =
  "M25 101.35A59 59 0 1 1 138.46 72Q86 106 25 101.35ZM52.12 67.54a8.55 8.55 0 0 1 16.56-4.23l3.6 13.95a8.55 8.55 0 0 1-16.56 4.23ZM90.12 58.54a8.55 8.55 0 0 1 16.56-4.23l3.6 13.95a8.55 8.55 0 0 1-16.56 4.23Z";
export const MOBAO_RING_PATH =
  "M16 85Q-4 105 25 108Q86 113 141 78Q166 59 141 54L137 47C169 45 166 73 139 91Q80 128 20 121Q-18 114 16 85Z";
export const MOBAO_BASE_PATH =
  "M46.546 128.598C76.399 127.285 105.994 118.033 135.086 101.131A59 59 0 0 1 46.546 128.598Z";

export const AGENT_AVATAR_PRESETS: readonly AgentAvatarPreset[] = [
  {
    id: "pixel:orbit",
    label: "经典墨宝",
    background: "#eef2ff",
    border: "#c7d2fe",
    ink: "#111827",
    accent: "#4f46e5",
    secondaryAccent: "#818cf8",
  },
  {
    id: "pixel:astronaut",
    label: "指挥官墨宝",
    background: "#eff6ff",
    border: "#bfdbfe",
    ink: "#111827",
    accent: "#f59e0b",
    secondaryAccent: "#fbbf24",
  },
  {
    id: "pixel:architect",
    label: "架构墨宝",
    background: "#ecfeff",
    border: "#a5f3fc",
    ink: "#0f172a",
    accent: "#0891b2",
    secondaryAccent: "#67e8f9",
  },
  {
    id: "pixel:coder",
    label: "极客墨宝",
    background: "#ecfdf5",
    border: "#a7f3d0",
    ink: "#111827",
    accent: "#10b981",
    secondaryAccent: "#34d399",
  },
  {
    id: "pixel:scout",
    label: "探索墨宝",
    background: "#fffbeb",
    border: "#fde68a",
    ink: "#1c1917",
    accent: "#d97706",
    secondaryAccent: "#38bdf8",
  },
  {
    id: "pixel:sentinel",
    label: "守望墨宝",
    background: "#fff1f2",
    border: "#fecdd3",
    ink: "#111827",
    accent: "#e11d48",
    secondaryAccent: "#fda4af",
  },
  {
    id: "pixel:forge",
    label: "工匠墨宝",
    background: "#fff7ed",
    border: "#fed7aa",
    ink: "#1c1917",
    accent: "#ea580c",
    secondaryAccent: "#fdba74",
  },
  {
    id: "pixel:spark",
    label: "灵感墨宝",
    background: "#fefce8",
    border: "#fef08a",
    ink: "#18181b",
    accent: "#eab308",
    secondaryAccent: "#fde047",
  },
  {
    id: "pixel:cat",
    label: "猫耳墨宝",
    background: "#f3f4f6",
    border: "#d1d5db",
    ink: "#111827",
    accent: "#fb7185",
    secondaryAccent: "#fda4af",
  },
  {
    id: "pixel:owl",
    label: "学霸墨宝",
    background: "#f0fdf4",
    border: "#bbf7d0",
    ink: "#111827",
    accent: "#f59e0b",
    secondaryAccent: "#1e293b",
  },
  {
    id: "pixel:ghost",
    label: "赛博墨宝",
    background: "#f5f3ff",
    border: "#ddd6fe",
    ink: "#2e1065",
    accent: "#8b5cf6",
    secondaryAccent: "#c4b5fd",
  },
  {
    id: "pixel:wizard",
    label: "秘术墨宝",
    background: "#faf5ff",
    border: "#e9d5ff",
    ink: "#1e1b4b",
    accent: "#6d28d9",
    secondaryAccent: "#fbbf24",
  },
];

const PRESET_BY_ID = new Map<AgentAvatarPresetId, AgentAvatarPreset>(
  AGENT_AVATAR_PRESETS.map((preset) => [preset.id, preset]),
);

const hashSeed = (seed: string): number =>
  [...seed].reduce(
    (hash, char) => Math.trunc((hash * 31 + (char.codePointAt(0) ?? 0)) % 2_147_483_647),
    0,
  );

export const resolveAgentAvatarPreset = (
  avatar?: string | null,
  seed?: string | null,
): AgentAvatarPreset => {
  if (avatar && isAgentAvatarPresetId(avatar)) {
    return PRESET_BY_ID.get(avatar) ?? AGENT_AVATAR_PRESETS[0]!;
  }
  if (seed?.trim()) {
    const index = hashSeed(seed.trim()) % AGENT_AVATAR_PRESETS.length;

    return AGENT_AVATAR_PRESETS[index] ?? AGENT_AVATAR_PRESETS[0]!;
  }

  return PRESET_BY_ID.get(DEFAULT_AGENT_AVATAR_ID) ?? AGENT_AVATAR_PRESETS[0]!;
};

export const pickRandomAgentAvatar = (current?: string | null): AgentAvatarPresetId => {
  const candidates = AGENT_AVATAR_PRESET_IDS.filter((id) => id !== current);
  const index = Math.floor(Math.random() * candidates.length);

  return candidates[index] ?? DEFAULT_AGENT_AVATAR_ID;
};
