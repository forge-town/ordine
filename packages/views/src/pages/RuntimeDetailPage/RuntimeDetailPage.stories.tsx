import type { Meta, StoryObj } from "@storybook/react";
import { RuntimeDetailPage } from "./RuntimeDetailPage";

const meta = {
  title: "Pages/RuntimeDetailPage",
  component: RuntimeDetailPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof RuntimeDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
