import { z } from "zod/v4";
import { MAX_AGENT_AVATAR_LENGTH } from "./AgentConstraints";

export const AGENT_AVATAR_PRESET_IDS = [
  "pixel:orbit",
  "pixel:architect",
  "pixel:coder",
  "pixel:scout",
  "pixel:sentinel",
  "pixel:forge",
  "pixel:spark",
  "pixel:cat",
  "pixel:owl",
  "pixel:ghost",
  "pixel:astronaut",
  "pixel:wizard",
] as const;

export type AgentAvatarPresetId = (typeof AGENT_AVATAR_PRESET_IDS)[number];

export const DEFAULT_AGENT_AVATAR_ID: AgentAvatarPresetId = "pixel:orbit";

const AGENT_AVATAR_PRESET_SET = new Set<string>(AGENT_AVATAR_PRESET_IDS);
const SAFE_DATA_IMAGE_PATTERN = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/u;

export const isAgentAvatarPresetId = (value: string): value is AgentAvatarPresetId =>
  AGENT_AVATAR_PRESET_SET.has(value);

export const isSafeAgentAvatarDataUrl = (value: string): boolean =>
  SAFE_DATA_IMAGE_PATTERN.test(value);

export const AgentAvatarSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_AGENT_AVATAR_LENGTH)
  .refine((value) => isAgentAvatarPresetId(value) || isSafeAgentAvatarDataUrl(value), {
    message: "Invalid agent avatar preset or image data URL",
  });

export type AgentAvatarValue = z.infer<typeof AgentAvatarSchema>;
