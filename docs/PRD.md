# Infinity Legal ZA — Product Requirements Document

| Field          | Value                                                                 |
| -------------- | --------------------------------------------------------------------- |
| **Document Status** | Current — Single Source of Truth for Product Vision              |
| **Version**    | 1.0                                                                   |
| **Last Updated** | 2026-03 (Task ID 2-b)                                               |
| **Status**     | Active                                                                |
| **Supersedes** | `public/reports/infinity-legal-implementation-report.html`, `public/reports/infinity-legal-intranet-report.html`, `AUDIT_REPORT.md` (these are now historical — see `docs/README.md`) |
| **Authoritative Sources** | `prisma/schema.prisma`, `src/components/HomePageClient.tsx`, `src/components/LandingPage.tsx`, `src/lib/auth.ts`, `src/lib/local-auth.ts`, `prisma/seed.ts` |

---

## 1. Executive Summary

### 1.1 Product Vision

Infinity Legal ZA is South Africa's first AI-native, POPIA-compliant legal services platform that bundles an affordable subscription-based client experience with a full legal-practice management workbench for law firms. The product replaces fragmented point tools (intake forms, case trackers, document vaults, billing systems, communication logs) with a single, secure, locally-tuned platform priced for the South African market (plans from R99/month). It is built specifically around South African legal practice — CCMA workflows, conveyancing transfers, civil litigation, labour matters — and is offered in ZAR through PayFast, with Stripe as an optional international fallback.

### 1.2 Problem Statement

South African individuals and small-to-medium businesses (SMBs) face three structural gaps in legal access:

1. **Cost barrier.** Traditional attorney consultations cost R800–R2,500/hour, putting ongoing legal support out of reach for most households and SMBs. There is no widely-available subscription legal plan in the SA market comparable to LegalShield in the US.
2. **Discovery barrier.** Prospective clients do not know whether they have a case, what it might cost, or which practice area they need — and a 15-minute free consultation is rarely enough to triage a matter.
3. **Practice-management fragmentation.** Small-to-mid-tier SA law firms run on a patchwork of paper files, Excel sheets, WhatsApp groups, and email. CCMA workflows, conveyancing transfers, and audit-trail requirements (POPIA, FIC Act, LPC) are tracked manually, with no central case ledger.

### 1.3 Solution Overview

Infinity Legal ZA is a single-page web application (Next.js 16) that serves three constituencies from one codebase:

- **Prospective clients** get a free AI-powered intake on the public landing page (`#intake` form → AI analysis within seconds), then sign up and subscribe to a monthly or annual plan (R99–R139/mo).
- **Active clients** get a dashboard ("Workbench") showing their cases, consultations, documents, tasks, subscription, and messages with their attorney — all POPIA-consented, all logged.
- **Law firm staff** get a practice-management workbench with 12 role-based views covering cases, leads, consultations, documents, tasks, staff portal, org structure, analytics, pricing, communications, and subscription management.

The platform is **dual-mode by design**: it runs in a reduced "not configured" mode when third-party keys (PayFast, Resend, Twilio, Pinecone, PostHog, Sentry) are absent, so a fresh deployment boots without errors and individual integrations can be turned on as the firm grows into them.

### 1.4 Target Market

- **Primary:** South African individuals (25–55) with civil, labour, family, or property legal needs who cannot afford traditional hourly billing but want guaranteed access to a legal advisor.
- **Secondary:** South African SMBs (5–200 employees) needing ongoing labour-law, contract, and compliance support without an in-house legal team.
- **Tertiary:** Independent SA law firms and legal-advisor practices (1–20 staff) needing a modern, POPIA-compliant practice management system without the cost of enterprise tools (Lexis Affinity, GhostPractice, AJS).

### 1.5 Design Language

The product's visual identity is built on a three-pillar design system authored in `src/app/globals.css` and applied consistently across the marketing surface (`LandingPage.tsx`), the auth surface (`LoginScreen.tsx`), and the in-app workbench (`HomePageClient.tsx`). The palette is **navy + gold** (navy `#0c1e3c`, navy-light `#132d52`, navy-dark `#081428`, gold `#c9a84c`, gold-light `#dfc475`, gold-dark `#a88832`).

| Pillar | Description | Surface treatments |
|--------|-------------|--------------------|
| **1. Liquid Glass** | Frosted, translucent surfaces with `backdrop-filter: blur()` + `saturate()`, specular edge sweeps (diagonal sheen on the top edge via `::before`), refraction glows (soft tinted halo via `::after`), and animated aurora-mesh backgrounds (drifting brand-tinted blobs). Three core variants: `liquid-glass` (light surface, white @ 55% alpha), `liquid-glass-dark` (navy surface, used on dark sections), `liquid-glass-gold` (gold-tinted accent surface, used on popular/featured cards). | `liquid-glass`, `liquid-glass-dark`, `liquid-glass-gold`, `liquid-glass-nav`, `liquid-glass-aurora`/`-blob-*`, `liquid-glass-sweep`/`-host`, `liquid-glass-cursor`, `liquid-glass-btn-gold`/`-navy`/`-ghost`, `liquid-glass-input`, `liquid-glass-pill`/`-light`, `liquid-glass-divider`/`-light`, `liquid-glass-footer`, `liquid-glass-scrim`, `liquid-glass-elevated`, `liquid-glass-stat`, `liquid-glass-tabs`, `glass-hover`. |
| **2. Bento Grid** | Asymmetric responsive grid that reflows 1 → 2 → 4 → 6 columns at `sm`/`lg`/`xl` breakpoints, with varied-weight cells (`bento-sm`/`md`/`lg`/`xl`/`full`, optional `bento-tall`/`tall3` row spans). Each cell uses the `bento-cell` base (rounded 20px, padded, min-height) layered with decorative orbs (`bento-orb-gold`/`-navy`/`-emerald`), gold corner sparkles (`bento-sparkle`), gradient icon tiles (`bento-icon`/`-dark`), and uppercase label chips (`bento-chip`/`-gold`/`-light`). On mobile every cell collapses to full-width so the bento reads top-to-bottom. | `bento-grid`, `bento-sm`/`md`/`lg`/`xl`/`full`, `bento-tall`/`tall3`, `bento-cell`, `bento-orb-gold`/`-navy`/`-emerald`, `bento-sparkle`, `bento-chip`/`-gold`/`-light`, `bento-icon`/`-dark`. |
| **3. Spatial UI** | Layered depth system that gives the UI a parallax-scene, 3D feel. Four z-axis depth shadows (`spatial-depth-1..4`), a gold-edged glow shadow for featured elements (`spatial-depth-glow`), floating ambient orbs (`spatial-orb-gold`/`-navy`/`-ember`/`-teal` with `spatial-float`/`-slow`/`-delayed`), perspective scenes (`spatial-scene` + `spatial-3d` + `spatial-tilt`), cursor-follow specular highlights (`spatial-light`), sheen sweeps on hover (`spatial-sheen`), rise-in entrance animations (`spatial-rise`/`-pop`), and combined glass+depth panels (`spatial-glass`/`-dark`, `spatial-bento`, `spatial-nav`). The `glass-hover` utility lifts any glass cell by 3px on hover with an easing shadow bloom. | `spatial-depth-1..4`/`-glow`, `spatial-float`/`-slow`/`-delayed`, `spatial-scene`, `spatial-3d`, `spatial-tilt`, `spatial-parallax`, `spatial-light`, `spatial-orb`/`-gold`/`-navy`/`-ember`/`-teal`, `spatial-glass`/`-dark`, `spatial-bento`, `spatial-sheen`, `spatial-rise`/`-pop`, `spatial-nav`, `spatial-divider`. |

All three pillars ship with `@media (prefers-reduced-motion: reduce)` overrides (float/tilt/sheen/rise animations disabled) and `@supports not (backdrop-filter)` solid-bg fallbacks so the surface degrades gracefully on legacy browsers. Supporting helpers: `gradient-navy` (the 3-stop navy gradient used as the default dark-section background) and `divider-gold` (the 1px gold-fade divider).

The three pillars are most visible on the landing page: the **Showcase Carousel** (`#showcase`) wraps device-mockup slides in a navy gradient backdrop with gold orb ambiance; the **Platform Bento** section is a literal bento grid of `spatial-bento` cells; the **Pricing** section renders plans as `bento-cell` + `spatial-bento` cards with the popular plan upgraded to `spatial-depth-glow` + a `liquid-glass-gold`-style gold gradient treatment.

---

## 2. Product Goals & Success Metrics

### 2.1 Business Goals

| # | Goal | Description |
|---|------|-------------|
| G1 | Democratise legal access | Make ongoing legal support available to the SA middle market at a sub-R150/month price point. |
| G2 | POPIA-compliant digital-first | Every client journey — intake, consultation, document exchange, billing — is logged with consent and audit trail from the first interaction. |
| G3 | Reduce firm operational overhead | Give small SA firms a single case-management surface instead of the WhatsApp + Excel + email patchwork. |
| G4 | AI-augmented practice | Use AI for merit triage at intake, legal-memo drafting, document summarisation, and chat-based legal guidance — under attorney review, not replacing it. |
| G5 | Self-serve onboarding | A prospective client should be able to go from landing page → subscribed client with no human hand-off, while a firm should be able to onboard a new staff member in under 5 minutes. |

### 2.2 Success Metrics / KPIs

