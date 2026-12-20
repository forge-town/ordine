import type { Operation } from "@repo/schemas";

export interface CanvasOperationPropertiesFormProps {
  operationId: string;
  onOperationUpdated?: (operation: Operation) => void;
}
