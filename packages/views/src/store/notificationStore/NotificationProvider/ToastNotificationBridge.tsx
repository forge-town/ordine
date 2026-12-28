import { useEffect } from "react";
import { useNotificationStore } from "../notificationStore";
import { type ToastSnapshot } from "./NotificationProvider";

export const ToastNotificationBridge = <State extends ToastSnapshot>({
  toastStore,
}: {
  toastStore: {
    subscribe: (listener: (state: State, previousState: State) => void) => () => void;
  };
}) => {
  const notifications = useNotificationStore();

  useEffect(
    () =>
      toastStore.subscribe((state, previousState) => {
        const previousIds = new Set(previousState.toasts.map((toast) => toast.id));
        for (const toast of state.toasts.filter((item) => !previousIds.has(item.id))) {
          notifications.getState().addNotification({
            id: `toast-${toast.id}`,
            kind: toast.type,
            message: toast.description ? `${toast.title}: ${toast.description}` : toast.title,
          });
        }
      }),
    [notifications, toastStore],
  );

  return null;
};
