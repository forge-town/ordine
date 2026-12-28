import type { Meta, StoryObj } from "@storybook/react";
import { SkillsPage } from "./SkillsPage";

const meta = {
  title: "Pages/SkillsPage",
  component: SkillsPage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof SkillsPage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
