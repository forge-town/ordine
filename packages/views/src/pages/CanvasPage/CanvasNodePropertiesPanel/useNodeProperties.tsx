import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { type Operation } from "@repo/schemas";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Textarea } from "@repo/ui/textarea";
import { selectSelectedNode, useCanvasPageStore } from "../_store";
import { useSelectableAgents } from "../utils/useSelectableAgents";
import { useSelectableLocalRuntimes } from "../utils/useSelectableLocalRuntimes";
import type { OperationFormSaveHandle } from "./canvasExecutorConfig";
import { fieldId } from "./nodePropertyLabels";

const handlePanelClick = (event: React.MouseEvent<HTMLDivElement>) => event.stopPropagation();

export const useNodeProperties = () => {
  const { t } = useTranslation();

  const store = useCanvasPageStore();

  const selectedNode = useStore(store, selectSelectedNode);

  const updateNodeData = useStore(store, (state) => state.updateNodeData);

  const handleOperationLabelChange = useStore(store, (state) => state.handleOperationLabelChange);

  const handleOperationRuntimeChange = useStore(
    store,
    (state) => state.handleOperationRuntimeChange,
  );

  const handleOperationAgentChange = useStore(store, (state) => state.handleOperationAgentChange);

  const handleOperationMaxLoopChange = useStore(
    store,
    (state) => state.handleOperationMaxLoopChange,
  );

  const handleNodeAddExcludedPath = useStore(store, (state) => state.handleNodeAddExcludedPath);

  const handleNodeRemoveExcludedPath = useStore(
    store,
    (state) => state.handleNodeRemoveExcludedPath,
  );

  const closePropertiesPanel = useStore(store, (state) => state.closePropertiesPanel);
  const saveHandleRef = useRef<OperationFormSaveHandle | null>(null);
  const [isSavingPanel, setIsSavingPanel] = useState(false);

  const handleClosePropertiesPanel = () => closePropertiesPanel();

  const handleSaveAndClose = () => {
    void (async () => {
      if (saveHandleRef.current) {
        setIsSavingPanel(true);
        const saved = await saveHandleRef.current.save();
        setIsSavingPanel(false);
        if (!saved) return;
      }
      closePropertiesPanel();
    })();
  };

  const runtimes = useSelectableLocalRuntimes();
  const agents = useSelectableAgents();

  useEffect(() => {
    if (
      selectedNode?.data.nodeType === "operation" &&
      !selectedNode.data.agentId &&
      !selectedNode.data.agentRuntime &&
      !selectedNode.data.executionOverrides?.runtimeConfigId &&
      runtimes[0]
    ) {
      handleOperationRuntimeChange(selectedNode.id, runtimes[0].id);
    }
  }, [handleOperationRuntimeChange, runtimes, selectedNode]);

  if (!selectedNode) {
    return null;
  }

  const data = selectedNode.data;

  const handleUpdateNodeData = (patch: Record<string, unknown>) => {
    updateNodeData(selectedNode.id, patch);
  };

  const handleLabelChange = (value: string) => {
    if (data.nodeType === "operation") {
      handleOperationLabelChange(selectedNode.id, value);

      return;
    }

    handleUpdateNodeData({ label: value });
  };

  const handleOperationUpdated = (operation: Operation) => {
    handleOperationLabelChange(selectedNode.id, operation.name);
  };

  const renderTextField = ({
    field,
    label,
    placeholder,
    value,
    onChangeValue,
  }: {
    field: string;
    label: string;
    placeholder?: string;
    value: string;
    onChangeValue?: (value: string) => void;
  }) => {
    const id = fieldId(selectedNode.id, field);
    const handleTextFieldChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (onChangeValue) {
        onChangeValue(event.target.value);

        return;
      }

      handleUpdateNodeData({ [field]: event.target.value });
    };

    return (
      <div className="space-y-1.5">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          name={id}
          placeholder={placeholder}
          value={value}
          onChange={handleTextFieldChange}
        />
      </div>
    );
  };

  const renderTextareaField = ({
    field,
    label,
    placeholder,
    value,
  }: {
    field: string;
    label: string;
    placeholder?: string;
    value: string;
  }) => {
    const id = fieldId(selectedNode.id, field);

    return (
      <div className="space-y-1.5">
        <Label htmlFor={id}>{label}</Label>
        <Textarea
          id={id}
          name={id}
          placeholder={placeholder}
          rows={4}
          value={value}
          onChange={(event) => handleUpdateNodeData({ [field]: event.target.value })}
        />
      </div>
    );
  };

  const renderIntegerField = ({
    field,
    label,
    max,
    min,
    value,
    handleValueChange,
  }: {
    field: string;
    label: string;
    max?: number;
    min?: number;
    value: number;
    handleValueChange: (value: number) => void;
  }) => {
    const id = fieldId(selectedNode.id, field);
    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const nextValue = event.currentTarget.valueAsNumber;

      if (Number.isFinite(nextValue) && Number.isInteger(nextValue)) {
        const lowerBound = min ?? Number.NEGATIVE_INFINITY;
        const upperBound = max ?? Number.POSITIVE_INFINITY;
        handleValueChange(Math.min(Math.max(nextValue, lowerBound), upperBound));
      }
    };

    return (
      <div className="space-y-1.5">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          inputMode="numeric"
          max={max}
          min={min}
          name={id}
          step={1}
          type="number"
          value={value}
          onChange={handleInputChange}
        />
      </div>
    );
  };

  return {
    t,
    selectedNode,
    handleOperationRuntimeChange,
    handleOperationAgentChange,
    handleOperationMaxLoopChange,
    handleNodeAddExcludedPath,
    handleNodeRemoveExcludedPath,
    handleClosePropertiesPanel,
    handleSaveAndClose,
    saveHandleRef,
    isSavingPanel,
    handlePanelClick,
    runtimes,
    agents,
    data,
    handleUpdateNodeData,
    handleLabelChange,
    handleOperationUpdated,
    renderTextField,
    renderTextareaField,
    renderIntegerField,
  };
};
