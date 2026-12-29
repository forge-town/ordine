import { useEffect, useState, type ReactNode } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { ResultAsync } from "neverthrow";
import { DesktopSessionContext } from "../integrations/sidecar/DesktopSessionContext";
import {
  DesktopStatusSchema,
  readNativeCredentials,
  readNativeStatus,
  type DesktopStatus,
  type DesktopCredentials,
} from "../integrations/sidecar/server";

export const DesktopLifecycleProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<{
    status: DesktopStatus;
    credentials: DesktopCredentials | null;
  }>({
    status: {
      phase: "starting",
      detail: null,
      mode: null,
      instanceId: "",
      workspaceId: "local",
      port: null,
      error: null,
      databaseConfigured: false,
    },
    credentials: null,
  });
  // Native IPC observation only. React never creates, restarts, or terminates a process.
  useEffect(() => {
    const subscription: { closed: boolean; unlisten?: UnlistenFn; instanceId?: string } = {
      closed: false,
    };
    const receive = (status: DesktopStatus) => {
      if (subscription.closed) return;
      if (status.phase !== "ready") {
        subscription.instanceId = undefined;
        setSession({ status, credentials: null });

        return;
      }
      if (subscription.instanceId === status.instanceId) return;
      subscription.instanceId = status.instanceId;
      setSession((current) =>
        current.status.instanceId === status.instanceId && current.status.phase === "failed"
          ? current
          : { status, credentials: null },
      );
      const unavailable = () => {
        if (subscription.closed || subscription.instanceId !== status.instanceId) return;
        subscription.instanceId = undefined;
        setSession({ status: { ...status, phase: "failed", error: null }, credentials: null });
      };
      void readNativeCredentials().match((credentials) => {
        if (subscription.closed || subscription.instanceId !== status.instanceId) return;
        if (
          credentials.instanceId !== status.instanceId ||
          credentials.workspaceId !== status.workspaceId
        )
          return unavailable();
        setSession({ status, credentials });
      }, unavailable);
    };
    const refresh = () =>
      void readNativeStatus().match(receive, (error) => {
        if (subscription.closed) return;
        subscription.instanceId = undefined;
        setSession((current) => ({
          credentials: null,
          status: { ...current.status, phase: "failed", error: error.message },
        }));
      });
    void ResultAsync.fromPromise(
      listen("execution-state", (event) => {
        const parsed = DesktopStatusSchema.safeParse(event.payload);
        if (parsed.success) receive(parsed.data);
      }),
      () => undefined,
    ).match((unlisten) => {
      if (subscription.closed) unlisten();
      else subscription.unlisten = unlisten;
      refresh();
    }, refresh);
    const poll = setInterval(refresh, 1500);

    return () => {
      subscription.closed = true;
      subscription.unlisten?.();
      clearInterval(poll);
    };
  }, []);

  return (
    <DesktopSessionContext.Provider value={session}>{children}</DesktopSessionContext.Provider>
  );
};
