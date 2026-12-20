import type { Meta, StoryObj } from "@storybook/react";
import { ObjectsPage } from "./ObjectsPage";

const meta = {
  title: "Pages/ObjectsPage",
  component: ObjectsPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ObjectsPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
