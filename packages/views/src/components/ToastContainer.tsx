import { type FC, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { ToastProvider, ToastViewport, createToastManager } from "@repo/ui/toast";
import { useToastStore } from "../store/toastStore";
import { ToastList } from "./ToastList";

export const ToastContainer: FC = () => {
  const store = useToastStore();
  const toasts = useStore(store, (s) => s.toasts);
  const removeToast = useStore(store, (s) => s.removeToast);
  const [toastManager] = useState(() => createToastManager());
  const activeIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const nextIds = new Set(toasts.map((toast) => toast.id));

    for (const toast of toasts) {
      if (activeIdsRef.current.has(toast.id)) continue;
      activeIdsRef.current.add(toast.id);
      toastManager.add({
        id: toast.id,
        type: toast.type,
        title: toast.title,
        description: toast.description,
        timeout: toast.duration,
        onClose: () => {
          activeIdsRef.current.delete(toast.id);
          removeToast(toast.id);
        },
      });
    }

    for (const activeId of activeIdsRef.current) {
      if (nextIds.has(activeId)) continue;
      activeIdsRef.current.delete(activeId);
      toastManager.close(activeId);
    }
  }, [removeToast, toastManager, toasts]);

  return (
    <ToastProvider toastManager={toastManager}>
      <ToastViewport>
        <ToastList />
      </ToastViewport>
    </ToastProvider>
  );
};
