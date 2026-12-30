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
          className="space-y-4 rounded-xl border border-border bg-surface p-6"
          data-slot="page-loading-state"
          role="status"
        >
          <span className="sr-only">{t("common.loading")}</span>
          <Skeleton className="h-5 w-32" />
          <div className="space-y-2.5 pt-1">
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
          <Skeleton className="h-9 w-full rounded-md" />
        </div>
      </AuthShell>
    );

  return session ? <Navigate replace to="/" /> : children;
};
