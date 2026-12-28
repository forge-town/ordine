import { useTranslation } from "react-i18next";
import { useState, type ChangeEvent } from "react";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { useDesktopSession } from "../integrations/sidecar/DesktopSessionContext";
import { retryNativeServer } from "../integrations/sidecar/server";

export const ServerConfiguration = () => {
  const { t } = useTranslation();

  const { status } = useDesktopSession();
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [schema, setSchema] = useState("");
  const [initialize, setInitialize] = useState(false);
  const [saveConfiguration, setSaveConfiguration] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleDatabaseUrlChange = (event: ChangeEvent<HTMLInputElement>) =>
    setDatabaseUrl(event.target.value);
  const handleSchemaChange = (event: ChangeEvent<HTMLInputElement>) =>
    setSchema(event.target.value);
  const handleInitializeToggle = () => setInitialize(!initialize);
  const handleSaveToggle = () => setSaveConfiguration(!saveConfiguration);
  const handleRetry = () => {
    setPending(true);
    setError(null);
    void retryNativeServer(
      databaseUrl.trim()
        ? {
            databaseUrl: databaseUrl.trim(),
            schema: schema.trim() || "public",
            initialize,
            saveConfiguration,
          }
        : undefined,
    ).match(
      () => setPending(false),
      (failure) => {
        setError(failure.message);
        setPending(false);
      },
    );
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8 text-foreground">
      <Card className="w-full max-w-xl space-y-5 p-5" variant="surface">
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">ORDINE · Execution v2</p>
          <h1 className="text-xl font-semibold">
            {t("executionUi.connectADedicatedExecutionDatabase")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("executionUi.useANewPostgresqlDatabaseOrAn")}
          </p>
        </div>
        <p className="rounded-lg bg-surface-2 p-3 text-sm text-destructive" role="alert">
          {error ?? status.error ?? t("executionUi.theExecutionServiceIsUnavailableCheckThe")}
        </p>
        <div className="space-y-2">
          <Label htmlFor="execution-database-url">PostgreSQL URL</Label>
          <Input
            autoComplete="off"
            id="execution-database-url"
            placeholder={
              status.databaseConfigured
                ? t("executionUi.leaveBlankToRetryTheCurrentConfiguration")
                : t("executionUi.postgresUserHostPortDatabase")
            }
            type="password"
            value={databaseUrl}
            onChange={handleDatabaseUrlChange}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="execution-schema">Schema</Label>
          <Input
            id="execution-schema"
            placeholder="public"
            value={schema}
            onChange={handleSchemaChange}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            aria-pressed={initialize}
            disabled={!databaseUrl}
            variant={initialize ? "default" : "outline"}
            onClick={handleInitializeToggle}
          >
            {t("executionUi.initializeOnlyAnEmptySchema")}
            {initialize ? t("executionUi.on") : t("executionUi.off")}
          </Button>
          <Button
            aria-pressed={saveConfiguration}
            disabled={!databaseUrl}
            variant={saveConfiguration ? "default" : "outline"}
            onClick={handleSaveToggle}
          >
            {t("executionUi.saveForNextTime")}
            {saveConfiguration ? t("executionUi.on") : t("executionUi.off")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("executionUi.settingsApplyToThisSessionByDefault")}
        </p>
        <Button
          className="w-full"
          disabled={pending || (!databaseUrl && !status.databaseConfigured)}
          onClick={handleRetry}
        >
          {pending ? t("executionUi.submitting") : t("executionUi.connectAndRetry")}
        </Button>
      </Card>
    </div>
  );
};
