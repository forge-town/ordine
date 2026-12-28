import { useTranslation } from "react-i18next";
import { useCreate, useList } from "@refinedev/core";
import { Card } from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import type { ExecutionArtifact } from "@repo/schemas";
import { useJobData } from "./useJobData";
import { useWorkspaceData } from "./useWorkspaceData";
export const ArtifactList = () => {
  const { t } = useTranslation();

  const { jobId, live, job } = useJobData();
  const { act, busy } = useWorkspaceData();
  const { result, query } = useList<ExecutionArtifact>({
    resource: "job-artifacts",
    meta: { jobId, revision: job.result?.revision },
    pagination: { mode: "off" },
    queryOptions: { enabled: Boolean(jobId), retry: false, refetchInterval: live ? 2000 : false },
  });
  const { mutateAsync } = useCreate<{
    id: string;
    name: string;
    blob: Blob;
  }>({ mutationOptions: { retry: false } });
  const handleRetry: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void query.refetch();

  return (
    <Card className="space-y-4 p-5" variant="surface">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{t("executionUi.publishedFiles")}</h3>
        <Button size="sm" variant="ghost" onClick={handleRetry}>
          {t("executionUi.refreshFiles")}
        </Button>
      </div>
      {query.isLoading && <p role="status">{t("executionUi.loadingFiles")}</p>}
      {query.error && (
        <p className="text-sm text-destructive" role="alert">
          {query.error.message}
        </p>
      )}
      {result.data.length === 0 && !query.isLoading && (
        <p className="text-sm text-muted-foreground">
          {t("executionUi.noPublishedFilesYetVerifyTheActual")}
        </p>
      )}
      {result.data
        .filter((artifact) => artifact.state === "published")
        .map((artifact) => {
          const handleDownload: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
            void act(
              t("executionUi.downloadAndVerifySha256"),
              () =>
                mutateAsync({
                  resource: "artifact-download",
                  values: { id: artifact.artifactId },
                }),
              (response) => {
                const url = URL.createObjectURL(response.data.blob);
                const anchor = document.createElement("a");
                anchor.href = url;
                anchor.download = response.data.name;
                anchor.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              },
            );

          return (
            <div key={artifact.artifactId} className="space-y-2 rounded-lg bg-surface-2 p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{artifact.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {artifact.mimeType} · {artifact.sizeBytes} bytes
                  </p>
                </div>
                <Button disabled={busy} size="sm" variant="outline" onClick={handleDownload}>
                  {t("executionUi.verifyAndDownload")}
                </Button>
              </div>
              <p className="break-all font-mono text-xs">SHA-256 {artifact.sha256}</p>
              <p className="break-all text-xs text-muted-foreground">
                {artifact.jobId} / {artifact.nodeId} / {artifact.portId} / {artifact.attemptId}
              </p>
            </div>
          );
        })}
    </Card>
  );
};
