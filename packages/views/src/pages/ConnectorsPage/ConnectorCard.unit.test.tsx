import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Connector } from "@repo/schemas";
import { render } from "../../test/test-wrapper";
import { BUILTIN_CONNECTOR_CATALOG } from "./connectorCatalog";
import { ConnectorCard } from "./ConnectorCard";

const githubDefinition = BUILTIN_CONNECTOR_CATALOG.find((item) => item.id === "github")!;

const connectedGithub: Connector = {
  id: "connector-github",
  name: "GitHub",
  method: "direct-api",
  status: "connected",
  scopes: "repo, pull_requests, issues",
  config: { providerId: "github", fields: { token: "ghp_secret" } },
  origin: "manual",
  signature: null,
  sources: [],
  lastSyncAt: null,
  createdAt: new Date("2026-08-07T00:00:00.000Z"),
  updatedAt: new Date("2026-08-07T00:00:00.000Z"),
};

describe("ConnectorCard", () => {
  it("renders Connect action for an unconnected built-in platform", async () => {
    const handleConfigure = vi.fn();
    const user = userEvent.setup();
    render(
      <ConnectorCard
        connector={null}
        definition={githubDefinition}
        onConfigure={handleConfigure}
      />,
    );

    expect(screen.getByTestId("connector-status-github")).toHaveTextContent("未连接");
    await user.click(screen.getByRole("button", { name: "连接" }));
    expect(handleConfigure).toHaveBeenCalledWith(githubDefinition, null);
  });

  it("renders Manage action and connected badge for a configured platform", async () => {
    const handleConfigure = vi.fn();
    const user = userEvent.setup();
    render(
      <ConnectorCard
        connector={connectedGithub}
        definition={githubDefinition}
        onConfigure={handleConfigure}
      />,
    );

    expect(screen.getByTestId("connector-status-github")).toHaveTextContent("已连接");
    await user.click(screen.getByRole("button", { name: "管理" }));
    expect(handleConfigure).toHaveBeenCalledWith(githubDefinition, connectedGithub);
  });
});
