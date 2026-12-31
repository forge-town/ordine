import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TablePagination } from "./TablePagination";

describe("TablePagination", () => {
  it("always shows total count and range and switches pages and page sizes", () => {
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

    expect(screen.getByTestId("table-pagination-summary")).toHaveTextContent(
      "共 48 条记录 · 显示第 1–20 条",
    );
    expect(screen.getByTestId("table-pagination-pages")).toHaveTextContent("第 1 / 3 页");

    fireEvent.click(screen.getByTestId("table-pagination-page-2"));
    expect(handlePageChange).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByTestId("table-pagination-size-50"));
    expect(handlePageSizeChange).toHaveBeenCalledWith(50);
  });
});
