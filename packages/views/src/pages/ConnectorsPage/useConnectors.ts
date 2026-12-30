import { useMemo, useState } from "react";
import { useCreate, useDelete, useList, useUpdate } from "@refinedev/core";
import { ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import type { Connector } from "@repo/schemas";
import { ResourceName } from "../../constants";
import { toastStore } from "../../store/toastStore";
import {
  BUILTIN_CONNECTOR_CATALOG,
  extractProviderId,
  readConnectorFields,
  type BuiltinConnectorDefinition,
  type ConnectorFilter,
} from "./connectorCatalog";

export interface CatalogConnectorItem {
  definition: BuiltinConnectorDefinition;
  connector: Connector | null;
}

export const useConnectors = () => {
  const { t } = useTranslation();
  const { result: connectorsResult, query: connectorsQuery } = useList<Connector>({
    resource: ResourceName.connectors,
    queryOptions: { retry: false },
  });
  const { mutateAsync: createConnector } = useCreate();
  const { mutateAsync: updateConnector } = useUpdate();
  const { mutateAsync: deleteConnector } = useDelete();

  const savedConnectors = connectorsResult.data;
  const [filter, setFilter] = useState<ConnectorFilter>("all");
  const [search, setSearch] = useState("");
  const [activeDefinition, setActiveDefinition] = useState<BuiltinConnectorDefinition | null>(null);
  const [activeConnector, setActiveConnector] = useState<Connector | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const catalogItems = useMemo<CatalogConnectorItem[]>(() => {
    const savedByProvider = new Map<string, Connector>();
    for (const connector of savedConnectors) {
      const providerId = extractProviderId(connector);
      if (providerId && !savedByProvider.has(providerId)) {
        savedByProvider.set(providerId, connector);
      }
    }

    return BUILTIN_CONNECTOR_CATALOG.map((definition) => ({
      definition,
      connector: savedByProvider.get(definition.id) ?? null,
    }));
  }, [savedConnectors]);

  const connectedCount = useMemo(
    () => catalogItems.filter((item) => item.connector?.status === "connected").length,
    [catalogItems],
  );

  const filteredItems = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return catalogItems.filter(({ definition, connector }) => {
      if (filter === "connected" && connector?.status !== "connected") return false;
      if (filter !== "all" && filter !== "connected" && definition.category !== filter) {
        return false;
      }
      if (!keyword) return true;

      return (
        definition.name.toLowerCase().includes(keyword) ||
        definition.description.toLowerCase().includes(keyword) ||
        definition.capabilities.some((cap) => cap.toLowerCase().includes(keyword))
      );
    });
  }, [catalogItems, filter, search]);

  const canSubmit = useMemo(() => {
    if (!activeDefinition) return false;
    const existingFields = readConnectorFields(activeConnector);

    return activeDefinition.fields.every((field) => {
      if (!field.required) return true;
      const entered = (fieldValues[field.key] ?? "").trim();
      if (entered.length > 0) return true;

      return Boolean(field.secret && activeConnector && existingFields[field.key]);
    });
  }, [activeConnector, activeDefinition, fieldValues]);

  const handleOpenConfigure = (
    definition: BuiltinConnectorDefinition,
    connector: Connector | null,
  ) => {
    const savedFields = readConnectorFields(connector);
    const initialValues: Record<string, string> = {};
    for (const field of definition.fields) {
      initialValues[field.key] = field.secret ? "" : (savedFields[field.key] ?? "");
    }
    setActiveDefinition(definition);
    setActiveConnector(connector);
    setFieldValues(initialValues);
  };

  const handleDialogOpenChange = (open: boolean) => {
    if (!open) {
      setActiveDefinition(null);
      setActiveConnector(null);
      setFieldValues({});
    }
  };

  const handleFieldChange = (key: string, value: string) => {
    setFieldValues((current) => ({ ...current, [key]: value }));
  };

  const handleFilterClick = (nextFilter: ConnectorFilter) => () => setFilter(nextFilter);
  const handleSearchChange = (value: string) => setSearch(value);
  const handleClearSearch = () => setSearch("");

  const handleSave = async () => {
    if (!activeDefinition || !canSubmit) return;
    setSaving(true);
    const existingFields = readConnectorFields(activeConnector);
    const mergedFields: Record<string, string> = {};
    for (const field of activeDefinition.fields) {
      const entered = (fieldValues[field.key] ?? "").trim();
      if (entered.length > 0) {
        mergedFields[field.key] = entered;
      } else if (field.secret && existingFields[field.key]) {
        mergedFields[field.key] = existingFields[field.key];
      }
    }

    const payload = {
      name: activeDefinition.name,
      method: "direct-api" as const,
      status: "needs_setup" as const,
      scopes: activeDefinition.scopes,
      config: {
        providerId: activeDefinition.id,
        fields: mergedFields,
      },
    };

    const result = await ResultAsync.fromPromise(
      activeConnector
        ? updateConnector({
            resource: ResourceName.connectors,
            id: activeConnector.id,
            values: payload,
          })
        : createConnector({
            resource: ResourceName.connectors,
            values: payload,
          }),
      (error) => (error instanceof Error ? error : new Error("保存连接器配置失败")),
    );

    setSaving(false);
    if (result.isErr()) {
      toastStore.getState().addToast({
        type: "error",
        title: `连接 ${activeDefinition.name} 失败`,
        description: result.error.message,
      });

      return;
    }

    toastStore.getState().addToast({
      type: "success",
      title: activeConnector
        ? `已更新 ${activeDefinition.name} 连接配置`
        : `已保存 ${activeDefinition.name} 连接配置`,
    });
    await connectorsQuery.refetch();
    handleDialogOpenChange(false);
  };

  const handleDisconnect = async () => {
    if (!activeDefinition || !activeConnector) return;
    setDisconnecting(true);
    const result = await ResultAsync.fromPromise(
      deleteConnector({
        resource: ResourceName.connectors,
        id: activeConnector.id,
      }),
      (error) => (error instanceof Error ? error : new Error("断开连接失败")),
    );
    setDisconnecting(false);
    if (result.isErr()) {
      toastStore.getState().addToast({
        type: "error",
        title: `断开 ${activeDefinition.name} 失败`,
        description: result.error.message,
      });

      return;
    }

    toastStore.getState().addToast({
      type: "success",
      title: `已断开 ${activeDefinition.name}`,
    });
    await connectorsQuery.refetch();
    handleDialogOpenChange(false);
  };

  return {
    t,
    connectorsQuery,
    catalogItems,
    connectedCount,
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
  };
};
