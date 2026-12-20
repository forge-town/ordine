import type { Meta, StoryObj } from "@storybook/react";
import { ConversationsPage } from "./ConversationsPage";

const meta = {
  title: "Pages/ConversationsPage",
  component: ConversationsPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ConversationsPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
