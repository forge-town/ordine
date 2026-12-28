import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { useDesktopSession } from "../integrations/sidecar/DesktopSessionContext";
import { ServerConfiguration } from "./ServerConfiguration";

export const ServerGateContent = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation();

  const { status, credentials } = useDesktopSession();
  if (status.phase === "failed" || status.phase === "idle" || status.phase === "stopped")
    return <ServerConfiguration />;
  if (status.phase !== "ready" || !credentials) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-background p-5 text-foreground"
        role="status"
      >
        <div className="space-y-3 text-center">
          <h1 className="text-xl font-semibold">
            {status.phase === "stopping"
              ? t("executionUi.stoppingTasks")
              : t("executionUi.startingExecutionService")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {status.phase === "stopping"
              ? t("executionUi.allowUpTo35SecondsForThis")
              : t("executionUi.checkingInstanceIdentityAndTheDedicatedDatabase")}
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
