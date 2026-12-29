import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { OrdineMark } from "@repo/ui/ordine-mark";
import { useDesktopSession } from "../integrations/sidecar/DesktopSessionContext";
import { ServerConfiguration } from "./ServerConfiguration";

export const ServerGateContent = ({ children }: { children: ReactNode }) => {
  const { t } = useTranslation();

  const { status, credentials } = useDesktopSession();
  if (status.phase === "failed" || status.phase === "idle" || status.phase === "stopped")
    return <ServerConfiguration />;
  if (status.phase !== "ready" || !credentials) {
    const isStopping = status.phase === "stopping";
    const isPullingImage = !isStopping && status.detail === "pulling_image";
    const isStartingDocker = !isStopping && status.detail === "starting_docker_db";

    const heading = isStopping
      ? t("executionUi.stoppingTasks")
      : isPullingImage
        ? t("executionUi.pullingDockerImage")
        : isStartingDocker
          ? t("executionUi.startingDockerDatabase")
          : t("executionUi.startingExecutionService");

    const description = isStopping
      ? t("executionUi.allowUpTo35SecondsForThis")
      : isPullingImage
        ? t("executionUi.pullingDockerImageDesc")
        : isStartingDocker
          ? t("executionUi.startingDockerDatabaseDesc")
          : t("executionUi.checkingInstanceIdentityAndTheDedicatedDatabase");

    return (
      <main
        className="desktop-stage-bg relative flex min-h-screen items-center justify-center overflow-hidden px-6 pt-[var(--window-inset,0px)] text-white"
        role="status"
      >
        <div
          aria-hidden="true"
          className="desktop-stage-grid pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="desktop-stage-orb animate-stage-orb pointer-events-none absolute left-1/2 top-1/2 size-[460px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        />
        <div className="animate-stage-enter relative z-10 flex max-w-sm flex-col items-center text-center">
          <div className="relative flex size-16 items-center justify-center">
            <div
              aria-hidden="true"
              className="desktop-stage-ring animate-stage-orbit absolute inset-0 rounded-2xl"
            >
              <div className="desktop-stage-ring-arc absolute inset-0 rounded-2xl" />
            </div>
            <div className="relative flex size-14 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.08] backdrop-blur-md">
              <OrdineMark className="size-7 text-white" />
            </div>
          </div>
          <h1 className="mt-6 text-[20px] font-semibold tracking-[-0.025em] text-balance text-white">
            {heading}
          </h1>
          <p className="mt-2 text-[13.5px] leading-relaxed text-pretty text-white/65">
            {description}
          </p>
          <div
            aria-hidden="true"
            className="mt-6 h-1 w-40 overflow-hidden rounded-full bg-white/15"
          >
            <div className="animate-indeterminate-bar h-full w-2/5 rounded-full bg-gradient-to-r from-transparent via-white/90 to-transparent" />
          </div>
        </div>
      </main>
    );
  }

  return <>{children}</>;
};