| Category | KPI | Target | Source |
|----------|-----|--------|--------|
| **Acquisition** | Lead→Client conversion % | ≥ 8% (industry baseline 2–4%) | `IntakeSubmission` → `Client` join |
| **Acquisition** | Free AI intake → signup % | ≥ 25% | `AiIntakeSession.converted_at IS NOT NULL` |
| **Activation** | New client → subscribed within 7 days | ≥ 60% | `UserSubscription` created_at − `User.created_at` |
| **Engagement** | Monthly active clients (MAC) | Growth ≥ 15% MoM | `User.last_active_at` |
| **Engagement** | Avg. response time (attorney → client message) | ≤ 24 hours | `Message` timestamps |
| **Engagement** | Documents uploaded per active case / month | ≥ 2 | `Document` join to `Case` |
| **Retention** | Monthly subscription churn | ≤ 5% | `UserSubscription.status = 'cancelled'` |
| **Retention** | Net Promoter Score (NPS) | ≥ 40 | PostHog survey [PLANNED] |
| **AI** | AI intake → attorney-accepted case % | ≥ 30% | `IntakeSubmission.status = 'retained'` |
| **AI** | AI chat usage per active client / month | ≥ 3 sessions | `AiChatSession` count |
| **Operational** | Page load (LCP) | < 2s p95 | Vercel Analytics |
| **Operational** | API p95 response time | < 500ms | Sentry performance |
| **Operational** | Uptime | 99.5% | Vercel status |
| **Compliance** | POPIA consent capture rate at signup | 100% (enforced) | `User.popi_consent = true` AND `ConsentLog` row |
| **Compliance** | Audit-log coverage of sensitive actions | 100% | `AuditLog` rows per `LOGIN`, `PAYMENT`, `DOC_*`, etc. |

### 2.3 Constraints

| Constraint | Impact |
|------------|--------|
| **POPIA (Protection of Personal Information Act, 2013)** | All PII (id_number, phone, address, emergency_contact, next_of_kin) must be processed under recorded consent; data subjects can request erasure; breaches must be reported to the Information Regulator. The `ConsentLog` and `AuditLog` models are the system of record. |
| **SA regulatory** | Legal Practice Council (LPC) registration numbers tracked on `User.practice_number`; FIC Act compliance for conveyancing matters; CCMA representation workflows for labour cases. |
| **Multi-language: 11 official SA languages** | English is the primary UI language. Translation infrastructure exists (`/api/translate` LibreTranslate + `/api/ai/translate` LLM) covering all 11 official languages (English, Afrikaans, isiZulu, isiXhosa, Sesotho, Setswana, Xitsonga, Sepedi, Tshivenda, siSwati, isiNdebele). UI localisation is [PLANNED] — currently English-only. |
| **Payment: ZAR-primary** | PayFast is the primary SA payment gateway (ZAR, EFT, SnapScan, Mobicred). Stripe is an optional international fallback (card-only). |
| **Single-page-app constraint** | The product is deployed as a single Next.js page at `/` with all authenticated views switched via client-side state. There is no `/dashboard/*` route tree. This is a deliberate UX constraint, not a limitation. |
| **Self-hosted-data optionality** | The app must boot and run end-to-end on a fresh deployment with only `DATABASE_URL` and `JWT_SECRET` set; every other integration is optional and degrades gracefully. |

---

## 3. Target Users & Personas

The product defines **17 roles** in `src/lib/auth.ts` (`ROLES` map, lines 14–33). Each role has a tier (5–100), a display label, and a department. The 17 roles collectively cover all user types: 2 client-side roles (`client`, `guest`) and 15 staff-side roles spanning management, litigation, consulting, HR, finance, administration, and IT.

> **Naming convention:** The internal enum value `attorney` is displayed in all user-facing UI as **"Legal Advisor"** (per `src/lib/auth.ts:21` comment), matching SA Legal Practice Council registration terminology. Similarly, `candidate_attorney` is displayed as **"Candidate Legal Advisor"**. This document uses internal enum values in tables and display labels in narrative.

### 3.1 Persona Table

| # | Role (enum) | Display Label | Tier | Department | Who They Are | Primary JTBD |
|---|-------------|---------------|------|------------|--------------|--------------|
| P1 | `managing_director` | Managing Director | 100 | management | Runs the firm. Sets strategy, signs off on major matters, oversees all staff. | See firm-wide health, revenue, caseload, and audit trail in one view. |
| P2 | `senior_partner` | Senior Partner | 95 | management | Equity partner; owns a portfolio of high-value matters and supervises associates. | Oversee assigned cases + supervisory audits of junior staff work. |
| P3 | `systems_admin` | Systems Admin | 90 | it | Owns the platform itself — configures integrations, runs backups, manages staff accounts. | Keep the platform healthy, recover from failures, manage user access. |
| P4 | `admin` | Admin | 85 | management | Office manager or operations lead; handles day-to-day admin across cases, leads, staff. | Triage incoming leads, assign cases, manage staff, run reports. |
| P5 | `supervising_officer` | Supervising Officer | 80 | management | Senior practitioner who reviews and signs off on junior work product. | Review case work, privileged notes, audit logs for assigned teams. |
| P6 | `legal_officer` | Legal Officer | 75 | litigation | In-house legal counsel (often corporate or government). | Manage a portfolio of matters end-to-end with privileged-note and approval authority. |
| P7 | `attorney` | Legal Advisor | 72 | litigation | Practising attorney (LPC-registered) handling client matters. The primary staff persona. | Manage assigned cases from intake to closure; log time; draft documents; communicate with clients. |
| P8 | `associate` | Associate | 70 | litigation | Junior attorney building caseload under supervision. | Own a small caseload, create cases, log documents and tasks. |
| P9 | `senior_consultant` | Senior Consultant | 65 | consulting | Subject-matter expert (tax, immigration, IP) brought in on specialised matters. | Consult on niche matters without full case-management responsibility. |
| P10 | `hr_manager` | HR Manager | 60 | hr | Manages internal staff (not clients). | Manage staff records, tenure, employment type, audit compliance. |
| P11 | `finance_manager` | Finance Manager | 60 | finance | Owns billing, invoices, subscriptions. | View billing, manage subscriptions, see revenue analytics. |
| P12 | `consultant` | Consultant | 55 | consulting | External or part-time consultant on specific matters. | View assigned cases and documents (read-mostly). |
| P13 | `paralegal` | Paralegal | 50 | litigation | Paralegal supporting attorneys with document prep, research, and tasks. | Manage own cases, upload/edit documents, create and complete tasks. |
| P14 | `candidate_attorney` | Candidate Legal Advisor | 45 | litigation | Candidate attorney doing articles; learning under supervision. | Create cases, upload documents, create tasks (no edit/delete on tasks yet). |
| P15 | `office_administrator` | Office Administrator | 40 | administration | Reception / front-desk lead. | View staff, view leads, view tasks. |
| P16 | `receptionist` | Receptionist | 30 | administration | First point of contact for walk-ins and calls. | Create leads, view leads. |
| P17 | `client` | Client | 10 | — | Paying subscriber — individual or SMB with active legal plan. | Submit matters, communicate with attorney, upload documents, pay subscription. |
| —  | `guest` | Guest | 5 | — | Anonymous visitor on the landing page. | Submit a free AI intake, chat with AI, contact the firm. (Not a login-able role.) |

### 3.2 Detailed Persona Write-ups

#### P1 — Managing Director (MD)
- **Internal enum:** `managing_director` (tier 100)
- **Who:** The firm owner. Typically the founding attorney or managing partner. Holds all permissions.
- **Primary JTBD:** "Run the firm as a business — see revenue, caseload, staff productivity, and audit trail in one screen so I can make decisions and report to partners."
- **Key features used:** Workbench (firm-health panel), Analytics view, Staff Portal, Org Structure, Audit Log viewer [PARTIAL — endpoint exists at `/api/audit-logs` but no UI yet], Communications Settings.
- **Permission scope:** Full — `Object.values(PERMISSIONS)` (all 35 permissions). The only role with `MANAGE_SYSTEM`, `RUN_BACKUPS`, and `DELETE_CASE`/`DELETE_DOCUMENT`.

#### P2 — Senior Partner
- **Internal enum:** `senior_partner` (tier 95)
- **Who:** Equity partner supervising a practice group.
- **Primary JTBD:** "Supervise my practice group's caseload, review privileged work product, and sign off on major documents before they go to clients or court."
- **Key features used:** Cases, Documents (approve/sign), Leads, Tasks, Staff Portal, Org Structure, Audit Logs, Analytics, Billing.
- **Permission scope:** All case/document/lead/task/privileged-note permissions + `VIEW_USERS`, `MANAGE_USERS`, `VIEW_AUDIT_LOGS`, `VIEW_ANALYTICS`, `VIEW_BILLING`. Cannot manage system or run backups (no `MANAGE_SYSTEM`, no `RUN_BACKUPS`).

#### P3 — Systems Admin
- **Internal enum:** `systems_admin` (tier 90)
- **Who:** Internal IT — owns the platform, integrations, and backups.
- **Primary JTBD:** "Keep the platform running, recover from failures, configure integrations, and manage user access securely."
- **Key features used:** Analytics, Audit Logs, Backups [PARTIAL — `/api/backup` exists, no UI], Staff management, System Settings [PARTIAL — `SystemSetting` model + `/api/management` exists, no UI], Communications Settings.
- **Permission scope:** System + users + audit + analytics + backups + `VIEW_ALL_CASES` + `DELETE_CASE` + `DELETE_DOCUMENT`. Notably **does not** have `EDIT_CASE` or `ASSIGN_CASE` (those are legal roles, not IT).

#### P4 — Admin (Operations)
- **Internal enum:** `admin` (tier 85)
- **Who:** Office manager / operations lead.
- **Primary JTBD:** "Triage incoming leads, assign cases to attorneys, manage staff records, and run operational reports."
- **Key features used:** Cases, Leads (convert to client), Tasks, Staff Portal, Org Structure, Analytics, Communications, Pricing/Billing.
- **Permission scope:** All case/document/lead/task permissions + user management + privileged notes + audit + analytics + billing + `MANAGE_SUBSCRIPTIONS`. Cannot manage system, run backups, or delete cases/documents.

