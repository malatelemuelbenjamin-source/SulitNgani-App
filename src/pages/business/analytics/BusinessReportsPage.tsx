import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card, CardDescription, CardHeader, CardTitle } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/Feedback';
import { Logo } from '@/src/components/branding/Logo';
import { AnalyticsPermissionGuard } from '@/src/components/analytics/AnalyticsPermissionGuard';
import { AnalyticsPageHeader } from '@/src/components/analytics/AnalyticsPageHeader';
import { AnalyticsFilterBar } from '@/src/components/analytics/AnalyticsFilterBar';
import { AnalyticsDataTable } from '@/src/components/analytics/AnalyticsDataTable';
import { AnalyticsExportButton } from '@/src/components/analytics/AnalyticsExportButton';
import { useAuth } from '@/src/contexts/AuthContext';
import { useBranchContext } from '@/src/contexts/BranchContext';
import { useToast } from '@/src/contexts/ToastContext';
import { useLocalDb } from '@/src/hooks/useLocalDb';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { readLoyaltyLocalStore } from '@/src/services/loyalty/loyaltyCampaignRepository';
import { readLocalPromotionStore } from '@/src/services/promotion/promotionStorage';
import { formatManilaDateTime } from '@/src/components/business/BusinessBadges';
import { generateAnalyticsReport, REPORT_CATALOG } from '@/src/services/analytics/reportService';
import { exportReportToCsv } from '@/src/services/analytics/exportService';
import {
  DEFAULT_ANALYTICS_FILTERS,
  type AnalyticsFilterState,
  type AnalyticsReportType,
  type GeneratedReportResult,
} from '@/src/types/analytics';
import { cn } from '@/src/lib/utilities/helpers';

