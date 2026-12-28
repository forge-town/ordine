import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { ResultAsync } from "neverthrow";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@repo/ui/sidebar";
import { usePlatform } from "../platform";
import { DefaultUserFooter } from "./WorkspaceSwitcher";

export const DefaultFooter = ({
  active,
  onNavigate: handleNavigate,
}: {
  active: boolean;
  onNavigate: () => void;
}) => {
  const { t } = useTranslation();
  const { localUsername } = usePlatform();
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

  const name = username || t("nav.localUser");
  const label = name + " · " + t("nav.settings");

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          aria-label={label}
          className="h-10 rounded-lg group-data-[collapsible=icon]/sidebar:justify-center"
          isActive={active}
          render={
            <Link preload="intent" preloadDelay={30} to="/settings" onClick={handleNavigate} />
          }
          size="lg"
          tooltip={label}
        >
          <DefaultUserFooter name={name} />
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};
