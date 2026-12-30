import { Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "../../../../components/PageHeader";
import { useOptionalPlatform } from "../../../../platform";

const ROWS = ["databaseUrl", "schemaVersion", "localMode"] as const;

export const AdvancedSection = () => {
  const { t } = useTranslation();
  const platform = useOptionalPlatform();
  const activeRemote = platform?.activeRemoteWorkspace ?? null;
  const endpoint =
    activeRemote?.remoteUrl ??
    platform?.apiBaseUrl ??
    platform?.localApiBaseUrl ??
    (typeof globalThis.location === "object" ? globalThis.location.origin : "local");
  const mode = activeRemote
    ? `remote (${activeRemote.name})`
    : platform?.localApiBaseUrl
      ? "desktop-local"
      : "web";

  const values: Record<(typeof ROWS)[number], string> = {
    databaseUrl: endpoint,
    localMode: mode,
    schemaVersion: "execution-v2 (auto)",
  };

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="settings-advanced">
      <PageHeader
        icon={<Wrench className="size-[18px] text-muted-foreground" />}
        sub={t("settings.advanced.description")}
        title={t("settings.advanced.title")}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
        <div className="divide-y divide-border overflow-hidden rounded-xl border bg-background">
          {ROWS.map((row) => (
            <div
              key={row}
              className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium">
                  {t(`settings.advanced.rows.${row}.label`)}
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {t(`settings.advanced.rows.${row}.hint`)}
                </div>
              </div>
              <span className="w-fit max-w-full break-all rounded-md bg-muted px-2.5 py-1 font-mono text-xs text-muted-foreground ring-1 ring-border">
                {values[row]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
