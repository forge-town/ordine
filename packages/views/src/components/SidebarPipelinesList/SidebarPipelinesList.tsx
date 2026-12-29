import { useState, type MouseEvent } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useCreate, useCustomMutation, useList } from "@refinedev/core";
import { GitBranch, Loader2, Play, Plus } from "lucide-react";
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
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@repo/ui/sidebar";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../constants";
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

  const { result: pipelinesResult } = useList<PipelineData>({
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
        if (initialReceipt.state === "awaiting_approval") {
          const approved = await createExecutionMutate({
            dataProviderName: "execution",
            resource: "approval-actions",
            values: { approvalId: initialReceipt.approvalId, action: "approve" },
            successNotification: false,
            errorNotification: false,
          });

          return RunRequestReceiptSchema.parse(approved.data);
        }

        return initialReceipt;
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

  const handleNewClick = () => void handleCreatePipeline();
  const handlePlayClick = (event: MouseEvent<HTMLButtonElement>, pipeline: PipelineData) => {
    void handlePlayPipeline(event, pipeline);
  };

  return (
    <SidebarGroup className="overflow-hidden px-2 py-1" data-testid="sidebar-pipelines-list">
      <SidebarGroupLabel className="flex items-center justify-between gap-2 px-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground group-data-[collapsible=icon]/sidebar:pointer-events-none">
        <Link
          className="truncate transition-colors hover:text-foreground"
          to="/pipelines"
          onClick={handleNavigate}
        >
          {t("nav.pipelines", { defaultValue: "流水线" })}
        </Link>
        <Button
          aria-label={t("nav.newPipeline", { defaultValue: "新建流水线" })}
          className="size-5 rounded-md p-0 text-muted-foreground hover:text-foreground"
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
      </SidebarGroupLabel>

      <SidebarGroupContent>
        <SidebarMenu className="gap-0.5">
          {pipelines.length === 0 ? (
            <SidebarMenuItem>
              <SidebarMenuButton
                className="h-8 text-xs text-muted-foreground"
                tooltip={t("nav.newPipeline", { defaultValue: "新建流水线" })}
                onClick={handleNewClick}
              >
                <Plus className="size-3.5" />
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
                    className={cn(
                      "h-8 gap-2 text-xs group-data-[collapsible=icon]/sidebar:justify-center",
                      sidebarState !== "collapsed" && "pr-8",
                    )}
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
                    <GitBranch className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]/sidebar:hidden">
                      {pipeline.name}
                    </span>
                  </SidebarMenuButton>

                  {sidebarState === "collapsed" ? null : (
                    <Button
                      aria-label={`运行 ${pipeline.name}`}
                      className={cn(
                        "absolute top-1/2 right-1 size-6 -translate-y-1/2 rounded-md p-0 text-muted-foreground transition-opacity hover:bg-sidebar-accent hover:text-foreground",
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
                  )}
                </SidebarMenuItem>
              );
            })
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
};
