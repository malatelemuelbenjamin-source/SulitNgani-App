import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Monitor, Smartphone } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { EmptyState, LoadingSpinner } from '@/src/components/ui/Feedback';
import { CampaignStatusBadge } from '@/src/components/loyalty/CampaignStatusBadge';
import {
  LoyaltyCardPreview,
  type PreviewSimulationMode,
} from '@/src/components/loyalty/LoyaltyCardPreview';
import { useAuth } from '@/src/contexts/AuthContext';
import { useLoyaltyCampaigns } from '@/src/hooks/useLoyaltyCampaigns';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';
import { cn } from '@/src/lib/utilities/helpers';

export function LoyaltyCardPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const { business } = useAuth();
  const { campaigns, loading } = useLoyaltyCampaigns(business?.id);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('mobile');
  const [mode, setMode] = useState<PreviewSimulationMode>('partial');

  const campaign = campaigns.find((c) => c.id === id) || null;

  useDocumentMeta({
    title: `Preview: ${campaign?.name || 'Loyalty Card'} | SulitNgani`,
    description: 'Interactive simulated preview for digital loyalty stamp card.',
    noIndex: true,
  });

  if (!business) return null;

  if (loading) {
    return (
      <BusinessDashboardLayout
        breadcrumbs={[
          { label: 'Business', to: '/business/dashboard' },
          { label: 'Loyalty Cards', to: '/business/loyalty-cards' },
          { label: 'Preview' },
        ]}
      >
        <LoadingSpinner label="Loading card preview..." />
      </BusinessDashboardLayout>
    );
  }

  if (!campaign) {
    return (
      <BusinessDashboardLayout
        breadcrumbs={[
          { label: 'Business', to: '/business/dashboard' },
          { label: 'Loyalty Cards', to: '/business/loyalty-cards' },
          { label: 'Preview' },
        ]}
      >
        <EmptyState
          icon={<Smartphone className="w-6 h-6" />}
          title="Campaign not found"
          description="Could not load this loyalty card preview."
          action={
            <Link to="/business/loyalty-cards">
              <Button variant="primary" size="sm">Back to Loyalty Cards</Button>
            </Link>
          }
        />
      </BusinessDashboardLayout>
    );
  }

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: 'Loyalty Cards', to: '/business/loyalty-cards' },
        { label: campaign.name, to: `/business/loyalty-cards/${campaign.id}` },
        { label: 'Preview' },
      ]}
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2E8E4] dark:border-[#233830]">
          <div className="space-y-1">
            <Link
              to={`/business/loyalty-cards/${campaign.id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#087F5B]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Campaign Details</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
                {campaign.name}
              </h1>
              <CampaignStatusBadge status={campaign.effective_status} />
            </div>
            <p className="text-xs text-[#64748B] dark:text-[#94ABA0]">
              Simulation only — toggling states does not record customer stamps or transactions.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-[10px] bg-[#E9EFEC] dark:bg-[#192B24] border border-[#DCE4DF] dark:border-[#233830] self-start">
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer',
                viewport === 'mobile'
                  ? 'bg-white dark:bg-[#111E19] text-[#14251F] dark:text-[#EDF4F0] shadow-xs'
                  : 'text-[#64748B]'
              )}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer',
                viewport === 'desktop'
                  ? 'bg-white dark:bg-[#111E19] text-[#14251F] dark:text-[#EDF4F0] shadow-xs'
                  : 'text-[#64748B]'
              )}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Wide</span>
            </button>
          </div>
        </div>

        <Card className="p-6 sm:p-10 flex items-center justify-center bg-[#FAFBF9] dark:bg-[#0F1C18]">
          <div className={cn('w-full transition-all duration-200', viewport === 'mobile' ? 'max-w-[380px]' : 'max-w-[540px]')}>
            <LoyaltyCardPreview
              businessName={business.business_name}
              businessLogoUrl={business.logo_url}
              campaignName={campaign.name}
              design={campaign.design_config}
              stamp={campaign.stamp_config}
              reward={campaign.reward_config}
              startsAt={campaign.starts_at}
              endsAt={campaign.ends_at}
              noExpiration={campaign.no_expiration}
              mode={mode}
              onModeChange={setMode}
            />
          </div>
        </Card>
      </div>
    </BusinessDashboardLayout>
  );
}
