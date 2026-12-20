import type { Meta, StoryObj } from "@storybook/react";
import { DistillationStudioPage } from "./DistillationStudioPage";

const meta = {
  title: "Pages/DistillationStudioPage",
  component: DistillationStudioPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DistillationStudioPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
