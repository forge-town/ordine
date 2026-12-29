import type { Operation } from "@repo/schemas";

export interface OperationFormSaveHandle {
  save: () => Promise<boolean>;
  hasChanges: boolean;
  isSaving: boolean;
}

export interface CanvasOperationPropertiesFormProps {
  operationId: string;
  onOperationUpdated?: (operation: Operation) => void;
  saveHandleRef?: React.MutableRefObject<OperationFormSaveHandle | null>;
}
