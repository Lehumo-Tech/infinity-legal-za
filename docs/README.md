# Infinity Legal ZA — Documentation

| Document | Purpose | Lines |
|----------|---------|-------|
| [`PRD.md`](./PRD.md) | Product Requirements Document — vision, personas, feature inventory, user stories, user flows, pricing, compliance, NFRs, roadmap. | 840 |
| [`TRD.md`](./TRD.md) | Technical Requirements Document — tech stack, architecture diagram, data model, API design, auth/security, frontend architecture, deployment, observability, technical debt. | 999 |

## Status

These two documents are the **single source of truth** for the product and technical vision of Infinity Legal ZA. They are **Current** as of Task ID 2-b (2026-03).

## Superseded Documents

The following are now **historical** and should not be used as references for current state:

- `public/reports/infinity-legal-implementation-report.html` — stale marketing/demo handout (references SQLite, 20 models, old pricing, old domain).
- `public/reports/infinity-legal-intranet-report.html` — stale comprehensive report (references SQLite + PocketBase, ~15 endpoints vs. actual 77, 20 models vs. actual 34).
- `AUDIT_REPORT.md` — Task 5 launch audit. Partially stale (e.g. C-02 not-found.tsx, C-03 error.tsx, C-04 missing env vars are all now resolved); other items remain open and are catalogued in `TRD.md` §10.

For the operational change log of what has actually been built/changed, see [`../worklog.md`](../worklog.md) (50+ task entries with Work Log + Stage Summary per entry). The audit context that informed these docs is in `worklog.md` Task IDs 1-a, 1-b, 1-c (documentation, backend, and frontend audits respectively).

## How to Use These Docs

- **Building a feature?** Start with `PRD.md` §4 (Feature Inventory) and §5 (User Stories) to understand what exists and what the persona needs.
- **Debugging an API?** Start with `TRD.md` §5 (API Design) and §6 (Auth & Security).
- **Planning a migration?** Start with `TRD.md` §10 (Known Technical Debt) — every issue is prioritised P0/P1/P2/P3 with a sequenced 4-phase migration plan.
- **Onboarding a new contributor?** Read `PRD.md` §1 + §3 (personas), then `TRD.md` §1 + §3 (architecture diagram), then `TRD.md` §8 (deployment + local dev setup).
