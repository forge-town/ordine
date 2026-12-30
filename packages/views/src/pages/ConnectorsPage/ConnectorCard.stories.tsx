import type { Meta, StoryObj } from "@storybook/react";
import type { Connector } from "@repo/schemas";
import { BUILTIN_CONNECTOR_CATALOG } from "./connectorCatalog";
import { ConnectorCard } from "./ConnectorCard";

const connectorDate = new Date("2026-08-11T08:00:00.000Z");
const githubDefinition = BUILTIN_CONNECTOR_CATALOG[0]!;
const feishuDefinition = BUILTIN_CONNECTOR_CATALOG[1]!;

const connectedGithub: Connector = {
  id: "connector-github",
  name: "GitHub",
  method: "direct-api",
  status: "connected",
  scopes: "repo, pull_requests, issues",
  config: { providerId: "github", fields: { token: "ghp_example" } },
  origin: "manual",
  signature: null,
  sources: [],
  lastSyncAt: connectorDate,
  createdAt: connectorDate,
  updatedAt: connectorDate,
};

const meta = {
  title: "Pages/ConnectorsPage/ConnectorCard",
  component: ConnectorCard,
  parameters: { layout: "centered" },
  decorators: [
    (Story) => (
      <div className="w-[360px]">
        <Story />
      </div>
    ),
  ],
  args: {
    definition: githubDefinition,
    connector: connectedGithub,
    onConfigure: () => undefined,
  },
} satisfies Meta<typeof ConnectorCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Connected: Story = {};

export const Unconnected: Story = {
  args: {
    definition: feishuDefinition,
    connector: null,
  },
};
