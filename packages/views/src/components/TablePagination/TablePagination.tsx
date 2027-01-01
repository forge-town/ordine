import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";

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
  const sizeItems = pageSizeOptions.map((size) => ({
    value: String(size),
    label: `${size} / 页`,
  }));

  const handlePreviousClick = () => onPageChange(Math.max(0, safePage - 1));
  const handleNextClick = () => onPageChange(Math.min(pageCount - 1, safePage + 1));
  const handlePageSizeValueChange = (next: string | null) => {
    if (next === null) return;
    const parsed = Number(next);
    if (Number.isFinite(parsed) && parsed > 0 && parsed !== pageSize) {
      onPageSizeChange(parsed);
    }
  };

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 bg-surface-2/30 px-3.5 py-2 text-xs text-muted-foreground"
      data-testid="table-pagination"
    >
      <span className="tabular-nums" data-testid="table-pagination-summary">
        {pageCount === 1 ? (
          <>
            共 <span className="font-medium text-foreground">{totalItems}</span> 条
          </>
        ) : (
          <>
            <span className="font-medium text-foreground">
              {rangeStart}–{rangeEnd}
            </span>{" "}
            / 共 <span className="font-medium text-foreground">{totalItems}</span> 条
          </>
        )}
      </span>

      <div className="flex items-center gap-1.5 tabular-nums">
        <div data-testid="table-pagination-page-size">
          <Select
            items={sizeItems}
            value={String(pageSize)}
            onValueChange={handlePageSizeValueChange}
          >
            <SelectTrigger
              aria-label="每页显示条数"
              className="h-6 gap-1 rounded-md border-border/70 bg-background/80 px-2 font-mono text-[11px] text-foreground [&_svg]:size-3"
              data-testid="table-pagination-size-trigger"
              size="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {sizeItems.map((item) => (
                <SelectItem
                  key={item.value}
                  data-testid={`table-pagination-size-${item.value}`}
                  value={item.value}
                >
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-border/70" />

        <div className="flex items-center gap-0.5">
          {pageCount === 1 ? (
            <span
              className="mr-1 font-mono text-[11px] text-muted-foreground"
              data-testid="table-pagination-pages"
            >
              1 / 1
            </span>
          ) : null}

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
    </div>
  );
};
