# SulitNgani — Database Architecture (Phase 1)

Source migration: `supabase/migrations/20261229000001_phase1_foundation.sql`

## Tables

| Table | Purpose | Key Constraints |
|---|---|---|
| `public.profiles` | User display name & avatar linked to `auth.users` | `id` PK FK `auth.users(id) ON DELETE CASCADE` |
| `public.user_roles` | Role assignments (`super_admin`, `business_owner`, `staff`, `customer`) | Unique `(user_id, role)`; locked from direct client writes |
| `public.businesses` | Merchant profiles (`pending`, `active`, `suspended`) | Unique `business_slug`; unique `owner_id` (Phase 1) |
| `public.business_members` | Business membership (`owner`, `staff`) | Unique `(business_id, user_id)` |
| `public.user_preferences` | Theme (`light`, `dark`, `system`) & language (`en`, `fil`) | `user_id` PK FK `auth.users(id) ON DELETE CASCADE` |
| `public.audit_logs` | Security and onboarding audit trail | Indexed by `actor_id`, `business_id`, `created_at` |

## Row Level Security (RLS) Guarantees

- **RLS is enabled on all 6 tables.**
- `profiles`: Users read/update only their own record (`auth.uid() = id`). Super Admin can read all.
- `user_roles`: Users read only their own roles. **No client INSERT/UPDATE/DELETE policy exists**, preventing self-promotion to `super_admin`.
- `businesses`: Owners and members read only their own business. Owners update only their own business. Trigger `trg_businesses_protect_status` blocks non-super-admins from altering `status`, `owner_id`, or `business_slug`.
- `business_members`: Users read only their own memberships or memberships of businesses they own.
- `user_preferences`: Users read/insert/update only their own row.
- `audit_logs`: Users read only their own logs (Super Admin reads all). Insert requires `actor_id = auth.uid()`.

## Storage Bucket

- Bucket: `business-logos` (public read, max 2 MB, `image/png`, `image/jpeg`, `image/webp`).
- Upload, update, and delete policies verify that the first path segment matches a `businesses.id` owned by `auth.uid()`.
