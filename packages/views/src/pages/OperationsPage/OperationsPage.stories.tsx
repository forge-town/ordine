import type { Meta, StoryObj } from "@storybook/react";
import { OperationsPage } from "./OperationsPage";

const meta = {
  title: "Pages/OperationsPage",
  component: OperationsPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof OperationsPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
