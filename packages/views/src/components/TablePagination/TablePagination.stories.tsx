import type { Meta, StoryObj } from "@storybook/react-vite";
import { TablePagination } from "./TablePagination";

const meta: Meta<typeof TablePagination> = {
  title: "Components/TablePagination",
  component: TablePagination,
  args: {
    page: 0,
    pageSize: 20,
    totalItems: 48,
    onPageChange: () => undefined,
    onPageSizeChange: () => undefined,
  },
};

export default meta;
type Story = StoryObj<typeof TablePagination>;

export const Default: Story = {};
