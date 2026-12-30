import {
  Archive,
  CheckCircle2,
  Clock,
  FileEdit,
  PauseCircle,
} from 'lucide-react';
import { cn } from '@/src/lib/utilities/helpers';
import type { LoyaltyCampaignStatus } from '@/src/types/loyalty';

export function CampaignStatusBadge({
  status,
  className,
}: {
  status: LoyaltyCampaignStatus;
  className?: string;
}) {
  const cfg = {
    draft: {
      label: 'Draft',
      icon: FileEdit,
      cls: 'text-[#64748B] dark:text-[#94ABA0]',
    },
    published: {
      label: 'Published',
      icon: CheckCircle2,
      cls: 'text-[#15803D] dark:text-[#4ADE80]',
    },
    paused: {
      label: 'Paused',
      icon: PauseCircle,
      cls: 'text-[#B45309] dark:text-[#FBBF24]',
    },
    archived: {
      label: 'Archived',
      icon: Archive,
      cls: 'text-[#64748B] dark:text-[#7E968C]',
    },
    expired: {
      label: 'Expired',
      icon: Clock,
      cls: 'text-[#DC2626] dark:text-[#F87171]',
    },
  }[status];

  const Icon = cfg.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0',
        cfg.cls,
        className
      )}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
