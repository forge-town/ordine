import { useHydrated } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cn } from "@repo/ui/lib/utils";
import { renderSkeletonVariant, type PageLoadingVariant } from "./renderSkeletonVariant";

export type { PageLoadingVariant };

export type PageLoadingStateProps = {
  className?: string;
  immediate?: boolean;
  variant?: PageLoadingVariant;
};

export const PageLoadingState = ({
  className,
  immediate = false,
  variant = "list",
}: PageLoadingStateProps) => {
  const { t } = useTranslation();
  const hydrated = useHydrated();

  return (
    <div
      aria-busy="true"
      aria-label={hydrated ? t("common.loading") : undefined}
      className={cn("flex min-h-0 flex-1 flex-col overflow-hidden", className)}
      data-delay={immediate ? "none" : undefined}
      data-slot="page-loading-state"
      data-testid="page-loading-state"
      role="status"
    >
      {renderSkeletonVariant(variant)}
    </div>
  );
};
