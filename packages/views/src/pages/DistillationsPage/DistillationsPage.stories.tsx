import type { Meta, StoryObj } from "@storybook/react";
import { DistillationsPage } from "./DistillationsPage";

const meta = {
  title: "Pages/DistillationsPage",
  component: DistillationsPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DistillationsPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
