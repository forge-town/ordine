import { Button } from "@repo/ui/button";
import { Fragment } from "react";
import { Link } from "@tanstack/react-router";
import { Boxes, Plus, Search, X } from "lucide-react";
import { Input } from "@repo/ui/input";
import { cn } from "@repo/ui/lib/utils";
import { type CanvasComponentCategory } from "../_store";
import { type CanvasComponentPanelProps, type PaletteEntry } from "./paletteEntries";
import { useComponentPalette } from "./useComponentPalette";

export const CanvasComponentPanel = (props: CanvasComponentPanelProps) => {
  const componentPalette = useComponentPalette(props);
  const {
    t,
    searchInputRef,
    draggingComponentId,
    searchVisible,
    agentPanelIsOpen,
    componentSearchQuery,
    collapsedComponentCategories,
    handleComponentSearchChange,
    componentSearchLabel,
    componentSearchPlaceholder,
    newCustomOperationLabel,
    compoundCategoryLabel,
    panelOpen,
    panelToggleLabel,
    handleCategoryHeaderClick,
    handleEntryClick,
    handleComponentDragStart,
    handleComponentDragEnd,
    handleSearchClose,
    handlePanelToggle,
    compoundItems,
    groups,
  } = componentPalette;

  const renderCategoryHeader = (category: CanvasComponentCategory, label: string) => {
    const collapsed = collapsedComponentCategories[category];

    return (
      <Button
        unstyled
        aria-expanded={!collapsed}
        aria-label={t("canvas.componentPanel.categoryAriaLabel", {
          label,
          defaultValue: "{{label}} category",
        })}
        className="px-1 pb-1 text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground"
        type="button"
        onClick={handleCategoryHeaderClick(category)}
      >
        {label}
      </Button>
    );
  };

  const renderEntry = (entry: PaletteEntry) => (
    <Button
      key={entry.id}
      draggable
      unstyled
      className={cn(
        "flex w-full cursor-grab items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs ring-1 ring-transparent transition-colors hover:bg-accent/60 hover:ring-border",
        draggingComponentId === entry.id && "scale-[0.98] opacity-60",
      )}
      data-testid={
        entry.payload.kind === "operation"
          ? `canvas-operation-${entry.payload.operation.id}`
          : entry.payload.kind === "skill"
            ? `canvas-skill-${entry.payload.skill.id}`
            : `canvas-component-${entry.id}`
      }
      type="button"
      onClick={handleEntryClick(entry.payload)}
      onDragEnd={handleComponentDragEnd}
      onDragStart={handleComponentDragStart({
        dragId: entry.id,
        iconBg: entry.iconBg,
        label: entry.label,
        payload: entry.payload,
        shortLabel: entry.shortLabel,
      })}
    >
      <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-surface-2">
        <entry.icon className="size-3 text-foreground/70" />
      </span>
      <span className="min-w-0 flex-1 truncate">{entry.label}</span>
      <Plus className="size-3 text-muted-foreground/50" />
    </Button>
  );

  return (
    <div
      className={cn(
        "pointer-events-auto absolute left-3 top-16 z-10",
        agentPanelIsOpen && "max-[1180px]:hidden",
      )}
      data-testid="canvas-component-panel-root"
    >
      <Button
        unstyled
        aria-label={panelToggleLabel}
        aria-pressed={panelOpen}
        className={cn(
          "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs shadow-pill ring-1 transition-colors",
          panelOpen
            ? "bg-foreground text-background ring-foreground"
            : "bg-surface ring-border hover:ring-border-strong",
        )}
        data-testid="canvas-component-panel-toggle"
        type="button"
        onClick={handlePanelToggle}
      >
        <Boxes className="size-3.5" />
        {t("nav.items.components")}
      </Button>

      {panelOpen ? (
        <div
          className="mt-2 max-h-[60vh] w-[230px] overflow-y-auto rounded-2xl bg-surface p-2.5 shadow-float ring-1 ring-border"
          data-testid="canvas-component-panel"
        >
          <div className="mb-1.5 px-1 text-[10px] leading-snug text-muted-foreground">
            {t("canvas.componentPanel.hint", {
              defaultValue: "Click to place in the canvas center, or drag it in.",
            })}
          </div>

          {searchVisible && (
            <div className="mb-2 flex h-8 items-center gap-1.5 rounded-lg bg-surface-2 px-2 ring-1 ring-border">
              <Search className="size-3 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                aria-label={componentSearchLabel}
                className="h-7 min-w-0 border-none bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
                name="canvasComponentSearch"
                placeholder={componentSearchPlaceholder}
                value={componentSearchQuery}
                onChange={handleComponentSearchChange}
              />
              <Button
                unstyled
                aria-label={t("common.clearSearch")}
                className="flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-accent/60"
                type="button"
                onClick={handleSearchClose}
              >
                <X className="size-3" />
              </Button>
            </div>
          )}

          <div className="pr-0.5">
            {groups.map((group) => (
              <Fragment key={group.category}>
                <div className="mb-2 last:mb-0">
                  {renderCategoryHeader(group.category, group.label)}
                  {!collapsedComponentCategories[group.category] && (
                    <div className="space-y-0.5">
                      {group.entries.length === 0 ? (
                        <div className="px-2 py-1 text-[11px] text-muted-foreground">
                          {t("canvas.componentPanel.emptyGroup", {
                            defaultValue: "No components",
                          })}
                        </div>
                      ) : (
                        group.entries.map(renderEntry)
                      )}
                    </div>
                  )}
                </div>
                {group.category === "operations" && (
                  <div className="mb-2 last:mb-0">
                    <div
                      className="px-1 pb-1 text-[9.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground"
                      data-testid="canvas-component-category-compound"
                    >
                      {compoundCategoryLabel}
                    </div>
                    <div className="space-y-0.5">
                      {compoundItems.length === 0 ? (
                        <div className="px-2 py-1 text-[11px] text-muted-foreground">
                          {t("canvas.componentPanel.emptyGroup", {
                            defaultValue: "No components",
                          })}
                        </div>
                      ) : (
                        compoundItems.map(renderEntry)
                      )}
                    </div>
                  </div>
                )}
              </Fragment>
            ))}
          </div>

          <Link
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground/80 ring-1 ring-transparent transition-colors hover:bg-accent/60 hover:ring-border"
            to="/pipelines/operations/new"
          >
            <Plus className="size-3" />
            {newCustomOperationLabel}
          </Link>
        </div>
      ) : null}
    </div>
  );
};
