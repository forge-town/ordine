import type { MouseEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Loader2,
  Orbit,
  Pin,
  Settings,
  Terminal,
  Workflow,
  X,
  XCircle,
} from "lucide-react";
import type { ExecutionJobSummary } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@repo/ui/context-menu";
import { cn } from "@repo/ui/lib/utils";
import { useOptionalPlatform } from "../../platform";
import { toastStore } from "../../store/toastStore";
import type { WorkspaceTab } from "../../store/workspaceTabsStore";
import { ACTIVE_JOB_STATES, formatJobElapsed } from "./useWorkspaceExecutionJobs";

export interface WorkspaceTabItemProps {
  canCloseOthers: boolean;
  canCloseRight: boolean;
  isActive: boolean;
  job?: ExecutionJobSummary;
  nowMs: number;
  tab: WorkspaceTab;
  onClose: (tabId: string) => void;
  onCloseOthers: (tabId: string) => void;
  onCloseRight: (tabId: string) => void;
  onPin: (tabId: string) => void;
}

const renderTabIcon = (
  tab: WorkspaceTab,
  job: ExecutionJobSummary | undefined,
  isActive: boolean,
) => {
  const mutedClass = isActive ? "text-foreground/80" : "text-muted-foreground/80";
  if (tab.kind === "orders" || tab.kind === "order") {
    return <Orbit className={cn("size-3.5 shrink-0", mutedClass)} />;
  }
  if (tab.kind === "orderStep") {
    return <Terminal className={cn("size-3.5 shrink-0", mutedClass)} />;
  }
  if (tab.kind === "pipelines" || tab.kind === "pipeline" || tab.kind === "pipelineDetail") {
    return <Workflow className={cn("size-3.5 shrink-0", mutedClass)} />;
  }
  if (tab.kind === "schedule") {
    return <CalendarClock className={cn("size-3.5 shrink-0", mutedClass)} />;
  }
  if (tab.kind === "settings") {
    return <Settings className={cn("size-3.5 shrink-0", mutedClass)} />;
  }
  if (tab.kind === "jobs") {
    return <Activity className={cn("size-3.5 shrink-0", mutedClass)} />;
  }

  const state = job?.state;
  if (state === "running" || state === "queued" || state === "cancelling") {
    return (
      <Loader2 className="size-3.5 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
    );
  }
  if (state === "waiting_for_input" || state === "paused") {
    return <Clock className="size-3.5 shrink-0 text-amber-500" />;
  }
  if (state === "succeeded") {
    return <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />;
  }
  if (state === "failed" || state === "timed_out" || state === "interrupted") {
    return <XCircle className="size-3.5 shrink-0 text-destructive" />;
  }

  return <Activity className={cn("size-3.5 shrink-0", mutedClass)} />;
};

const resolveTriggerOrigin = (
  activeRemoteUrl: string | undefined,
  apiBaseUrl: string | undefined,
): string => {
  if (activeRemoteUrl?.trim()) {
    return activeRemoteUrl.trim().replace(/\/+$/u, "");
  }
  const raw = apiBaseUrl?.trim() ?? "";
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return raw.replace(/\/api\/?$/u, "").replace(/\/$/u, "");
  }

  return "http://127.0.0.1:19433";
};

