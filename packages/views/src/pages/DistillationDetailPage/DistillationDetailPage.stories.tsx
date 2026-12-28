import type { Meta, StoryObj } from "@storybook/react";
import { DistillationDetailPage } from "./DistillationDetailPage";

const meta = {
  title: "Pages/DistillationDetailPage",
  component: DistillationDetailPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DistillationDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
