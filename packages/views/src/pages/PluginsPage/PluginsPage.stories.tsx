import type { Meta, StoryObj } from "@storybook/react";
import { PluginsPage } from "./PluginsPage";

const meta = {
  title: "Pages/PluginsPage",
  component: PluginsPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof PluginsPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
