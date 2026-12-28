import type { Meta, StoryObj } from "@storybook/react";
import { OperationCreatePage } from "./OperationCreatePage";

const meta = {
  title: "Pages/OperationCreatePage",
  component: OperationCreatePage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof OperationCreatePage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
