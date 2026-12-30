import { AgentRuntimeCatalogEntrySchema, type AgentRuntimeCatalogEntry } from "@repo/schemas";

const parseEntries = (items: readonly unknown[]): AgentRuntimeCatalogEntry[] => {
  const entries: AgentRuntimeCatalogEntry[] = [];
  for (const item of items) {
    const parsed = AgentRuntimeCatalogEntrySchema.safeParse(item);
    if (parsed.success) entries.push(parsed.data);
  }

  return entries;
};

export const getAgentRuntimeCatalogData = (value: unknown): AgentRuntimeCatalogEntry[] => {
  if (Array.isArray(value)) return parseEntries(value);
  if (typeof value !== "object" || value === null || !("data" in value)) return [];
  if (!Array.isArray(value.data)) return [];

  return parseEntries(value.data);
};
