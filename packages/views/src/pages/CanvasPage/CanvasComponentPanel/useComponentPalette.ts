import { useWorkspaceFilters } from "../../../hooks/useWorkspace";
import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useList } from "@refinedev/core";
import type { Operation, Skill } from "@repo/schemas";
import { Boxes, Sparkles, Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { ResourceName } from "../../../constants";
import { useCanvasPageStore, type CanvasComponentCategory } from "../_store";
import {
  CANVAS_COMPONENT_DRAG_MIME,
  encodeCanvasComponentDragPayload,
  type CanvasComponentDragPayload,
} from "../utils/canvasComponentDragPayload";
import { getNodeMeta, getNodeTypeLabel, getNodeTypeShortLabel } from "../utils/nodeTypeMeta";
import { buildStarterOperation, STARTER_OPERATION_TEMPLATES } from "../utils/starterOperations";
import {
  type CanvasComponentPanelProps,
  type PaletteObjectType,
  type PaletteEntry,
  INPUT_NODE_TYPES,
  OUTPUT_NODE_TYPES,
  OBJECT_ICONS,
  OBJECT_ICON_STYLES,
  normalizeSearch,
  includesSearch,
  isEditableElement,
  createDragImage,
} from "./paletteEntries";

const POINTER_DRAG_THRESHOLD_PX = 5;

export interface ActivePointerDrag {
  entry: PaletteEntry;
  overCanvas: boolean;
  x: number;
  y: number;
}

const isPointInsideCanvasViewport = (x: number, y: number): boolean => {
  const viewport = document.querySelector<HTMLElement>('[data-testid="canvas-flow-viewport"]');
  if (!viewport) return false;
  const rect = viewport.getBoundingClientRect();

  const insideViewport = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  if (!insideViewport) return false;

  const panel = document.querySelector<HTMLElement>('[data-testid="canvas-component-panel-root"]');
  if (panel) {
    const panelRect = panel.getBoundingClientRect();
    const insidePanel =
      panelRect.width > 0 &&
      panelRect.height > 0 &&
      x >= panelRect.left &&
      x <= panelRect.right &&
      y >= panelRect.top &&
      y <= panelRect.bottom;
    if (insidePanel) return false;
  }

  return true;
};

export const useComponentPalette = (props: CanvasComponentPanelProps) => {
  const { getCreateNodeScreenPosition } = props;

  const { t } = useTranslation();

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const suppressNextClickRef = useRef(false);
  const pointerCleanupRef = useRef<(() => void) | null>(null);

  const [draggingComponentId, setDraggingComponentId] = useState<string | null>(null);
  const [pointerDrag, setPointerDrag] = useState<ActivePointerDrag | null>(null);

  const store = useCanvasPageStore();

  const isSidebarOpen = useStore(store, (state) => state.isSidebarOpen);

  const agentPanelIsOpen = useStore(store, (state) => state.agentPanel.isOpen);

  const isAgentStructureLocked = useStore(store, (state) => state.isAgentStructureLocked);

  const handleToggleSidebar = useStore(store, (state) => state.handleToggleSidebar);

  const handleSidebarPanelChange = useStore(store, (state) => state.handleSidebarPanelChange);

  const componentSearchQuery = useStore(store, (state) => state.componentSearchQuery);

  const collapsedComponentCategories = useStore(
    store,
    (state) => state.collapsedComponentCategories,
  );

  const handleComponentSearchChange = useStore(store, (state) => state.handleComponentSearchChange);

  const setComponentSearchQuery = useStore(store, (state) => state.setComponentSearchQuery);

  const toggleComponentCategory = useStore(store, (state) => state.toggleComponentCategory);

  const handleCreateObjectNode = useStore(store, (state) => state.handleCreateObjectNode);

  const handleCreateOperationNode = useStore(store, (state) => state.handleCreateOperationNode);

  const handleCreateSkillOperationNode = useStore(
    store,
    (state) => state.handleCreateSkillOperationNode,
  );

  const { result: operationsResult } = useList<Operation>({
    filters: useWorkspaceFilters(),
    resource: ResourceName.operations,
  });

  const { result: skillsResult } = useList<Skill>({
    resource: ResourceName.skills,
  });

  const operations = operationsResult.data;

  const skills = skillsResult.data;

  const search = normalizeSearch(componentSearchQuery);

  const componentSearchLabel = t("canvas.componentPanel.searchLabel", {
    defaultValue: "Search components",
  });

  const componentSearchPlaceholder = t("canvas.componentPanel.searchPlaceholder", {
    defaultValue: "Search components...",
  });

  const inputCategoryLabel = t("canvas.componentPanel.categories.input", {
    defaultValue: "Input Objects",
  });

  const operationsCategoryLabel = t("canvas.componentPanel.categories.operations", {
    defaultValue: "Operations",
  });

  const skillsCategoryLabel = t("canvas.componentPanel.categories.skills", {
    defaultValue: "Skills",
  });

  const outputCategoryLabel = t("canvas.componentPanel.categories.output", {
    defaultValue: "Output",
  });

  const operationShortLabel = t("canvas.nodeTypes.operation.shortLabel");

  const skillFallbackLabel = t("canvas.componentPanel.skillFallbackLabel", {
    defaultValue: "Skill",
  });

  const newCustomOperationLabel = t("canvas.componentPanel.newCustomOperation", {
    defaultValue: "New Custom Operation",
  });

  const compoundCategoryLabel = t("canvas.componentPanel.categories.compound", {
    defaultValue: "Compound",
  });

  const compoundEntry: PaletteEntry = {
    icon: Boxes,
    iconBg: "bg-indigo-500/12",
    iconColor: "text-indigo-600 dark:text-indigo-400",
    id: "object-compound",
    label: getNodeTypeLabel(t, "compound"),
    payload: { kind: "object", type: "compound" },
    shortLabel: getNodeTypeShortLabel(t, "compound"),
  };

  const panelOpen = isSidebarOpen;

  const panelToggleLabel = panelOpen
    ? t("canvas.operationsPanel.collapse")
    : t("canvas.operationsPanel.expand");

  useEffect(
    () => () => {
      pointerCleanupRef.current?.();
      pointerCleanupRef.current = null;
    },
    [],
  );

  useEffect(() => {
    const handleSearchShortcut = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.defaultPrevented
      ) {
        return;
      }

      const activeElement = document.activeElement;
      if (activeElement === searchInputRef.current || isEditableElement(activeElement)) {
        return;
      }

      event.preventDefault();
      searchInputRef.current?.focus();
    };

    globalThis.addEventListener("keydown", handleSearchShortcut);

    return () => {
      globalThis.removeEventListener("keydown", handleSearchShortcut);
    };
  }, []);

  const placeNodeAtScreenPosition = (
    payload: CanvasComponentDragPayload,
    position: { x: number; y: number },
  ) => {
    if (isAgentStructureLocked) return;

    if (payload.kind === "object") {
      handleCreateObjectNode(payload.type, position);
    } else if (payload.kind === "operation") {
      handleCreateOperationNode(payload.operation, position);
    } else {
      void handleCreateSkillOperationNode(payload.skill, position);
    }
  };

  const handleCategoryHeaderClick = (category: CanvasComponentCategory) => () => {
    toggleComponentCategory(category);
  };

  const handleEntryClick = (payload: CanvasComponentDragPayload) => () => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;

      return;
    }

    placeNodeAtScreenPosition(payload, getCreateNodeScreenPosition());
  };

  const handleEntryPointerDown =
    (entry: PaletteEntry) => (event: ReactPointerEvent<HTMLButtonElement>) => {
      if (event.button !== 0 || isAgentStructureLocked) return;

      pointerCleanupRef.current?.();
      const startX = event.clientX;
      const startY = event.clientY;
      const dragState = { started: false };

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        if (!dragState.started && Math.hypot(dx, dy) < POINTER_DRAG_THRESHOLD_PX) {
          return;
        }

        if (!dragState.started) {
          dragState.started = true;
          document.body.style.userSelect = "none";
          document.body.style.cursor = "grabbing";
          setDraggingComponentId(entry.id);
        }

        setPointerDrag({
          entry,
          overCanvas: isPointInsideCanvasViewport(moveEvent.clientX, moveEvent.clientY),
          x: moveEvent.clientX,
          y: moveEvent.clientY,
        });
      };

      const finish = (upEvent?: PointerEvent) => {
        globalThis.removeEventListener("pointermove", handlePointerMove);
        globalThis.removeEventListener("pointerup", handlePointerUp);
        globalThis.removeEventListener("pointercancel", handlePointerCancel);
        pointerCleanupRef.current = null;

        if (!dragState.started) return;

        document.body.style.removeProperty("user-select");
        document.body.style.removeProperty("cursor");
        setDraggingComponentId(null);
        setPointerDrag(null);
        suppressNextClickRef.current = true;
        globalThis.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 0);

        if (upEvent && isPointInsideCanvasViewport(upEvent.clientX, upEvent.clientY)) {
          placeNodeAtScreenPosition(entry.payload, { x: upEvent.clientX, y: upEvent.clientY });
        }
      };

      const handlePointerUp = (upEvent: PointerEvent) => finish(upEvent);
      const handlePointerCancel = () => finish();

      pointerCleanupRef.current = () => finish();
      globalThis.addEventListener("pointermove", handlePointerMove);
      globalThis.addEventListener("pointerup", handlePointerUp);
      globalThis.addEventListener("pointercancel", handlePointerCancel);
    };

  const handleComponentDragStart =
    ({
      dragId,
      iconBg,
      label,
      payload,
      shortLabel,
    }: {
      dragId: string;
      iconBg: string;
      label: string;
      payload: CanvasComponentDragPayload;
      shortLabel: string;
    }) =>
    (event: DragEvent<HTMLButtonElement>) => {
      event.dataTransfer.effectAllowed = "copy";
      event.dataTransfer.setData(
        CANVAS_COMPONENT_DRAG_MIME,
        encodeCanvasComponentDragPayload(payload),
      );
      event.dataTransfer.setData("text/plain", label);

      const dragImage = createDragImage({ iconBg, label, shortLabel });
      event.dataTransfer.setDragImage(dragImage, 24, 24);
      setTimeout(() => dragImage.remove(), 0);
      setDraggingComponentId(dragId);
    };

  const handleComponentDragEnd = () => {
    setDraggingComponentId(null);
  };

  const handleSearchClear = () => {
    setComponentSearchQuery("");
    searchInputRef.current?.focus();
  };

  const handlePanelToggle = () => {
    if (panelOpen) {
      handleToggleSidebar();

      return;
    }
    handleSidebarPanelChange("components");
    if (!isSidebarOpen) {
      handleToggleSidebar();
    }
  };

  const createObjectEntry = (type: PaletteObjectType): PaletteEntry => {
    const label = getNodeTypeLabel(t, type);
    const iconStyle = OBJECT_ICON_STYLES[type];

    return {
      icon: OBJECT_ICONS[type],
      iconBg: iconStyle.bg,
      iconColor: iconStyle.color,
      id: `object-${type}`,
      label,
      payload: { kind: "object", type },
      shortLabel: getNodeTypeShortLabel(t, type),
    };
  };

  const objectItems: PaletteEntry[] = INPUT_NODE_TYPES.filter((type) => {
    const meta = getNodeMeta(type);
    const label = getNodeTypeLabel(t, type);
    const shortLabel = getNodeTypeShortLabel(t, type);

    return search === "" || includesSearch([label, shortLabel, meta?.label, type], search);
  }).map(createObjectEntry);

  const outputItems: PaletteEntry[] = OUTPUT_NODE_TYPES.filter((type) => {
    const meta = getNodeMeta(type);
    const label = getNodeTypeLabel(t, type);
    const shortLabel = getNodeTypeShortLabel(t, type);

    return search === "" || includesSearch([label, shortLabel, meta?.label, type], search);
  }).map(createObjectEntry);

  const effectiveOperations =
    operations.length > 0
      ? operations
      : STARTER_OPERATION_TEMPLATES.map((template) => buildStarterOperation(template, t));

  const operationItems: PaletteEntry[] = effectiveOperations
    .filter((operation) =>
      search === ""
        ? true
        : includesSearch([operation.name, operation.description, "operation"], search),
    )
    .map((operation) => ({
      icon: Workflow,
      iconBg: "bg-violet-500/12",
      iconColor: "text-violet-600 dark:text-violet-400",
      id: `operation-${operation.id}`,
      label: operation.name,
      payload: { kind: "operation", operation },
      shortLabel: operationShortLabel,
    }));

  const skillItems: PaletteEntry[] = skills
    .filter((skill) =>
      search === ""
        ? true
        : includesSearch([skill.name, skill.label, skill.description, ...skill.tags], search),
    )
    .map((skill) => ({
      icon: Sparkles,
      iconBg: "bg-emerald-500/12",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      id: `skill-${skill.id}`,
      label: skill.label,
      payload: { kind: "skill", skill },
      shortLabel: skill.tags[0] ?? skillFallbackLabel,
    }));

  const compoundItems: PaletteEntry[] =
    search === "" ||
    includesSearch([compoundEntry.label, compoundEntry.shortLabel, "compound"], search)
      ? [compoundEntry]
      : [];

  const groups: ReadonlyArray<{
    category: CanvasComponentCategory;
    entries: PaletteEntry[];
    label: string;
  }> = [
    { category: "input", entries: objectItems, label: inputCategoryLabel },
    { category: "operations", entries: operationItems, label: operationsCategoryLabel },
    { category: "skills", entries: skillItems, label: skillsCategoryLabel },
    { category: "output", entries: outputItems, label: outputCategoryLabel },
  ];

  return {
    t,
    searchInputRef,
    draggingComponentId,
    pointerDrag,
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
    handleEntryPointerDown,
    handleComponentDragStart,
    handleComponentDragEnd,
    handleSearchClear,
    handlePanelToggle,
    compoundItems,
    groups,
  };
};
