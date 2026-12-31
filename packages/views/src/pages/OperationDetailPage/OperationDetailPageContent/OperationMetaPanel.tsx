import { useParams } from "@tanstack/react-router";
import {
  FileCode,
  Folder,
  FolderGit2,
  FileInput,
  Info,
  Tag,
  MessageSquareText,
  HelpCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOne } from "@refinedev/core";
import type { Operation, ObjectType } from "@repo/schemas";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../../constants";
import { SectionHeader } from "../SectionHeader";
import { InputPortRow } from "../InputPortRow";

const OBJECT_TYPE_ICONS: Record<ObjectType, React.ElementType> = {
  file: FileCode,
  folder: Folder,
  "github-project": FolderGit2,
  prompt: MessageSquareText,
};

export const OperationMetaPanel = () => {
  const { t } = useTranslation();
  const { operationId } = useParams({ strict: false }) as { operationId: string };
  const { result: operation } = useOne<Operation>({
    resource: ResourceName.operations,
    id: operationId,
  });

  if (!operation) return null;

  const inputs = Array.isArray(operation.config.inputs) ? operation.config.inputs : [];

  return (
    <aside className="min-w-0 space-y-4">
      {/* Basic info */}
      <div className={cn(surfaceCardVariants(), "p-4")}>
        <SectionHeader icon={Info} label={t("operations.basicInfo")} />
        {operation.description ? (
          <p className="mb-3 break-words text-sm leading-relaxed text-foreground">
            {operation.description}
          </p>
        ) : null}
        <div className="space-y-1.5">
          <span className="block text-xs text-muted-foreground">
            {t("operations.applicableObjects")}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {operation.acceptedObjectTypes.map((type) => {
              const Icon = OBJECT_TYPE_ICONS[type] ?? HelpCircle;

              return (
                <span
                  key={type}
                  className="flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1 text-xs text-muted-foreground"
                >
                  <Icon className="h-3 w-3" />
                  {type}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Inputs */}
      {inputs.length > 0 ? (
        <div className={cn(surfaceCardVariants(), "p-4")}>
          <SectionHeader icon={FileInput} label={`${t("operations.inputs")} (${inputs.length})`} />
          <div>
            {inputs.map((port) => (
              <InputPortRow key={port.name} port={port} />
            ))}
          </div>
        </div>
      ) : null}

      {/* Metadata */}
      <div className={cn(surfaceCardVariants(), "p-4")}>
        <SectionHeader icon={Tag} label={t("common.metadata")} />
        <div className="space-y-0">
          <div className="flex items-start gap-3 border-b border-border/50 py-2.5">
            <span className="w-16 shrink-0 text-xs text-muted-foreground">ID</span>
            <span className="min-w-0 break-all font-mono text-[11px] text-foreground">
              {operation.id}
            </span>
          </div>
          <div className="flex items-start gap-3 border-b border-border/50 py-2.5">
            <span className="w-16 shrink-0 text-xs text-muted-foreground">
              {t("common.createdAt")}
            </span>
            <span className="text-xs text-foreground">
              {operation.meta?.createdAt?.toLocaleString() ?? "-"}
            </span>
          </div>
          <div className="flex items-start gap-3 py-2.5">
            <span className="w-16 shrink-0 text-xs text-muted-foreground">
              {t("common.updatedAt")}
            </span>
            <span className="text-xs text-foreground">
              {operation.meta?.updatedAt?.toLocaleString() ?? "-"}
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
};
