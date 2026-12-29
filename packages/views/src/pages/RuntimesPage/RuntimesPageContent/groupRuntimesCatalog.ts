import type { AgentRuntimeCatalogEntry } from "@repo/schemas";

const SUPPORT_ORDER = {
  supported: 0,
  experimental: 1,
  unsupported: 2,
} as const;

const AVAILABILITY_ORDER = {
  launchable: 0,
  detected: 1,
  unavailable: 2,
} as const;

const compareRuntimeEntries = (left: AgentRuntimeCatalogEntry, right: AgentRuntimeCatalogEntry) => {
  const availabilityDiff =
    AVAILABILITY_ORDER[left.availability] - AVAILABILITY_ORDER[right.availability];
  if (availabilityDiff !== 0) return availabilityDiff;

  return (
    SUPPORT_ORDER[left.compatibility.supportLevel] - SUPPORT_ORDER[right.compatibility.supportLevel]
  );
};

export interface GroupedRuntimesCatalog {
  detected: AgentRuntimeCatalogEntry[];
  notDetected: AgentRuntimeCatalogEntry[];
}

export const groupRuntimesCatalog = (
  catalog: readonly AgentRuntimeCatalogEntry[],
): GroupedRuntimesCatalog => {
  const detected: AgentRuntimeCatalogEntry[] = [];
  const notDetected: AgentRuntimeCatalogEntry[] = [];

  for (const entry of catalog) {
    if (entry.availability === "unavailable") {
      notDetected.push(entry);
    } else {
      detected.push(entry);
    }
  }

  detected.sort(compareRuntimeEntries);
  notDetected.sort(compareRuntimeEntries);

  return { detected, notDetected };
};
