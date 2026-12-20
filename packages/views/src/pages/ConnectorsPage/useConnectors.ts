import { useMemo, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { ResultAsync } from "neverthrow";
import { useCreate, useDataProvider, useList, useUpdate } from "@refinedev/core";
import { type Connector } from "@repo/schemas";
import { ResourceName } from "../../constants";
import {
  type ConnectorFilter,
  type ConnectorFormState,
  EMPTY_FORM,
  toFormState,
  toConnectorConfig,
  matchesFilter,
  toError,
} from "./connectorForm";

export const useConnectors = () => {
  const { t } = useTranslation();

  const { result: connectorsResult, query: connectorsQuery } = useList<Connector>({
    resource: ResourceName.connectors,
  });

  const getDataProvider = useDataProvider();

  const { mutateAsync: createConnector } = useCreate();

  const { mutateAsync: updateConnector } = useUpdate();

  const connectors = connectorsResult.data;

  const [filter, setFilter] = useState<ConnectorFilter>("all");

  const [dialogOpen, setDialogOpen] = useState(false);

  const [editingConnector, setEditingConnector] = useState<Connector | null>(null);

  const [form, setForm] = useState<ConnectorFormState>(EMPTY_FORM);

  const [connectingId, setConnectingId] = useState<string | null>(null);

  const [connectionMessage, setConnectionMessage] = useState<string | null>(null);

  const [connectionFailed, setConnectionFailed] = useState(false);

  const filteredConnectors = useMemo(
    () => connectors.filter((connector) => matchesFilter(connector, filter)),
    [connectors, filter],
  );

  const formReady =
    form.name.trim().length > 0 &&
    (form.method !== "mcp" ||
      (form.transport === "stdio"
        ? form.command.trim().length > 0
        : /^https?:\/\//.test(form.url)));

  const handleAddConnectorClick = () => {
    setEditingConnector(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const handleManageConnector = (connector: Connector) => {
    setEditingConnector(connector);
    setForm(toFormState(connector));
    setDialogOpen(true);
  };

  const handleFilterButtonClick = (nextFilter: ConnectorFilter) => () => setFilter(nextFilter);

  const handleDialogOpenChange = (open: boolean) => setDialogOpen(open);

  const handleDialogCancelClick = () => setDialogOpen(false);

  const handleConnectConnector = async (connectorId: string) => {
    setConnectingId(connectorId);
    setConnectionMessage(null);
    const dataProvider = getDataProvider();
    const result = await ResultAsync.fromPromise(
      dataProvider.custom!<Connector>({
        method: "post",
        payload: { id: connectorId },
        url: "connectors/connect",
      }),
      toError,
    );

    if (result.isErr()) {
      setConnectionFailed(true);
      setConnectionMessage(result.error.message);
    } else {
      setConnectionFailed(false);
      setConnectionMessage(t("connectors.testSuccess"));
    }
    await connectorsQuery.refetch();
    setConnectingId(null);
  };

  const handleSaveConnectorClick = async () => {
    const commonValues = {
      name: form.name.trim(),
      scopes: form.scopes.trim() || null,
    };

    if (editingConnector) {
      const initialForm = toFormState(editingConnector);
      const methodChanged = form.method !== editingConnector.method;
      const configChanged =
        methodChanged ||
        form.transport !== initialForm.transport ||
        form.command.trim() !== initialForm.command.trim() ||
        form.args.trim() !== initialForm.args.trim() ||
        form.url.trim() !== initialForm.url.trim();
      const values = {
        ...commonValues,
        ...(methodChanged ? { method: form.method } : {}),
        ...(configChanged ? { config: toConnectorConfig(form, editingConnector.config) } : {}),
      };

      await updateConnector({
        resource: ResourceName.connectors,
        id: editingConnector.id,
        values,
      });
    } else {
      await createConnector({
        resource: ResourceName.connectors,
        values: {
          ...commonValues,
          config: toConnectorConfig(form),
          method: form.method,
          status: "needs_setup" as const,
        },
      });
    }

    await connectorsQuery.refetch();
    setDialogOpen(false);
    setEditingConnector(null);
    setForm(EMPTY_FORM);
  };

  const handleFieldChange =
    (field: keyof ConnectorFormState) => (event: ChangeEvent<HTMLInputElement>) => {
      setForm((current) => ({ ...current, [field]: event.target.value }));
    };

  return {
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
  };
};
