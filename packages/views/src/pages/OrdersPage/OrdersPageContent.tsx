import { useMemo, useState } from "react";
import { useList } from "@refinedev/core";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ResultAsync } from "neverthrow";
import { ArrowRight, Bot, Plus } from "lucide-react";
import type { Agent, AgentRuntimeCatalogEntry, OrderPlannerChoice } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { ResourceName } from "../../constants";
import { useRuntimeCatalog } from "../../hooks/useRuntimeCatalog";
import { useWorkspaceId } from "../../hooks/useWorkspace";
import { usePlatform } from "../../platform";
import { toastStore } from "../../store/toastStore";
import { OrderCommanderIcon } from "./OrderCommanderIcon";
import { OrderComposer, type AgentPickerOption, type RuntimePickerOption } from "./OrderComposer";
import { createOrdersClient } from "./ordersClient";

const mapCatalogToOptions = (entries: readonly AgentRuntimeCatalogEntry[]): RuntimePickerOption[] =>
  entries
    .filter((entry) => entry.availability === "launchable" || entry.availability === "detected")
    .map((entry) => ({
      id: entry.runtimeConfigId ?? `local-${entry.runtime}`,
      name: entry.displayName || entry.runtime,
      type: entry.runtime,
    }));

const mapAgentsToOptions = (agents: readonly Agent[]): AgentPickerOption[] =>
  agents.map((agent) => ({
    id: agent.id,
    name: agent.name,
    avatar: agent.avatar,
    description: agent.description,
    defaultRuntime: agent.defaultRuntime,
    defaultModel: agent.defaultModel,
  }));

export const OrdersPageContent = () => {
  const platform = usePlatform();
  const workspaceId = useWorkspaceId();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const client = useMemo(() => createOrdersClient(platform), [platform]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { result: agentsResult, query: agentsQuery } = useList<Agent>({
    resource: ResourceName.agents,
    queryOptions: { retry: false },
  });
  const agents = useMemo(() => mapAgentsToOptions(agentsResult.data), [agentsResult.data]);
  const showEmptyAgentsGuidance =
    !agentsQuery.isPending && !agentsQuery.isError && agents.length === 0;

  const { catalog } = useRuntimeCatalog();
  const runtimes = useMemo(() => mapCatalogToOptions(catalog), [catalog]);

  const handleCreateOrder = async (payload: {
    goal: string;
    plannerChoice?: OrderPlannerChoice | null;
  }) => {
    setIsSubmitting(true);
    const result = await ResultAsync.fromPromise(
      client.createOrder({
        workspaceId,
        goal: payload.goal,
        ...(payload.plannerChoice ? { plannerChoice: payload.plannerChoice } : {}),
      }),
      (cause) => (cause instanceof Error ? cause.message : "创建指令失败"),
    );
    setIsSubmitting(false);

    result.match(
      (created) => {
        void queryClient.invalidateQueries({
          queryKey: ["orders", platform.apiBaseUrl, workspaceId],
        });
        toastStore.getState().addToast({
          type: "success",
          title: `已下达指令「${created.title}」`,
        });
        void navigate({ to: "/orders/$orderId", params: { orderId: created.id } });
      },
      (message) => {
        toastStore.getState().addToast({
          type: "error",
          title: "下达指令失败",
          description: message,
        });
      },
    );
  };

  const handleCreateAgentClick = () => {
    void navigate({ to: "/agents", search: { create: true } as never });
  };

  const handleOpenHistoryClick = () => {
    void navigate({ to: "/pipelines/jobs", search: { tab: "orders" } as never });
  };

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="orders-launchpad-page">
      <main className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 pb-16 pt-8">
        <div className="w-full max-w-2xl">
          <div className="mb-5 flex flex-col items-center text-center">
            <OrderCommanderIcon className="mb-3" />
            <h1 className="text-base font-semibold tracking-[-0.015em] text-foreground">
              下达指令
            </h1>
          </div>

          <OrderComposer
            agents={agents}
            isSubmitting={isSubmitting}
            runtimes={runtimes}
            onCreateAgent={handleCreateAgentClick}
            onSubmit={handleCreateOrder}
          />

          {showEmptyAgentsGuidance ? (
            <div
              className="mt-3 flex flex-nowrap items-center justify-between gap-3 rounded-xl border border-dashed border-border/80 bg-surface/65 px-3.5 py-2"
              data-testid="orders-empty-agents-banner"
            >
              <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                <Bot className="size-3.5 shrink-0 text-foreground/75" />
                <span className="truncate">尚未配置智能体，当前暂用底层运行时</span>
              </div>
              <Button
                className="h-7 shrink-0 gap-1 rounded-lg px-2.5 text-[11px] font-medium"
                data-testid="orders-create-agent-cta"
                size="xs"
                type="button"
                variant="outline"
                onClick={handleCreateAgentClick}
              >
                <Plus className="size-3" />
                <span>创建智能体</span>
              </Button>
            </div>
          ) : null}

          <div className="mt-4 flex justify-center">
            <Button
              className="h-7 gap-1 rounded-lg px-2.5 text-[11px] font-normal text-muted-foreground hover:text-foreground"
              data-testid="orders-open-history-link"
              size="xs"
              type="button"
              variant="ghost"
              onClick={handleOpenHistoryClick}
            >
              <span>查看指令运行记录</span>
              <ArrowRight className="size-3" />
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};
