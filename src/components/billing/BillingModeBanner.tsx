import { AlertTriangle, Database } from 'lucide-react';
import { isSupabaseConfigured } from '@/src/lib/supabase/client';

export function BillingModeBanner({ variant = 'business' }: { variant?: 'business' | 'admin' }) {
  if (isSupabaseConfigured) {
    return (
      <div className="flex items-start gap-2.5 rounded-[12px] border border-[#BBF7D0] dark:border-[#1E4D3B] bg-[#F0FDF4] dark:bg-[#0D2118] px-4 py-3 text-xs text-[#166534] dark:text-[#86EFAC]">
        <Database className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong>Hosted Supabase Mode:</strong> Billing records, manual payment proofs, and approval actions use server-authoritative UTC timestamps and PostgreSQL Row Level Security.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2.5 rounded-[12px] border border-[#FDE68A] dark:border-[#5C4410] bg-[#FFFBEB] dark:bg-[#231B08] px-4 py-3 text-xs text-[#92400E] dark:text-[#FCD34D]">
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <p>
        <strong>Development Mode — Local Data:</strong>{' '}
        {variant === 'admin'
          ? 'Subscription records and approved local payments are stored in browser localStorage for verification only. Local payments do NOT represent real collected money.'
          : 'No online payment gateway is connected. Manual payments submitted here are stored locally for workflow verification only and are NOT real financial charges.'}
      </p>
    </div>
  );
}