#### P5 — Supervising Officer
- **Internal enum:** `supervising_officer` (tier 80)
- **Who:** Senior practitioner reviewing junior work.
- **Primary JTBD:** "Review and approve case work, privileged notes, and documents produced by my team before they're filed or sent."
- **Key features used:** Cases, Documents (approve/sign), Leads (convert), Tasks, Privileged Notes, Audit Logs.
- **Permission scope:** All case permissions + document approve/sign + lead convert + privileged notes + audit logs. Notably **no** `DELETE_CASE`, `DELETE_DOCUMENT`, `MANAGE_USERS`, or `VIEW_BILLING`.

#### P6 — Legal Officer
- **Internal enum:** `legal_officer` (tier 75)
- **Who:** In-house counsel (corporate or government).
- **Primary JTBD:** "Manage my portfolio of matters end-to-end with privileged-note and document-approval authority."
- **Key features used:** Cases, Documents (approve), Leads, Tasks, Privileged Notes.
- **Permission scope:** Cases (view all/own, create, edit) + documents (approve, no sign) + leads (no convert) + privileged notes. No audit logs, no analytics, no billing.

#### P7 — Attorney / Legal Advisor (PRIMARY staff persona)
- **Internal enum:** `attorney` (tier 72) — displayed as "Legal Advisor"
- **Who:** Practising attorney (LPC-registered) handling client matters. The most common staff role.
- **Primary JTBD:** "Manage my assigned caseload from intake to closure — log time, draft documents, communicate with clients, and convert qualified leads."
- **Key features used:** Workbench (assigned cases + tasks), Cases, Consultations, Leads (convert), Documents (upload/edit/approve/sign), Tasks, Staff Portal, Org Structure, Analytics, Pricing, Communications, AskInfinityBubble (AI chat).
- **Permission scope:** Cases (view all/own, create, edit, assign, close) + documents (full) + leads (full incl. convert) + tasks (no delete) + privileged notes + view users + analytics + billing. **No** user management, no audit logs, no system management.
- **Key gap:** No time-tracking UI (`TimeEntry` model exists, no `/api/time-entries` route, no UI) — see §10.

#### P8 — Associate
- **Internal enum:** `associate` (tier 70)
- **Who:** Junior attorney building a caseload under supervision.
- **Primary JTBD:** "Own a small caseload, contribute to supervising attorneys' cases, and build my practice."
- **Key features used:** Cases (own), Documents, Leads (create), Tasks, Staff Portal, Communications.
- **Permission scope:** Cases (own, create, edit) + documents (upload/edit) + leads (create, no convert) + tasks + view users.

#### P9 — Senior Consultant
- **Internal enum:** `senior_consultant` (tier 65)
- **Who:** Subject-matter expert (tax, immigration, IP) brought in on specialised matters.
- **Primary JTBD:** "Provide specialised advice on matters that need my expertise without taking on full case-management responsibility."
- **Key features used:** Cases (own), Documents, Leads (create), Tasks, Communications.
- **Permission scope:** Same as Associate (tier 70) but with slightly lower tier for org-chart placement.

#### P10 — HR Manager
- **Internal enum:** `hr_manager` (tier 60)
- **Who:** Internal HR — manages staff records, not clients.
- **Primary JTBD:** "Maintain accurate staff records — tenure, employment type, emergency contacts — and ensure HR audit compliance."
- **Key features used:** Staff Portal [PARTIAL — `/api/hr` exists, no UI integration], Audit Logs.
- **Permission scope:** `VIEW_USERS`, `MANAGE_USERS`, `CREATE_USER`, `EDIT_USER`, `VIEW_AUDIT_LOGS`. **No** case or document access.

#### P11 — Finance Manager
- **Internal enum:** `finance_manager` (tier 60)
- **Who:** Owns billing, invoices, subscriptions.
- **Primary JTBD:** "Track revenue, manage subscriptions, view and reconcile invoices and payments."
- **Key features used:** Analytics, Billing/Subscription views [PARTIAL — `/api/invoices` and `/api/payments` routes missing; model exists], Audit Logs.
- **Permission scope:** `VIEW_BILLING`, `MANAGE_SUBSCRIPTIONS`, `VIEW_AUDIT_LOGS`, `VIEW_ANALYTICS`. **No** case access.

#### P12 — Consultant
- **Internal enum:** `consultant` (tier 55)
- **Who:** External or part-time consultant.
- **Primary JTBD:** "View assigned cases and documents to provide input — read-mostly access."
- **Key features used:** Cases (own), Documents (view), Leads (view), Tasks (view), Communications.
- **Permission scope:** View-only across cases, documents, leads, tasks. No create/edit/delete.

#### P13 — Paralegal
- **Internal enum:** `paralegal` (tier 50)
- **Who:** Paralegal supporting attorneys.
- **Primary JTBD:** "Manage my own assigned cases, prepare documents, complete tasks assigned by supervising attorneys."
- **Key features used:** Workbench, Cases (own), Documents (upload/edit), Tasks (create/edit), Communications, Paralegal portal [PARTIAL — `/api/paralegal` exists, no UI].
- **Permission scope:** Cases (own, create) + documents (upload/edit) + tasks (create/edit). **No** leads, no privileged notes, no audit, no analytics.

#### P14 — Candidate Attorney / Candidate Legal Advisor
- **Internal enum:** `candidate_attorney` (tier 45) — displayed as "Candidate Legal Advisor"
- **Who:** Candidate attorney doing articles under supervision.
- **Primary JTBD:** "Build my practice under supervision — create cases, upload documents, complete tasks assigned to me."
- **Key features used:** Cases (own, create), Documents (upload/edit), Tasks (create only, no edit), Communications.
- **Permission scope:** Cases (own, create) + documents (upload/edit) + tasks (create only). **No** task edit, no leads, no privileged notes.

#### P15 — Office Administrator
- **Internal enum:** `office_administrator` (tier 40)
- **Who:** Reception / front-desk lead.
- **Primary JTBD:** "Support the firm's daily operations — see staff schedules, incoming leads, task overviews."
- **Key features used:** Staff Portal, Leads (view), Tasks (view), Communications.
- **Permission scope:** View-only on users, leads, tasks. **No** case or document access.

#### P16 — Receptionist
- **Internal enum:** `receptionist` (tier 30)
- **Who:** First point of contact for walk-ins and calls.
- **Primary JTBD:** "Capture incoming leads quickly and route them to the right attorney."
- **Key features used:** Leads (create, view), Communications.
- **Permission scope:** `VIEW_LEADS`, `CREATE_LEAD`. **No** case, document, task, or user access. Most restricted staff role.

#### P17 — Client (PRIMARY client persona)
- **Internal enum:** `client` (tier 10)
- **Who:** Paying subscriber — individual or SMB with an active legal plan (Civil, Labour, or Extensive).
- **Primary JTBD:** "Get instant legal guidance when I have a problem, see my open cases, communicate with my attorney, upload documents, and manage my subscription — all in one secure place."
- **Key features used:** Workbench (my stats), My Cases, Consultations, My Documents, My Tasks, My Plan (subscription), Messages (with attorney), AskInfinityBubble (AI chat), Pricing (browse plans).
- **Permission scope:** `VIEW_OWN_CASES`, `VIEW_DOCUMENTS`, `VIEW_TASKS`. **No** create/edit/delete anywhere (clients cannot create cases themselves — an attorney must open a case on their behalf). This is deliberate: every matter must be triaged by staff.

#### Guest (not a login-able role)
- **Internal enum:** `guest` (tier 5)
- **Who:** Anonymous visitor on the landing page.
- **Primary JTBD:** "Get a free AI analysis of my legal situation, ask the AI a question, and decide whether to sign up."
- **Key features used:** Landing page (`/`), IntakeForm (`#intake`), AIChatWidget (`#ask-ai`), Pricing section (`#pricing`), Articles section (`#articles`), Contact form.
- **Permission scope:** None. Cannot access any authenticated API route.

---

## 4. Feature Inventory (Current Implementation)

Features are grouped by the 10 logical sections of `prisma/schema.prisma`. Status legend:
- **Live** — fully built and reachable from the UI
- **Partial** — backend built but UI missing, OR UI built but backend incomplete
- **Planned** — model/route stubbed or marketing-promised but not built

### 4.1 Auth & Users (Section 1)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Local JWT auth | HMAC-SHA256 JWT, 7-day expiry, httpOnly cookie + Bearer header fallback. Implemented in `src/lib/local-auth.ts` (custom impl, no `jsonwebtoken` dep). | Live | All |
| Password hashing | bcryptjs, 12 salt rounds. | Live | All |
| Password strength validation | 8+ chars, uppercase, lowercase, digit, special char (`src/lib/auth.ts:257`). | Live | All |
| Password 90-day expiry policy | `User.password_expires_at` field; login route returns `requiresPasswordChange` flag. | Partial — policy enforced at login but no UI to change expired password |
| Email verification | Auto-set to `true` on local signup (`local-auth.ts:249`). Verification endpoints exist (`/api/auth/verify`, `/api/auth/auto-confirm`) but are not in the critical path. | Partial — auto-verified, no real email round-trip |
| POPIA consent capture | Mandatory checkbox on signup (`LoginScreen.tsx`); `ConsentLog` row written on signup. | Live | Client |
| Sign-in / Sign-up screen | Two-panel UI with rotating hero carousel, POPIA consent capture, and inline password-rules validator. Built on the project's liquid-glass + spatial design language (navy gradient backdrop, gold accents, glass-hover lift). | Live | All |
| Showcase carousel (landing) | Public homepage section at `#showcase` — a liquid-glass product showcase cycling 5 device-mockup slides (attorney dashboard + 4 mobile-app screens). Auto-rotates every 4.5s with pause-on-hover/focus, prev/next buttons, gold dot indicators, and loop enabled. DB-driven via `GET /api/showcase-slides` with a static fallback. See §4.12. | Live | Guest |
| Forgot password flow | `/api/auth/forgot-password` + `/api/auth/reset-password` endpoints exist. | **Partial** — endpoints built but **no UI link** from LoginScreen (P0 gap from audit) |
| Sign-out | Clears JWT cookie + localStorage token + POST `/api/auth/signout`. | Live | All |
| Clerk (conditional auth) | Env-driven; lazy-loads `@clerk/nextjs` only when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is set. | Live (disabled by default) |
| Department / org hierarchy | `Department` model + `User.manager_id` self-ref + `User.department_id` FK. | Live (data model) / Partial (Org Structure view is role-tier grouping, not real reporting lines) |
| Staff self-service | Staff can update own profile, avatar, password. | **Planned** — no profile-edit UI |

