import { Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { PageHeader } from "../../../../components/PageHeader";
import {
  useNotificationStore,
  type NotificationPreference,
} from "../../../../store/notificationStore";
import { Toggle } from "../../Toggle";

const PREFERENCES: NotificationPreference[] = ["done", "failed", "waiting"];

export const NotificationsSection = () => {
  const { t } = useTranslation();
  const store = useNotificationStore();
  const preferences = useStore(store, (state) => state.preferences);
  const setPreference = useStore(store, (state) => state.setPreference);

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="settings-notifications">
      <PageHeader
        icon={<Bell className="size-[18px] text-muted-foreground" />}
        sub={t("settings.notifications.description")}
        title={t("settings.notifications.title")}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
        <div className="space-y-3">
          {PREFERENCES.map((preference) => {
            const handleToggle = () => setPreference(preference, !preferences[preference]);

            return (
              <div key={preference} data-testid={`settings-notifications-${preference}`}>
                <Toggle
                  enabled={preferences[preference]}
                  label={t(`settings.notifications.${preference}`)}
                  onToggle={handleToggle}
                />
                <p className="px-1 pt-1.5 text-xs text-muted-foreground">
                  {t(`settings.notifications.${preference}Hint`)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
