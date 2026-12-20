import type { Meta, StoryObj } from "@storybook/react";
import { AgentsPage } from "./AgentsPage";

const meta = {
  title: "Pages/AgentsPage",
  component: AgentsPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof AgentsPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