export const WorkspaceTabItem = ({
  canCloseOthers,
  canCloseRight,
  isActive,
  job,
  nowMs,
  tab,
  onClose,
  onCloseOthers,
  onCloseRight,
  onPin,
}: WorkspaceTabItemProps) => {
  const platform = useOptionalPlatform();
  const isRunning = Boolean(job && ACTIVE_JOB_STATES.has(job.state));
  const elapsed = job && isRunning ? formatJobElapsed(job, nowMs) : "";

  const copyValue = (value: string, label: string) => {
    void (platform?.copyText(value) ?? navigator.clipboard?.writeText(value));
    toastStore.getState().addToast({ type: "success", title: `已复制${label}` });
  };

  const pipelineIdForCopy =
    tab.kind === "pipeline" || tab.kind === "pipelineDetail"
      ? tab.entityId
      : tab.kind === "job"
        ? (tab.pipelineId ?? job?.pipelineId)
        : undefined;
  const jobIdForCopy = tab.kind === "job" ? tab.entityId : undefined;
  const orderIdForCopy =
    tab.kind === "order" ? tab.entityId : tab.kind === "orderStep" ? tab.orderId : undefined;
  const stepIdForCopy = tab.kind === "orderStep" ? tab.entityId : undefined;
  const triggerEndpoint =
    (tab.kind === "pipeline" || tab.kind === "pipelineDetail") && tab.entityId
      ? `${resolveTriggerOrigin(platform?.activeRemoteWorkspace?.remoteUrl, platform?.localApiBaseUrl ?? platform?.apiBaseUrl)}/api/triggers/${encodeURIComponent(tab.entityId)}`
      : undefined;

  const handleCloseClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    onClose(tab.id);
  };

  const handleDoubleClick = () => {
    if (tab.isPreview) {
      onPin(tab.id);
    }
  };

  const handleAuxClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button === 1) {
      event.preventDefault();
      onClose(tab.id);
    }
  };

  const handleCopyJobId = () => {
    if (jobIdForCopy) copyValue(jobIdForCopy, "任务 ID");
  };

  const handleCopyOrderId = () => {
    if (orderIdForCopy) copyValue(orderIdForCopy, "指令 ID");
  };

  const handleCopyStepId = () => {
    if (stepIdForCopy) copyValue(stepIdForCopy, "步骤 ID");
  };

  const handleCopyPipelineId = () => {
    if (pipelineIdForCopy) copyValue(pipelineIdForCopy, "流水线 ID");
  };

  const handleCopyTriggerUrl = () => {
    if (triggerEndpoint) copyValue(triggerEndpoint, "触发接口地址");
  };

  const handleCopyPath = () => {
    copyValue(tab.path, "页面路径");
  };

  const handlePinSelect = () => {
    onPin(tab.id);
  };

  const handleCloseSelect = () => {
    onClose(tab.id);
  };

  const handleCloseOthersSelect = () => {
    onCloseOthers(tab.id);
  };

  const handleCloseRightSelect = () => {
    onCloseRight(tab.id);
  };

  const linkClassName = "flex h-full min-w-[76px] max-w-[196px] items-center gap-1.5 pl-2.5 pr-6";
  const linkContent = (
    <>
      {renderTabIcon(tab, job, isActive)}
      <span
        className={cn(
          "truncate text-[12px] leading-none",
          tab.isPreview ? "italic font-normal" : "not-italic font-medium",
        )}
      >
        {tab.title}
      </span>
      {elapsed ? (
        <span className="shrink-0 font-mono text-[10px] font-medium tabular-nums text-cobalt">
          {elapsed}
        </span>
      ) : null}
    </>
  );

  const renderLink = () => {
    if (tab.kind === "orderStep" && tab.orderId && tab.entityId) {
      return (
        <Link
          className={linkClassName}
          params={{ orderId: tab.orderId, stepId: tab.entityId }}
          preload="intent"
          preloadDelay={30}
          to="/orders/$orderId/steps/$stepId"
        >
          {linkContent}
        </Link>
      );
    }
    if (tab.kind === "order" && tab.entityId) {
      return (
        <Link
          className={linkClassName}
          params={{ orderId: tab.entityId }}
          preload="intent"
          preloadDelay={30}
          to="/orders/$orderId"
        >
          {linkContent}
        </Link>
      );
    }
    if (tab.kind === "orders") {
      return (
        <Link className={linkClassName} preload="intent" preloadDelay={30} to="/orders">
          {linkContent}
        </Link>
      );
    }
    if (tab.kind === "pipeline" && tab.entityId) {
      return (
        <Link
          className={linkClassName}
          preload="intent"
          preloadDelay={30}
          search={{ id: tab.entityId }}
          to="/canvas"
        >
          {linkContent}
        </Link>
      );
    }
    if (tab.kind === "pipelineDetail" && tab.entityId) {
      return (
        <Link
          className={linkClassName}
          params={{ pipelineId: tab.entityId }}
          preload="intent"
          preloadDelay={30}
          to="/pipelines/$pipelineId"
        >
          {linkContent}
        </Link>
      );
    }
    if (tab.kind === "job" && tab.entityId) {
      return (
        <Link
          className={linkClassName}
          params={{ jobId: tab.entityId }}
          preload="intent"
          preloadDelay={30}
          to="/pipelines/jobs/$jobId"
        >
          {linkContent}
        </Link>
      );
    }
    if (tab.kind === "jobs") {
      return (
        <Link className={linkClassName} preload="intent" preloadDelay={30} to="/pipelines/jobs">
          {linkContent}
        </Link>
      );
    }
    if (tab.kind === "schedule") {
      return (
        <Link className={linkClassName} preload="intent" preloadDelay={30} to="/schedule">
          {linkContent}
        </Link>
      );
    }
    if (tab.kind === "settings") {
      return (
        <Link className={linkClassName} preload="intent" preloadDelay={30} to="/settings">
          {linkContent}
        </Link>
      );
    }

    return (
      <Link className={linkClassName} preload="intent" preloadDelay={30} to="/pipelines">
        {linkContent}
      </Link>
    );
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "group/ws-tab relative flex h-[26px] shrink-0 select-none items-center rounded-[7px] transition-colors",
          isActive
            ? "bg-foreground/[0.065] text-foreground ring-1 ring-border/75 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
            : isRunning
              ? "bg-cobalt/[0.07] text-foreground/85 ring-1 ring-cobalt/20 hover:bg-cobalt/[0.12]"
              : "bg-transparent text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground",
        )}
        data-active={isActive ? "true" : undefined}
        data-preview={tab.isPreview ? "true" : "false"}
        data-testid={`workspace-tab-${tab.id}`}
        role="group"
        title={tab.isPreview ? `${tab.title}（双击固定标签页）` : tab.title}
        onAuxClick={handleAuxClick}
        onDoubleClick={handleDoubleClick}
      >
        {renderLink()}

        <Button
          aria-label={`关闭 ${tab.title}`}
          className={cn(
            "absolute inset-y-0 right-1 my-auto size-[18px] rounded-sm p-0 text-muted-foreground/75 transition-opacity hover:bg-foreground/10 hover:text-foreground",
            isActive
              ? "opacity-65 hover:opacity-100"
              : "opacity-0 group-hover/ws-tab:opacity-100 group-focus-within/ws-tab:opacity-100",
          )}
          data-testid={`workspace-tab-close-${tab.id}`}
          size="icon-sm"
          type="button"
          variant="ghost"
          onClick={handleCloseClick}
        >
          <X className="size-3" />
        </Button>
      </ContextMenuTrigger>

      <ContextMenuContent className="w-52" data-testid={`workspace-tab-menu-${tab.id}`}>
        <ContextMenuGroup>
          <ContextMenuLabel className="flex flex-col gap-0.5 py-1">
            <span className="truncate text-xs font-medium text-foreground">{tab.title}</span>
            {tab.entityId ? (
              <span className="truncate font-mono text-[10px] font-normal text-muted-foreground">
                {tab.entityId}
              </span>
            ) : null}
          </ContextMenuLabel>
        </ContextMenuGroup>
        <ContextMenuSeparator />

        {jobIdForCopy ? (
          <ContextMenuItem
            data-testid={`workspace-tab-copy-job-id-${tab.id}`}
            onClick={handleCopyJobId}
          >
            <Copy className="size-3.5" />
            <span>复制任务 ID</span>
          </ContextMenuItem>
        ) : null}

        {stepIdForCopy ? (
          <ContextMenuItem
            data-testid={`workspace-tab-copy-step-id-${tab.id}`}
            onClick={handleCopyStepId}
          >
            <Copy className="size-3.5" />
            <span>复制步骤 ID</span>
          </ContextMenuItem>
        ) : null}

        {orderIdForCopy ? (
          <ContextMenuItem
            data-testid={`workspace-tab-copy-order-id-${tab.id}`}
            onClick={handleCopyOrderId}
          >
            <Copy className="size-3.5" />
            <span>复制指令 ID</span>
          </ContextMenuItem>
        ) : null}

        {pipelineIdForCopy ? (
          <ContextMenuItem
            data-testid={`workspace-tab-copy-pipeline-id-${tab.id}`}
            onClick={handleCopyPipelineId}
          >
            <Copy className="size-3.5" />
            <span>复制流水线 ID</span>
          </ContextMenuItem>
        ) : null}

        {triggerEndpoint ? (
          <ContextMenuItem
            data-testid={`workspace-tab-copy-trigger-url-${tab.id}`}
            onClick={handleCopyTriggerUrl}
          >
            <Link2 className="size-3.5" />
            <span>复制触发接口地址</span>
          </ContextMenuItem>
        ) : null}

        <ContextMenuItem data-testid={`workspace-tab-copy-path-${tab.id}`} onClick={handleCopyPath}>
          <Copy className="size-3.5" />
          <span>复制页面路径</span>
        </ContextMenuItem>

        <ContextMenuSeparator />

        {tab.isPreview ? (
          <ContextMenuItem onClick={handlePinSelect}>
            <Pin className="size-3.5" />
            <span>固定标签页</span>
          </ContextMenuItem>
        ) : null}

        <ContextMenuItem onClick={handleCloseSelect}>
          <X className="size-3.5" />
          <span>关闭标签页</span>
        </ContextMenuItem>

        {canCloseOthers ? (
          <ContextMenuItem onClick={handleCloseOthersSelect}>
            <X className="size-3.5" />
            <span>关闭其他标签页</span>
          </ContextMenuItem>
        ) : null}

        {canCloseRight ? (
          <ContextMenuItem onClick={handleCloseRightSelect}>
            <X className="size-3.5" />
            <span>关闭右侧标签页</span>
          </ContextMenuItem>
        ) : null}
      </ContextMenuContent>
    </ContextMenu>
  );
};
