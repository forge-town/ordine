import type { Meta, StoryObj } from "@storybook/react";
import { PageLoadingState } from "./PageLoadingState";

const meta: Meta<typeof PageLoadingState> = {
  title: "Components/PageLoadingState",
  component: PageLoadingState,
};

export default meta;

type Story = StoryObj<typeof PageLoadingState>;

export const List: Story = {
  args: { variant: "list" },
};

export const Grid: Story = {
  args: { variant: "grid" },
};

export const Detail: Story = {
  args: { variant: "detail" },
};

export const Pipelines: Story = {
  args: { variant: "pipelines" },
};

export const Jobs: Story = {
  args: { variant: "jobs" },
};

export const JobDetail: Story = {
  args: { variant: "job-detail" },
};

export const Runtimes: Story = {
  args: { variant: "runtimes" },
};

export const Table: Story = {
  args: { variant: "table" },
};

export const Canvas: Story = {
  args: { variant: "canvas" },
};
