import type { Meta, StoryObj } from "@storybook/react";
import { PipelineDetailPage } from "./PipelineDetailPage";

const meta = {
  title: "Pages/PipelineDetailPage",
  component: PipelineDetailPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof PipelineDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { args: { pipelineId: "story-pipeline" } };
