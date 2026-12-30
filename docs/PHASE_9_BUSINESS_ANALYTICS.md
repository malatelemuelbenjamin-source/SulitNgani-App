# Phase 9: Business Analytics & Business Intelligence Guide

SulitNgani Phase 9 introduces a centralized, read-only analytics and reporting layer computed strictly from real Phase 1–8 operational records.

## Architecture Overview
- **Single Source of Truth**: Centralized services in `src/services/analytics/` compute all dashboard KPIs, charts, funnels, cohorts, and reports.
- **Zero Fabricated Data**: Empty businesses return `0`, empty lists `[]`, and `null` rates (`—` / `No previous baseline`).
- **Timezone Consistency**: All date filters use `Asia/Manila` (`UTC+8`) boundaries converted to inclusive-start / exclusive-end UTC intervals `[startUtc, endUtc)`.
- **Exact Currency Math**: Recorded discount and purchase totals are summed in **integer centavos** (`toCentavos` / `fromCentavos`) to prevent IEEE 754 floating-point drift.
- **Non-Revenue Terminology**: Coupon purchase and discount figures are explicitly labeled **Recorded Purchase Amount**, **Recorded Discount Value**, and **Net Recorded Discount Value** — never verified sales revenue.

## Business Analytics Routes
- `/business/analytics` & `/business/analytics/overview` — Executive Overview (10 KPIs + trend chart)
- `/business/analytics/customers` — Customer Insights & Monthly Cohort Retention
- `/business/analytics/loyalty` — Stamp Velocity, Rewards & 5-Stage Conversion Funnel
- `/business/analytics/promotions` — Claim-Cohort Conversion & Recorded Discount Breakdown
- `/business/analytics/referrals` — Referral Qualification & Reward Conversion Analytics
- `/business/analytics/branches` — Single-Metric Branch Ranking & Municipality Breakdown
- `/business/analytics/reports` — 10-Report Center with Preview, Print/Save PDF, & CSV Export

## Super Admin Platform Analytics Routes
- `/admin/analytics` — Platform Overview
- `/admin/analytics/businesses` — Business Directory & Category/Location Breakdown
- `/admin/analytics/engagement` — Platform Engagement Trends
- `/admin/analytics/locations` — Municipality / Province / Region Breakdown (nationwide-ready)

## Phase 9 Scope Boundaries
Subscription billing, payment gateways (GCash/Maya/Cards), and subscription revenue analytics are intentionally excluded and deferred to Phase 10.
