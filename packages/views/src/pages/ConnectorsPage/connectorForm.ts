import {
  isMcpConnectorConfig,
  type Connector,
  type ConnectorConfig,
  type ConnectorMethod,
} from "@repo/schemas";

export type ConnectorFilter = "all" | "connected" | "needs_setup" | "mcp";
export type ConnectorTransport = "stdio" | "http";
export type ConnectorFormState = {
  args: string;
  command: string;
  method: ConnectorMethod;
  name: string;
  scopes: string;
  transport: ConnectorTransport;
  url: string;
};
export const CONNECTOR_FILTERS: ConnectorFilter[] = ["all", "connected", "needs_setup", "mcp"];
export const EMPTY_FORM: ConnectorFormState = {
  args: "",
  command: "",
  method: "mcp",
  name: "",
  scopes: "",
  transport: "stdio",
  url: "",
};
export const toFormState = (connector: Connector): ConnectorFormState => {
  const config = connector.config;
  const mcpConfig = isMcpConnectorConfig(config) ? config : null;

  return {
    args: mcpConfig?.transport === "stdio" ? (mcpConfig.args ?? []).join(" ") : "",
    command: mcpConfig?.transport === "stdio" ? mcpConfig.command : "",
    method: connector.method,
    name: connector.name,
    scopes: connector.scopes ?? "",
    transport: mcpConfig?.transport ?? "stdio",
    url: mcpConfig?.transport === "http" ? mcpConfig.url : "",
  };
};
export const toConnectorConfig = (
  form: ConnectorFormState,
  currentConfig?: ConnectorConfig,
): ConnectorConfig => {
  if (form.method !== "mcp") return {};
  const current =
    currentConfig &&
    isMcpConnectorConfig(currentConfig) &&
    currentConfig.transport === form.transport
      ? currentConfig
      : null;
  if (form.transport === "http") {
    return {
      ...(current?.transport === "http" && current.headers ? { headers: current.headers } : {}),
      transport: "http",
      url: form.url.trim(),
    };
  }

  const args = form.args.split(/\s+/).filter(Boolean);

  return {
    ...(current?.transport === "stdio" && current.env ? { env: current.env } : {}),
    transport: "stdio",
    command: form.command.trim(),
    ...(args.length > 0 ? { args } : {}),
  };
};
export const matchesFilter = (connector: Connector, filter: ConnectorFilter) => {
  if (filter === "connected") return connector.status === "connected";
  if (filter === "needs_setup") return connector.status === "needs_setup";
  if (filter === "mcp") return connector.method === "mcp";

  return true;
};
export const toError = (error: unknown) =>
  error instanceof Error ? error : new Error("Connector request failed");
