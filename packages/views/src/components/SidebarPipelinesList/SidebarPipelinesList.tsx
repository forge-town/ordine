import { useState, type MouseEvent } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useCreate, useCustomMutation, useList } from "@refinedev/core";
import { Loader2, Play, Plus, Workflow } from "lucide-react";
import { ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import {
  ExecutionOverridesSchema,
  ExecutionPortValuesSchema,
  PipelineDefinitionSchema,
  RunRequestInputSchema,
  RunRequestReceiptSchema,
  type PipelineData,
  type RunRequestReceipt,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  useSidebar,
} from "@repo/ui/sidebar";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../constants";
import { registerOptimisticExecutionJob } from "../../execution/executionActivity";
import { useWorkspaceFilters, useWorkspaceId } from "../../hooks/useWorkspace";
import { useSelectableLocalRuntimes } from "../../pages/CanvasPage/utils/useSelectableLocalRuntimes";
import { toastStore } from "../../store/toastStore";

export interface SidebarPipelinesListProps {
  currentPath: string;
  onNavigate?: () => void;
  onNewPipeline?: () => void;
}

export const SidebarPipelinesList = ({
  currentPath,
  onNavigate: handleNavigate,
  onNewPipeline: handleCustomNewPipeline,
}: SidebarPipelinesListProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const workspaceId = useWorkspaceId();
  const { state: sidebarState } = useSidebar();
  const activeCanvasId = useRouterState({
    select: (state) => {
      const search = state.location.search as Record<string, unknown> | undefined;

      return typeof search?.id === "string" ? search.id : null;
    },
  });

  const { result: pipelinesResult, query: pipelinesQuery } = useList<PipelineData>({
    filters: useWorkspaceFilters(),
    resource: ResourceName.pipelines,
  });
  const pipelines = pipelinesResult.data;

  const { mutateAsync: createPipelineMutate } = useCreate<PipelineData>();
  const { mutateAsync: publishCanvasMutate } = useCustomMutation({
    mutationOptions: { retry: false },
  });
  const { mutateAsync: createExecutionMutate } = useCreate<RunRequestReceipt>({
    mutationOptions: { retry: false },
  });
  const selectableRuntimes = useSelectableLocalRuntimes();
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const handleCreatePipeline = async () => {
    if (handleCustomNewPipeline) {
      handleCustomNewPipeline();

      return;
    }
    if (creating) return;
    setCreating(true);
    const id = `pipeline-${Date.now()}`;
    const now = new Date();
    const outcome = await ResultAsync.fromPromise(
      createPipelineMutate({
        resource: ResourceName.pipelines,
        values: {
          id,
          name: t("pipelines.createNew", { defaultValue: "新建流水线" }),
          description: "",
          sharedContext: "",
          tags: [],
          createdAt: now,
          updatedAt: now,
          timeoutMs: null,
          workspaceId,
          status: "draft",
          version: 1,
          nodes: [],
          edges: [],
        },
        successNotification: false,
        errorNotification: false,
      }),
      (cause) => (cause instanceof Error ? cause.message : t("pipelines.creationFailed")),
    );
    setCreating(false);
    outcome.match(
      (created) => {
        const saved = created.data;
        handleNavigate?.();
        void navigate({ to: "/canvas", search: { id: saved.id } });
      },
      (message) => {
        toastStore.getState().addToast({
          type: "error",
          title: t("pipelines.creationFailed", { defaultValue: "创建流水线失败" }),
          description: message,
        });
      },
    );
  };

  const handlePlayPipeline = async (
    event: MouseEvent<HTMLButtonElement>,
    pipeline: PipelineData,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (playingId) return;
    setPlayingId(pipeline.id);

    const needsFallbackRuntime = pipeline.nodes.some(
      (node) =>
        node.data.nodeType === "operation" && !node.data.executionOverrides?.runtimeConfigId,
    );
    const defaultRuntimeId = selectableRuntimes[0]?.id;
    const executionOverrides =
      needsFallbackRuntime && defaultRuntimeId ? { runtimeConfigId: defaultRuntimeId } : {};

    const outcome = await ResultAsync.fromPromise(
      (async () => {
        const publishedResponse = await publishCanvasMutate({
          url: "execution/publish-canvas",
          method: "post",
          values: { pipelineId: pipeline.id, executionOverrides },
        });
        const publishedPayload = publishedResponse.data as {
          pipeline: unknown;
          inputs?: unknown;
          executionOverrides?: unknown;
        };
        const publishedPipeline = PipelineDefinitionSchema.parse(publishedPayload.pipeline);
        const request = RunRequestInputSchema.parse({
          apiVersion: 2,
          requestId: crypto.randomUUID(),
          pipelineId: publishedPipeline.id,
          expectedRevision: publishedPipeline.revision,
          inputs: ExecutionPortValuesSchema.parse(publishedPayload.inputs ?? {}),
          executionOverrides: ExecutionOverridesSchema.parse(
            publishedPayload.executionOverrides ?? {},
          ),
          deliveryRequirements: [],
        });

        const submission = await createExecutionMutate({
          dataProviderName: "execution",
          resource: "run-requests",
          values: request,
          successNotification: false,
          errorNotification: false,
        });
        const initialReceipt = RunRequestReceiptSchema.parse(submission.data);
        const approvedResponse =
          initialReceipt.state === "awaiting_approval"
            ? await createExecutionMutate({
                dataProviderName: "execution",
                resource: "approval-actions",
                values: { approvalId: initialReceipt.approvalId, action: "approve" },
                successNotification: false,
                errorNotification: false,
              })
            : null;
        const finalReceipt = approvedResponse
          ? RunRequestReceiptSchema.parse(approvedResponse.data)
          : initialReceipt;

        if (finalReceipt.state === "accepted") {
          registerOptimisticExecutionJob({
            jobId: finalReceipt.jobId,
            pipelineId: publishedPipeline.id,
            pipelineName: pipeline.name,
            pipelineRevision: publishedPipeline.revision,
            requestId: request.requestId,
            workspaceId,
          });
        }

        return finalReceipt;
      })(),
      (cause) => (cause instanceof Error ? cause.message : "启动流水线失败"),
    );

    setPlayingId(null);

    outcome.match(
      (receipt) => {
        toastStore.getState().addToast({
          type: "success",
          title: `已启动「${pipeline.name}」`,
        });
        handleNavigate?.();
        if (receipt.state === "accepted") {
          void navigate({ to: "/pipelines/jobs/$jobId", params: { jobId: receipt.jobId } });
        }
      },
      (message) => {
        toastStore.getState().addToast({
          type: "error",
          title: `无法运行「${pipeline.name}」`,
          description: message,
        });
      },
    );
  };

  const isPipelinesIndexActive = currentPath === "/pipelines";
  const handleNewClick = () => void handleCreatePipeline();
  const handlePlayClick = (event: MouseEvent<HTMLButtonElement>, pipeline: PipelineData) => {
    void handlePlayPipeline(event, pipeline);
  };

  return (
    <SidebarGroup className="overflow-hidden px-2 pb-1 pt-0" data-testid="sidebar-pipelines-list">
      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          <SidebarMenuItem className="relative">
            <SidebarMenuButton
              className={cn(
                "h-8 gap-2 text-xs group-data-[collapsible=icon]/sidebar:justify-center",
                sidebarState !== "collapsed" && "pr-8",
              )}
              data-testid="sidebar-nav-pipelines"
              isActive={isPipelinesIndexActive}
              render={
                <Link preload="intent" preloadDelay={30} to="/pipelines" onClick={handleNavigate} />
              }
              tooltip={t("nav.pipelines", { defaultValue: "流水线" })}
            >
              <Workflow
                className={cn(
                  "size-3.5 shrink-0",
                  isPipelinesIndexActive
                    ? "text-sidebar-accent-foreground"
                    : "text-muted-foreground",
                )}
              />
              <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]/sidebar:hidden">
                {t("nav.pipelines", { defaultValue: "流水线" })}
              </span>
            </SidebarMenuButton>

            {sidebarState === "collapsed" ? null : (
              <Button
                aria-label={t("nav.newPipeline", { defaultValue: "新建流水线" })}
                className="absolute inset-y-0 right-0 my-auto size-7 rounded-md p-0 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground active:translate-y-0!"
                data-testid="sidebar-new-pipeline"
                disabled={creating}
                size="icon-sm"
                type="button"
                variant="ghost"
                onClick={handleNewClick}
              >
                {creating ? (
                  <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Plus className="size-3.5" />
                )}
              </Button>
            )}
          </SidebarMenuItem>

          {sidebarState === "collapsed" ? null : (
            <div className="ml-3.5 flex flex-col gap-0.5 border-l border-sidebar-border/80 pl-2">
              {pipelinesQuery?.isLoading && pipelines.length === 0 ? (
                <>
                  <SidebarMenuItem>
                    <SidebarMenuSkeleton width="68%" />
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuSkeleton width="82%" />
                  </SidebarMenuItem>
                </>
              ) : pipelines.length === 0 ? (
                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-7 gap-1.5 text-xs text-muted-foreground"
                    tooltip={t("nav.newPipeline", { defaultValue: "新建流水线" })}
                    onClick={handleNewClick}
                  >
                    <Plus className="size-3" />
                    <span className="truncate">
                      {t("nav.newPipeline", { defaultValue: "新建流水线" })}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ) : (
                pipelines.map((pipeline) => {
                  const isActive = currentPath === "/canvas" && activeCanvasId === pipeline.id;
                  const isStarting = playingId === pipeline.id;

                  return (
                    <SidebarMenuItem key={pipeline.id} className="group/pipeline-row relative">
                      <SidebarMenuButton
                        className="h-7 gap-2 pr-8 text-xs text-muted-foreground hover:text-foreground data-[active=true]:text-sidebar-accent-foreground"
                        data-testid={`sidebar-pipeline-${pipeline.id}`}
                        isActive={isActive}
                        render={
                          <Link
                            preload="intent"
                            preloadDelay={30}
                            search={{ id: pipeline.id }}
                            to="/canvas"
                            onClick={handleNavigate}
                          />
                        }
                        tooltip={pipeline.name}
                      >
                        <span className="min-w-0 flex-1 truncate">{pipeline.name}</span>
                      </SidebarMenuButton>

                      <Button
                        aria-label={`运行 ${pipeline.name}`}
                        className={cn(
                          "absolute inset-y-0 right-0 my-auto size-7 rounded-md p-0 text-muted-foreground transition-opacity hover:bg-sidebar-accent hover:text-foreground active:translate-y-0!",
                          isStarting
                            ? "opacity-100"
                            : "opacity-0 group-hover/pipeline-row:opacity-100 group-focus-within/pipeline-row:opacity-100",
                        )}
                        data-testid={`sidebar-pipeline-play-${pipeline.id}`}
                        disabled={Boolean(playingId)}
                        size="icon-sm"
                        type="button"
                        variant="ghost"
                        onClick={(event) => handlePlayClick(event, pipeline)}
                      >
                        {isStarting ? (
                          <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
                        ) : (
                          <Play className="size-3 fill-current" />
                        )}
                      </Button>
                    </SidebarMenuItem>
                  );
                })
              )}
            </div>
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};
