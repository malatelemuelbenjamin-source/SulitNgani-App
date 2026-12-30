import { Link } from 'react-router-dom';
import { ArrowRight, Gift } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';

export function RewardUnlockedBanner({
  rewardName,
  businessName,
  rewardId,
}: {
  rewardName: string;
  businessName: string;
  rewardId: string;
}) {
  return (
    <div
      role="status"
      className="rounded-[22px] border border-[#6EE7B7] dark:border-[#1E5942] bg-gradient-to-br from-[#064E3B] to-[#087F5B] text-white p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-[14px] bg-[#F5B942] text-[#052E26] flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#D1FAE5]">
              Reward Unlocked
            </p>
            <h2 className="text-lg font-bold leading-snug">
              Congratulations! Your reward is ready to claim.
            </h2>
            <p className="text-sm text-[#D1FAE5] truncate">
              {rewardName} · {businessName}
            </p>
          </div>
        </div>

        <Link to={`/customer/rewards/${rewardId}/claim`} className="shrink-0">
          <Button
            variant="secondary"
            size="md"
            className="bg-white text-[#064E3B] hover:bg-[#ECFDF5] border-0 w-full sm:w-auto min-h-[44px]"
            rightIcon={<ArrowRight className="w-4 h-4" />}
          >
            Claim Reward
          </Button>
        </Link>
      </div>
    </div>
  );
}
