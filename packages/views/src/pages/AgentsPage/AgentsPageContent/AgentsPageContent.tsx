import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { Bot, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import type { Agent } from "@repo/schemas";
import { useList } from "@refinedev/core";
import { ResourceName } from "../../../constants";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { PageHeader } from "../../../components/PageHeader";
import { PageState } from "../../../components/PageState";
import { SearchInput } from "../../../components/primitives";
import { useAgentsPageStore } from "../_store";
import { AgentFormDialog } from "../AgentFormDialog";
import { AgentsDataTable } from "../AgentsDataTable";

export const AgentsPageContent = () => {
  const { result: agentsResult, query: agentsQuery } = useList<Agent>({
    resource: ResourceName.agents,
    queryOptions: { retry: false },
  });
  const agents = agentsResult.data;
  const { t } = useTranslation();

  const store = useAgentsPageStore();
  const search = useStore(store, (s) => s.search);
  const showForm = useStore(store, (s) => s.showForm);
  const handleSearchInputChange = useStore(store, (s) => s.handleSearchInputChange);
  const handleSearchChange = (value: string) =>
    handleSearchInputChange({
      target: { value },
    } as React.ChangeEvent<HTMLInputElement>);
  const handleClearSearch = () => handleSearchChange("");
  const handleAddAgentButtonClick = useStore(store, (s) => s.handleAddAgentButtonClick);
  const autoOpenedCreateRef = useRef(false);

  useEffect(() => {
    if (autoOpenedCreateRef.current) return;
    const rawSearch = globalThis.location?.search;
    if (!rawSearch) return;
    const params = new URLSearchParams(rawSearch);
    const createParam = params.get("create")?.replaceAll(/^"|"$/gu, "");
    if (createParam !== "true" && createParam !== "1") return;
    autoOpenedCreateRef.current = true;
    handleAddAgentButtonClick();
    params.delete("create");
    const nextQuery = params.toString();
    const nextUrl = `${globalThis.location.pathname}${nextQuery ? `?${nextQuery}` : ""}${globalThis.location.hash}`;
    globalThis.history?.replaceState?.(globalThis.history.state, "", nextUrl);
  }, [handleAddAgentButtonClick]);

  const filtered = agents.filter((a: Agent) => {
    const matchesSearch =
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      (a.description ?? "").toLowerCase().includes(search.toLowerCase());

    return matchesSearch;
  });

  const handleRetry = () => void agentsQuery.refetch();

  if (agentsQuery?.isError && !agentsQuery.data) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          icon={<Bot className="h-4 w-4 text-primary" />}
          sub="基于底层运行时定制角色提示词与专属执行配置。"
          title={t("agents.title")}
        />
        <div className="flex min-h-0 flex-1 flex-col px-4 py-6 sm:px-7">
          <PageState
            action={
              <Button size="sm" variant="outline" onClick={handleRetry}>
                {t("common.retry")}
              </Button>
            }
            icon={<Bot />}
            title={t("common.loadFailed")}
          />
        </div>
      </div>
    );
  }

  if (agentsQuery?.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          actions={
            <Button
              className="flex items-center gap-1.5"
              size="sm"
              onClick={handleAddAgentButtonClick}
            >
              <Plus className="h-3.5 w-3.5" />
              {t("agents.create")}
            </Button>
          }
          icon={<Bot className="h-4 w-4 text-primary" />}
          sub="基于底层运行时定制角色提示词与专属执行配置。"
          title={t("agents.title")}
        />
        <PageLoadingState variant="table" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <Button
            className="flex items-center gap-1.5"
            size="sm"
            onClick={handleAddAgentButtonClick}
          >
            <Plus className="h-3.5 w-3.5" />
            {t("agents.create")}
          </Button>
        }
        icon={<Bot className="h-4 w-4 text-primary" />}
        sub="基于底层运行时定制角色提示词与专属执行配置。"
        title={t("agents.title")}
      />

      {showForm && <AgentFormDialog />}

      {/* Toolbar aligned with Pipelines / Jobs / Operations */}
      <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-4 sm:px-7">
        <SearchInput
          className="w-full sm:w-64"
          clearLabel={t("common.clearSearch")}
          label={t("common.search")}
          placeholder={t("agents.searchPlaceholder")}
          value={search}
          onChange={handleSearchChange}
          onClear={handleClearSearch}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-px sm:px-7">
        {filtered.length === 0 ? (
          <PageState
            action={
              agents.length === 0 ? (
                <Button
                  className="h-9 gap-1.5 rounded-xl px-4 shadow-soft"
                  size="sm"
                  onClick={handleAddAgentButtonClick}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("agents.create")}
                </Button>
              ) : (
                <Button
                  className="h-9 rounded-xl px-4"
                  size="sm"
                  variant="outline"
                  onClick={handleClearSearch}
                >
                  {t("common.clearSearch")}
                </Button>
              )
            }
            icon={<Bot />}
            title={agents.length === 0 ? t("agents.noAgents") : t("common.noResults")}
          />
        ) : (
          <AgentsDataTable data={filtered} />
        )}
      </div>
    </div>
  );
};
