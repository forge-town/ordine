import { type OutputMode, type DisclosureMode, type SourceType } from "@repo/schemas";

export const outputModeLabelKeys = {
  overwrite: "canvas.propertiesPanel.outputMode.overwrite",
  error_if_exists: "canvas.propertiesPanel.outputMode.errorIfExists",
  auto_rename: "canvas.propertiesPanel.outputMode.autoRename",
} as const satisfies Record<OutputMode, string>;
export const disclosureModeLabelKeys = {
  tree: "canvas.disclosureTree",
  "files-only": "canvas.disclosureFilesOnly",
  full: "canvas.disclosureFull",
} as const satisfies Record<DisclosureMode, string>;
export const sourceTypeLabelKeys = {
  github: "canvas.sourceTypeGitHub",
  local: "canvas.sourceTypeLocal",
} as const satisfies Record<SourceType, string>;
export const fieldId = (nodeId: string, field: string) => `canvas-properties-${nodeId}-${field}`;
