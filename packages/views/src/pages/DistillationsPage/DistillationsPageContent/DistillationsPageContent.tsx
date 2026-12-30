import { Link } from "@tanstack/react-router";
import { useDelete, useList } from "@refinedev/core";
import { FlaskConical, Plus, Trash2, FlaskRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { buttonVariants, Button } from "@repo/ui/button";
import { Badge } from "@repo/ui/badge";
import { surfaceCardVariants } from "@repo/ui/card";
import type { Distillation, DistillationStatus } from "@repo/schemas";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { PageHeader } from "../../../components/PageHeader";
import { PageState } from "../../../components/PageState";
import { ResourceName } from "../../../constants";
import { cn } from "@repo/ui/lib/utils";

const statusVariant: Record<
  DistillationStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  draft: "outline",
  running: "default",
  completed: "secondary",
  failed: "destructive",
};

export const DistillationsPageContent = () => {
  const { t } = useTranslation();
  const { result, query } = useList<Distillation>({
    resource: ResourceName.distillations,
  });
  const { mutate: deleteDistillation } = useDelete();
  const distillations = result.data;

  const handleDelete = (id: string) => () => {
    deleteDistillation({ resource: ResourceName.distillations, id });
  };

  if (query?.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          actions={
            <Link className={buttonVariants({ size: "sm" })} to="/distillation-studio">
              <Plus className="h-4 w-4" />
              {t("distillations.openStudio")}
            </Link>
          }
          icon={<FlaskConical className="h-4 w-4 text-primary" />}
          sub="从历史运行与经验中提炼可复用的知识与技能模板。"
          title={t("distillations.title")}
        />
        <PageLoadingState variant="grid" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <Link className={buttonVariants({ size: "sm" })} to="/distillation-studio">
            <Plus className="h-4 w-4" />
            {t("distillations.openStudio")}
          </Link>
        }
        icon={<FlaskConical className="h-4 w-4 text-primary" />}
        sub="从历史运行与经验中提炼可复用的知识与技能模板。"
        title={t("distillations.title")}
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
        {distillations.length === 0 ? (
          <PageState
            action={
              <Link className={buttonVariants({ size: "sm" })} to="/distillation-studio">
                <Plus className="h-4 w-4" />
                {t("distillations.openStudio")}
              </Link>
            }
            description={t("distillations.emptyHint")}
            icon={<FlaskConical />}
            title={t("distillations.emptyTitle")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {distillations.map((distillation) => (
              <div
                key={distillation.id}
                className={cn(surfaceCardVariants({ interactive: true }), "group relative p-3.5")}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <div
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        distillation.status === "completed"
                          ? "bg-green-500/10"
                          : distillation.status === "failed"
                            ? "bg-destructive/10"
                            : distillation.status === "running"
                              ? "bg-primary/10"
                              : "bg-muted",
                      )}
                    >
                      <FlaskRound
                        className={cn(
                          "h-4 w-4",
                          distillation.status === "completed"
                            ? "text-emerald-700 dark:text-emerald-300"
                            : distillation.status === "failed"
                              ? "text-destructive"
                              : distillation.status === "running"
                                ? "text-primary"
                                : "text-muted-foreground",
                        )}
                      />
                    </div>
                    <div className="min-w-0">
                      <Link
                        className="block truncate text-sm font-semibold text-foreground hover:underline focus-visible:underline"
                        params={{ distillationId: distillation.id }}
                        to="/distillations/$distillationId"
                      >
                        {distillation.title}
                      </Link>
                    </div>
                  </div>
                  <div className="relative z-10 flex shrink-0 items-center gap-1 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 sm:[@media(hover:hover)]:opacity-0">
                    <Button
                      aria-label={t("distillations.deleteNamed", {
                        title: distillation.title,
                      })}
                      className="size-7 hover:bg-destructive/10"
                      size="icon"
                      type="button"
                      variant="ghost"
                      onClick={handleDelete(distillation.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>

                {distillation.summary && (
                  <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
                    {distillation.summary}
                  </p>
                )}

                <div className="mt-3 flex items-center gap-1.5">
                  <Badge variant={statusVariant[distillation.status]}>{distillation.status}</Badge>
                  <Badge variant="outline">{distillation.mode}</Badge>
                </div>

                <div className="mt-3 flex items-center gap-3 text-[10px] text-muted-foreground">
                  <span>{distillation.sourceType}</span>
                  {distillation.sourceLabel && <span>{distillation.sourceLabel}</span>}
                  {distillation.meta?.createdAt && (
                    <span className="ml-auto">{distillation.meta.createdAt.toLocaleString()}</span>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
                  <Link
                    className={buttonVariants({
                      size: "sm",
                      variant: "outline",
                      className: "h-7 text-xs flex-1",
                    })}
                    params={{ distillationId: distillation.id }}
                    to="/distillations/$distillationId"
                  >
                    {t("distillations.viewResult")}
                  </Link>
                  <Link
                    className={buttonVariants({
                      size: "sm",
                      variant: "outline",
                      className: "h-7 text-xs flex-1",
                    })}
                    search={{
                      distillationId: distillation.id,
                      sourceType: distillation.sourceType,
                      sourceId: distillation.sourceId ?? undefined,
                      sourceLabel: distillation.sourceLabel || undefined,
                      mode: distillation.mode,
                    }}
                    to="/distillation-studio"
                  >
                    {t("distillations.openInStudio")}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
