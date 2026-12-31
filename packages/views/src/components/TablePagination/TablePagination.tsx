import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";

export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

export interface TablePaginationProps {
  /** 0-indexed current page */
  page: number;
  pageSize: number;
  pageSizeOptions?: readonly number[];
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextPageSize: number) => void;
}

const buildPageTokens = (currentPage: number, pageCount: number): Array<number | "ellipsis"> => {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, index) => index);
  }
  const pages = new Set<number>([0, pageCount - 1, currentPage]);
  if (currentPage - 1 >= 0) pages.add(currentPage - 1);
  if (currentPage + 1 < pageCount) pages.add(currentPage + 1);
  if (currentPage <= 2) {
    pages.add(1);
    pages.add(2);
    pages.add(3);
  }
  if (currentPage >= pageCount - 3) {
    pages.add(pageCount - 2);
    pages.add(pageCount - 3);
    pages.add(pageCount - 4);
  }
  const sorted = [...pages]
    .filter((value) => value >= 0 && value < pageCount)
    .sort((a, b) => a - b);
  const tokens: Array<number | "ellipsis"> = [];
  for (const [index, pageNumber] of sorted.entries()) {
    const previous = sorted[index - 1];
    if (previous !== undefined && pageNumber - previous > 1) {
      tokens.push("ellipsis");
    }
    tokens.push(pageNumber);
  }

  return tokens;
};

export const TablePagination = ({
  page,
  pageSize,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  totalItems,
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) => {
  if (totalItems <= 0) return null;

  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(0, page), pageCount - 1);
  const rangeStart = safePage * pageSize + 1;
  const rangeEnd = Math.min(totalItems, (safePage + 1) * pageSize);
  const tokens = buildPageTokens(safePage, pageCount);

  const handlePreviousClick = () => onPageChange(Math.max(0, safePage - 1));
  const handleNextClick = () => onPageChange(Math.min(pageCount - 1, safePage + 1));

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-surface-2/30 px-3.5 py-2 text-xs text-muted-foreground"
      data-testid="table-pagination"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
        <span data-testid="table-pagination-summary">
          共 <span className="font-medium text-foreground">{totalItems}</span> 条记录 · 显示第{" "}
          <span className="font-medium text-foreground">
            {rangeStart}–{rangeEnd}
          </span>{" "}
          条
        </span>
        <span className="hidden text-muted-foreground/60 sm:inline">|</span>
        <div className="flex items-center gap-1" data-testid="table-pagination-page-size">
          <span className="text-[11px] text-muted-foreground">每页</span>
          {pageSizeOptions.map((size) => {
            const active = size === pageSize;
            const handleSizeClick = () => {
              if (size !== pageSize) {
                onPageSizeChange(size);
              }
            };

            return (
              <Button
                key={size}
                unstyled
                aria-pressed={active}
                className={cn(
                  "h-6 min-w-7 rounded-md px-1.5 font-mono text-[11px] tabular-nums transition-colors",
                  active
                    ? "bg-foreground/[0.08] font-medium text-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
                data-testid={`table-pagination-size-${size}`}
                type="button"
                onClick={handleSizeClick}
              >
                {size}
              </Button>
            );
          })}
          <span className="text-[11px] text-muted-foreground">条</span>
        </div>
      </div>

      <div className="flex items-center gap-1 tabular-nums">
        <span
          className="mr-1.5 text-[11px] text-muted-foreground"
          data-testid="table-pagination-pages"
        >
          第 {safePage + 1} / {pageCount} 页
        </span>
        <Button
          unstyled
          aria-label="上一页"
          className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
          data-testid="table-pagination-prev"
          disabled={safePage === 0}
          title="上一页"
          type="button"
          onClick={handlePreviousClick}
        >
          <ChevronLeft className="size-3.5" />
        </Button>

        {pageCount > 1
          ? tokens.map((token, idx) => {
              if (token === "ellipsis") {
                return (
                  <span
                    key={`ellipsis-${idx}`}
                    aria-hidden="true"
                    className="inline-flex size-6 items-center justify-center text-[11px] text-muted-foreground/70"
                  >
                    …
                  </span>
                );
              }
              const isCurrent = token === safePage;
              const handlePageClick = () => onPageChange(token);

              return (
                <Button
                  key={token}
                  unstyled
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 font-mono text-[11px] transition-colors",
                    isCurrent
                      ? "bg-foreground font-medium text-background"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                  data-testid={`table-pagination-page-${token + 1}`}
                  type="button"
                  onClick={handlePageClick}
                >
                  {token + 1}
                </Button>
              );
            })
          : null}

        <Button
          unstyled
          aria-label="下一页"
          className="inline-flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-35"
          data-testid="table-pagination-next"
          disabled={safePage >= pageCount - 1}
          title="下一页"
          type="button"
          onClick={handleNextClick}
        >
          <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
};
