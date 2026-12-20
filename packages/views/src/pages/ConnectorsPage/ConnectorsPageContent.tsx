import { ChoiceSelect } from "@repo/ui/select";
import { Plus, Plug } from "lucide-react";
import { type ConnectorMethod } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { Input } from "@repo/ui/input";
import { PageHeader } from "../../components/PageHeader";
import { PageLoadingState } from "../../components/PageLoadingState";
import { ConnectorCard } from "./ConnectorCard";
import { type ConnectorTransport, CONNECTOR_FILTERS } from "./connectorForm";
import { useConnectors } from "./useConnectors";

export const ConnectorsPageContent = () => {
  const connectorPage = useConnectors();
  const {
    t,
    connectorsQuery,
    connectors,
    filter,
    dialogOpen,
    editingConnector,
    form,
    setForm,
    connectingId,
    connectionMessage,
    connectionFailed,
    filteredConnectors,
    formReady,
    handleAddConnectorClick,
    handleManageConnector,
    handleFilterButtonClick,
    handleDialogOpenChange,
    handleDialogCancelClick,
    handleConnectConnector,
    handleSaveConnectorClick,
    handleFieldChange,
  } = connectorPage;

  if (connectorsQuery.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          eyebrow={t("nav.groups.capabilities")}
          icon={<Plug className="size-[18px] text-muted-foreground" />}
          sub={t("connectors.subtitle")}
          title={t("connectors.title")}
        />
        <PageLoadingState variant="grid" />
      </div>
    );
  }

  const handleMethodChange = (method: ConnectorMethod) =>
    setForm((current) => ({ ...current, method }));
  const handleTransportChange = (transport: ConnectorTransport) =>
    setForm((current) => ({ ...current, transport }));

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <Button className="gap-1.5" size="sm" onClick={handleAddConnectorClick}>
            <Plus className="size-4" />
            {t("connectors.add")}
          </Button>
        }
        badge={<span className="text-xs text-muted-foreground">{connectors.length}</span>}
        eyebrow={t("nav.groups.capabilities")}
        icon={<Plug className="size-[18px] text-muted-foreground" />}
        sub={t("connectors.subtitle")}
        title={t("connectors.title")}
      />

      <div className="flex flex-wrap items-center gap-1 border-b border-border bg-background px-4 py-3 sm:px-6">
        {CONNECTOR_FILTERS.map((nextFilter) => (
          <Button
            key={nextFilter}
            className="h-7 px-2.5 text-xs"
            size="sm"
            variant={filter === nextFilter ? "default" : "ghost"}
            onClick={handleFilterButtonClick(nextFilter)}
          >
            {t(`connectors.filters.${nextFilter}`)}
          </Button>
        ))}
      </div>

      {connectionMessage ? (
        <div
          className={
            connectionFailed
              ? "border-b border-destructive/20 bg-destructive/5 px-6 py-2 text-xs text-destructive"
              : "border-b border-success/20 bg-success/5 px-6 py-2 text-xs text-success"
          }
          role="status"
        >
          {connectionMessage}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
        {filteredConnectors.length === 0 ? (
          <div className="grid place-items-center rounded-lg bg-surface-2/50 py-16 text-center text-muted-foreground">
            <Plug className="size-8 text-muted-foreground/30" />
            <p className="mt-2 text-[13px] font-medium text-foreground">{t("connectors.empty")}</p>
            <p className="mt-0.5 text-[11.5px] text-muted-foreground">
              {t("connectors.emptyHint")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {filteredConnectors.map((connector) => (
              <ConnectorCard
                key={connector.id}
                connector={connector}
                isConnecting={connectingId === connector.id}
                onConnect={handleConnectConnector}
                onManage={handleManageConnector}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingConnector ? t("connectors.manage") : t("connectors.add")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <label className="block text-xs font-medium">
              {t("common.name")}
              <Input
                className="mt-1 h-8 text-sm"
                placeholder="notion-mcp"
                value={form.name}
                onChange={handleFieldChange("name")}
              />
            </label>
            <label className="block text-xs font-medium">
              {t("connectors.method")}
              <ChoiceSelect
                aria-label={t("connectors.method")}
                className="mt-1 h-8 w-full rounded-lg border border-input bg-background px-2 text-sm"
                options={[
                  { value: "mcp", label: "MCP" },
                  { value: "direct-api", label: "Direct API" },
                  { value: "built-in", label: "Built-in" },
                ]}
                value={form.method}
                onValueChange={handleMethodChange}
              />
            </label>
            {form.method === "mcp" ? (
              <>
                <label className="block text-xs font-medium">
                  {t("connectors.transport")}
                  <ChoiceSelect
                    aria-label={t("connectors.transport")}
                    className="mt-1 h-8 w-full rounded-lg border border-input bg-background px-2 text-sm"
                    options={[
                      { value: "stdio", label: "stdio" },
                      { value: "http", label: "HTTP / SSE" },
                    ]}
                    value={form.transport}
                    onValueChange={handleTransportChange}
                  />
                </label>
                {form.transport === "stdio" ? (
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                    <label className="block text-xs font-medium">
                      {t("connectors.command")}
                      <Input
                        className="mt-1 h-8 text-sm"
                        placeholder="npx"
                        value={form.command}
                        onChange={handleFieldChange("command")}
                      />
                    </label>
                    <label className="block text-xs font-medium">
                      {t("connectors.args")}
                      <Input
                        className="mt-1 h-8 text-sm"
                        placeholder="-y @server/pkg"
                        value={form.args}
                        onChange={handleFieldChange("args")}
                      />
                    </label>
                  </div>
                ) : (
                  <label className="block text-xs font-medium">
                    URL
                    <Input
                      className="mt-1 h-8 text-sm"
                      placeholder="https://mcp.example.com"
                      value={form.url}
                      onChange={handleFieldChange("url")}
                    />
                  </label>
                )}
              </>
            ) : null}
            <label className="block text-xs font-medium">
              {t("connectors.scopes")}
              <Input
                className="mt-1 h-8 text-sm"
                placeholder="repo, issues, files"
                value={form.scopes}
                onChange={handleFieldChange("scopes")}
              />
            </label>
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={handleDialogCancelClick}>
              {t("common.cancel")}
            </Button>
            <Button disabled={!formReady} size="sm" onClick={handleSaveConnectorClick}>
              {editingConnector ? t("common.save") : t("connectors.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
