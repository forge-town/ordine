import { useParams } from "@tanstack/react-router";
import Markdown from "react-markdown";
import { FileOutput, LayoutTemplate } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useShallow } from "zustand/shallow";
import { useDataProvider, useOne } from "@refinedev/core";
import type { Operation, OperationOutputItemTemplate } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../../constants";
import { SectionHeader } from "../SectionHeader";
import { useOperationDetailPageStore } from "../_store";
import { TemplateContentView } from "./TemplateContentView";

export const ItemDetailPanel = () => {
  const { t } = useTranslation();
  const { operationId } = useParams({ strict: false }) as { operationId: string };
  const getDataProvider = useDataProvider();
  const { result: operation } = useOne<Operation>({
    resource: ResourceName.operations,
    id: operationId,
  });

  const store = useOperationDetailPageStore();
  const {
    selectedItemIndex,
    activeTab,
    selectedTemplateIndex,
    templates,
    handleOutputItemRowClick,
    handleDefinitionTabButtonClick,
    handleTemplatesTabButtonClick,
    handleTemplateItemClick,
  } = useStore(
    store,
    useShallow((s) => ({
      selectedItemIndex: s.selectedItemIndex,
      activeTab: s.activeTab,
      selectedTemplateIndex: s.selectedTemplateIndex,
      templates: s.templates,
      handleOutputItemRowClick: s.handleOutputItemRowClick,
      handleDefinitionTabButtonClick: s.handleDefinitionTabButtonClick,
      handleTemplatesTabButtonClick: s.handleTemplatesTabButtonClick,
      handleTemplateItemClick: s.handleTemplateItemClick,
    })),
  );

  const outputs = Array.isArray(operation?.config.outputs) ? operation.config.outputs : [];
  const selectedItem = outputs[selectedItemIndex] ?? outputs[0];

  if (!selectedItem) {
    return (
      <div className={cn(surfaceCardVariants(), "p-5")}>
        <SectionHeader icon={FileOutput} label={t("operations.outputItems")} />
        <p className="text-xs text-muted-foreground">{t("operations.noOutputItems")}</p>
      </div>
    );
  }

  const templateIds = selectedItem.templateIds ?? [];
  const handleTemplatesTabClick = () => {
    const dataProvider = getDataProvider();
    handleTemplatesTabButtonClick(templateIds, {
      fetchTemplate: async (templateId) => {
        const result = await dataProvider.getOne!<OperationOutputItemTemplate>({
          resource: ResourceName.operationOutputItemTemplates,
          id: templateId,
        });

        return result.data ?? null;
      },
    });
  };

  return (
    <div className={cn(surfaceCardVariants(), "min-w-0 space-y-4 p-5")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionHeader
          icon={FileOutput}
          label={`${t("operations.outputItems")} (${outputs.length})`}
        />
        <div className="mb-3 flex gap-1 rounded-lg bg-muted p-0.5">
          <Button
            className={cn(
              "h-7 rounded-md px-2.5 text-xs font-medium",
              activeTab === "definition"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
            variant="ghost"
            onClick={handleDefinitionTabButtonClick}
          >
            {t("operations.definition")}
          </Button>
          <Button
            className={cn(
              "h-7 rounded-md px-2.5 text-xs font-medium",
              activeTab === "templates"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
            variant="ghost"
            onClick={handleTemplatesTabClick}
          >
            <span className="flex items-center justify-center gap-1.5">
              <LayoutTemplate className="h-3.5 w-3.5" />
              Templates ({templateIds.length})
            </span>
          </Button>
        </div>
      </div>

      {outputs.length > 1 ? (
        <div className="flex flex-wrap gap-1.5">
          {outputs.map((item, index) => (
            <Button
              key={item.name}
              className={cn(
                "h-7 gap-1.5 rounded-md border px-2.5 font-mono text-xs",
                index === selectedItemIndex
                  ? "border-primary/40 bg-primary/10 font-semibold text-primary hover:bg-primary/15 hover:text-primary"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
              size="xs"
              type="button"
              variant="ghost"
              onClick={handleOutputItemRowClick.bind(null, index)}
            >
              <span>{item.name}</span>
              <span className="text-[10px] opacity-70">{item.contentType}</span>
            </Button>
          ))}
        </div>
      ) : null}

      {/* Tab content */}
      {activeTab === "definition" ? (
        <div className="rounded-lg border border-border/70 bg-surface-2/40 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-foreground">
              {selectedItem.name}
            </span>
            <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
              {selectedItem.contentType}
            </span>
            {selectedItem.delivery ? (
              <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                {selectedItem.delivery}
              </span>
            ) : null}
          </div>
          {selectedItem.description ? (
            <div className="prose prose-sm dark:prose-invert max-w-none text-muted-foreground">
              <Markdown>{selectedItem.description}</Markdown>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          {templateIds.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-12 text-center">
              <LayoutTemplate className="h-8 w-8 text-muted-foreground/30" />
              <p className="text-xs text-muted-foreground">{t("operations.noTemplates")}</p>
            </div>
          ) : (
            <>
              {/* Template sub-tabs */}
              <div className="flex gap-1 border-b border-border pb-2">
                {templateIds.map((templateId, idx) => {
                  const tpl = templates[templateId];

                  return (
                    <Button
                      key={templateId}
                      className={cn(
                        "rounded-t-md px-3 py-1.5 text-xs font-medium",
                        idx === selectedTemplateIndex
                          ? "border-b-2 border-primary text-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      variant="ghost"
                      onClick={handleTemplateItemClick.bind(null, idx)}
                    >
                      {tpl?.name ?? templateId}
                    </Button>
                  );
                })}
              </div>

              {/* Selected template content */}
              {(() => {
                const activeTemplateId = templateIds[selectedTemplateIndex];
                if (!activeTemplateId) {
                  return (
                    <div className="flex items-center justify-center py-8">
                      <span className="text-xs text-muted-foreground">{t("common.loading")}</span>
                    </div>
                  );
                }

                return <TemplateContentView templateId={activeTemplateId} />;
              })()}
            </>
          )}
        </div>
      )}
    </div>
  );
};
