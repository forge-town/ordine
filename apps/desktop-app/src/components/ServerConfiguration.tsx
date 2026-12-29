import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { OrdineMark } from "@repo/ui/ordine-mark";
import { useDesktopSession } from "../integrations/sidecar/DesktopSessionContext";
import {
  readDockerStatus,
  startLocalDockerServer,
  type DockerStatus,
} from "../integrations/sidecar/server";
import { ExternalDatabaseForm } from "./ExternalDatabaseForm";
import { RemoteWorkspaceForm } from "./RemoteWorkspaceForm";

type WorkspaceMode = "local" | "remote";

export const ServerConfiguration = () => {
  const { t } = useTranslation();
  const { status } = useDesktopSession();
  const [mode, setMode] = useState<WorkspaceMode>("local");
  const [showCustomDb, setShowCustomDb] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dockerChecking, setDockerChecking] = useState(true);
  const [dockerStatus, setDockerStatus] = useState<DockerStatus | null>(null);

  const checkDocker = useCallback(() => {
    setDockerChecking(true);
    void readDockerStatus().match(
      (result) => {
        setDockerStatus(result);
        setDockerChecking(false);
      },
      () => {
        setDockerStatus(null);
        setDockerChecking(false);
      },
    );
  }, []);

  useEffect(() => {
    checkDocker();
  }, [checkDocker]);

  const visibleError = error ?? (status.databaseConfigured ? status.error : null);
  const dockerUnavailable =
    dockerStatus !== null && (!dockerStatus.installed || !dockerStatus.running);

  const handleSelectLocal = () => setMode("local");
  const handleSelectRemote = () => setMode("remote");
  const handleToggleCustomDb = () => setShowCustomDb((current) => !current);
  const handleRecheckDocker = () => checkDocker();

  const handleLaunchLocal = () => {
    if (pending || dockerUnavailable) return;
    setPending(true);
    setError(null);
    void startLocalDockerServer(true).match(
      () => setPending(false),
      (failure) => {
        setError(failure.message);
        setPending(false);
      },
    );
  };

  return (
    <main className="grid min-h-screen w-full grid-cols-1 bg-background text-foreground lg:grid-cols-[minmax(340px,44%)_1fr]">
      {/* Left animated atmospheric showcase */}
      <section className="desktop-stage-bg relative flex flex-col justify-between overflow-hidden px-7 pb-8 pt-[calc(var(--window-inset,0px)+2rem)] text-white sm:px-10 lg:min-h-screen lg:px-12 lg:pb-12 lg:pt-[calc(var(--window-inset,0px)+2.75rem)]">
        <div
          aria-hidden="true"
          className="desktop-stage-grid pointer-events-none absolute inset-0"
        />
        <div
          aria-hidden="true"
          className="desktop-stage-orb animate-stage-orb pointer-events-none absolute -left-20 -top-24 size-[420px] rounded-full"
        />
        <div
          aria-hidden="true"
          className="desktop-stage-orb animate-stage-orb-alt pointer-events-none absolute -bottom-32 -right-24 size-[380px] rounded-full opacity-75"
        />

        {/* Rotating luminous orbital rings */}
        <div
          aria-hidden="true"
          className="desktop-stage-ring animate-stage-orbit pointer-events-none absolute -bottom-44 -right-32 hidden size-[460px] rounded-full lg:block"
        >
          <div className="desktop-stage-ring-arc absolute inset-0 rounded-full" />
        </div>
        <div
          aria-hidden="true"
          className="desktop-stage-ring animate-stage-orbit-reverse pointer-events-none absolute -bottom-24 -right-12 hidden size-[300px] rounded-full opacity-75 lg:block"
        >
          <div className="desktop-stage-ring-arc absolute inset-0 rounded-full opacity-80" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-10 hidden opacity-[0.06] lg:block"
        >
          <OrdineMark className="size-64 text-white" />
        </div>

        {/* Clean brand icon */}
        <div className="animate-stage-enter relative z-10 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.08] shadow-soft backdrop-blur-md">
            <OrdineMark className="size-5.5 text-white" />
          </div>
          <span className="text-[17px] font-semibold tracking-[-0.025em] text-white">ordine</span>
        </div>

        {/* Concise editorial headline */}
        <div
          className="animate-stage-enter relative z-10 mt-10 max-w-sm space-y-2.5 lg:mt-0"
          style={{ animationDelay: "90ms" }}
        >
          <h1 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.03em] text-balance text-white sm:text-[32px]">
            {t("executionUi.desktopStageHeadline")}
          </h1>
          <p className="text-[14px] text-white/62">{t("executionUi.desktopStageSubline")}</p>
        </div>

        <div aria-hidden="true" className="hidden lg:block" />
      </section>

      {/* Right seamless interactive pane */}
      <section className="desktop-form-pane relative flex flex-col justify-center px-6 py-10 sm:px-12 lg:min-h-screen lg:px-16 lg:pt-[calc(var(--window-inset,0px)+2.5rem)]">
        <div
          className="animate-stage-enter mx-auto w-full max-w-[400px]"
          style={{ animationDelay: "140ms" }}
        >
          {/* Animated sliding segmented control */}
          <div
            aria-label="Workspace mode"
            className="relative mb-8 grid grid-cols-2 rounded-xl border border-border bg-surface-2/80 p-1"
            role="tablist"
          >
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-0.25rem)] rounded-lg bg-surface shadow-soft transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                mode === "remote" ? "translate-x-full" : "translate-x-0",
              )}
            />
            <Button
              unstyled
              aria-selected={mode === "local"}
              className={cn(
                "relative z-10 h-9 cursor-pointer rounded-lg text-[13px] font-medium transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                mode === "local"
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              role="tab"
              type="button"
              onClick={handleSelectLocal}
            >
              {t("executionUi.modeLocalTab")}
            </Button>
            <Button
              unstyled
              aria-selected={mode === "remote"}
              className={cn(
                "relative z-10 h-9 cursor-pointer rounded-lg text-[13px] font-medium transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                mode === "remote"
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
              role="tab"
              type="button"
              onClick={handleSelectRemote}
            >
              {t("executionUi.modeRemoteTab")}
            </Button>
          </div>

          {mode === "local" ? (
            <div key="local-panel" className="animate-panel-enter space-y-6">
              <div className="space-y-1">
                <h2 className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-foreground">
                  {t("executionUi.localWorkspaceTitle")}
                </h2>
                <p className="text-[13.5px] text-muted-foreground">
                  {t("executionUi.localWorkspaceDesc")}
                </p>
              </div>

              {/* Minimal Docker prompt card */}
              {dockerChecking ? (
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-2/55 px-4 py-3.5 text-[13px] text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className="size-2 animate-pulse rounded-full bg-cobalt"
                  />
                  <span>{t("executionUi.dockerChecking")}</span>
                </div>
              ) : dockerStatus ? (
                <div
                  className={cn(
                    "space-y-1.5 rounded-xl border px-4 py-3.5 transition-colors",
                    dockerStatus.running
                      ? "border-border bg-surface-2/55"
                      : "border-warning/30 bg-warning/[0.08]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 text-[13.5px] font-medium text-foreground">
                      <span aria-hidden="true" className="relative flex size-2.5 shrink-0">
                        {dockerStatus.running ? (
                          <span className="animate-beacon-ring absolute inset-0 rounded-full bg-success" />
                        ) : null}
                        <span
                          className={cn(
                            "relative inline-flex size-2.5 rounded-full",
                            dockerStatus.running ? "bg-success" : "bg-warning",
                          )}
                        />
                      </span>
                      <span>
                        {dockerStatus.running
                          ? t("executionUi.dockerReadyTitle")
                          : dockerStatus.installed
                            ? t("executionUi.dockerStoppedTitle")
                            : t("executionUi.dockerMissingTitle")}
                      </span>
                    </div>
                    {dockerStatus.running ? null : (
                      <Button
                        className="h-7 px-2.5 text-xs"
                        size="xs"
                        type="button"
                        variant="outline"
                        onClick={handleRecheckDocker}
                      >
                        {t("executionUi.dockerRecheck")}
                      </Button>
                    )}
                  </div>
                  <p className="pl-5 text-[13px] text-muted-foreground">
                    {dockerStatus.running
                      ? t("executionUi.dockerReadyPrompt")
                      : dockerStatus.installed
                        ? t("executionUi.dockerStoppedPrompt")
                        : t("executionUi.dockerMissingPrompt")}
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-2/55 px-4 py-3.5 text-[13px] text-foreground/85">
                  <span aria-hidden="true" className="relative flex size-2.5 shrink-0">
                    <span className="animate-beacon-ring absolute inset-0 rounded-full bg-cobalt" />
                    <span className="relative inline-flex size-2.5 rounded-full bg-cobalt" />
                  </span>
                  <span>{t("executionUi.dockerFallbackPrompt")}</span>
                </div>
              )}

              <div className="space-y-3">
                <Button
                  className="desktop-cta-btn h-11 w-full rounded-xl text-[14px] font-medium shadow-soft"
                  disabled={pending || dockerChecking || dockerUnavailable}
                  type="button"
                  onClick={handleLaunchLocal}
                >
                  {pending
                    ? t("executionUi.startingLocalWorkspace")
                    : t("executionUi.startLocalWorkspace")}
                </Button>
                {visibleError ? (
                  <p
                    className="text-center text-xs leading-relaxed break-words text-destructive"
                    role="alert"
                  >
                    {visibleError}
                  </p>
                ) : null}
              </div>

              <div className="pt-1">
                <Button
                  className="h-8 w-full justify-center text-xs text-muted-foreground hover:text-foreground"
                  size="sm"
                  type="button"
                  variant="ghost"
                  onClick={handleToggleCustomDb}
                >
                  {showCustomDb
                    ? t("executionUi.hideCustomDatabase")
                    : t("executionUi.useCustomDatabase")}
                </Button>
                {showCustomDb ? (
                  <div className="animate-panel-enter mt-3">
                    <ExternalDatabaseForm databaseConfigured={status.databaseConfigured} />
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <div key="remote-panel" className="animate-panel-enter">
              <RemoteWorkspaceForm />
            </div>
          )}
        </div>
      </section>
    </main>
  );
};
