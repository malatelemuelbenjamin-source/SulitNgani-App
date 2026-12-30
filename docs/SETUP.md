# SulitNgani — Setup & Deployment Guide (Phase 1)

This guide explains how to connect **Supabase**, optionally enable **Google OAuth**, and deploy **SulitNgani** via **GitHub** and **Vercel**.

---

## 1. Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in the safe browser variables:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
VITE_APP_URL=http://localhost:3000
VITE_GOOGLE_OAUTH_ENABLED=false
```

> **Security rule:** Never place `service_role` keys, database passwords, or OAuth client secrets in `.env.local`, frontend code, or Git commits.

---

## 2. Supabase Project Setup

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to **Project Settings → API** and copy your **Project URL** and **anon public key** into `.env.local`.
3. Open **SQL Editor** in Supabase and run the entire migration file:
   ```
   supabase/migrations/20261229000001_phase1_foundation.sql
   ```
   This creates:
   - `profiles`, `user_roles`, `businesses`, `business_members`, `user_preferences`, `audit_logs`
   - Automatic provisioning trigger (`on_auth_user_created`)
   - Deferred onboarding RPC (`complete_onboarding`)
   - Anti-tamper trigger preventing business owners from changing verification status
   - Strict Row Level Security policies on all tables
   - Public `business-logos` Storage bucket (2 MB limit, PNG/JPG/WebP only) with owner-scoped upload policies
4. Go to **Authentication → URL Configuration**:
   - Set **Site URL** to your local or production URL (e.g., `https://your-domain.vercel.app`).
   - Add Redirect URLs:
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/reset-password`
     - `https://your-domain.vercel.app/auth/callback`
     - `https://your-domain.vercel.app/reset-password`

---

## 3. Google OAuth Setup (Optional)

By default, `VITE_GOOGLE_OAUTH_ENABLED=false` so the login page never displays a broken Google button.

To enable Google Sign-In:

1. Create OAuth 2.0 Web credentials in Google Cloud Console.
2. Add your Supabase Auth callback URL as an Authorized Redirect URI:
   ```
   https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback
   ```
3. In Supabase Dashboard → **Authentication → Providers → Google**:
   - Enable Google provider.
   - Paste your Google Client ID and Client Secret (**server-side in Supabase only**).
4. Set `VITE_GOOGLE_OAUTH_ENABLED=true` in `.env.local` and your Vercel project environment variables.
5. Redeploy. New Google users are routed to `/auth/callback` to select Customer or Business Owner and complete profile onboarding.

---

## 4. Provisioning a Super Admin

Super Admin can **never** be assigned via public registration or client-side API calls.

To provision your operator account securely:

1. Register a normal account or create the user in **Supabase Dashboard → Authentication → Users**.
2. Copy the user's `id` (UUID).
3. Run the following in the **Supabase SQL Editor** (service/admin context):
   ```sql
   insert into public.user_roles (user_id, role)
   values ('REPLACE_WITH_USER_UUID', 'super_admin')
   on conflict (user_id, role) do nothing;
   ```

---

## 5. GitHub Setup

1. Initialize and push to a private or public repository (verify `.env.local` is ignored by `.gitignore`):
   ```bash
   git init
   git add .
   git commit -m "SulitNgani Phase 1 foundation"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/sulitngani.git
   git push -u origin main
   ```

---

## 6. Vercel Deployment

1. Import your GitHub repository in [Vercel](https://vercel.com/new).
2. Confirm build settings:
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Add Environment Variables in Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_URL` (your production `https://...` URL)
   - `VITE_GOOGLE_OAUTH_ENABLED` (`true` only if configured in Supabase)
4. Add a `vercel.json` rewrite rule for SPA client-side routes if needed:
   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
   }
   ```
5. Deploy and update Supabase **Authentication → URL Configuration** with your live Vercel URL.
