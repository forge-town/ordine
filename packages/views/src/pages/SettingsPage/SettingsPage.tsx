import { browserStorage } from "@repo/ui/lib/browserStorage";
import { useEffect, useState } from "react";
import { safeJsonParse } from "../../lib/safeJson";
import { SettingsPageStoreProvider, type AppSettings } from "./_store";
import { SettingsPageContent } from "./SettingsPageContent";

import { STORAGE_KEY } from "./_store/settingsPageMetaSlice";

const loadInitialSettings = (): Partial<AppSettings> | undefined => {
  const raw = browserStorage.getItem(STORAGE_KEY);
  if (!raw) return undefined;
  const result = safeJsonParse<Partial<AppSettings>>(raw);

  return result.isOk() ? result.value : undefined;
};

export const SettingsPage = () => {
  const [hydratedSettings, setHydratedSettings] = useState<{
    ready: boolean;
    value?: Partial<AppSettings>;
  }>({ ready: false });

  useEffect(() => {
    setHydratedSettings({ ready: true, value: loadInitialSettings() });
  }, []);

  return (
    <SettingsPageStoreProvider
      key={hydratedSettings.ready ? "hydrated" : "server"}
      initialSettings={hydratedSettings.value}
    >
      <SettingsPageContent />
    </SettingsPageStoreProvider>
  );
};
