import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';

export function AnalyticsDataTable({
  title,
  description,
  columns,
  rows,
  emptyMessage = 'No records match the selected filters.',
  pageSize = 15,
  footnote,
}: {
  title?: string;
  description?: string;
  columns: string[];
  rows: Array<Array<string | number>>;
  emptyMessage?: string;
  pageSize?: number;
  footnote?: string;
}) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visible = rows.slice(safePage * pageSize, safePage * pageSize + pageSize);

  return (
    <Card padding="none" className="overflow-hidden print:break-inside-avoid print:shadow-none">
      {(title || description) && (
        <div className="px-5 pt-5 pb-3">
          <CardHeader className="mb-0">
            {title && <CardTitle>{title}</CardTitle>}
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-[#64748B] dark:text-[#94ABA0]">
          {emptyMessage}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-y border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] text-xs font-semibold text-[#64748B] dark:text-[#94ABA0]">
                {columns.map((col) => (
                  <th key={col} className="py-3 px-4 whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2EF] dark:divide-[#1E312A]">
              {visible.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#F7F9F7]/70 dark:hover:bg-[#14251F]/60">
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="py-3 px-4 text-[#14251F] dark:text-[#EDF4F0] whitespace-nowrap tabular-nums"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(totalPages > 1 || footnote) && (
        <div className="px-5 py-3 border-t border-[#EEF2EF] dark:border-[#1E312A] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94ABA0]">
          <span>{footnote || `Showing ${visible.length} of ${rows.length} rows`}</span>
          {totalPages > 1 && (
            <div className="flex items-center gap-2 print:hidden">
              <Button
                variant="outline"
                size="sm"
                disabled={safePage === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Prev
              </Button>
              <span className="tabular-nums font-medium">
                Page {safePage + 1} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
