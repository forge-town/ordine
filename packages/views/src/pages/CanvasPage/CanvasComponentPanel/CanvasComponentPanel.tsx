import { Button } from "@repo/ui/button";
import { Fragment } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { ChevronRight, GripVertical, Plus, Search, X } from "lucide-react";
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
    pointerDrag,
    componentSearchQuery,
    collapsedComponentCategories,
    handleComponentSearchChange,
    componentSearchLabel,
    componentSearchPlaceholder,
    newCustomOperationLabel,
    compoundCategoryLabel,
    panelOpen,
    handleCategoryHeaderClick,
    handleEntryClick,
    handleEntryPointerDown,
    handleComponentDragStart,
    handleComponentDragEnd,
    handleSearchClear,
    compoundItems,
    groups,
  } = componentPalette;

  if (!panelOpen) {
    return null;
  }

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
        className="flex w-full items-center gap-1 px-1.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground"
        type="button"
        onClick={handleCategoryHeaderClick(category)}
      >
        <ChevronRight
          className={cn(
            "size-3 shrink-0 transition-transform duration-150",
            !collapsed && "rotate-90",
          )}
        />
        <span>{label}</span>
      </Button>
    );
  };

  const renderEntry = (entry: PaletteEntry) => (
    <Button
      key={entry.id}
      unstyled
      className={cn(
        "group/entry flex w-full cursor-grab items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-foreground/90 select-none transition-colors hover:bg-surface-2 active:cursor-grabbing",
        draggingComponentId === entry.id && "bg-surface-2 opacity-55",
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
      onPointerDown={handleEntryPointerDown(entry)}
    >
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-md",
          entry.iconBg,
          entry.iconColor,
        )}
      >
        <entry.icon className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1 truncate font-medium">{entry.label}</span>
      <GripVertical className="size-3 shrink-0 text-muted-foreground/35 transition-colors group-hover/entry:text-muted-foreground/75" />
    </Button>
  );

  const DragIcon = pointerDrag?.entry.icon;

  return (
    <>
      <aside
        className="absolute inset-y-0 left-0 z-30 flex h-full w-[232px] max-w-full flex-col border-r border-border bg-surface"
        data-testid="canvas-component-panel-root"
      >
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          data-testid="canvas-component-panel"
        >
          <div className="shrink-0 border-b border-border/70 p-2.5">
            <div className="flex h-8 items-center gap-1.5 rounded-lg bg-surface-2/75 px-2.5 ring-1 ring-border/80 focus-within:bg-background focus-within:ring-border-strong">
              <Search className="size-3.5 shrink-0 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                aria-label={componentSearchLabel}
                className="h-7 min-w-0 flex-1 border-none bg-transparent px-0 text-xs shadow-none focus-visible:ring-0"
                name="canvasComponentSearch"
                placeholder={componentSearchPlaceholder}
                value={componentSearchQuery}
                onChange={handleComponentSearchChange}
              />
              {componentSearchQuery ? (
                <Button
                  unstyled
                  aria-label={t("common.clearSearch")}
                  className="flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                  type="button"
                  onClick={handleSearchClear}
                >
                  <X className="size-3" />
                </Button>
              ) : null}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2.5">
            {groups.map((group) => (
              <Fragment key={group.category}>
                <div className="mb-3 last:mb-0">
                  {renderCategoryHeader(group.category, group.label)}
                  {!collapsedComponentCategories[group.category] && (
                    <div className="mt-1 space-y-0.5">
                      {group.entries.length === 0 ? (
                        <div className="px-2 py-1 text-[11px] text-muted-foreground/70">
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
                  <div className="mb-3 last:mb-0">
                    <div
                      className="px-1.5 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground"
                      data-testid="canvas-component-category-compound"
                    >
                      {compoundCategoryLabel}
                    </div>
                    <div className="mt-1 space-y-0.5">
                      {compoundItems.length === 0 ? (
                        <div className="px-2 py-1 text-[11px] text-muted-foreground/70">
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

          <div className="shrink-0 border-t border-border/70 p-2">
            <Link
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
              to="/pipelines/operations/new"
            >
              <Plus className="size-3.5" />
              <span>{newCustomOperationLabel}</span>
            </Link>
          </div>
        </div>
      </aside>

      {pointerDrag &&
        DragIcon &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none fixed left-0 top-0 z-50 flex w-[224px] items-center gap-2.5 rounded-xl bg-surface px-3 py-2.5 ring-1 transition-opacity",
              pointerDrag.overCanvas
                ? "opacity-100 ring-foreground/35"
                : "opacity-80 ring-border-strong",
            )}
            data-testid="canvas-component-drag-preview"
            style={{
              transform: `translate3d(${pointerDrag.x - 112}px, ${pointerDrag.y - 24}px, 0)`,
            }}
          >
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-lg",
                pointerDrag.entry.iconBg,
                pointerDrag.entry.iconColor,
              )}
            >
              <DragIcon className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-foreground">
                {pointerDrag.entry.label}
              </div>
              <div className="truncate text-[10px] text-muted-foreground">
                {pointerDrag.entry.shortLabel}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};
