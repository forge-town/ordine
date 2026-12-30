import { browserStorage } from "@repo/ui/lib/browserStorage";
import { useState, type ReactNode } from "react";
import { safeJsonParse } from "../../lib/safeJson";
import { SettingsPageStoreProvider, type AppSettings } from "./_store";
import { SettingsPageContent } from "./SettingsPageContent";
import { SETTINGS_STORAGE_KEY } from "../../lib/i18n";

const loadInitialSettings = (): Partial<AppSettings> | undefined => {
  const raw = browserStorage.getItem(SETTINGS_STORAGE_KEY);
  if (!raw) return undefined;
  const result = safeJsonParse<Partial<AppSettings>>(raw);

  return result.isOk() ? result.value : undefined;
};

export const SettingsPage = ({ accountFooter }: { accountFooter?: ReactNode }) => {
  const [settings] = useState(loadInitialSettings);

  return (
    <SettingsPageStoreProvider initialSettings={settings}>
      <SettingsPageContent accountFooter={accountFooter} />
    </SettingsPageStoreProvider>
  );
};
