# Phase 9: Reports, Exports & Database Setup

## 10 Structured Reports (`/business/analytics/reports`)
1. Business Overview Report
2. Customer Activity Report
3. Customer Retention Cohort Report
4. Loyalty Stamp Activity Report
5. Reward Redemption Report
6. Promotion Performance Report
7. Coupon Redemption Report
8. Referral Performance Report
9. Branch Comparison Report
10. Recorded Discount Value Report

## CSV Export Security & Compatibility
- **RBAC Guard**: Requires `analytics.export` (granted by default only to `business_owner`; NOT auto-granted to ordinary staff, cashiers, branch managers, or viewers).
- **Formula Injection Neutralization**: Any string cell starting with `=`, `+`, `-`, `@`, `\t`, or `\r` is prefixed with `'` before RFC 4180 quoting. Numeric negatives stay numeric.
- **UTF-8 BOM**: Exports prepend `\uFEFF` so Excel renders `₱` and Filipino characters cleanly.
- **Audit Logging**: Local mode exports append an `analytics_report_exported` entry to `activity_logs`.
- **Save as PDF**: Uses the browser's built-in `window.print()` dialog with print-specific Tailwind classes (`print:hidden`, `print:flex`, `print:break-inside-avoid`).

## Incremental Supabase Migration
Apply `supabase/migrations/20261230000010_phase9_business_analytics.sql` after migrations `000001`–`000009`. It:
- Seeds the 8 `analytics.*` permissions and safe role defaults
- Creates composite reporting indexes conditionally on Phase 6–8 tables
- Adds `SECURITY DEFINER` RPCs (`assert_analytics_access`, `get_business_analytics_overview`, `get_super_admin_platform_analytics`) with `set search_path = public`
