import React from "react";
export function PropertyResultsToolbar({
  total,
  page,
  pageSize,
  options,
  onPage,
  onPageSize,
  sortValue,
  onSort,
  sortOptions,
}: {
  total: number;
  page: number;
  pageSize: number | "all";
  options: (number | "all")[];
  onPage: (page: number) => void;
  onPageSize: (size: number | "all") => void;
  sortValue?: string;
  onSort?: (value: string) => void;
  sortOptions?: { value: string; label: string }[];
}) {
  const size = pageSize === "all" ? Math.max(1, total) : pageSize;
  const pages = Math.max(1, Math.ceil(total / size));
  const field =
    "rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200";
  const sortLabels: Record<string, string> = {
    status: "Status",
    address: "Address",
    type: "Type",
    garageType: "Garage",
    propertyStyle: "Style",
    soldDate: "Sold date",
    addedDate: "Date added",
    dom: "Days on market",
  };
  const currentSort = sortValue?.split(":");
  const shownSortOptions =
    sortValue && !sortOptions?.some((option) => option.value === sortValue)
      ? [
          ...(sortOptions || []),
          {
            value: sortValue,
            label: `${sortLabels[currentSort?.[0] || ""] || currentSort?.[0]}: ${currentSort?.[1] === "asc" ? "ascending" : "descending"}`,
          },
        ]
      : sortOptions;
  return (
    <div
      aria-label="Property results controls"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
    >
      <span className="whitespace-nowrap tabular-nums">
        {total ? (page - 1) * size + 1 : 0}–{Math.min(page * size, total)} of{" "}
        {total}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {onSort && sortOptions && (
          <select
            aria-label="Sort properties"
            value={sortValue}
            onChange={(event) => onSort(event.target.value)}
            className={field}
          >
            {shownSortOptions?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
        <label className="flex items-center gap-1.5 whitespace-nowrap">
          Per page
          <select
            aria-label="Properties per page"
            value={pageSize}
            onChange={(event) =>
              onPageSize(
                event.target.value === "all"
                  ? "all"
                  : Number(event.target.value),
              )
            }
            className={field}
          >
            {options.map((option) => (
              <option key={option} value={option}>
                {option === "all" ? "All" : option}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous page"
            title="Previous page"
            disabled={page <= 1}
            onClick={() => onPage(Math.max(1, page - 1))}
            className={`${field} px-2.5 disabled:opacity-40`}
          >
            ‹
          </button>
          <span
            aria-label={`Page ${page} of ${pages}`}
            className="min-w-12 text-center tabular-nums"
          >
            {page} / {pages}
          </span>
          <button
            type="button"
            aria-label="Next page"
            title="Next page"
            disabled={page >= pages}
            onClick={() => onPage(Math.min(pages, page + 1))}
            className={`${field} px-2.5 disabled:opacity-40`}
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
