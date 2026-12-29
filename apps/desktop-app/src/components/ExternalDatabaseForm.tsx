import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { retryNativeServer } from "../integrations/sidecar/server";
import { ServerOptionToggle } from "./ServerOptionToggle";

export type ExternalDatabaseFormProps = {
  databaseConfigured: boolean;
};

export const ExternalDatabaseForm = ({ databaseConfigured }: ExternalDatabaseFormProps) => {
  const { t } = useTranslation();
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [schema, setSchema] = useState("");
  const [showUrl, setShowUrl] = useState(false);
  const [initialize, setInitialize] = useState(false);
  const [saveConfiguration, setSaveConfiguration] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedUrl = databaseUrl.trim();
  const canSubmit = !pending && (Boolean(trimmedUrl) || databaseConfigured);

  const handleDatabaseUrlChange = (event: ChangeEvent<HTMLInputElement>) => {
    setDatabaseUrl(event.target.value);
    if (error) setError(null);
  };
  const handleSchemaChange = (event: ChangeEvent<HTMLInputElement>) =>
    setSchema(event.target.value);
  const handleToggleUrlVisibility = () => setShowUrl((current) => !current);
  const handleInitializeToggle = () => setInitialize((current) => !current);
  const handleSaveToggle = () => setSaveConfiguration((current) => !current);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSubmit) return;
    setPending(true);
    setError(null);
    void retryNativeServer(
      trimmedUrl
        ? {
            mode: "external",
            databaseUrl: trimmedUrl,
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
    <form
      className="space-y-4 rounded-xl border border-border bg-surface-2/35 p-4"
      onSubmit={handleSubmit}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label
            className="text-[12.5px] font-medium text-foreground"
            htmlFor="execution-database-url"
          >
            PostgreSQL URL
          </Label>
          <Button
            className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
            size="xs"
            type="button"
            variant="ghost"
            onClick={handleToggleUrlVisibility}
          >
            {showUrl ? t("executionUi.hideUrl") : t("executionUi.showUrl")}
          </Button>
        </div>
        <Input
          autoComplete="off"
          className="h-9.5 rounded-lg border-input bg-surface px-3 font-mono text-[12.5px] placeholder:font-sans placeholder:text-muted-foreground/70"
          id="execution-database-url"
          placeholder={
            databaseConfigured
              ? t("executionUi.leaveBlankToRetryTheCurrentConfiguration")
              : t("executionUi.postgresUserHostPortDatabase")
          }
          spellCheck={false}
          type={showUrl ? "text" : "password"}
          value={databaseUrl}
          onChange={handleDatabaseUrlChange}
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-[12.5px] font-medium text-foreground" htmlFor="execution-schema">
            Schema
          </Label>
          <span className="text-[11px] text-muted-foreground">{t("executionUi.schemaHint")}</span>
        </div>
        <Input
          className="h-9.5 rounded-lg border-input bg-surface px-3 font-mono text-[12.5px] placeholder:text-muted-foreground/70"
          id="execution-schema"
          placeholder="public"
          spellCheck={false}
          value={schema}
          onChange={handleSchemaChange}
        />
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface divide-y divide-border/80">
        <ServerOptionToggle
          checked={initialize}
          description={t("executionUi.initializeOptionDesc")}
          disabled={!trimmedUrl}
          title={t("executionUi.initializeOptionTitle")}
          onToggle={handleInitializeToggle}
        />
        <ServerOptionToggle
          checked={saveConfiguration}
          description={t("executionUi.saveOptionDesc")}
          disabled={!trimmedUrl}
          title={t("executionUi.saveOptionTitle")}
          onToggle={handleSaveToggle}
        />
      </div>

      <Button
        className="h-9.5 w-full rounded-lg text-[13px] font-medium"
        disabled={!canSubmit}
        type="submit"
        variant="secondary"
      >
        {pending ? t("executionUi.submitting") : t("executionUi.connectAndStart")}
      </Button>
      {error ? (
        <p
          className="text-center text-xs leading-relaxed break-words text-destructive"
          role="alert"
        >
          {error}
        </p>
      ) : null}
    </form>
  );
};