export function BusinessReportsPage() {
  const { user, business } = useAuth();
  const { authorizedBranches } = useBranchContext();
  const { showToast } = useToast();
  const db = useLocalDb();

  const [selectedType, setSelectedType] = useState<AnalyticsReportType>('business_overview');
  const [filters, setFilters] = useState<AnalyticsFilterState>({ ...DEFAULT_ANALYTICS_FILTERS });
  const [report, setReport] = useState<GeneratedReportResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useDocumentMeta({
    title: 'Reports & Export Center | SulitNgani',
    description: 'Generate, preview, print, and export 10 structured SulitNgani business analytics reports.',
    noIndex: true,
  });

  const campaigns = useMemo(
    () => (business ? readLoyaltyLocalStore().campaigns.filter((c) => c.business_id === business.id) : []),
    [business, db]
  );
  const promotions = useMemo(
    () => (business ? readLocalPromotionStore().promotions.filter((p) => p.business_id === business.id) : []),
    [business, db]
  );

  const selectedMeta = REPORT_CATALOG.find((r) => r.type === selectedType) || REPORT_CATALOG[0];

  const runReport = async (type: AnalyticsReportType = selectedType) => {
    if (!user?.id || !business?.id) return;
    setLoading(true);
    setErr(null);
    try {
      const res = await generateAnalyticsReport({
        actorId: user.id,
        businessId: business.id,
        reportType: type,
        filters,
      });
      setReport(res);
    } catch (e) {
      setReport(null);
      setErr(e instanceof Error ? e.message : 'Unable to generate report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runReport(selectedType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedType, user?.id, business?.id]);

  const handleExportCsv = () => {
    if (!user?.id || !business?.id || !report) return;
    try {
      const out = exportReportToCsv({
        actorId: user.id,
        businessId: business.id,
        report,
      });
      showToast({
        type: 'success',
        title: 'CSV exported',
        description: `Downloaded ${out.filename}.`,
      });
    } catch (e) {
      showToast({
        type: 'error',
        title: 'Export restricted',
        description: e instanceof Error ? e.message : 'Could not export CSV.',
      });
    }
  };

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Analytics', to: '/business/analytics/overview' },
        { label: 'Reports & Export' },
      ]}
    >
      <AnalyticsPermissionGuard requiredPermissions={['analytics.reports']}>
        <div className="space-y-6">
          <AnalyticsPageHeader
            title="Reports & Export Center"
            description="Generate and preview all 10 structured SulitNgani reports using the same verified calculation services as your dashboards."
            generatedAt={report?.meta.generatedAt}
            actions={
              <AnalyticsExportButton
                onExportCsv={handleExportCsv}
                disabled={!report || loading}
              />
            }
          />

          {/* Report Selector Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 print:hidden">
            {REPORT_CATALOG.map((item) => {
              const active = item.type === selectedType;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => setSelectedType(item.type)}
                  className={cn(
                    'text-left p-3.5 rounded-[12px] border transition-colors cursor-pointer space-y-1',
                    active
                      ? 'border-[#087F5B] bg-[#D1FAE5]/40 dark:bg-[#1A3B2E]/60'
                      : 'border-[#E2E8E4] dark:border-[#233830] bg-white dark:bg-[#111E19] hover:border-[#087F5B]/40'
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <FileSpreadsheet
                      className={cn(
                        'w-3.5 h-3.5 shrink-0',
                        active ? 'text-[#087F5B] dark:text-[#34D399]' : 'text-[#64748B]'
                      )}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-bold text-[#14251F] dark:text-[#EDF4F0] line-clamp-1">
                      {item.title.replace(' Report', '')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94ABA0] line-clamp-2 leading-snug">
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>

          <AnalyticsFilterBar
            filters={filters}
            onChange={setFilters}
            branches={authorizedBranches}
            campaigns={campaigns}
            promotions={promotions}
            showBranch={selectedMeta.availableFilters.includes('branch')}
            showCampaign={selectedMeta.availableFilters.includes('campaign')}
            showPromotion={selectedMeta.availableFilters.includes('promotion')}
            showRewardType={selectedMeta.availableFilters.includes('rewardType')}
            showPromotionType={selectedMeta.availableFilters.includes('promotionType')}
            showGranularity={false}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
              Note: Save as PDF uses your browser&apos;s built-in Print to PDF dialog with clean report styling.
              CSV exports include UTF-8 BOM and neutralize spreadsheet formulas.
            </p>
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={() => void runReport(selectedType)}
              leftIcon={<FileText className="w-4 h-4" />}
            >
              Generate Report Preview
            </Button>
          </div>

          {err && <ErrorState description={err} />}

          {/* Printable Report Preview */}
          {report && (
            <div className="space-y-4">
              {/* Print-only SulitNgani header */}
              <div className="hidden print:flex items-start justify-between border-b border-[#CBD5E1] pb-4 mb-4">
                <div className="space-y-1">
                  <Logo size="sm" />
                  <h2 className="text-xl font-bold text-[#14251F] pt-2">{report.title}</h2>
                  <p className="text-xs text-[#475569]">{report.subtitle}</p>
                </div>
                <div className="text-right text-xs text-[#475569] space-y-0.5">
                  <p className="font-bold text-[#14251F]">{report.meta.businessName}</p>
                  <p>Generated: {formatManilaDateTime(report.meta.generatedAt)}</p>
                  <p>
                    Source:{' '}
                    {report.meta.dataMode === 'supabase'
                      ? 'Supabase Database'
                      : 'Development Mode — Local Data'}
                  </p>
                </div>
              </div>

              <Card className="p-5 space-y-4">
                <CardHeader className="mb-0">
                  <CardTitle>{report.title}</CardTitle>
                  <CardDescription>
                    {report.subtitle} · {report.meta.businessName}
                  </CardDescription>
                </CardHeader>

                {report.summaryPairs.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {report.summaryPairs.map((pair) => (
                      <div
                        key={pair.label}
                        className="rounded-[10px] border border-[#E2E8E4] dark:border-[#233830] bg-[#F7F9F7] dark:bg-[#0F1C18] p-3"
                      >
                        <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94ABA0]">
                          {pair.label}
                        </p>
                        <p className="text-lg font-bold tabular-nums text-[#14251F] dark:text-[#EDF4F0]">
                          {pair.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <AnalyticsDataTable
                columns={report.columns}
                rows={report.rows}
                emptyMessage={report.emptyMessage}
                pageSize={25}
              />

              <Card className="p-4 bg-[#F7F9F7] dark:bg-[#0F1C18] space-y-1">
                <p className="text-xs font-bold text-[#14251F] dark:text-[#EDF4F0]">
                  Methodology Notes
                </p>
                <ul className="list-disc pl-5 text-[11px] text-[#64748B] dark:text-[#94ABA0] space-y-0.5">
                  {report.meta.methodologyNotes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </Card>
            </div>
          )}
        </div>
      </AnalyticsPermissionGuard>
    </BusinessDashboardLayout>
  );
}
