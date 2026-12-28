import type { Skill } from "@repo/schemas";
import { type SkillSourceFilter } from "../_store";
import { type SkillCardItem } from "../SkillCard";

export interface SkillImportCandidate {
  id: string;
  name: string;
  label: string;
  description: string;
  path: string;
}
export interface SkillImportPreview {
  candidates: SkillImportCandidate[];
  errors: string[];
}
export const IO_BY_CATEGORY: Record<string, string> = {
  custom: "prompt -> custom operation",
  data: "schema -> dao / service",
  form: "fields -> validated form",
  imported: "prompt -> artifact",
  page: "brief -> page.tsx",
  state: "state map -> zustand slice",
  "code-quality": "repo -> review report",
};
export const SOURCE_TONES: Record<string, SkillCardItem["sourceTone"]> = {
  "Built-in": "neutral",
  "Claude Code": "orange",
  Codex: "blue",
  Custom: "green",
  Hermes: "purple",
  Imported: "neutral",
};
export const normalizeToken = (value: string) => value.trim().toLowerCase();
export const includesAny = (values: string[], needles: string[]) =>
  values.some((value) => needles.some((needle) => value.includes(needle)));
export const getSkillTokens = (skill: Skill) =>
  [skill.name, skill.label, skill.category, ...skill.tags].map(normalizeToken);
export const getSkillSource = (skill: Skill): SkillSourceFilter => {
  const tokens = getSkillTokens(skill);
  if (includesAny(tokens, ["claude-code", "claude code", "claude"])) return "Claude Code";
  if (includesAny(tokens, ["codex"])) return "Codex";
  if (includesAny(tokens, ["hermes"])) return "Hermes";
  if (skill.category === "imported" || tokens.includes("imported")) return "Imported";
  if (skill.category === "custom" || tokens.includes("custom")) return "Custom";

  return "Built-in";
};
export const getSourceCaption = (source: SkillSourceFilter) => {
  if (source === "Built-in") return "seeded in Ordine";
  if (source === "Custom") return "created locally";
  if (source === "All") return "available everywhere";

  return `imported from ${source}`;
};
export const toSkillCardItem = (skill: Skill): SkillCardItem => {
  const source = getSkillSource(skill);
  const title = skill.label.trim() || skill.name;

  return {
    id: skill.id,
    description: skill.description.split("\n")[0] || "No description yet.",
    io: IO_BY_CATEGORY[skill.category] ?? "input -> output",
    name: skill.name,
    operation: `${title} Operation`,
    source,
    sourceCaption: getSourceCaption(source),
    sourceTone: SOURCE_TONES[source] ?? "neutral",
    tags: skill.tags,
    title,
  };
};
