# SulitNgani — Phase 10: Plan Management & Versioning

## Configurable Plan Templates
Default templates can be seeded explicitly via **Seed Default Templates** in `/admin/billing/plans` or `seedDefaultPlanTemplates(adminId)`. Seeding is **explicit, optional, and inserts zero fake paid subscriptions**.

| Code | Name | Suggested Monthly | Suggested Annual | Trial | Notes |
| --- | --- | --- | --- | --- | --- |
| `FREE_TRIAL` | Free Trial | ₱0 | ₱0 | 14 days | One eligible trial per business |
| `STARTER` | Starter | ₱299 | ₱2,990 | 14 days | Core loyalty cards, stamps, rewards, basic analytics |
| `GROWTH` | Growth | ₱599 | ₱5,990 | 14 days | Adds coupons, promotions, referrals, expanded analytics |
| `PRO` | Pro | ₱999 | ₱9,990 | 14 days | Higher limits, advanced reporting, custom branding |
| `ENTERPRISE` | Enterprise | Custom | Custom | Admin-managed | Custom limits and negotiated pricing |

All prices, trial durations, grace periods, limits, and features are configurable in the Super Admin UI or database—never mandatory hardcoded values.

## Immutable Plan Versions
- Creating a plan saves it as `DRAFT`.
- Publishing a plan (`publishPlan`) increments `current_version` and creates an immutable `SubscriptionPlanVersion` snapshot.
- Active and historical subscriptions store `agreed_price_php`, `limits_snapshot`, and `features_snapshot`.
- Editing or re-publishing a plan **never silently alters an existing customer's agreed price**.
- Archiving a plan hides it from new selections while preserving existing subscribers.
