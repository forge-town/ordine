import type { Meta, StoryObj } from "@storybook/react";
import { OperationDetailPage } from "./OperationDetailPage";

const meta = {
  title: "Pages/OperationDetailPage",
  component: OperationDetailPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof OperationDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
