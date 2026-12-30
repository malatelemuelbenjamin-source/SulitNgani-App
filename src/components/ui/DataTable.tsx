import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';
import { Button } from './Button';
import { EmptyState, ErrorState, Skeleton } from './Feedback';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  className?: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number | null | undefined;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  filters?: React.ReactNode;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  loading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyIcon?: React.ReactNode;
  emptyAction?: React.ReactNode;
  initialSortKey?: string;
  initialSortDir?: 'asc' | 'desc';
  initialPageSize?: number;
  pageSizeOptions?: number[];
  onRowClick?: (row: T) => void;
  headerRight?: React.ReactNode;
  caption?: string;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  searchPlaceholder = 'Search records...',
  searchValue,
  onSearchChange,
  filters,
  hasActiveFilters = false,
  onClearFilters,
  loading = false,
  error = null,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter criteria.',
  emptyIcon,
  emptyAction,
  initialSortKey,
  initialSortDir = 'desc',
  initialPageSize = 10,
  pageSizeOptions = [10, 25, 50],
  onRowClick,
  headerRight,
  caption,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(initialSortKey ?? null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(initialSortDir);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable) return;
    if (sortKey === col.key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col.key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    return [...data].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      const cmp = String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data, columns, sortKey, sortDir]);

  const totalItems = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = sortedData.slice(startIdx, startIdx + pageSize);

  const showToolbar = Boolean(onSearchChange || filters || headerRight || hasActiveFilters);

  return (
    <div className="bg-white dark:bg-[#14231E] border border-[#E2E8E4] dark:border-[#233830] rounded-[16px] overflow-hidden">
      {showToolbar && (
        <div className="p-4 border-b border-[#E2E8E4] dark:border-[#233830] flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
            {onSearchChange && (
              <div className="relative w-full sm:w-[260px]">
                <Search
                  className="w-4 h-4 text-[#64748B] dark:text-[#8BA399] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchValue ?? ''}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setPage(1);
                  }}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full h-9 pl-9 pr-8 rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-sm text-[#14251F] dark:text-[#EDF4F0] placeholder:text-[#64748B]/75 focus:outline-none focus:ring-2 focus:ring-[#087F5B]/30 focus:border-[#087F5B]"
                />
                {searchValue && (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      setPage(1);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#14251F] dark:hover:text-[#EDF4F0] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            {filters}
            {hasActiveFilters && onClearFilters && (
              <button
                type="button"
                onClick={() => {
                  onClearFilters();
                  setPage(1);
                }}
                className="h-9 px-3 text-xs font-medium text-[#64748B] hover:text-[#DC2626] dark:text-[#94ABA0] dark:hover:text-[#F87171] inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear filters</span>
              </button>
            )}
          </div>
          {headerRight && <div className="flex items-center gap-2 shrink-0">{headerRight}</div>}
        </div>
      )}

      {error ? (
        <div className="p-5">
          <ErrorState description={error} />
        </div>
      ) : loading ? (
        <div className="p-5 space-y-3" role="status" aria-label="Loading table data">
          {Array.from({ length: 5 }).map((_, idx) => (
            <Skeleton key={idx} className="h-11 w-full" />
          ))}
        </div>
      ) : pageRows.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={emptyIcon ?? <Search className="w-5 h-5" />}
            title={emptyTitle}
            description={emptyDescription}
            action={emptyAction}
            className="border-0 bg-transparent py-10"
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              {caption && <caption className="sr-only">{caption}</caption>}
              <thead>
                <tr className="bg-[#FAFBF9] dark:bg-[#101D18] border-b border-[#E2E8E4] dark:border-[#233830]">
                  {columns.map((col) => {
                    const isSorted = sortKey === col.key;
                    return (
                      <th
                        key={col.key}
                        scope="col"
                        className={cn(
                          'px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#8BA399] whitespace-nowrap',
                          col.align === 'right' && 'text-right',
                          col.align === 'center' && 'text-center',
                          col.className
                        )}
                      >
                        {col.sortable ? (
                          <button
                            type="button"
                            onClick={() => handleSort(col)}
                            className={cn(
                              'inline-flex items-center gap-1 hover:text-[#14251F] dark:hover:text-[#EDF4F0] transition-colors cursor-pointer uppercase tracking-wider',
                              col.align === 'right' && 'ml-auto flex-row-reverse'
                            )}
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" />
                              ) : (
                                <ArrowDown className="w-3.5 h-3.5 text-[#087F5B] dark:text-[#34D399]" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-50" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
                {pageRows.map((row) => (
                  <tr
                    key={getRowId(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      'text-sm transition-colors',
                      onRowClick
                        ? 'hover:bg-[#F7F9F7] dark:hover:bg-[#192B24] cursor-pointer'
                        : 'hover:bg-[#FAFBF9] dark:hover:bg-[#172822]'
                    )}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-3.5 align-middle text-[#14251F] dark:text-[#E2ECE7]',
                          col.align === 'right' && 'text-right',
                          col.align === 'center' && 'text-center',
                          col.className
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-[#E2E8E4] dark:border-[#233830] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAFBF9] dark:bg-[#101D18]">
            <div className="flex items-center gap-3 text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums">
              <span>
                Showing <strong className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">{startIdx + 1}</strong>–
                <strong className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">
                  {Math.min(startIdx + pageSize, totalItems)}
                </strong>{' '}
                of <strong className="font-semibold text-[#14251F] dark:text-[#EDF4F0]">{totalItems}</strong>
              </span>
              <label className="inline-flex items-center gap-1.5">
                <span className="hidden sm:inline">Rows:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Rows per page"
                  className="h-7 px-2 rounded-[8px] border border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#14231E] text-xs text-[#14251F] dark:text-[#EDF4F0] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#087F5B]/30"
                >
                  {pageSizeOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748B] dark:text-[#94ABA0] tabular-nums mr-1">
                Page {safePage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
