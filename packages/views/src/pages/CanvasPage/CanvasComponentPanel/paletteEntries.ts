import {
  Boxes,
  File,
  Flag,
  FolderGit2,
  FolderOpen,
  HardDrive,
  MessageSquare,
  Play,
  type LucideIcon,
} from "lucide-react";
import type { XYPosition } from "@xyflow/system";
import { type CanvasComponentDragPayload } from "../utils/canvasComponentDragPayload";

export interface CanvasComponentPanelProps {
  getCreateNodeScreenPosition: () => XYPosition;
}
export type PaletteObjectType =
  | "start"
  | "end"
  | "file"
  | "folder"
  | "github-project"
  | "prompt"
  | "output-local-path"
  | "output-project-path";
export type PaletteEntry = {
  icon: LucideIcon;
  iconBg: string;
  iconColor: string;
  id: string;
  label: string;
  payload: CanvasComponentDragPayload;
  shortLabel: string;
};
export const INPUT_NODE_TYPES: PaletteObjectType[] = [
  "start",
  "folder",
  "file",
  "github-project",
  "prompt",
];
export const OUTPUT_NODE_TYPES: PaletteObjectType[] = [
  "output-local-path",
  "output-project-path",
  "end",
];
export const OBJECT_ICONS: Record<PaletteObjectType, LucideIcon> = {
  start: Play,
  end: Flag,
  file: File,
  folder: FolderOpen,
  "github-project": FolderGit2,
  prompt: MessageSquare,
  "output-local-path": HardDrive,
  "output-project-path": Boxes,
};
export const OBJECT_ICON_STYLES: Record<PaletteObjectType, { bg: string; color: string }> = {
  start: { bg: "bg-emerald-500/12", color: "text-emerald-600 dark:text-emerald-400" },
  end: { bg: "bg-indigo-500/12", color: "text-indigo-600 dark:text-indigo-400" },
  file: { bg: "bg-orange-500/12", color: "text-orange-600 dark:text-orange-400" },
  folder: { bg: "bg-amber-500/12", color: "text-amber-600 dark:text-amber-400" },
  "github-project": { bg: "bg-orange-500/12", color: "text-orange-600 dark:text-orange-400" },
  prompt: { bg: "bg-sky-500/12", color: "text-sky-600 dark:text-sky-400" },
  "output-local-path": { bg: "bg-teal-500/12", color: "text-teal-600 dark:text-teal-400" },
  "output-project-path": { bg: "bg-teal-500/12", color: "text-teal-600 dark:text-teal-400" },
};
export const normalizeSearch = (value: string) => value.trim().toLowerCase();
export const includesSearch = (values: Array<string | null | undefined>, query: string) =>
  values.some((value) => value?.toLowerCase().includes(query));
export const isEditableElement = (element: Element | null) =>
  element instanceof HTMLInputElement ||
  element instanceof HTMLTextAreaElement ||
  element instanceof HTMLSelectElement ||
  (element instanceof HTMLElement && element.isContentEditable);
export const createDragImage = ({
  iconBg,
  label,
  shortLabel,
}: {
  iconBg: string;
  label: string;
  shortLabel: string;
}) => {
  const image = document.createElement("div");
  image.className = "canvas-component-drag-image";

  const icon = document.createElement("span");
  icon.className = `canvas-component-drag-image__icon ${iconBg}`;

  const text = document.createElement("span");
  text.className = "canvas-component-drag-image__text";
  text.textContent = label;

  const meta = document.createElement("span");
  meta.className = "canvas-component-drag-image__meta";
  meta.textContent = shortLabel;

  image.append(icon, text, meta);
  document.body.append(image);

  return image;
};
