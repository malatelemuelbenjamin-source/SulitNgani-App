import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { BusinessDashboardLayout } from '@/src/components/layout/BusinessDashboardLayout';
import { EmptyState } from '@/src/components/ui/Feedback';
import { Button } from '@/src/components/ui/Button';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';

export function BusinessComingSoonPage({
  title,
  phase,
  description,
}: {
  title: string;
  phase: string;
  description: string;
}) {
  useDocumentMeta({
    title: `${title} — Coming Soon | SulitNgani`,
    description: `${title} is reserved for ${phase}.`,
    noIndex: true,
  });

  return (
    <BusinessDashboardLayout
      breadcrumbs={[
        { label: 'Business', to: '/business/dashboard' },
        { label: title },
      ]}
    >
      <div className="py-12">
        <EmptyState
          icon={<Clock className="w-6 h-6" />}
          title={`${title} — Coming Soon (${phase})`}
          description={description}
          action={
            <Link to="/business/dashboard">
              <Button variant="primary" size="sm">Back to Dashboard</Button>
            </Link>
          }
        />
      </div>
    </BusinessDashboardLayout>
  );
}
