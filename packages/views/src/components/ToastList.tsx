import { type FC } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import {
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastRoot,
  ToastTitle,
  useToastManager,
} from "@repo/ui/toast";

export const ToastList: FC = () => {
  const { toasts } = useToastManager();

  return (
    <>
      {toasts.map((toast) => (
        <ToastRoot key={toast.id} toast={toast}>
          <ToastContent>
            <span className="mt-0.5 shrink-0" data-slot="toast-icon">
              {toast.type === "error" ? (
                <AlertCircle className="size-4 text-destructive" />
              ) : (
                <CheckCircle2 className="size-4 text-success" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              {toast.title ? <ToastTitle /> : null}
              {toast.description ? <ToastDescription /> : null}
            </div>
            <ToastClose />
          </ToastContent>
        </ToastRoot>
      ))}
    </>
  );
};
