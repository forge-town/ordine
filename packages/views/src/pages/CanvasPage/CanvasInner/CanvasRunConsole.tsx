import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { ExecutionRequestCard } from "../../../components/ExecutionRequest/ExecutionRequestCard";
import { useCanvasPageStore } from "../_store";

export const CanvasRunConsole = () => {
  const { t } = useTranslation();
  const store = useCanvasPageStore();
  const submission = useStore(store, (state) => state.executionSubmission);
  const handleReceipt = useStore(store, (state) => state.receiveExecutionReceipt);
  const handleJob = useStore(store, (state) => state.receiveExecutionJob);
  const handleEvents = useStore(store, (state) => state.receiveExecutionEvents);
  if (!submission.request || submission.phase === "submitting") return null;

  return (
    <details
      key={submission.request.requestId}
      open
      className="absolute bottom-3 right-3 z-20 max-h-[85%] w-96 max-w-[calc(100%-1.5rem)] overflow-auto rounded-xl border border-border bg-surface p-3 shadow-lg"
      data-testid="canvas-run-console"
    >
      <summary className="cursor-pointer text-xs font-medium">
        {t("executionUi.runRequest")}
      </summary>
      <div className="mt-2">
        <ExecutionRequestCard
          requestId={submission.request.requestId}
          onEvents={handleEvents}
          onJob={handleJob}
          onReceipt={handleReceipt}
        />
      </div>
    </details>
  );
};