### 4.2 Clients & CRM (Section 2)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Client profile | 1:1 with `User` (client role). Stores id_number, address, employer, occupation, annual_income, date_of_birth, referred_by, membership_number, contract_number, plan_id. | Live (model) / Partial (no profile-completion UI) |
| Consent log | `ConsentLog` records every consent grant (terms_of_service, privacy_policy, popi_act, marketing, data_processing) with IP + user agent + version. | Live |
| Lead → Client conversion | `/api/leads/[id]/convert` endpoint creates `Client` + `Case` from an `IntakeSubmission`. | **Partial** — endpoint built, **no UI button** (P1 gap) |
| CRM activity feed | `/api/crm/activity` returns recent firm activity (cases, leads, payments). | **Partial** — endpoint exists, no UI |
| CRM user management | `/api/crm/users` returns staff list for CRM. | **Partial** — endpoint exists, no UI |
| CRM subscriptions management | `/api/crm/subscriptions` returns all subscriptions for admin. | **Partial** — endpoint exists, no UI |
| CRM settings | `/api/crm/settings` get/sets firm-wide config. | **Partial** — endpoint exists, no UI |

### 4.3 Cases & Legal Work (Section 4)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Case CRUD | `/api/cases` (GET, POST) + `/api/cases/[id]` (GET, PUT). Includes ownership check (`assertCaseAccess`). | Live | Attorney, Admin |
| Case parties | `CaseParty` model (opposing_party, opposing_counsel, co_defendant, witness, expert, plaintiff, respondent, other). | **Planned** — model exists, no CRUD endpoints |
| Case timeline | `CaseTimeline` auto-populated on status changes. | Partial — read via case detail; no UI to view |
| Privileged notes | `PrivilegedNote` model — attorney-only notes on a case. | **Planned** — model exists, no CRUD endpoints |
| Consultations | `/api/consultations` + `/api/consultations/[id]`. Linked to case + attorney + client. Meeting types: in_person, video_call, phone_call. | Live | Attorney, Client |
| Tasks | `/api/tasks` + `/api/tasks/[id]`. Priority (low/medium/high/urgent), due date, assigned_to, case link. | Live (CRUD) / Partial — UI checkbox to mark complete is decorative (P2 gap) |
| Time entries | `TimeEntry` model — billable time tracking (date, hours, rate, description, billable flag). | **Planned** — model exists, no endpoints, no UI |
| Documents | `/api/documents` (GET, POST) + `/api/documents/[id]` (GET, PUT, DELETE). Type, status, version, parent_document (hierarchy), AI-extracted text + summary, is_confidential, download_count, expires_at. | Live (CRUD) / Partial — download endpoint missing; IDOR checks recently added |
| Document share | `DocumentShare` model — time-limited access grants with optional passcode. | **Planned** — model exists, no endpoints |
| Document AI extraction | `Document.ai_extracted_text`, `ai_summary`, `ai_categories` fields ready for AI pipeline. | **Planned** — fields exist, not wired to AI pipeline |

### 4.4 Pricing & Billing (Section 3)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Pricing plans | Three plans seeded via `prisma/seed.ts`: Civil (R99/mo, R999/yr), Labour (R99/mo, R999/yr, popular), Extensive (R139/mo, R1399/yr). Each has max_cases + max_documents limits. | Live |
| Plan list / browse | `/api/pricing` (public, no auth). Landing-page `PricingSection` (redesigned: liquid-glass pricing cards on a bento grid, monthly/annual billing toggle with −15% annual discount, popular plan rendered with `liquid-glass-gold`-style gold gradient + `spatial-depth-glow`, `glass-hover` lift, `spatial-rise` staggered entrance, `bento-orb-gold` ambient glow) + in-app `PricingView`. | Live | All |
| Subscription lifecycle | `/api/subscriptions` (GET, POST, PATCH, DELETE). Status: active, past_due, cancelled, expired, trial. Billing cycle: monthly, annual. Trial support via `trial_ends_at`. | Live |
| PayFast checkout | `/api/payfast/checkout` builds form HTML + signature; client-side redirect to PayFast. | Live | Client |
| PayFast ITN webhook | `/api/payfast/notify` receives Instant Transaction Notification, verifies signature, activates subscription. | Live (with P1 gap: PII logged to stdout) |
| PayFast success/cancel routes | `/api/payfast/success` and `/api/payfast/cancel` return inline HTML "Return to Dashboard". | Partial — `PaymentSuccess.tsx`/`PaymentCancel.tsx` React components exist but are not wired (P0 gap) |
| Stripe checkout | `/api/stripe/checkout` creates Checkout Session; `/api/stripe/webhook` handles `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_succeeded`. | Live (conditional on `STRIPE_SECRET_KEY`) |
| Stripe billing portal | `createBillingPortalSession()` in `src/lib/stripe.ts`. | Partial — lib exists, no `/api/stripe/portal` route |
| Payment records | `PaymentRecord` model — provider-agnostic (PayFast + Stripe fields coexist), status, amount, currency, fee, net. | Live (model) / **Planned** — no `/api/payments` route |
| Invoices | `Invoice` model — number, line items (JSON), totals, tax, due date, status (draft/sent/paid/overdue/cancelled). | Live (model) / **Planned** — no `/api/invoices` route |
| Refunds | `Refund` model — full + partial refunds, provider-specific IDs. | Live (model) / **Planned** — no `/api/refunds` route |
| Webhook idempotency | `WebhookEvent` model with `@@unique([provider, event_id])`. | **Partial** — model exists, **not wired** in `/api/stripe/webhook` or `/api/payfast/notify` (P1 gap) |

### 4.5 Leads & Intake (Section 5)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Public contact form | `/api/contact` — stores in `CommunicationLog` (stale: should use `ContactMessage` model). | Partial — works but stores in wrong table (P2 gap) |
| AI intake (anonymous) | Landing page IntakeForm → POST `/api/ai/intake` → AI analysis returned inline. Stores in `IntakeSubmission` + `AiIntakeSession` + `AiAnalysis`. | Live | Guest |
| Intake pipeline | `IntakeSubmission.status` covers draft → submitted → under_review → approved/rejected + new → contacted → qualified → consultation_scheduled → retained → lost → nurturing. | Live (status model) / Partial (no UI to advance status beyond listing) |
| Lead scoring | `IntakeSubmission.lead_score` (0–100) — populated by AI analysis. | Live (field) / Partial (UI shows score but no triage workflow) |
| Lead assignment | `IntakeSubmission.assigned_to` FK → User. | Partial — field exists, no assign UI |
| Lead → Client conversion | `/api/leads/[id]/convert` — creates `Client` + `Case` from intake. | **Partial** — endpoint built, **no UI button** (P1 gap) |
| Lead list view | `/api/leads` (GET, POST) + `/api/leads/[id]` (GET, PATCH, DELETE). | Live (CRUD) / Partial — UI shows list but "New Lead" button is dead (P1 gap) |

### 4.6 Messaging & Notifications (Section 6)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Direct messages | `/api/messages` (GET, POST, PUT, PATCH). Sender/recipient, subject, body, read_at, deleted_at (soft delete). | Live (CRUD) / Partial — no DELETE endpoint; no sanitization (P1 gap from audit) |
| Notifications | `/api/notifications` (GET, PATCH, PUT). Type, priority, read_at, expires_at, action_url, metadata. | Live (CRUD) / Partial — no DELETE endpoint for stale notifications |
| Notification dropdown | Topbar bell-icon dropdown with "Mark all read" and per-item click-to-action. | Partial — dropdown does not close on click-outside (P2 gap) |

### 4.7 AI Features (Section 7)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| AI intake analysis | `/api/ai/intake` — takes case description + type, returns merit assessment + risk flags + recommendations + confidence score. Uses z-ai-web-dev-sdk primary, falls back to Google AI / Groq / OpenRouter / Cohere / Cloudflare. | Live | Guest, Client |
| AI chat (anonymous) | Landing page `AIChatWidget` (`#ask-ai`) → POST `/api/ai/chat`. Persistent session via `AiChatSession` + `AiChatMessage`. | Live | Guest |
| AI chat (authenticated) | Workbench floating `AskInfinityBubble` → POST `/api/ai/chat` with auth context. Provider label badge. | Live | All staff + client |
| AI legal memo | `/api/ai/memo` — generates legal memos (facts, issues, jurisdiction, content). Stored in `LegalMemo` model. | **Partial** — endpoint + model built, **no UI** (P1 gap; LandingPage promises this) |
| AI document summarisation | `/api/ai/summarize` — summarises long documents. | **Partial** — endpoint built, **no UI** (P1 gap; LandingPage promises this) |
| AI vision (VLM) | `/api/ai/vlm` — image understanding via z-ai-web-dev-sdk VLM. | **Partial** — endpoint built, **no UI** |
| AI speech-to-text (ASR) | `/api/ai/asr` — transcribe audio via z-ai-web-dev-sdk ASR. | **Partial** — endpoint built, **no UI** |
| AI text-to-speech (TTS) | `/api/ai/tts` — synthesize speech via z-ai-web-dev-sdk TTS. | **Partial** — endpoint built, **no UI** |
| AI image generation | `/api/ai/image-gen` — generate images via z-ai-web-dev-sdk. | **Partial** — endpoint built, **no UI** |
| AI web search | `/api/ai/web-search` — real-time web search via z-ai-web-dev-sdk. | **Partial** — endpoint built, **no UI** |
| AI providers list | `/api/ai/providers` — returns available LLM providers + their status. | **Partial** — endpoint built, **no UI to switch provider** |
| AI translation | `/api/ai/translate` (LLM-based, all 11 SA languages) + `/api/translate` (LibreTranslate fallback). | **Partial** — endpoints built, **no UI** |

