import { type ReactNode } from "react";
import { useInit } from "../../../hooks/useInit";
import { createNotificationStore, NotificationStoreContext } from "../notificationStore";

export type ToastSnapshot = {
  toasts: Array<{
    id: string;
    type: "success" | "error";
    title: string;
    description?: string;
  }>;
};

export const NotificationStoreProvider = ({ children }: { children: ReactNode }) => {
  const store = useInit(createNotificationStore);

  return (
    <NotificationStoreContext.Provider value={store}>{children}</NotificationStoreContext.Provider>
  );
};
