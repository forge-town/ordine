import { Link, useNavigate } from "@tanstack/react-router";
import {
  Zap,
  FileCode,
  Folder,
  FolderGit2,
  MoreHorizontal,
  Pencil,
  Download,
  Trash2,
  MessageSquareText,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Operation, ObjectType } from "@repo/schemas";
import { useDelete, useDataProvider } from "@refinedev/core";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../../constants";
import { usePlatform } from "../../../platform";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/dropdown-menu";
import { exportOperation } from "../exportOperation";

const OBJECT_TYPE_ICONS: Record<ObjectType, React.ElementType> = {
  file: FileCode,
  folder: Folder,
  "github-project": FolderGit2,
  prompt: MessageSquareText,
};

const getComplexity = (op: Operation) => {
  const config = op.config;
  if (!config) return 0;
  const inputs = Array.isArray(config.inputs) ? config.inputs.length : 0;
  const outputs = Array.isArray(config.outputs) ? config.outputs.length : 0;

  return inputs + outputs;
};

const handlePreventDefault = (e: React.MouseEvent) => e.preventDefault();

interface OperationCardProps {
  operation: Operation;
}

export const OperationCard = ({ operation }: OperationCardProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mutate: deleteOpMutate } = useDelete();
  const getDataProvider = useDataProvider();
  const { downloadBlob } = usePlatform();

  const handleEdit = () =>
    navigate({
      to: "/pipelines/operations/$operationId/edit",
      params: { operationId: operation.id },
    });
  const handleDelete = () =>
    deleteOpMutate({ resource: ResourceName.operations, id: operation.id });
  const handleExport = () => {
    const { getOne } = getDataProvider();
    if (!getOne) return;

    void exportOperation(operation, { getOne, downloadBlob });
  };
  const complexity = getComplexity(operation);
  const objectTypes = Array.isArray(operation.acceptedObjectTypes)
    ? operation.acceptedObjectTypes
    : (["file", "folder", "github-project", "prompt"] as ObjectType[]);

  return (
    <Link
      className={cn(
        surfaceCardVariants({ interactive: true }),
        "group relative flex min-w-0 flex-col overflow-hidden p-4",
      )}
      params={{ operationId: operation.id }}
      to="/pipelines/operations/$operationId"
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Zap className="h-4 w-4 text-primary" />
          </div>
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold leading-tight text-foreground">
            {operation.name}
          </h3>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg opacity-0 transition-opacity hover:bg-accent group-hover:opacity-100"
            onClick={handlePreventDefault}
          >
            <MoreHorizontal className="h-4 w-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={handlePreventDefault}>
            <DropdownMenuItem title={t("common.edit")} onClick={handleEdit}>
              <Pencil className="mr-2 h-3.5 w-3.5" />
              {t("common.edit")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExport}>
              <Download className="mr-2 h-3.5 w-3.5" />
              {t("common.export")}
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive" onClick={handleDelete}>
              <Trash2 className="mr-2 h-3.5 w-3.5" />
              {t("common.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {operation.description && (
        <p className="mt-2.5 line-clamp-2 break-words text-xs leading-relaxed text-muted-foreground">
          {operation.description}
        </p>
      )}

      <div className="mt-auto flex min-w-0 items-center justify-between gap-2 pt-4">
        <div
          className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-hidden"
          title={objectTypes.join(", ")}
        >
          {objectTypes.slice(0, 2).map((type) => {
            const Icon = OBJECT_TYPE_ICONS[type];
            if (!Icon) return null;

            return (
              <span
                key={type}
                className="inline-flex min-w-0 max-w-[116px] shrink-0 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
              >
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{type}</span>
              </span>
            );
          })}
          {objectTypes.length > 2 && (
            <span className="shrink-0 whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
              +{objectTypes.length - 2}
            </span>
          )}
        </div>
        {complexity > 0 && (
          <div className="flex shrink-0 items-center gap-0.5" title={`${complexity} ports`}>
            {Array.from({ length: Math.min(complexity, 5) }).map((_, i) => (
              <div key={i} className="h-1.5 w-1.5 rounded-full bg-primary/60" />
            ))}
            {complexity > 5 && (
              <span className="ml-0.5 text-[10px] tabular-nums text-muted-foreground">
                +{complexity - 5}
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
};
