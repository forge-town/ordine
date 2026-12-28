import { useWorkspaceFilters } from "../../../hooks/useWorkspace";
import { useEffect, useRef, useState, type DragEvent } from "react";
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
import {
  type CanvasComponentPanelProps,
  type PaletteObjectType,
  type PaletteEntry,
  INPUT_NODE_TYPES,
  OUTPUT_NODE_TYPES,
  OBJECT_ICONS,
  normalizeSearch,
  includesSearch,
  isEditableElement,
  createDragImage,
} from "./paletteEntries";

export const useComponentPalette = (props: CanvasComponentPanelProps) => {
  const { getCreateNodeScreenPosition } = props;

  const { t } = useTranslation();

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [draggingComponentId, setDraggingComponentId] = useState<string | null>(null);

  const [searchVisible, setSearchVisible] = useState(false);

  const store = useCanvasPageStore();

  const isSidebarOpen = useStore(store, (state) => state.isSidebarOpen);

  const sidebarPanel = useStore(store, (state) => state.sidebarPanel);

  const agentPanelIsOpen = useStore(store, (state) => state.agentPanel.isOpen);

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
    iconBg: "bg-surface-2",
    id: "object-compound",
    label: getNodeTypeLabel(t, "compound"),
    payload: { kind: "object", type: "compound" },
    shortLabel: getNodeTypeShortLabel(t, "compound"),
  };

  const panelOpen = isSidebarOpen && sidebarPanel === "components";

  const panelToggleLabel = panelOpen
    ? t("canvas.operationsPanel.collapse")
    : t("canvas.operationsPanel.expand");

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
      setSearchVisible(true);
    };

    globalThis.addEventListener("keydown", handleSearchShortcut);

    return () => {
      globalThis.removeEventListener("keydown", handleSearchShortcut);
    };
  }, []);

  useEffect(() => {
    if (searchVisible) {
      searchInputRef.current?.focus();
    }
  }, [searchVisible]);

  const handleCategoryHeaderClick = (category: CanvasComponentCategory) => () => {
    toggleComponentCategory(category);
  };

  const handleEntryClick = (payload: CanvasComponentDragPayload) => () => {
    const position = getCreateNodeScreenPosition();

    if (payload.kind === "object") {
      handleCreateObjectNode(payload.type, position);
    } else if (payload.kind === "operation") {
      handleCreateOperationNode(payload.operation, position);
    } else {
      void handleCreateSkillOperationNode(payload.skill, position);
    }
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

  const handleSearchClose = () => {
    setComponentSearchQuery("");
    setSearchVisible(false);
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
    const meta = getNodeMeta(type);
    const label = getNodeTypeLabel(t, type);

    return {
      icon: OBJECT_ICONS[type],
      iconBg: meta?.iconBg ?? "bg-surface-2",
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

  const operationItems: PaletteEntry[] = operations
    .filter((operation) =>
      search === ""
        ? true
        : includesSearch([operation.name, operation.description, "operation"], search),
    )
    .map((operation) => ({
      icon: Workflow,
      iconBg: "bg-violet-500",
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
      iconBg: "bg-amber-500",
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
  };
};
