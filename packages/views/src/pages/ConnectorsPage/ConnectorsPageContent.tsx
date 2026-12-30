import { Plug } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/tabs";
import { PageHeader } from "../../components/PageHeader";
import { PageLoadingState } from "../../components/PageLoadingState";
import { SearchInput } from "../../components/primitives";
import { ConnectorCard } from "./ConnectorCard";
import { ConnectorSetupDialog } from "./ConnectorSetupDialog";
import { CONNECTOR_FILTERS } from "./connectorCatalog";
import { useConnectors } from "./useConnectors";

export const ConnectorsPageContent = () => {
  const {
    t,
    connectorsQuery,
    filteredItems,
    filter,
    search,
    activeDefinition,
    activeConnector,
    fieldValues,
    saving,
    disconnecting,
    canSubmit,
    handleOpenConfigure,
    handleDialogOpenChange,
    handleFieldChange,
    handleFilterClick,
    handleSearchChange,
    handleClearSearch,
    handleSave,
    handleDisconnect,
  } = useConnectors();

  const handleFilterChange = (next: string | null) => {
    if (!next) return;
    const match = CONNECTOR_FILTERS.find((item) => item.id === next);
    if (match) handleFilterClick(match.id)();
  };

  if (connectorsQuery.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          icon={<Plug className="size-[18px] text-muted-foreground" />}
          sub="连接常用第三方平台，为流水线与智能体提供外部数据与通知能力。"
          title={t("connectors.title")}
        />
        <PageLoadingState variant="connectors" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <SearchInput
            className="w-44 sm:w-56"
            clearLabel={t("common.clearSearch")}
            label={t("common.search")}
            placeholder="搜索第三方平台…"
            value={search}
            onChange={handleSearchChange}
            onClear={handleClearSearch}
          />
        }
        icon={<Plug className="size-[18px] text-muted-foreground" />}
        sub="连接常用第三方平台，为流水线与智能体提供外部数据与通知能力。"
        title={t("connectors.title")}
      />

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
        <div className="mb-4">
          <Tabs value={filter} onValueChange={handleFilterChange}>
            <TabsList className="max-w-full flex-nowrap overflow-x-auto no-bar">
              {CONNECTOR_FILTERS.map((item) => (
                <TabsTrigger
                  key={item.id}
                  className="shrink-0 whitespace-nowrap"
                  data-testid={`connectors-filter-${item.id}`}
                  value={item.id}
                >
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
        {filteredItems.length === 0 ? (
          <div className="grid place-items-center rounded-xl bg-surface-2/50 py-16 text-center text-muted-foreground">
            <Plug className="size-8 text-muted-foreground/30" />
            <p className="mt-2 text-[13px] font-medium text-foreground">
              {filter === "connected" ? "暂未连接任何第三方平台" : "未找到匹配的平台"}
            </p>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              {filter === "connected"
                ? "切换到「全部」选择常用平台（如 GitHub、飞书、Linear、Notion）一键连接。"
                : "换个关键词或切换分类试试。"}
            </p>
          </div>
        ) : (
          <div
            className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3"
            data-testid="connectors-catalog-grid"
          >
            {filteredItems.map(({ definition, connector }) => (
              <ConnectorCard
                key={definition.id}
                connector={connector}
                definition={definition}
                onConfigure={handleOpenConfigure}
              />
            ))}
          </div>
        )}
      </div>

      {activeDefinition ? (
        <ConnectorSetupDialog
          key={activeDefinition.id}
          canSubmit={canSubmit}
          connector={activeConnector}
          definition={activeDefinition}
          disconnecting={disconnecting}
          fieldValues={fieldValues}
          saving={saving}
          onDisconnect={handleDisconnect}
          onFieldChange={handleFieldChange}
          onOpenChange={handleDialogOpenChange}
          onSave={handleSave}
        />
      ) : null}
    </div>
  );
};
