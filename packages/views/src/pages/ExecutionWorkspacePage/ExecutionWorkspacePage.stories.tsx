import { ExecutionWorkspaceProvider } from "./_store/ExecutionWorkspaceProvider";
import type { Meta, StoryObj } from "@storybook/react";
import { ExecutionWorkspacePage } from "./ExecutionWorkspacePage";

const meta = {
  title: "Pages/ExecutionWorkspacePage",
  decorators: [
    (Story) => (
      <ExecutionWorkspaceProvider>
        <Story />
      </ExecutionWorkspaceProvider>
    ),
  ],
  component: ExecutionWorkspacePage,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof ExecutionWorkspacePage>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