### 4.8 Communications (Section 8)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Email (Resend + SMTP) | `src/lib/email-service.ts` — Resend API primary, SMTP (Nodemailer) fallback, simulation mode when neither configured. | Live |
| SMS (Twilio + Africa's Talking planned) | `src/lib/sms-service.ts` — Twilio primary, simulation mode when not configured. SA phone-number formatting built-in. | Live (Twilio); Africa's Talking [PLANNED] |
| Communications log | `/api/communications/logs` — list `CommunicationLog` records (email + SMS, inbound + outbound) with filters. | Live |
| Send email/SMS | `/api/communications/send` — sends via template + variables. | Live (with P1 gap: auth too permissive — any staff role can send to anyone) |
| Email templates | `EmailTemplate` model + 5 default templates seeded (welcome, verification, consultation reminder, case update, payment confirmation). | Live |
| Communications dashboard | `CommunicationsView.tsx` — Overview / Logs / Settings tabs. | Partial — Settings tab exposes infrastructure config to all users including clients (P0 gap) |
| Welcome email + SMS | `/api/communications/welcome` — dispatched automatically on signup. | Live |

### 4.9 Audit & Operations (Section 9)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Audit log | `AuditLog` model — action, resource_type, resource_id, details (JSON), severity, session_id, IP, user agent. Written via `createAuditLog()` on sensitive actions (login, payment, document ops). | Live |
| Webhook events | `WebhookEvent` model — provider, event_id, event_type, payload, status. Designed for idempotency. | Partial — model exists, **not wired** into webhook routes (P1 gap) |
| Backup records | `BackupRecord` model — filename, type (manual/scheduled/pre_migration), status, size, checksum. | Partial — model exists; `/api/backup` stores in AuditLog instead (P2 gap) |
| System settings | `SystemSetting` model — key/value firm-wide config (string/number/boolean/json). | Partial — model exists; `/api/management` exposes some, no admin UI |
| Integrations status | `/api/integrations` — returns config status of all integrations (PayFast, Stripe, Resend, etc.). | **Partial** — endpoint exists, no admin UI |

### 4.10 Knowledge Base (Section 10)

| Feature | Description | Status | Primary Persona |
|---------|-------------|--------|-----------------|
| Legal articles | `LegalArticle` model — slug, title, subtitle, content (markdown), summary, category, tags, cover_image, author, reading_time, view_count, is_published, is_featured, sort_order. | Live |
| Article list + reader | `/api/articles` (GET) + `/api/articles/[slug]` (GET). Landing page ArticlesSection with ReactMarkdown reader modal. | Live | Guest |
| Article admin | `/api/admin/seed-articles` — seeds sample articles. | Partial — seed-only, no article-authoring UI |

### 4.11 The 6 Portals

The `HomePageClient.tsx` (3,562 lines) hosts 12 views switched via `currentView` state. The role-based nav (`getNavItems()`, lines 397–444) groups these into 6 logical "portals" by persona:

| Portal | Persona | Views included | Status |
|--------|---------|----------------|--------|
| **Workbench** | All staff + client | Workbench (dashboard) | Live |
| **Staff Portal** | Attorney, Admin, MD, Systems Admin, Paralegal, Legal Officer, Supervising Officer, Senior Partner | Cases, Consultations, Leads, Documents, Tasks | Live |
| **Paralegal Portal** | Paralegal, Candidate Attorney | Cases (own), Documents (upload/edit), Tasks (create) | Partial — `/api/paralegal` endpoint exists, no dedicated UI |
| **Sales Portal** | Admin, Attorney, MD | Leads (with convert), Pricing, Subscription | Partial — `/api/sales` endpoint exists, no dedicated UI |
| **HR Portal** | HR Manager | Staff records, employment data, audit logs | Partial — `/api/hr` endpoint exists, no dedicated UI |
| **Management Portal** | MD, Admin, Systems Admin, Senior Partner | Analytics, Org Structure, Staff Portal, Communications Settings, Audit Logs | Partial — `/api/management` endpoint exists; Analytics view has dead "Generate Report" + "Export" buttons (P1 gap); no audit-log viewer UI |

### 4.12 Landing Page Marketing Surface

The public homepage (`LandingPage.tsx`, rendered when `isAuthenticated=false`) is the primary acquisition surface. It is composed of stacked sections that all apply the three-pillar design language (§1.5):

| Section | Anchor | Description | Status | Primary Persona |
|---------|--------|-------------|--------|-----------------|
| Hero | `#hero` | Navy-gradient hero with headline, sub-headline, dual CTAs ("Free AI Intake" + "Sign In"), and ambient spatial orbs. | Live | Guest |
| Platform bento | `#platform` | `bento-grid` of `spatial-bento` cells showcasing platform capabilities (AI intake, cases, documents, comms, etc.) with `bento-icon` tiles, `bento-chip-gold` labels, and `bento-orb-gold` glows. | Live | Guest |
| **Showcase carousel** | `#showcase` | Liquid-glass product showcase cycling 5 device-mockup slides — the attorney dashboard (landscape, 16:10) plus 4 mobile-app screens (portrait, 9:16). Built on shadcn `Carousel` (embla-carousel-react). Auto-rotates every 4.5s with pause-on-hover/focus, prev/next buttons (gold), gold progress-bar dot indicators, and `loop: true`. Slide content (title, subtitle, image, CTA) is DB-driven via `GET /api/showcase-slides` (`ShowcaseSlide` model) with a static fallback to the orphaned `/images/campaign/*` assets. | Live | Guest |
| AI intake | `#intake` | Public AI intake form — name, email, phone, case type (11 categories), case description, urgency. POSTs to `/api/ai/intake` and returns a merit assessment inline. | Live | Guest |
| AI chat | `#ask-ai` | Floating AI chat widget for anonymous questions. POSTs to `/api/ai/chat`. | Live | Guest |
| **Pricing (redesigned)** | `#pricing` | Three pricing plans in a `bento-grid` of `bento-cell` + `spatial-bento` cards. Monthly/annual billing toggle (annual = −15%) in a `spatial-glass` pill. Popular plan (`Labour`) is upgraded to `bento-lg` + `bento-tall` with a `liquid-glass-gold`-style gold gradient treatment, `spatial-depth-glow` shadow, `spatial-sheen` hover sweep, and a "MOST POPULAR" gold pill badge. Cards lift on `glass-hover` and rise in with a staggered `spatial-rise` entrance. Live data from `/api/pricing`. | Live | Guest, Client |
| Articles | `#articles` | `bento-grid` of published `LegalArticle` rows with category chip, reading time, and a ReactMarkdown reader modal. | Live | Guest |

---

## 5. User Stories (by Persona)

Format: **As a \<persona\>, I want \<action\> so that \<benefit\>.**

### 5.1 As a Prospective Client (Guest)

1. As a guest, I want to fill out a free AI intake form describing my legal matter so that I can find out whether I have a case before paying for a consultation.
2. As a guest, I want to chat with an AI legal assistant on the landing page so that I can ask a quick question anonymously.
3. As a guest, I want to compare the three pricing plans side-by-side so that I can choose the one that fits my budget and needs.
4. As a guest, I want to read published legal articles so that I can educate myself about my situation before signing up.
5. As a guest, I want the AI intake analysis to carry over to my new account when I sign up so that I don't lose the context I just paid (with my time) to create. [PARTIAL — currently lost on signup]

### 5.2 As a Client (P17)

1. As a client, I want to see all my open cases on a dashboard so that I know what's pending without emailing my attorney.
2. As a client, I want to message my attorney securely through the platform so that I have a written record of every conversation.
3. As a client, I want to upload documents (ID, contracts, evidence) to a specific case so that my attorney has everything they need to represent me.
4. As a client, I want to see my upcoming consultations with date, time, and meeting type so that I don't miss appointments.
5. As a client, I want to manage my subscription (upgrade, cancel, change billing cycle) so that I'm in control of my spend.

### 5.3 As an Attorney / Legal Advisor (P7)

1. As an attorney, I want a single workbench showing my assigned cases, today's tasks, and upcoming consultations so that I can start my day without hunting across tools.
2. As an attorney, I want to convert a qualified lead into a client + case in one click so that I can move fast on good leads.
3. As an attorney, I want to log billable time against a case so that my hours are captured accurately for invoicing. [PLANNED — `TimeEntry` model exists, no UI]
4. As an attorney, I want to draft a legal memo from a case with AI assistance so that I save 60% of drafting time. [PARTIAL — `/api/ai/memo` exists, no UI]
5. As an attorney, I want to ask the AI chat to summarise a long opposing-counsel document so that I can quickly grasp the key points. [PARTIAL — `/api/ai/summarize` exists, no UI]

### 5.4 As a Paralegal (P13)

1. As a paralegal, I want to see my assigned tasks for the day so that I know what to work on first.
2. As a paralegal, I want to upload draft documents for attorney review so that the attorney can approve and file them.
3. As a paralegal, I want to mark a task as complete so that my supervising attorney sees my progress. [PARTIAL — checkbox is decorative]

### 5.5 As an Admin / Office Manager (P4)

1. As an admin, I want to see all incoming leads in a pipeline view so that I can assign them to the right attorney quickly.
2. As an admin, I want to invite new staff members and assign roles so that onboarding takes minutes not days. [PLANNED — no invite UI]
3. As an admin, I want to view the firm's audit log so that I can investigate any unusual activity. [PLANNED — no audit-log viewer UI]
4. As an admin, I want to see revenue and subscription metrics so that I can report to the MD.

### 5.6 As a Managing Director (P1)

1. As the MD, I want a single firm-health dashboard showing caseload, revenue, staff productivity, and outstanding risks so that I can run the firm strategically.
2. As the MD, I want to view the org structure with reporting lines so that I can see who reports to whom. [PARTIAL — current Org Structure view is tier-based, not reporting-line based]
3. As the MD, I want to generate reports ( caseload-by-attorney, revenue-by-month, etc.) on demand. [PLANNED — "Generate Report" button is dead]
4. As the MD, I want to manage the firm's communication templates and settings so that client comms stay on-brand. [PARTIAL — Settings tab visible to all users]

### 5.7 As a Finance Manager (P11)

1. As a finance manager, I want to see all subscriptions and their status so that I can chase past-due accounts.
2. As a finance manager, I want to view all invoices and payments so that I can reconcile the books. [PLANNED — no invoice/payment routes]
3. As a finance manager, I want to issue refunds for disputed charges. [PLANNED — no refund routes]

### 5.8 As an HR Manager (P10)

1. As an HR manager, I want to see all staff with their tenure, employment type, and emergency contacts so that I can manage the team. [PARTIAL — `/api/hr` exists, no UI]
2. As an HR manager, I want to update a staff member's employment status (start/end date, type) when they join or leave. [PLANNED — no UI]
3. As an HR manager, I want to view audit logs of staff access so that I can investigate policy violations. [PLANNED — no audit-log viewer UI]

### 5.9 As a Systems Admin (P3)

1. As a systems admin, I want to see the status of all integrations (PayFast, Stripe, Resend, etc.) so that I can spot misconfigurations.
2. As a systems admin, I want to trigger a database backup before risky changes. [PARTIAL — `/api/backup` exists, no UI]
3. As a systems admin, I want to disable a compromised staff account immediately so that I can contain a security incident. [PLANNED — no user-deactivation UI]

### 5.10 As a Receptionist (P16)

1. As a receptionist, I want to capture a walk-in lead's details quickly so that the right attorney can follow up.
2. As a receptionist, I want to see the status of leads I've captured so that I know they've been picked up.

---

## 6. User Flows (Textual, Step-by-Step)

### 6.1 Prospective Client: Land → Explore → Intake → AI Analysis → Signup → Dashboard

1. **Land** on `/` → `LandingPage.tsx` renders. HomePageClient sees `isAuthenticated=false`, `showLogin=false`.
2. **Scroll** to `#intake` section OR click "Free AI Intake" in nav → `IntakeForm` component renders.
3. **Fill** name, email, phone, case type (11 categories), case description, urgency (low/medium/high/critical).
4. **Consent** to two POPIA checkboxes (general info sharing + POPIA processing).
5. **Click** "Get Free AI Analysis" → POST `/api/ai/intake` with form data.
6. **Wait** ~5 seconds → AI analysis returned inline (merit assessment, recommendations, confidence).
7. **Click** "Sign Up to Continue" → calls `onSignUp(email, name)` → `sessionStorage` set with email + name → `setShowLogin(true)` + `setInitialSignup(true)` → LoginScreen in signup mode with pre-filled email/name.
8. **Fill** password → check POPIA consent → "Create Account" → POST `/api/auth/signup` → auto POST `/api/auth/login` → JWT cookie set.
9. **Fetch** `/api/auth/profile` → AuthProvider flips state → HomePageClient renders Workbench dashboard.
10. **Exit / Success:** User lands in Workbench with zero cases, zero documents, zero tasks. (Note: **no onboarding wizard** exists — P1 gap.)

**Failure points:**
- AI intake API fails → error message shown, no retry button.
- User closes browser between intake and signup → `IntakeSubmission` row is saved server-side but orphaned (no email verification round-trip in local auth).
- User clicks "Sign Up to Continue" but then switches to "Sign In" tab → prefilled email/name consumed; if user already has an account this is fine, otherwise the lead context is lost.

### 6.2 New Client Signup → Email Verify → Onboarding → Subscribe

> **NOTE:** The "email verify" step described here is the *intended* flow. The *actual* local-auth flow auto-sets `email_verified: true` on signup (`local-auth.ts:249`) — there is **no verification email sent** and **no verification gate** in the local-auth path. This is documented as a P1 gap (C-09 in `AUDIT_REPORT.md`).

1. **Entry:** LandingPage "Get Started" button OR IntakeForm "Sign Up to Continue" OR LoginScreen "Don't have an account? Sign Up".
2. **Fill** signup form (name, email, phone, password, POPIA consent).
3. **Submit** → POST `/api/auth/signup` → user created with `email_verified: true`, `popi_consent: true` → `ConsentLog` row written.
4. **Auto-sign-in** → POST `/api/auth/login` → JWT cookie + Bearer token issued.
5. **Welcome email + SMS** dispatched via `/api/communications/welcome` (simulated if SMTP/Africa's Talking not configured).
6. **AuthProvider** flips state → Workbench renders.
7. **Onboarding** [PLANNED — does not exist] — user lands in empty workbench.
8. **Subscribe** — user clicks "View Plans" on workbench subscription banner → SubscriptionView → if no active sub, PaymentWall renders → choose plan → PayFast checkout flow (see §6.6).

### 6.3 Returning Client: Login → Dashboard → View Case → Message Attorney → Upload Document

1. **Entry:** LandingPage "Sign In" → LoginScreen.
2. **Enter** email + password → "Sign In" → POST `/api/auth/login`.
3. **Rate-limited** (5 attempts per 5 min per IP). On success: JWT cookie + Bearer token. On failure: generic 401 (no email-existence leak).
4. **Fetch** `/api/auth/profile` → AuthProvider flips → Workbench dashboard with their cases, consultations, documents, tasks, subscription, messages.
5. **View case** — click "My Cases" in nav → CasesView → click a case card → **[no detail view exists — P2 gap]** → user stays on list.
6. **Message attorney** — click "Messages" in nav → CommunicationsView → compose new message → POST `/api/messages`.
7. **Upload document** — click "My Documents" → drag-drop area or click to browse → POST `/api/documents` → success toast. [PARTIAL — drag-drop doesn't actually capture the file; user must click to browse; no success toast]

**Failure points:**
- **Forgot password** → NO recovery flow from UI. User is permanently locked out without admin intervention. (P0 gap)
- **Session expired** (7-day JWT) → API returns 401 → workbench silently shows empty data, no redirect to login. (P2 gap)

### 6.4 Attorney: Login → Workbench → Assigned Cases → Log Time → Draft Document

1. **Entry:** Same LoginScreen as client.
2. **Auth flow** → role-based nav (`getNavItems()`) returns attorney's items: Workbench, Cases, Consultations, Leads, Documents, Tasks, Staff Portal, Org Structure, Analytics, Pricing, Communications.
3. **Workbench** — attorney-specific quick actions: Log Consultation, Upload Document, New Case, My Tasks, View Staff.
4. **View assigned cases** — click "Cases" → CasesView with all firm cases (attorney has `VIEW_ALL_CASES` permission).
5. **Log time** [PLANNED — does not exist] — no time-tracking UI; `TimeEntry` model and `/api/time-entries` route both unbuilt.
6. **Draft document** [PARTIAL] — click "Documents" → drag-drop area → upload → no AI-extracted text or summary is generated.

### 6.5 Admin/MD: Login → Management → Staff Oversight → Analytics → Audit Logs

1. **Entry:** Same LoginScreen.
2. **Auth flow** → admin/MD nav: Workbench, Cases, Consultations, Leads, Documents, Tasks, Staff Portal, Org Structure, Analytics, Pricing, Communications.
3. **Workbench** with admin quick actions + firm-health panel.
4. **Staff oversight** — click "Staff Portal" → StaffPortal grouped by role tier with hover-to-reveal email/call buttons (P2 gap: hover-only is undiscoverable on touch devices).
5. **Analytics** — click "Analytics" → AnalyticsView with stat cards, case-status distribution bars, task overview, revenue card. "Generate Report" and "Export" buttons are dead (P1 gap).
6. **Audit logs** [PLANNED — does not exist] — no audit-log viewer UI; `/api/audit-logs` route is missing entirely despite `AuditLog` model existing.

### 6.6 Payment: Choose Plan → PayFast Checkout → ITN Webhook → Subscription Active

1. **Entry:** Workbench subscription banner → "View Plans" → SubscriptionView → if no active sub, PaymentWall renders.
2. **Pick plan** — click "Subscribe R99/mo" → POST `/api/payfast/checkout` with planSlug, billingCycle, user email/name.
3. **API returns** `{ payfastUrl, formData }` — client builds hidden HTML `<form>` with the formData fields + signature → `form.submit()`.
4. **Full-page redirect** to PayFast sandbox (`https://sandbox.payfast.co.za/eng/process`) or production (`https://www.payfast.co.za/eng/process`).
5. **User pays** on PayFast-hosted page (card, EFT, SnapScan, Mobicred).
6. **PayFast redirects** to `/api/payfast/success` (or `/api/payfast/cancel`) — route returns inline-styled static HTML "Return to Dashboard" link.
7. **PayFast ITN** (server-to-server) → POST `/api/payfast/notify` → route verifies signature + IP allowlist + (in live mode) calls PayFast's validate endpoint → on `COMPLETE` status, activates `UserSubscription` to `status='active'`.
8. **User clicks** "Return to Dashboard" → navigates to `/` → dashboard re-renders → subscription is now active.

**Failure points:**
- If the ITN webhook fails (PayFast → `/api/payfast/notify`), the user sees "Payment Successful" but subscription is never activated — **no reconciliation UI** exists.
- If the user closes the PayFast tab mid-payment, no recovery flow — they must navigate back to `/` manually.
- The polished React `PaymentSuccess.tsx` and `PaymentCancel.tsx` components are NEVER used — PayFast routes return inline HTML instead (P0 gap).

### 6.7 AI Intake: Client Submits → AI Analysis → Attorney Reviews → Case Created

1. **Client (or guest)** fills intake form → POST `/api/ai/intake` → AI analysis returned inline.
2. **Server creates** `IntakeSubmission` (status: `submitted`), `AiIntakeSession` (status: `completed`), `AiAnalysis` (analysis_type: `merit_assessment`).
3. **Intake appears** in attorney/admin Leads view → status `new`.
4. **Attorney reviews** → clicks lead card → **[no detail/convert UI exists — P1 gap]** → can only see list-level info.
5. **Attorney converts** [PLANNED] — `/api/leads/[id]/convert` endpoint exists but **no UI button** calls it. Would create `Client` + `Case` from the `IntakeSubmission` data and set `IntakeSubmission.converted_at`.
6. **Case appears** in Cases view with status `intake` → attorney advances to `review` → `active` → `closed` via PUT `/api/cases/[id]`.

---

## 7. Pricing Model

### 7.1 Plans

The three plans are seeded by `prisma/seed.ts` (lines 44–100) and must match the `PLAN_STYLES` keys in `PricingView.tsx`. Slugs are immutable product identifiers.

| Slug | Name | Monthly (ZAR) | Annual (ZAR) | Popular? | Max Cases | Max Documents | Sort |
|------|------|---------------|--------------|----------|-----------|---------------|------|
| `civil_legal_plan` | Civil Legal Plan | R99 | R999 | No | 10 | 50 | 1 |
| `labour_legal_plan` | Labour Legal Plan | R99 | R999 | **Yes** | 10 | 50 | 2 |
| `extensive_plan` | Extensive Plan | R139 | R1,399 | No | 50 | 999 | 3 |

> **Pricing UI presentation:** On the landing page (`#pricing`), the three plans render as `bento-cell` + `spatial-bento` cards in a `bento-grid`. The popular plan (`Labour`) is rendered as a `bento-lg` + `bento-tall` cell with a `liquid-glass-gold`-style gold gradient treatment, `spatial-depth-glow` shadow, `spatial-sheen` hover sweep, and a gold "MOST POPULAR" pill badge. A monthly/annual billing toggle (annual = −15%) sits in a `spatial-glass` pill above the grid; cards lift on `glass-hover` and rise in with a staggered `spatial-rise` entrance. The in-app `PricingView` (for authenticated users) uses a separate `PLAN_STYLES` map for its styling.

### 7.2 Plan Features (per `prisma/seed.ts`)

**Civil Legal Plan** — "For civil disputes and general legal matters."
- Unlimited civil consultations
- Document review & drafting
- Court representation
- AI case analysis
- Email support

**Labour Legal Plan** — "For workplace and employment matters." (Most popular)
- Unlimited labour consultations
- CCMA representation
- Employment contract review
- Dismissal advice
- Priority support

**Extensive Plan** — "Complete legal coverage across all practice areas."
- All Civil & Labour features
- Family law consultations
- Criminal defence advice
- Estate planning
- 24/7 priority support
- Dedicated legal advisor

### 7.3 Payment Providers

| Provider | Role | Env Trigger | Currency | Methods |
|----------|------|-------------|----------|---------|
| **PayFast** | Primary (SA default) | `PAYFAST_MERCHANT_ID` set; `PAYFAST_MODE=sandbox` or `live` | ZAR | Card, EFT, SnapScan, Mobicred, credit cards |
| **Stripe** | Optional (international / card-only fallback) | `STRIPE_SECRET_KEY` set | ZAR (or other) | Card only |

Both providers' fields coexist on `UserSubscription` (`payfast_token`, `stripe_customer_id`, `stripe_subscription_id`, `stripe_price_id`) and `PaymentRecord` (`stripe_event_id`, `stripe_payment_id`, `payfast_payment_id`, `payfast_token`). This dual-provider design (documented in `schema.prisma:21-22`) lets a deployment switch providers without schema changes.

### 7.4 Subscription Lifecycle States

`UserSubscription.status` is one of: `active`, `past_due`, `cancelled`, `expired`, `trial`. Transitions:

- **Trial → Active:** PayFast ITN or Stripe webhook confirms first payment.
- **Active → Past_due:** Renewal payment fails (Stripe `invoice.payment_failed` — currently not handled, P1 gap).
- **Active → Cancelled:** User-initiated cancel via `/api/subscriptions` DELETE or `/api/stripe/cancel`.
- **Cancelled → Expired:** `current_period_end` passes with `cancel_at_period_end=true`.

### 7.5 Subscription Features per Plan (enforcement)

| Feature | Civil | Labour | Extensive | Enforcement |
|---------|-------|--------|-----------|-------------|
| Max active cases | 10 | 10 | 50 | `Client` → `Case` count check on case creation [PLANNED — not currently enforced] |
| Max documents | 50 | 50 | 999 | `Client` → `Document` count check on upload [PLANNED — not currently enforced] |
| AI case analysis | Yes | Yes | Yes | Available to all subscribers via AskInfinityBubble |
| CCMA representation | No | Yes | Yes | Workflow tag on case_type=labour |
| Dedicated legal advisor | No | No | Yes | `Case.attorney_id` assignment preference [PLANNED] |

---

## 8. Compliance & Security Requirements

### 8.1 POPIA (Protection of Personal Information Act, 2013)

POPIA compliance is a first-class product requirement, not a bolt-on. The platform implements POPIA through three mechanisms:

1. **Consent capture** — `ConsentLog` model records every consent grant with `user_id`, `consent_type` (terms_of_service, privacy_policy, popi_act, marketing, data_processing), `granted` boolean, `ip_address`, `user_agent`, `version`, `created_at`. Signup flow writes a `popi_act` consent log on every new account.
2. **Audit trail** — `AuditLog` model records all sensitive actions (login, payment, document ops, case changes) with user, IP, user agent, severity, and `details` JSON. Audit logs cannot be deleted (no DELETE route).
3. **Data subject rights** — `User.is_active` soft-delete + `Client` deactivation workflows. Right-to-erasure requests can be fulfilled by deactivating the user (PII retained for legal hold) or hard-deleting via admin script.

**Known POPIA gaps (from audit Task 1-b):**
- [P1] `encrypt()` function exists in `security.ts` but is **never called** — `User.id_number`, `User.phone`, `User.emergency_contact`, `User.next_of_kin`, `Client.id_number`, `ContactMessage.email/phone`, `CommunicationLog.recipient_email/recipient_phone` are all stored as plaintext. POPIA s19 requires "reasonable technical and organisational measures" — encryption-at-rest is the standard.
- [P2] `ConsentLog` has no `revoked_at` field — no way to distinguish "consented then withdrew" from "never consented".
- [P2] Soft-delete columns missing on `Document`, `Client`, `IntakeSubmission`, `User` — only `Message.deleted_at` exists.
- [P1] `/api/communications/send` has no POPIA consent check before sending client PII externally.

### 8.2 Audit Logging

`AuditLog` model captures: `user_id`, `action`, `resource_type`, `resource_id`, `details` (JSON), `severity` (info/warning/error/critical), `session_id`, `ip_address`, `user_agent`, `created_at`. Indexed on `action+created_at`, `user_id+created_at`, `resource_type+resource_id`, `severity`, `session_id`, `created_at`.

Currently logged actions: `USER_LOGIN`, `LOGIN_FAILED`, `USER_SIGNUP`, `DOCUMENT_*`, `CASE_*`, `PAYMENT_*` (partial — many sensitive routes don't call `createAuditLog()`).

**Gap:** No `/api/audit-logs` route and no admin UI to view audit logs. The `AuditLog` table is write-only from the running app's perspective.

### 8.3 Password Policy

- **Hashing:** bcryptjs with 12 salt rounds (`local-auth.ts:102`).
- **Strength validation:** 8+ chars, uppercase, lowercase, digit, special char (`auth.ts:257-264`).
- **Expiry:** `User.password_expires_at` field, 90-day policy. Login route returns `requiresPasswordChange: true` flag when expired. [PARTIAL — no UI to change expired password]
- **Reset flow:** `/api/auth/forgot-password` + `/api/auth/reset-password` endpoints exist but **no UI link** from LoginScreen (P0 gap from audit Task 1-c). The reset-password route has a CRITICAL bug: doesn't filter OTP by `purpose='password_reset'` — any OTP can reset any password (P0 from audit Task 1-b).

### 8.4 Rate Limiting

In-memory `RateLimiter` class in `security.ts` (lines 17–71). Per-endpoint limiters:

| Limiter | Limit | Window | Used by |
|---------|-------|--------|---------|
| `apiRateLimiter` | 60 | 60s | All `/api/*` (default) |
| `authRateLimiter` | 5 | 5min | `/api/auth/login` |
| `signupRateLimiter` | 3 | 1hr | `/api/auth/signup` |
| `uploadRateLimiter` | 10 | 1min | Document uploads |
| `searchRateLimiter` | 20 | 1min | Search endpoints |
| `contactRateLimiter` | 5 | 5min | `/api/contact` |
| `aiChatRateLimiter` | 20 | 1min | `/api/ai/chat` |
| `intakeRateLimiter` | 5 | 1hr | `/api/ai/intake` |
| `communicationsRateLimiter` | 30 | 1min | `/api/communications/send` |

**Critical gap:** In-memory rate limiting **breaks on serverless** (Vercel) — each function invocation gets a cold start with empty memory. The rate limits are effectively per-instance, not global. An attacker can bypass by hitting different instances. **Upstash Redis** is in the project (`src/lib/upstash.ts`) but not wired to the rate limiter (P1 gap, originally C-01 in `AUDIT_REPORT.md`).

### 8.5 CSRF Protection

`validateCSRF()` in `src/lib/middleware.ts` (lines 221–312):
- Validates Origin/Referer header on all state-changing methods (POST, PUT, PATCH, DELETE).
- **Skips Bearer-auth requests** (they're not vulnerable to CSRF).
- Allows preview origins (`*.space-z.ai`) for the sandbox iframe.
- Whitelists `/api/payfast/` and `/api/auth/` (server-to-server calls with no browser headers).

### 8.6 Data Retention & Deletion

| Model | Soft-delete column | Hard-delete | Notes |
|-------|-------------------|-------------|-------|
| `User` | `is_active` (false) | Via admin script | `employment_end_date` separate from `is_active` |
| `Client` | None | Restricted by FK to `Case`/`PaymentRecord` | Hard-delete would cascade — currently impossible via API |
| `Case` | `status='archived'` proxy | Restricted by FK to `Document`/`Task`/etc. | No audit of who/when archived |
| `Document` | None | DELETE `/api/documents/[id]` hard-deletes | Should have `deleted_at` (P2 gap) |
| `Message` | `deleted_at` | DELETE endpoint **missing** | Schema supports soft-delete, no route |
| `IntakeSubmission` | None | DELETE `/api/leads/[id]` hard-deletes | POPIA right-to-erasure needs audit trail (P2 gap) |

### 8.7 Security Headers

Set in `next.config.ts` `headers()`:
- `Content-Security-Policy` — restrictive CSP allowing PayFast, Clerk, PostHog, Sentry, Vercel, and `*.space-z.ai` for frame-ancestors.
- `Strict-Transport-Security` — `max-age=63072000; includeSubDomains; preload`
- `X-Frame-Options: SAMEORIGIN` (with `frame-ancestors 'self' https://*.space-z.ai` in CSP for preview)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` — camera, microphone, geolocation, payment, USB all disabled
- `Cross-Origin-Opener-Policy: same-origin-allow-popups`
- `Cross-Origin-Resource-Policy: cross-origin`

### 8.8 Authentication & Authorisation

| Aspect | Implementation |
|--------|----------------|
| Token format | Custom JWT, HMAC-SHA256, base64url-encoded, 3-part `header.body.signature` |
| Token storage | httpOnly cookie (`auth-token`) + in-memory + localStorage mirror (for cross-origin iframe via `auth-fetch.ts`) |
| Token expiry | 7 days (`JWT_EXPIRY_SECONDS = 7 * 24 * 60 * 60`) |
| Token verification | `validateLocalToken()` — re-checks user exists in DB and `is_active=true` on every request |
| Issuer claim | `infinity-legal-za` (validated on every request) |
| Signature comparison | `timingSafeEqual()` (constant-time) |
| RBAC | 17 roles × 35 permissions, enforced per-route via `requirePermission()` / `requireRoles()` |
| Role hierarchy | Tier 5 (guest) → 100 (managing_director); `isRoleAtLeast()` and `canManageRole()` helpers |

---

## 9. Non-Functional Requirements

### 9.1 Performance

| Metric | Target | Measurement |
|--------|--------|-------------|
| Page load (LCP) | < 2s p95 | Vercel Analytics |
| First Contentful Paint | < 1.5s p95 | Vercel Analytics |
| API p95 response time | < 500ms | Sentry performance |
| API p99 response time | < 2s | Sentry performance |
| Database query p95 | < 100ms | Prisma query logs |
| Static asset load | < 500ms | Vercel CDN |
| Time to Interactive | < 3s p95 | Lighthouse |

### 9.2 Availability

- **Uptime target:** 99.5% (≤ 3.65 hours downtime/month)
- **Hosting:** Vercel (managed, region lhr1)
- **Database:** Neon Postgres (serverless, pooled via PgBouncer, auto-scaling, automatic point-in-time recovery)
- **Maintenance window:** Sundays 02:00–04:00 SAST (no scheduled maintenance; ad-hoc via Vercel deploy)

### 9.3 Scalability

- **Neon Postgres serverless** auto-scales compute up/down based on load; supports up to 10,000 concurrent connections via PgBouncer pooling.
- **Vercel serverless functions** auto-scale horizontally; each function invocation is isolated.
- **Known scaling limits:**
  - In-memory rate limiting (per-instance, not global) — breaks at scale.
  - `getDashboardStats()` in `audit.ts` loads all cases into memory to compute aggregations — won't scale past ~10k cases.
  - No caching layer in front of the DB (Upstash Redis present but not used for caching).

### 9.4 Accessibility

| Requirement | Status |
|-------------|--------|
| WCAG 2.1 AA conformance | Target; not formally audited |
| Keyboard navigation | Partial — most flows keyboard-accessible; some hover-only actions on Staff Portal (P2 gap) |
| Screen reader support | Partial — `aria-label` on ~10 of 25 buttons in HomePageClient (P2 gap) |
| Color contrast | Brand navy (#0c1e3c) on white meets AA; gold (#c9a84c) on white is borderline (P3 gap) |
| Touch targets ≥ 44px | Violated in multiple places: DocumentsView eye/download (28px), AskInfinityBubble send (32px), notifications X (24px) (P2 gap) |
| Reduced motion | Honored in `globals.css` via `@media (prefers-reduced-motion: reduce)` |
| Focus indicators | Visible focus rings via shadcn defaults |

### 9.5 Browser Support

- **Modern evergreen browsers:** Chrome 120+, Firefox 120+, Safari 17+, Edge 120+ (last 2 versions of each).
- **Mobile:** iOS Safari 17+, Chrome Android 120+.
- **Not supported:** IE 11, Edge Legacy, Safari < 16. `display: contents`, `backdrop-filter`, `oklch()` color, and CSS nesting all require modern browsers.

### 9.6 Mobile

- **Responsive design:** Tailwind breakpoints `sm` (640px), `md` (768px), `lg` (1024px), `xl` (1280px), `2xl` (1536px).
- **Mobile sidebar:** Collapsible with hamburger toggle in topbar.
- **Touch targets:** Target ≥ 44px (multiple violations — P2 gap).
- **PWA:** [PLANNED — no manifest.json or service worker yet]

### 9.7 Internationalisation

| Aspect | Status |
|--------|--------|
| UI language | English (primary, hard-coded) |
| Translation infrastructure | `src/lib/translate.ts` (LibreTranslate, all 11 SA official languages) + `src/lib/llm-service.ts` LLM-based translation |
| UI localisation (i18n) | [PLANNED] — `next-intl` package installed but not wired; no message bundles |
| Locale metadata | `lang="en"`, `og:locale="en_ZA"` in `layout.tsx` |
| Date/time formatting | `date-fns` (English) |
| Currency formatting | ZAR hardcoded (R prefix) |

The 11 official SA languages: English, Afrikaans, isiZulu, isiXhosa, Sesotho, Setswana, Xitsonga, Sepedi, Tshivenda, siSwati, isiNdebele.

---

## 10. Out of Scope / Future Roadmap

### 10.1 Explicitly Out of Scope (v1.0)

| Item | Rationale |
|------|-----------|
| Native mobile apps (iOS/Android) | PWA-only for v1.0; native apps deferred until product-market fit |
| E-signature integration (DocuSign/Signify) | Documents support `is_confidential` + `download_count` but no e-sign flow; deferred to v1.1 |
| Court e-filing integration | SA court e-filing is fragmented (no national API); deferred indefinitely |
| Native Postgres enums migration | Acknowledged in schema header (`schema.prisma:18-20`); ~30 enum-like String fields will migrate in a coordinated schema+API refactor |
| Float → Decimal money migration | 19 money fields currently use `Float` (binary rounding risk); migration to `@db.Decimal(12,2)` is P1 but deferred to avoid downtime |
| Field-level encryption for POPIA-sensitive data | `encrypt()` function exists but not wired; P1 to wire to `User.id_number`, `Client.id_number`, etc. |
| WebAuthn / biometric login | Username+password only for v1.0 |
| SSO (SAML, OIDC) | Local JWT + Clerk is sufficient for v1.0 |
| Real-time collaboration on documents | Single-editor only for v1.0 |

### 10.2 Roadmap (v1.1 — Quarter after launch)

- **P0 fixes from audit:** Forgot-password UI, CommunicationsView Settings tab auth gate, ThemeProvider mount, PayFast success/cancel React components wired, dead buttons in core views.
- **P1 features:** Time tracking UI (`TimeEntry` + `/api/time-entries`), Legal memo UI (`/api/ai/memo` consumer), Document summarisation UI (`/api/ai/summarize` consumer), Leads convert UI button, Onboarding wizard after signup, Audit-log viewer UI.
- **P1 infra:** Wire Upstash Redis for rate limiting, wire `WebhookEvent` idempotency into Stripe + PayFast + Clerk webhooks.
- **P2 polish:** Dark mode toggle, ⌘K command palette, billing history UI, missing CRUD routes (invoices, payments, refunds, time-entries, audit-logs), CaseParty CRUD, PrivilegedNote CRUD, DocumentShare CRUD, dead code cleanup (AskInfinityChat, LandingIntakeForm, AIChatWidget standalone, PaymentSuccess/Cancel, ErrorBoundary, LoadingSkeleton, framer-motion dep, PocketBase modules).

### 10.3 Roadmap (v1.2 — 2 quarters after launch)

- **P2 schema migrations:** Native Postgres enums, Float → Decimal money, Json → String[] for tags/specialization, `deleted_at` soft-delete columns on Document/Client/IntakeSubmission/User, BigInt for file sizes, `ConsentLog.revoked_at`.
- **P2 i18n:** `next-intl` wired to UI, message bundles for all 11 SA official languages.
- **P2 infra:** Adopt `prisma migrate` (create baseline from current schema), fix k8s manifests (remove SQLite PVC, reference Neon).
- **P2 accessibility:** Formal WCAG 2.1 AA audit, fix all touch-target violations, complete `aria-label` coverage.

### 10.4 Roadmap (v2.0 — Long-term)

- PWA (manifest + service worker + offline support).
- Native mobile apps (React Native or native).
- E-signature integration (DocuSign or Signify).
- Court e-filing integration (per-court, starting with High Court).
- Field-level encryption for POPIA-sensitive data.
- Real-time document collaboration (Yjs or similar).
- White-label / multi-tenant firm deployments.
- Marketplace for independent attorneys to list services.

---

*End of PRD. For implementation details, see `docs/TRD.md`. For operational change log, see `worklog.md`.*
