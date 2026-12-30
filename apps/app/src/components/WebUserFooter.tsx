import { useNavigate } from "@tanstack/react-router";
import { ChevronsUpDown, LogOut } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@repo/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/dropdown-menu";
import { Button } from "@repo/ui/button";
import { useSession, signOut } from "@/integrations/better-auth-client";

export const WebUserFooter = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: session } = useSession();

  const handleLogout = async () => {
    await signOut();
    await navigate({ to: "/login" });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex h-auto w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-accent"
        render={<Button type="button" variant="ghost" />}
      >
        <Avatar size="sm">
          {session?.user?.image && (
            <AvatarImage alt={session.user.name ?? ""} src={session.user.image} />
          )}
          <AvatarFallback>{session?.user?.name?.charAt(0).toUpperCase() ?? "U"}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <span className="truncate text-xs font-medium">{session?.user?.name ?? "User"}</span>
          <span className="truncate text-[11px] text-muted-foreground">
            {session?.user?.email ?? ""}
          </span>
        </div>
        <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56" side="top">
        <DropdownMenuItem className="cursor-pointer" onClick={handleLogout}>
          <LogOut className="mr-2 h-4 w-4" />
          <span>{t("nav.logout")}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
