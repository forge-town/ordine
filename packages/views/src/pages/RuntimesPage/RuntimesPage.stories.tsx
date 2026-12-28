import type { Meta, StoryObj } from "@storybook/react";
import { RuntimesPage } from "./RuntimesPage";

const meta = {
  title: "Pages/RuntimesPage",
  component: RuntimesPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof RuntimesPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
