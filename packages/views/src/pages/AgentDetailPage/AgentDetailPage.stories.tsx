import type { Meta, StoryObj } from "@storybook/react";
import { AgentDetailPage } from "./AgentDetailPage";

const meta = {
  title: "Pages/AgentDetailPage",
  component: AgentDetailPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AgentDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
