import {
  CheckCircle2,
  CircleAlert,
  Loader2,
  Pencil,
  PlugZap,
  RefreshCw,
  Server,
  Trash2,
} from "lucide-react";
import { Button } from "@repo/ui/button";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { Separator } from "@repo/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/sheet";
import { PageHeader } from "../../../components/PageHeader";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { AgentActivitySurface } from "../../../components/AgentActivity";
import { RuntimeIcon } from "../../../pages/RuntimesPage/RuntimeIcon";
import { RuntimeCapabilitiesCard } from "../RuntimeCapabilitiesCard";
import { RuntimeEnvCard } from "../RuntimeEnvCard";
import { InfoField } from "./InfoField";
import { s } from "./runtimeSetupTypes";
import { useRuntimeDetails } from "./useRuntimeDetails";

export interface RuntimeDetailPageContentProps {
  runtimeIdOverride?: string;
  onBack?: () => void;
  onEdit?: () => void;
}

export const RuntimeDetailPageContent = ({
  runtimeIdOverride,
  onBack: handleBack,
  onEdit: handleEditOverride,
}: RuntimeDetailPageContentProps = {}) => {
  const runtimeDetails = useRuntimeDetails({
    runtimeIdOverride,
    onBack: handleBack,
    onEdit: handleEditOverride,
  });
  const {
    t,
    platform,
    runtimeQuery,
    deleteMutation,
    deleteConfirm,
    connectionTestOpen,
    setConnectionTestOpen,
    connectionTestRun,
    connectionTestRunId,
    connectionTestError,
    mcpOpen,
    setMcpOpen,
    mcpBusy,
    mcpResult,
    runtime,
    supportsProductConnectionTest,
    handleConnectionTest,
    runMcpAction,
    handleEdit,
    handleCapabilitiesChange,
    handleEnvChange,
    isSavingCapabilities,
    handleDeleteBlur,
    handleDeleteClick,
  } = runtimeDetails;

  const backTo = handleBack ? undefined : "/runtimes";
  if (runtimeQuery.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          backTo={backTo}
          icon={<Server className="h-4 w-4 text-primary" />}
          title={t(`${s}.title`)}
          onBack={handleBack}
        />
        <PageLoadingState variant="detail" />
      </div>
    );
  }

  const handleRetry = () => runtimeQuery.refetch();

  if (!runtime) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader backTo={backTo} title={t(`${s}.title`)} onBack={handleBack} />
        <div className="grid min-h-0 flex-1 place-items-center px-4 text-center">
          <div>
            <Server className="mx-auto size-8 text-muted-foreground/25" />
            <p className="mt-2 text-sm font-medium text-foreground">{t("common.notFound")}</p>
            <Button className="mt-2" size="sm" variant="outline" onClick={handleRetry}>
              <RefreshCw className="size-3.5" />
              {t("common.retry")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const handleCheckStatus = () => void runMcpAction("status");
  const handleConnectionChange = setConnectionTestOpen;
  const handleMcpChange = setMcpOpen;
  const handleInstall = () => void runMcpAction("install");
  const handleDiagnose = () => void runMcpAction("doctor");
  const handleRefreshStatus = () => void runMcpAction("status");
  const handleUninstall = () => void runMcpAction("uninstall");
  const handleCapabilitiesUpdate = (next: Parameters<typeof handleCapabilitiesChange>[0]) => {
    void handleCapabilitiesChange(next);
  };
  const handleEnvUpdate = (next: Record<string, string>) => {
    void handleEnvChange(next);
  };
  const redactedConnection =
    runtime.connection.mode === "local" && runtime.connection.env
      ? {
          ...runtime.connection,
          env: Object.fromEntries(Object.keys(runtime.connection.env).map((key) => [key, "***"])),
        }
      : runtime.connection;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <div className="flex items-center gap-2">
            {supportsProductConnectionTest && (
              <Button size="sm" variant="outline" onClick={handleCheckStatus}>
                <Server className="mr-1.5 h-3.5 w-3.5" />
                MCP setup
              </Button>
            )}
            {supportsProductConnectionTest && (
              <Button size="sm" variant="outline" onClick={handleConnectionTest}>
                <PlugZap className="mr-1.5 h-3.5 w-3.5" />
                Connection test
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={handleEdit}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              {t(`${s}.edit`)}
            </Button>
            <Button
              aria-label={t("common.delete", "Delete")}
              disabled={deleteMutation.isPending}
              size="icon"
              variant={deleteConfirm ? "destructive" : "ghost"}
              onBlur={handleDeleteBlur}
              onClick={handleDeleteClick}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        }
        backTo={backTo}
        icon={<RuntimeIcon className="h-4 w-4" type={runtime.type} />}
        title={runtime.name || t(`${s}.unnamed`)}
        onBack={handleBack}
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
        <div className={cn(surfaceCardVariants(), "mx-auto max-w-3xl space-y-5 p-4 sm:p-5")}>
          <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
            <InfoField label={t(`${s}.name`)} value={runtime.name || "—"} />
            <InfoField label={t(`${s}.type`)} value={runtime.type} />
            <InfoField label={t(`${s}.runtimeMode`)} value={runtime.connection.mode} />
            <InfoField label={t(`${s}.provider`)} value={runtime.type} />
          </div>

          <Separator />

          <InfoField mono label={t(`${s}.runtimeId`)} value={runtime.id} />

          {runtime.connection.mode === "local" && (
            <>
              <Separator />
              <RuntimeEnvCard
                disabled={isSavingCapabilities}
                runtimeType={runtime.type}
                value={runtime.connection.env}
                onChange={handleEnvUpdate}
              />
              <Separator />
              <RuntimeCapabilitiesCard
                disabled={isSavingCapabilities}
                runtimeType={runtime.type}
                value={runtime.connection.capabilities}
                onChange={handleCapabilitiesUpdate}
              />
            </>
          )}

          {runtime.connection.mode === "ssh" && (
            <>
              <Separator />
              <div className="rounded-lg bg-surface-2/60 p-4 ring-1 ring-border">
                <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  {t(`${s}.sshConfig`)}
                </h3>
                <div className="grid grid-cols-1 gap-x-8 gap-y-4 pt-3 sm:grid-cols-2">
                  <InfoField label={t(`${s}.host`)} value={runtime.connection.host} />
                  <InfoField label={t(`${s}.user`)} value={runtime.connection.user} />
                  {runtime.connection.port && (
                    <InfoField label={t(`${s}.port`)} value={String(runtime.connection.port)} />
                  )}
                  {runtime.connection.keyPath && (
                    <InfoField mono label={t(`${s}.keyPath`)} value={runtime.connection.keyPath} />
                  )}
                </div>
              </div>
            </>
          )}

          <Separator />

          <div className="space-y-2">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              {t(`${s}.metadata`)}
            </h3>
            <pre className="overflow-x-auto rounded-lg bg-surface-2/60 p-4 font-mono text-xs text-muted-foreground ring-1 ring-border">
              {JSON.stringify(redactedConnection, null, 2)}
            </pre>
          </div>
        </div>
      </div>
      <Sheet open={connectionTestOpen} onOpenChange={handleConnectionChange}>
        <SheetContent className="w-full sm:max-w-md" side="right">
          <SheetHeader>
            <SheetTitle>Runtime connection test</SheetTitle>
            <SheetDescription>
              This performs one real model call and may consume provider quota.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4">
            {[
              {
                label: "Detected",
                passed: runtime.connection.mode === "local" && Boolean(runtime.connection.path),
                detail: runtime.connection.mode === "local" ? runtime.connection.path : undefined,
              },
              {
                label: "Command launched",
                passed: Boolean(connectionTestRun?.startedAt),
                detail: connectionTestRun?.executablePath ?? undefined,
              },
              {
                label: "Model call succeeded",
                passed:
                  connectionTestRun?.status === "completed" &&
                  connectionTestRun.resultText?.includes("ORDINE_CONNECTION_OK") === true,
                detail:
                  connectionTestRun?.status ?? (connectionTestRunId ? "queued" : "not started"),
              },
            ].map((step) => (
              <div
                key={step.label}
                className="flex items-start gap-2 rounded-lg border border-border p-3"
              >
                {step.passed ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                ) : connectionTestRunId && !connectionTestError ? (
                  <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground" />
                ) : (
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium">{step.label}</p>
                  {step.detail && (
                    <p className="mt-0.5 break-all text-xs text-muted-foreground">{step.detail}</p>
                  )}
                </div>
              </div>
            ))}
            <div className="rounded-lg bg-surface-2 p-3 text-xs leading-5 text-muted-foreground">
              Isolation:{" "}
              {runtime.type === "codex"
                ? "native Codex sandbox (full access by default; read-only and workspace-write remain available)"
                : runtime.type === "claude-code"
                  ? "Claude Code permission mode and explicit tool policy (best-effort isolation)"
                  : "OpenCode permission policy with explicit external-directory and dangerous-command denies (best-effort isolation)"}
              . The probe performs one safe model request with the same local-agent invocation
              policy.
            </div>
            {connectionTestRunId && (
              <AgentActivitySurface
                platform={platform}
                runId={connectionTestRunId}
                variant="panel"
              />
            )}
            {connectionTestError && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/8 p-3 text-sm text-destructive">
                {connectionTestError}
              </div>
            )}
            {connectionTestRun?.errorMessage && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/8 p-3 text-sm text-destructive">
                {connectionTestRun.errorCode}: {connectionTestRun.errorMessage}
              </div>
            )}
          </div>
          <SheetFooter>
            <Button
              disabled={Boolean(connectionTestRunId && !connectionTestRun?.finishedAt)}
              onClick={handleConnectionTest}
            >
              Run connection test
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      <Sheet open={mcpOpen} onOpenChange={handleMcpChange}>
        <SheetContent className="w-full sm:max-w-md" side="right">
          <SheetHeader>
            <SheetTitle>ORDINE MCP setup</SheetTitle>
            <SheetDescription>
              Desktop can safely register the packaged sidecar. Web mode provides a copyable CLI
              command only.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4">
            {mcpBusy && (
              <div className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Inspecting MCP registration…
              </div>
            )}
            {mcpResult?.copyCommand && (
              <div className="space-y-2 rounded-lg border border-border p-3">
                <p className="text-sm font-medium">Run this command locally</p>
                <code className="block select-all break-all rounded bg-surface-2 p-2 text-xs">
                  {mcpResult.copyCommand}
                </code>
              </div>
            )}
            {mcpResult?.message && (
              <p className="text-sm text-muted-foreground">{mcpResult.message}</p>
            )}
            {mcpResult?.error && <p className="text-sm text-destructive">{mcpResult.error}</p>}
            {mcpResult?.evidence && (
              <div className="space-y-1.5 rounded-lg border border-border p-3 text-xs">
                {[
                  ["Registered", mcpResult.evidence.registered],
                  ["Command launch", mcpResult.evidence.commandLaunchable],
                  ["initialize", mcpResult.evidence.initialize],
                  ["tools/list", mcpResult.evidence.toolsList],
                  ["ordine.list_jobs", mcpResult.evidence.safeToolCall],
                ].map(([label, passed]) => (
                  <div key={String(label)} className="flex items-center justify-between">
                    <span>{label}</span>
                    <span>{passed ? "passed" : "not proven"}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <SheetFooter>
            <div className="grid grid-cols-2 gap-2">
              <Button disabled={mcpBusy} onClick={handleInstall}>
                Install
              </Button>
              <Button disabled={mcpBusy} variant="outline" onClick={handleDiagnose}>
                Doctor
              </Button>
              <Button disabled={mcpBusy} variant="outline" onClick={handleRefreshStatus}>
                Status
              </Button>
              <Button disabled={mcpBusy} variant="destructive" onClick={handleUninstall}>
                Uninstall
              </Button>
            </div>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
};
