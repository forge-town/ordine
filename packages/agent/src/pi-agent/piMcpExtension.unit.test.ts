import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildPiMcpExtensionSource, preparePiMcpExtension } from "./piMcpExtension";

describe("piMcpExtension", () => {
  it("returns null when no HTTP MCP server is configured", async () => {
    expect(await preparePiMcpExtension(undefined)).toBeNull();
    expect(
      await preparePiMcpExtension({
        mcpServers: { local: { command: "node", args: ["server.js"] } },
        toolNames: [],
      }),
    ).toBeNull();
  });

  it("writes a temporary MCP bridge extension and cleans it up", async () => {
    const prepared = await preparePiMcpExtension({
      mcpServers: {
        ordine_control: {
          type: "http",
          url: "http://127.0.0.1:9433/api/internal/agent-runs/run-1/mcp",
          headers: { Authorization: "Bearer test-token" },
        },
      },
      toolNames: ["mcp__ordine_control__list_pipelines"],
    });

    expect(prepared).not.toBeNull();
    expect(existsSync(prepared!.extensionPath)).toBe(true);
    const content = readFileSync(prepared!.extensionPath, "utf8");
    expect(content).toContain("tools/list");
    expect(content).toContain("tools/call");
    expect(content).toContain("pi.registerTool");
    expect(content).toContain("http://127.0.0.1:9433/api/internal/agent-runs/run-1/mcp");

    await prepared!.cleanup();
    expect(existsSync(prepared!.extensionPath)).toBe(false);
  });

  it("serializes multiple servers safely into extension source", () => {
    const source = buildPiMcpExtensionSource([
      {
        serverKey: "ordine_control",
        url: "http://127.0.0.1:9433/mcp",
        headers: { Authorization: "Bearer tok" },
      },
    ]);
    expect(source).toContain("export default async function (pi)");
    expect(source).toContain("ordine-pi-mcp-bridge");
  });
});
