import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TablePagination } from "./TablePagination";

describe("TablePagination", () => {
  it("shows concise total on single page", () => {
    const handlePageChange = vi.fn();
    const handlePageSizeChange = vi.fn();

    render(
      <TablePagination
        page={0}
        pageSize={20}
        totalItems={4}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />,
    );

    expect(screen.getByTestId("table-pagination-summary")).toHaveTextContent("共 4 条");
    expect(screen.getByTestId("table-pagination-pages")).toHaveTextContent("1 / 1");
  });

  it("shows compact range and total on multi-page lists and switches pages and page sizes", async () => {
    const user = userEvent.setup();
    const handlePageChange = vi.fn();
    const handlePageSizeChange = vi.fn();

    render(
      <TablePagination
        page={0}
        pageSize={20}
        totalItems={48}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />,
    );

    expect(screen.getByTestId("table-pagination-summary")).toHaveTextContent("1–20 / 共 48 条");

    await user.click(screen.getByTestId("table-pagination-page-2"));
    expect(handlePageChange).toHaveBeenCalledWith(1);

    await user.click(screen.getByTestId("table-pagination-size-trigger"));
    await user.click(await screen.findByTestId("table-pagination-size-50"));
    expect(handlePageSizeChange).toHaveBeenCalledWith(50);
  });
});
