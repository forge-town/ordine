import type { Meta, StoryObj } from "@storybook/react";
import { JobsPage } from "./JobsPage";

const meta = {
  title: "Pages/JobsPage",
  component: JobsPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof JobsPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
