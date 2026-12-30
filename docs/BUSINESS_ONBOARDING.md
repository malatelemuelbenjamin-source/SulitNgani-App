# Business Onboarding Guide (Phase 3)

Route: `/business/onboarding`

## 6-Step Wizard Flow
1. **Business Identity** — Name, category, short description, and optional logo (PNG/JPG/WebP, max 2 MB).
2. **Location** — Province, municipality (from Phase 2 active geographies), validated manual barangay text entry, street address, and optional landmark.
   - *Honest note:* A verified Philippine barangay dataset is not bundled yet, so owners enter barangay names manually.
3. **Contact Details** — Business email, Philippine phone/mobile number, optional Facebook page URL, and optional website URL.
4. **Operating Hours** — Default Monday–Sunday schedule supporting regular hours, `Closed`, and `24 Hours`.
5. **Main Branch Setup** — Configures the business's primary branch (`is_main_branch = true`), branch address, phone, and branch-specific hours.
6. **Review & Submit** — Shows a complete summary before finalizing.

## Draft Persistence & Verification Behavior
- Every step change auto-saves to `business_onboarding_drafts` (locally in `sulitngani_business_ext_v1`).
- Returning owners see a resume banner on `/business/dashboard` until onboarding is submitted.
- Duplicate submissions are blocked once `completed = true`.
- Submitting onboarding creates or updates the main branch, syncs the business profile, and places/flags the business verification request as `pending_review` in the Super Admin queue (`/admin/business-verification`).
