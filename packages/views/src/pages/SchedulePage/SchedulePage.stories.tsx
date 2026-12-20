import type { Meta, StoryObj } from "@storybook/react";
import { SchedulePage } from "./SchedulePage";

const meta = {
  title: "Pages/SchedulePage",
  component: SchedulePage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof SchedulePage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
