import { usePlatform } from "../../../platform";
import { useState } from "react";
import { ResultAsync } from "neverthrow";
import { useDelete, useOne } from "@refinedev/core";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useStore } from "zustand";
import {
  Bot,
  Trash2,
  Pencil,
  Cpu,
  Tag,
  Wrench,
  Sparkles,
  FileText,
  Copy,
  Check,
  AlertTriangle,
  RefreshCw,
  SearchX,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { Badge } from "@repo/ui/badge";
import { Separator } from "@repo/ui/separator";
import { AgentDetailSkeleton } from "./AgentDetailSkeleton";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import type { Agent } from "@repo/schemas";
import { ResourceName } from "../../../constants";
import { AgentAvatar } from "../../../components/AgentAvatar";
import { PageHeader } from "../../../components/PageHeader";
import { PageState } from "../../../components/PageState";
import { RuntimeIcon } from "../../RuntimesPage/RuntimeIcon";
import { getRuntimeDisplayMeta } from "../../AgentsPage/AgentFormDialog/runtimeDisplayMeta";
import { useAgentDetailPageStore } from "../_store";
import { AgentEditDialog } from "../AgentEditDialog";
import { PropRow } from "./PropRow";

const s = "agents";

export const AgentDetailPageContent = () => {
  const { t } = useTranslation();
  const { copyText } = usePlatform();
  const { agentId } = useParams({ strict: false }) as { agentId: string };
  const navigate = useNavigate();
  const { mutateAsync: deleteAgent } = useDelete();
  const [showEditDialog, handleDialogOpenChange] = useState(false);
  const { result, query: agentQuery } = useOne<Agent>({
    resource: ResourceName.agents,
    id: agentId,
  });

  const store = useAgentDetailPageStore();
  const deleteConfirm = useStore(store, (s) => s.deleteConfirm);
  const copied = useStore(store, (s) => s.copied);
  const handleDeleteButtonClick = useStore(store, (s) => s.handleDeleteButtonClick);
  const handleDeleteButtonBlur = useStore(store, (s) => s.handleDeleteButtonBlur);
  const handleCopyIdButtonClick = useStore(store, (s) => s.handleCopyIdButtonClick);

  const agent = result ?? null;
  const handleEdit = () => handleDialogOpenChange(true);
  const handleUpdated = async () => {
    await agentQuery.refetch();
    handleDialogOpenChange(false);
  };
  const handleAgentRetry = () => void agentQuery.refetch();
  const handleDeleteAgentButtonClick = (id: string) => {
    void handleDeleteButtonClick(id, {
      deleteAgent: (agentIdToDelete) =>
        deleteAgent({
          resource: ResourceName.agents,
          id: agentIdToDelete,
        }),
      navigateToAgents: () => navigate({ to: "/agents" }),
    });
  };
  const handleCopyAgentIdButtonClick = (id: string) => {
    void handleCopyIdButtonClick(id, (agentIdToCopy) =>
      ResultAsync.fromPromise(
        copyText(agentIdToCopy),
        () => "clipboard-copy-failed" as const,
      ).match(
        () => true,
        () => false,
      ),
    );
  };

  if (agentQuery.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          backTo="/agents"
          icon={<Bot className="h-4 w-4 text-primary" />}
          title={t(`${s}.title`)}
        />
        <AgentDetailSkeleton />
      </div>
    );
  }

  if (agentQuery.isError) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          backTo="/agents"
          icon={<Bot className="h-4 w-4 text-primary" />}
          title={t(`${s}.title`)}
        />
        <div className="flex-1 p-6">
          <PageState
            action={
              <Button size="sm" variant="outline" onClick={handleAgentRetry}>
                <RefreshCw className="size-3.5" />
                {t("common.retry")}
              </Button>
            }
            description={t("common.loadFailedDescription")}
            icon={<AlertTriangle />}
            title={t("common.loadFailed")}
          />
        </div>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          backTo="/agents"
          icon={<Bot className="h-4 w-4 text-primary" />}
          title={t(`${s}.title`)}
        />
        <div className="flex-1 p-6">
          <PageState
            action={
              <Button size="sm" variant="outline" onClick={handleAgentRetry}>
                <RefreshCw className="size-3.5" />
                {t("common.retry")}
              </Button>
            }
            description={t("agents.notFoundDescription")}
            icon={<SearchX />}
            title={t("common.notFound")}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleEdit}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              {t(`${s}.editTitle`)}
            </Button>
            <Button
              aria-label={t(
                deleteConfirm ? "executionUi.confirmDeleteAgent" : "executionUi.deleteAgent",
                { name: agent.name },
              )}
              size="icon"
              variant={deleteConfirm ? "destructive" : "ghost"}
              onBlur={handleDeleteButtonBlur}
              onClick={() => handleDeleteAgentButtonClick(agent.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        }
        backTo="/agents"
        icon={<AgentAvatar avatar={agent.avatar} name={agent.name} seed={agent.id} size="xs" />}
        title={agent.name}
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
        <div className="grid gap-5 md:grid-cols-[320px_minmax(0,1fr)]">
          {/* Left: Inspector sidebar */}
          <div className={cn(surfaceCardVariants(), "flex flex-col gap-4 p-5")}>
            <div className="flex flex-col items-center gap-3 pb-2">
              <AgentAvatar
                avatar={agent.avatar}
                className="shadow-xs"
                name={agent.name}
                seed={agent.id}
                size="xl"
              />
              <h2 className="text-center text-sm font-semibold">{agent.name}</h2>
              {agent.description && (
                <p className="text-center text-xs text-muted-foreground line-clamp-3">
                  {agent.description}
                </p>
              )}
            </div>

            <Separator />

            <div className="flex flex-col">
              <PropRow icon={<Cpu className="h-3.5 w-3.5" />} label={t(`${s}.defaultRuntime`)}>
                {agent.defaultRuntime ? (
                  <Badge className="gap-1.5" variant="outline">
                    <RuntimeIcon
                      ariaHidden
                      className="size-3 shrink-0"
                      type={agent.defaultRuntime}
                    />
                    <span>{getRuntimeDisplayMeta(agent.defaultRuntime).label}</span>
                  </Badge>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </PropRow>

              <PropRow icon={<Tag className="h-3.5 w-3.5" />} label={t(`${s}.tags`)}>
                {agent.tags.length > 0 ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    {agent.tags.map((tag) => (
                      <Badge key={tag} className="text-[10px]" variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </PropRow>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-muted-foreground">{agent.id}</span>
              <Button
                aria-label={t(copied ? "executionUi.copied" : "executionUi.copyAgentId")}
                className="h-6 w-6"
                size="icon"
                variant="ghost"
                onClick={() => handleCopyAgentIdButtonClick(agent.id)}
              >
                {copied ? (
                  <Check className="h-3 w-3 text-green-500" />
                ) : (
                  <Copy className="h-3 w-3 text-muted-foreground" />
                )}
              </Button>
            </div>
          </div>

          {/* Right: Content pane */}
          <div className={cn(surfaceCardVariants(), "flex flex-col overflow-hidden")}>
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              {/* System Prompt */}
              {agent.systemPrompt && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <FileText className="h-3.5 w-3.5" />
                    {t(`${s}.form.systemPrompt`)}
                  </div>
                  <pre className="overflow-x-auto rounded-lg border bg-muted/30 p-4 font-mono text-xs leading-relaxed text-foreground/80 whitespace-pre-wrap">
                    {agent.systemPrompt}
                  </pre>
                </div>
              )}

              {/* Capabilities */}
              {agent.capabilities.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t(`${s}.capabilities`)}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {agent.capabilities.map((cap) => (
                      <div
                        key={cap.name}
                        className="rounded-md border bg-card p-3 transition-colors"
                      >
                        <div className="text-sm font-medium">{cap.name}</div>
                        {cap.description && (
                          <div className="mt-1 text-xs text-muted-foreground">
                            {cap.description}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Allowed Tools */}
              {agent.allowedTools.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Wrench className="h-3.5 w-3.5" />
                    {t(`${s}.allowedTools`)}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {agent.allowedTools.map((tool) => (
                      <Badge key={tool} className="font-mono text-xs" variant="secondary">
                        {tool}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Allowed Skills */}
              {agent.allowedSkillIds.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5" />
                    {t(`${s}.allowedSkills`)}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {agent.allowedSkillIds.map((skillId) => (
                      <Badge key={skillId} className="font-mono text-xs" variant="outline">
                        {skillId}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Empty state */}
              {!agent.systemPrompt &&
                agent.capabilities.length === 0 &&
                agent.allowedTools.length === 0 &&
                agent.allowedSkillIds.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                    <Bot className="mb-3 h-8 w-8 opacity-30" />
                    <p className="text-xs">{t(`${s}.noCapabilities`)}</p>
                  </div>
                )}
            </div>
          </div>
        </div>
      </div>

      <AgentEditDialog
        agent={agent}
        open={showEditDialog}
        onOpenChange={handleDialogOpenChange}
        onUpdated={handleUpdated}
      />
    </div>
  );
};
