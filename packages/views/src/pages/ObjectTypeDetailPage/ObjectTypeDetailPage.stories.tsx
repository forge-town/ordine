import type { Meta, StoryObj } from "@storybook/react";
import { ObjectTypeDetailPage } from "./ObjectTypeDetailPage";

const meta = {
  title: "Pages/ObjectTypeDetailPage",
  component: ObjectTypeDetailPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ObjectTypeDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
