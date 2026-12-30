import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { useDocumentMeta } from '@/src/hooks/useDocumentMeta';

export function PrivacyPolicyPage() {
  useDocumentMeta({
    title: 'Privacy Policy | SulitNgani',
    description: 'Read how SulitNgani handles account information, business profiles, and privacy preferences.',
  });

  return (
    <PublicLayout>
      <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-8">
        <header className="space-y-2 border-b border-[#E2E8E4] dark:border-[#233830] pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Privacy Policy
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Phase 1 foundation notice · Last updated December {new Date().getFullYear()}
          </p>
        </header>

        <section className="space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-[#A9BCB3]">
          <h2 className="text-lg font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            1. Information We Collect
          </h2>
          <p>
            During Phase 1, SulitNgani stores only the account details you voluntarily provide when
            registering: your full name, email address, selected account role, interface preferences
            (theme and language), and—for business accounts—business name, category, municipality,
            province, description, and optional uploaded logo.
          </p>
        </section>

        <section className="space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-[#A9BCB3]">
          <h2 className="text-lg font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            2. How Information Is Protected
          </h2>
          <p>
            Authentication and database access are managed through Supabase with Row Level Security
            policies. Users can only access their own profile, preferences, and—where authorized—their
            own business profile. Private service credentials are never exposed in the browser.
          </p>
        </section>

        <section className="space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-[#A9BCB3]">
          <h2 className="text-lg font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            3. Offline Caching and Cookies
          </h2>
          <p>
            SulitNgani uses browser storage solely to maintain your active authentication session and
            interface theme preference. The Progressive Web App service worker does not cache private
            authentication responses or personal account records.
          </p>
        </section>

        <section className="space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-[#A9BCB3]">
          <h2 className="text-lg font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            4. Contact Details
          </h2>
          <p>
            Official data protection contact channels will be published here prior to public
            commercial launch in accordance with the Philippine Data Privacy Act of 2012 (R.A. 10173).
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}

export function TermsOfServicePage() {
  useDocumentMeta({
    title: 'Terms of Service | SulitNgani',
    description: 'Review the Phase 1 terms of service for using SulitNgani customer and business accounts.',
  });

  return (
    <PublicLayout>
      <article className="max-w-[780px] mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-8">
        <header className="space-y-2 border-b border-[#E2E8E4] dark:border-[#233830] pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-[#14251F] dark:text-[#EDF4F0]">
            Terms of Service
          </h1>
          <p className="text-sm text-[#64748B] dark:text-[#94ABA0]">
            Phase 1 foundation notice · Last updated December {new Date().getFullYear()}
          </p>
        </header>

        <section className="space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-[#A9BCB3]">
          <h2 className="text-lg font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            1. Platform Scope
          </h2>
          <p>
            SulitNgani is currently in Phase 1 (UI/UX, authentication, customer and business profile
            foundations). Digital loyalty card creation, QR stamping, reward redemption, and billing
            features are scheduled for future phases.
          </p>
        </section>

        <section className="space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-[#A9BCB3]">
          <h2 className="text-lg font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            2. Account Responsibilities
          </h2>
          <p>
            You agree to provide accurate registration information, safeguard your login credentials,
            and use only authorized accounts. Business registrations remain in pending verification
            status until reviewed by an authorized platform administrator.
          </p>
        </section>

        <section className="space-y-3 text-[15px] leading-relaxed text-[#475569] dark:text-[#A9BCB3]">
          <h2 className="text-lg font-semibold text-[#14251F] dark:text-[#EDF4F0]">
            3. Acceptable Content
          </h2>
          <p>
            Uploaded business logos must be original or properly licensed PNG, JPG, or WebP images
            up to 2 MB. Offensive, misleading, or unauthorized copyrighted assets are not permitted.
          </p>
        </section>
      </article>
    </PublicLayout>
  );
}
