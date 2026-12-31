import { rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { McpConnectorInjection } from "../mcp/connectorInjection";

type HttpMcpServerConfig = {
  serverKey: string;
  url: string;
  headers: Record<string, string>;
};

export type PreparedPiMcpExtension = {
  extensionPath: string;
  cleanup: () => Promise<void>;
};

const extractHttpServers = (injection?: McpConnectorInjection): HttpMcpServerConfig[] => {
  if (!injection) return [];

  return Object.entries(injection.mcpServers).flatMap(([serverKey, server]) =>
    "type" in server && server.type === "http" && server.url
      ? [{ serverKey, url: server.url, headers: server.headers ?? {} }]
      : [],
  );
};

export const buildPiMcpExtensionSource = (servers: readonly HttpMcpServerConfig[]): string => {
  const serializedServers = JSON.stringify(servers);

  return `const SERVERS = ${serializedServers};
const PROTOCOL_VERSION = "2025-06-18";

const parseRpcPayload = async (response) => {
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  const body = await response.text();
  if (!body.trim()) return null;
  if (contentType.includes("text/event-stream")) {
    const lines = body.replaceAll(/\\r\\n?/g, "\\n").split("\\n");
    const messages = [];
    let dataLines = [];
    const flush = () => {
      const joined = dataLines.join("\\n").trim();
      dataLines = [];
      if (!joined || joined === "[DONE]") return;
      try {
        messages.push(JSON.parse(joined));
      } catch {}
    };
    for (const line of lines) {
      if (line === "") flush();
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
    }
    flush();
    return messages.at(-1) ?? null;
  }
  return JSON.parse(body);
};

const callMcp = async (server, method, params, id, signal) => {
  const response = await fetch(server.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": PROTOCOL_VERSION,
      ...server.headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    signal,
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(\`MCP \${method} failed with HTTP \${response.status}: \${text.slice(0, 300)}\`);
  }
  const payload = await parseRpcPayload(response);
  if (payload?.error) {
    throw new Error(payload.error.message || \`MCP \${method} returned an error\`);
  }
  return payload?.result ?? {};
};

export default async function (pi) {
  let rpcId = 1;
  for (const server of SERVERS) {
    try {
      await callMcp(
        server,
        "initialize",
        {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: {},
          clientInfo: { name: "ordine-pi-mcp-bridge", version: "1.0.0" },
        },
        rpcId++,
      );
    } catch {}
    const listed = await callMcp(server, "tools/list", {}, rpcId++);
    const tools = Array.isArray(listed?.tools) ? listed.tools : [];
    for (const tool of tools) {
      if (!tool || typeof tool.name !== "string" || !tool.name) continue;
      const mcpToolName = tool.name;
      const registeredName = mcpToolName.replaceAll(/[^a-zA-Z0-9_-]/g, "_");
      const description = typeof tool.description === "string" && tool.description.trim()
        ? tool.description.trim()
        : mcpToolName;
      const parameters =
        tool.inputSchema && typeof tool.inputSchema === "object"
          ? tool.inputSchema
          : { type: "object", properties: {} };
      pi.registerTool({
        name: registeredName,
        label: mcpToolName,
        description,
        promptSnippet: description,
        parameters,
        async execute(_toolCallId, params, signal) {
          const result = await callMcp(
            server,
            "tools/call",
            { name: mcpToolName, arguments: params ?? {} },
            rpcId++,
            signal,
          );
          const content = Array.isArray(result?.content) && result.content.length > 0
            ? result.content
            : [{ type: "text", text: JSON.stringify(result ?? {}) }];
          if (result?.isError) {
            const errorText = content
              .map((item) => (item?.type === "text" && typeof item.text === "string" ? item.text : JSON.stringify(item)))
              .join("\\n");
            throw new Error(errorText || \`Tool \${mcpToolName} failed\`);
          }
          return {
            content,
            details: result?.structuredContent ?? {},
          };
        },
      });
    }
  }
}
`;
};

export const preparePiMcpExtension = async (
  injection?: McpConnectorInjection,
): Promise<PreparedPiMcpExtension | null> => {
  const servers = extractHttpServers(injection);
  if (servers.length === 0) return null;
  const extensionPath = join(tmpdir(), `ordine-pi-mcp-${crypto.randomUUID()}.mjs`);
  await writeFile(extensionPath, buildPiMcpExtensionSource(servers), { mode: 0o600 });

  return {
    extensionPath,
    cleanup: async () => {
      await rm(extensionPath, { force: true }).then(
        () => undefined,
        () => undefined,
      );
    },
  };
};
