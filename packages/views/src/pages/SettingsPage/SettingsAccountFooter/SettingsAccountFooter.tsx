import { useEffect, useState } from "react";
import { Globe, Laptop } from "lucide-react";
import { ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback } from "@repo/ui/avatar";
import { useOptionalPlatform } from "../../../platform";

export const SettingsAccountFooter = () => {
  const { t } = useTranslation();
  const platform = useOptionalPlatform();
  const localUsername = platform?.localUsername;
  const remoteWorkspace = platform?.activeRemoteWorkspace ?? null;
  const [username, setUsername] = useState<string | null>(null);

  useEffect(() => {
    if (!localUsername) return;
    const controller = new AbortController();
    void ResultAsync.fromPromise(localUsername(), () => null)
      .unwrapOr(null)
      .then((value) => {
        if (!controller.signal.aborted) setUsername(value);
      });

    return () => controller.abort();
  }, [localUsername]);

  const displayName = username || t("nav.localUser", { defaultValue: "本地用户" });
  const initial = [...displayName][0]?.toLocaleUpperCase() ?? "U";

  return (
    <div
      className="flex items-center gap-2.5 rounded-lg px-2 py-1.5"
      data-testid="settings-account-footer"
    >
      <Avatar aria-hidden="true" size="sm">
        <AvatarFallback className="bg-foreground/[0.06] text-xs font-medium text-foreground/75">
          {initial}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-medium text-foreground">{displayName}</div>
        <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-muted-foreground">
          {remoteWorkspace ? (
            <>
              <Globe className="size-3 shrink-0 text-cobalt" />
              <span className="truncate">远程 · {remoteWorkspace.name}</span>
            </>
          ) : (
            <>
              <Laptop className="size-3 shrink-0 opacity-70" />
              <span className="truncate">
                {t("settings.account.local", { defaultValue: "本地账号" })}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
