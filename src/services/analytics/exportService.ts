import { isSupabaseConfigured } from '@/src/lib/supabase/client';
import { logBusinessActivity, resolveActorBusinessAccess } from '@/src/services/businessStore';
import type { GeneratedReportResult } from '@/src/types/analytics';

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before RFC 4180 CSV quoting.
 * Any value starting with =, +, -, @, tab, or CR is prefixed with a single quote.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const raw = String(value);
  if (raw.length === 0) return '';
  const firstChar = raw[0];
  if (
    firstChar === '=' ||
    firstChar === '+' ||
    firstChar === '-' ||
    firstChar === '@' ||
    firstChar === '\t' ||
    firstChar === '\r'
  ) {
    // Allow plain negative numbers like -5 or -12.50 so numeric analytics stay numeric in spreadsheets
    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }
    return `'${raw}`;
  }
  return raw;
}

export function escapeCsvField(value: string | number | null | undefined): string {
  const safe = sanitizeCsvCell(value);
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Builds a UTF-8 BOM-prefixed CSV string with metadata header, summary pairs,
 * column headers, and escaped rows.
 */
export function buildReportCsv(report: GeneratedReportResult): string {
  const lines: string[] = [];
  lines.push(['Report', report.title].map(escapeCsvField).join(','));
  lines.push(['Business', report.meta.businessName].map(escapeCsvField).join(','));
  lines.push(['Date Range', `${report.meta.dateRange.label} (${report.meta.timezone})`].map(escapeCsvField).join(','));
  lines.push(['Generated At (UTC)', report.meta.generatedAt].map(escapeCsvField).join(','));
  lines.push(['Data Source', report.meta.dataMode === 'supabase' ? 'Supabase' : 'Development Mode — Local Data'].map(escapeCsvField).join(','));
  lines.push('');

  if (report.summaryPairs.length > 0) {
    lines.push(['Summary Metric', 'Value'].map(escapeCsvField).join(','));
    for (const pair of report.summaryPairs) {
      lines.push([pair.label, pair.value].map(escapeCsvField).join(','));
    }
    lines.push('');
  }

  lines.push(report.columns.map(escapeCsvField).join(','));
  for (const row of report.rows) {
    lines.push(row.map(escapeCsvField).join(','));
  }

  // UTF-8 BOM for clean Excel display of ₱ symbol and Filipino characters
  return `\uFEFF${lines.join('\r\n')}`;
}

export function assertCanExportAnalytics(params: {
  actorId: string;
  businessId: string;
  isSupabaseMode?: boolean;
}): { actorName: string } {
  const supabaseMode = params.isSupabaseMode ?? isSupabaseConfigured;
  if (supabaseMode) {
    // In hosted mode, server-side RPCs enforce permissions; caller must still invoke authorized export flow
    return { actorName: 'Authorized User' };
  }
  const access = resolveActorBusinessAccess(params.actorId, params.businessId);
  if (!access.isOwner && !access.permissions.includes('analytics.export')) {
    throw new Error('Your role does not have permission to export analytics CSV files (analytics.export required).');
  }
  return { actorName: access.actorName };
}

export function exportReportToCsv(params: {
  actorId: string;
  businessId: string;
  report: GeneratedReportResult;
}): { filename: string; csvContent: string } {
  const { actorName } = assertCanExportAnalytics({
    actorId: params.actorId,
    businessId: params.businessId,
  });

  const csvContent = buildReportCsv(params.report);
  const safeSlug = params.report.filenameSlug.replace(/[^a-z0-9-_]/gi, '').toLowerCase();
  const filename = `sulitngani-${safeSlug}-${params.report.meta.dateRange.startDate}-to-${params.report.meta.dateRange.endDate}.csv`;

  if (!isSupabaseConfigured) {
    logBusinessActivity({
      businessId: params.businessId,
      actorId: params.actorId,
      actorName,
      branchId: params.report.meta.appliedBranchId === 'all' ? null : params.report.meta.appliedBranchId,
      action: 'analytics_report_exported',
      targetType: 'analytics_report',
      targetId: params.report.reportType,
      description: `Exported ${params.report.title} CSV (${params.report.meta.dateRange.label}, ${params.report.rows.length} rows).`,
    });
  }

  if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined') {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return { filename, csvContent };
}

export function printCurrentReport(): void {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}
