import { Download, Printer } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { useCanExportAnalytics } from '@/src/components/analytics/AnalyticsPermissionGuard';
import { printCurrentReport } from '@/src/services/analytics/exportService';

export function AnalyticsExportButton({
  onExportCsv,
  disabled = false,
  showPrint = true,
}: {
  onExportCsv: () => void;
  disabled?: boolean;
  showPrint?: boolean;
}) {
  const canExport = useCanExportAnalytics();

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      {showPrint && (
        <Button
          variant="outline"
          size="sm"
          onClick={printCurrentReport}
          disabled={disabled}
          leftIcon={<Printer className="w-4 h-4" />}
        >
          Print / Save PDF
        </Button>
      )}
      {canExport && (
        <Button
          variant="primary"
          size="sm"
          onClick={onExportCsv}
          disabled={disabled}
          leftIcon={<Download className="w-4 h-4" />}
        >
          Export CSV
        </Button>
      )}
    </div>
  );
}
