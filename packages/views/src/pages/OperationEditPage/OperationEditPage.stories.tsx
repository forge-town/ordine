import type { Meta, StoryObj } from "@storybook/react";
import { OperationEditPage } from "./OperationEditPage";

const meta = {
  title: "Pages/OperationEditPage",
  component: OperationEditPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof OperationEditPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
