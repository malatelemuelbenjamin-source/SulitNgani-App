import { HardDrive } from 'lucide-react';
import { Link } from 'react-router-dom';

/**
 * Clean, honest notice explaining that the full platform is currently running
 * in browser Local Storage mode until Supabase credentials are connected.
 */
export function SupabaseSetupNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="status"
      className="rounded-[14px] border border-[#087F5B]/30 bg-[#D1FAE5]/35 dark:border-[#34D399]/30 dark:bg-[#142F25] p-3.5"
    >
      <div className="flex items-start gap-2.5">
        <HardDrive
          className="w-4 h-4 text-[#087F5B] dark:text-[#34D399] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="space-y-1 text-xs leading-relaxed text-[#14251F] dark:text-[#D1FAE5] min-w-0">
          <p className="font-semibold">
            Local Storage Mode Active
          </p>
          <p className="text-[#475569] dark:text-[#A7D3BF]">
            All modules run right here in your browser so you can test the entire SulitNgani system
            before connecting Supabase.
            {!compact && (
              <>
                {' '}
                Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> later to switch to Supabase.
              </>
            )}
          </p>
          {!compact && (
            <Link
              to="/admin/setup"
              className="inline-block font-semibold text-[#087F5B] dark:text-[#34D399] hover:underline pt-0.5"
            >
              Initialize Super Admin Account →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
