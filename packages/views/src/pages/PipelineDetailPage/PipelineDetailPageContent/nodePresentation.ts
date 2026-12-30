import {
  Zap,
  FileCode,
  Flag,
  Folder,
  FolderGit2,
  HardDrive,
  FolderOutput,
  GitMerge,
  Play,
} from "lucide-react";
import "@xyflow/react/dist/style.css";
import type { Operation, PipelineNode } from "@repo/schemas";

export const NODE_META: Record<string, { icon: React.ElementType; color: string }> = {
  start: {
    icon: Play,
    color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  end: {
    icon: Flag,
    color: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  },
  operation: {
    icon: Zap,
    color: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  },
  file: {
    icon: FileCode,
    color: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  folder: {
    icon: Folder,
    color: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  "github-project": {
    icon: FolderGit2,
    color: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
  },
  "output-local-path": {
    icon: HardDrive,
    color: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  "output-project-path": {
    icon: FolderOutput,
    color: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
  },
  condition: {
    icon: GitMerge,
    color: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
};
export const getNodeTypeLabel = (type: string, t: (key: string) => string): string => {
  const keyMap: Record<string, string> = {
    operation: "pipelines.nodeTypes.operation",
    file: "pipelines.nodeTypes.file",
    folder: "pipelines.nodeTypes.folder",
    "github-project": "pipelines.nodeTypes.github-project",
    "output-local-path": "pipelines.nodeTypes.output-local-path",
    "output-project-path": "pipelines.nodeTypes.output-project-path",
    condition: "pipelines.nodeTypes.condition",
  };
  const key = keyMap[type];

  return key ? t(key) : type;
};
export const getNodeLabel = (node: PipelineNode, operations: Operation[]): string => {
  const data = node.data;
  if (data.nodeType === "operation") {
    const op = operations.find((o) => o.id === data.operationId);

    return op?.name ?? data.operationName ?? data.label ?? node.id;
  }

  return data.label ?? node.id;
};
export interface PipelineDetailPageContentProps {
  pipelineId: string;
}
