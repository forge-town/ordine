import { useParams } from "@tanstack/react-router";
import { useOne } from "@refinedev/core";
import { RefreshCw, Server } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AgentRuntimeConfig } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { ResourceName } from "../../../constants";
import { PageHeader } from "../../../components/PageHeader";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { RuntimeEditForm } from "./RuntimeEditForm";

export interface RuntimeEditPageContentProps {
  runtimeIdOverride?: string;
  onBack?: () => void;
  onSaved?: () => void;
}

export const RuntimeEditPageContent = ({
  runtimeIdOverride,
  onBack: handleBack,
  onSaved: handleSaved,
}: RuntimeEditPageContentProps = {}) => {
  const { t } = useTranslation();
  const routeParams = useParams({ strict: false }) as { runtimeId?: string };
  const runtimeId = runtimeIdOverride ?? routeParams.runtimeId ?? "";
  const { result: runtime, query: runtimeQuery } = useOne<AgentRuntimeConfig>({
    resource: ResourceName.agentRuntimes,
    id: runtimeId,
  });
  const handleRetry = () => void runtimeQuery.refetch();

  const detailBackTo = handleBack ? undefined : `/runtimes/${runtimeId}`;
  const listBackTo = handleBack ? undefined : "/runtimes";

  if (runtimeQuery.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          backTo={detailBackTo}
          icon={<Server className="h-4 w-4 text-primary" />}
          title={t("runtimes.title")}
          onBack={handleBack}
        />
        <PageLoadingState variant="detail" />
      </div>
    );
  }

  if (!runtime || runtime.id !== runtimeId) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader backTo={listBackTo} title={t("runtimes.title")} onBack={handleBack} />
        <div className="grid min-h-0 flex-1 place-items-center px-4 text-center">
          <div>
            <Server className="mx-auto size-8 text-muted-foreground/25" />
            <p className="mt-2 text-sm font-medium text-foreground" role="alert">
              {runtimeQuery.error?.message ?? t("common.notFound")}
            </p>
            <Button className="mt-2" size="sm" variant="outline" onClick={handleRetry}>
              <RefreshCw className="size-3.5" />
              {t("common.retry")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <RuntimeEditForm key={runtime.id} runtime={runtime} onBack={handleBack} onSaved={handleSaved} />
  );
};
