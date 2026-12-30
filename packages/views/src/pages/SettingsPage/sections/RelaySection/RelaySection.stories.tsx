import type { Meta, StoryObj } from "@storybook/react-vite";
import { RelaySection } from "./RelaySection";

const meta: Meta<typeof RelaySection> = {
  title: "Pages/Settings/RelaySection",
  component: RelaySection,
  parameters: {
    layout: "fullscreen",
  },
};

export default meta;
type Story = StoryObj<typeof RelaySection>;

export const Default: Story = {};
