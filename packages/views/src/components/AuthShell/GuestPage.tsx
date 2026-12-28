import { Navigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Skeleton } from "@repo/ui/skeleton";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth";
import { AuthShell } from "./AuthShell";

export const GuestPage = ({ children }: { children: ReactNode }) => {
  const { useSession } = useAuth();
  const { data: session, isPending } = useSession();
  const { t } = useTranslation();
  if (isPending)
    return (
      <AuthShell>
        <div
          className="flex items-center justify-center gap-2 rounded-lg bg-surface px-4 py-5 text-sm text-muted-foreground shadow-soft ring-1 ring-border"
          role="status"
        >
          <span className="sr-only">{t("common.loading")}</span>
          <Skeleton className="h-5 w-2/3" />
        </div>
      </AuthShell>
    );

  return session ? <Navigate replace to="/" /> : children;
};
