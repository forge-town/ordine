import {
  Boxes,
  File,
  FolderGit2,
  FolderOpen,
  HardDrive,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import type { XYPosition } from "@xyflow/system";
import { type CanvasComponentDragPayload } from "../utils/canvasComponentDragPayload";

export interface CanvasComponentPanelProps {
  getCreateNodeScreenPosition: () => XYPosition;
}
export type PaletteObjectType =
  | "file"
  | "folder"
  | "github-project"
  | "prompt"
  | "output-local-path"
  | "output-project-path";
export type PaletteEntry = {
  icon: LucideIcon;
  iconBg: string;
  id: string;
  label: string;
  payload: CanvasComponentDragPayload;
  shortLabel: string;
};
export const INPUT_NODE_TYPES: PaletteObjectType[] = ["folder", "file", "github-project", "prompt"];
export const OUTPUT_NODE_TYPES: PaletteObjectType[] = ["output-local-path", "output-project-path"];
export const OBJECT_ICONS: Record<PaletteObjectType, LucideIcon> = {
  file: File,
  folder: FolderOpen,
  "github-project": FolderGit2,
  prompt: MessageSquare,
  "output-local-path": HardDrive,
  "output-project-path": Boxes,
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
