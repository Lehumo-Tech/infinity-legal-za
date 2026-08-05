# Infinity Legal ZA — Technical Requirements Document

| Field          | Value                                                                 |
| -------------- | --------------------------------------------------------------------- |
| **Document Status** | Current — Single Source of Truth for Technical Architecture      |
| **Version**    | 1.0                                                                   |
| **Last Updated** | 2026-03 (Task ID 2-b)                                               |
| **Status**     | Active                                                                |
| **Supersedes** | `public/reports/infinity-legal-implementation-report.html`, `public/reports/infinity-legal-intranet-report.html`, `AUDIT_REPORT.md` (these are now historical — see `docs/README.md`) |
| **Authoritative Sources** | `prisma/schema.prisma` (1335 lines), `src/proxy.ts`, `src/lib/middleware.ts`, `src/lib/local-auth.ts`, `src/lib/security.ts`, `src/components/HomePageClient.tsx`, `package.json`, `vercel.json`, `next.config.ts`, `.env.example` |

---

## 1. Executive Summary

Infinity Legal ZA is a Next.js 16 single-page application (SPA) deployed on Vercel, backed by Neon serverless PostgreSQL, with Prisma 6 as the ORM. The frontend is a 3,562-line client component (`HomePageClient.tsx`) that hosts 12 role-based views switched via React state — there is no `/dashboard/*` route tree. Authentication is a custom local JWT implementation (HMAC-SHA256, 7-day expiry, bcryptjs 12 rounds) with Clerk as an env-driven optional alternative. Payments are dual-provider: PayFast (primary, ZAR) and Stripe (optional, card-only). The schema spans 34 Prisma models across 10 logical sections, with dual-provider payment fields and dual-auth fields coexisting by design. The codebase carries known technical debt from a fast iteration phase (Float money fields, no native Postgres enums, in-memory rate limiting, dead PocketBase modules, ~690 lines of dead React components, ~30+ orphaned API endpoints with no UI consumer) — all catalogued in §10 with a prioritised migration plan.

---

## 2. Technology Stack (with Rationale)

| Layer | Technology | Version | Rationale |
|-------|-----------|---------|-----------|
| **Framework** | Next.js | ^16.1.1 | App Router + RSC + Server Components + Edge Runtime. Native Vercel integration. Chosen over Remix/Vite for the Vercel-first deployment story. |
| **Runtime** | React | ^19.0.0 | Server Components, use() hook, async APIs. Required by Next 16. |
| **Language** | TypeScript | ^5 | Strict type safety across schema, API, and UI. `tsconfig.json` strict mode. |
| **Styling** | Tailwind CSS | ^4 | Utility-first, zero-runtime. v4 uses `@theme inline` in `globals.css` (the `tailwind.config.ts` is dead — see §10). |
| **UI library** | shadcn/ui | New York style | Accessible (Radix primitives), copy-paste-not-npm model, fully theme-able. ~50 components installed. |
| **Icons** | lucide-react | ^0.525.0 | Tree-shakeable SVG icons. |
| **ORM** | Prisma | ^6.11.1 | Type-safe DB access, schema-first, migrations. Generator: `prisma-client-js`. |
| **Database** | Neon PostgreSQL | serverless | Serverless Postgres with autoscaling, branching, and PgBouncer pooling. Chosen over Supabase for native Postgres + serverless cold-start performance. |
| **Auth (primary)** | Local JWT (custom) | — | HMAC-SHA256, 7-day expiry, httpOnly cookie + Bearer header. Custom impl in `src/lib/local-auth.ts` avoids `jsonwebtoken` dependency. |
| **Auth (optional)** | Clerk | ^7.5.20 | Env-driven (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`). Lazy-loaded only when enabled. Chosen as optional alternative for firms wanting hosted auth. |
| **Payments (primary)** | PayFast | — | SA-native gateway (ZAR, EFT, SnapScan, Mobicred). MD5 signature. IP allowlist + ITN webhook. |
| **Payments (optional)** | Stripe | ^22.3.2 | International card payments, billing portal, webhooks. Conditional on `STRIPE_SECRET_KEY`. |
| **Email** | Resend | ^6.14.0 | Transactional email API. SMTP (Nodemailer) fallback when `RESEND_API_KEY` absent. Simulation mode when neither configured. |
| **SMS** | Twilio | ^6.0.2 | SA phone formatting built-in. Simulation mode when `TWILIO_ACCOUNT_SID` absent. (Africa's Talking is the planned SA-native alternative — not yet integrated.) |
| **Rate limiting** | In-memory `Map` | — | **P1 gap:** breaks on serverless. Upstash Redis client present (`src/lib/upstash.ts`) but not wired. |
| **Vector DB** | Pinecone | ^8.0.0 | AI legal search (case law, statutes). `src/lib/pinecone.ts` present; not yet wired to AI chat. |
| **Product analytics** | PostHog | ^1.404.0 (browser), ^5.45.2 (server) | Event tracking, session replay, feature flags. Conditional on `NEXT_PUBLIC_POSTHOG_KEY`. |
| **Error tracking** | Sentry | ^10.66.0 | Server + client + edge configs. `withSentryConfig` wraps `next.config.ts`. Conditional on `SENTRY_DSN`. |
| **Validation** | Zod | ^4.0.2 | Schema validation for API inputs. |
| **Password hashing** | bcryptjs | ^3.0.3 | 12 salt rounds. |
| **AI SDK** | z-ai-web-dev-sdk | ^0.0.18 | Primary LLM/VLM/ASR/TTS/image-gen/web-search provider. Falls back to Google AI, Groq, OpenRouter, Cohere, Cloudflare. |
| **Animations** | GSAP | ^3.15.0 | Used by `src/lib/gsap.ts`. **Framer Motion (`^12.23.2`) is also installed but unused — ~80KB dead dep (P3).** |
| **Markdown** | react-markdown | ^10.1.0 | Article reader modal. |
| **Forms** | react-hook-form + @hookform/resolvers | ^7.60.0 | Type-safe forms with Zod resolver. |
| **Tables** | @tanstack/react-table | ^8.21.3 | Headless table primitives. |
| **Carousel** | embla-carousel-react | ^8.6.0 | Both carousels: (1) `LoginScreen` hero carousel (3 text slides, gold progress-bar indicators, 5s auto-rotate) and (2) landing-page `ShowcaseCarouselSection` at `#showcase` (5 device-mockup slides, gold dot indicators, 4.5s auto-rotate). Both are wrapped by the shadcn `Carousel`/`CarouselContent`/`CarouselItem`/`CarouselPrevious`/`CarouselNext` primitives in `src/components/ui/carousel.tsx`. |
| **Date** | date-fns | ^4.1.0 | Date formatting + SA holiday helpers. |
| **i18n** | next-intl | ^4.3.4 | **Installed but not wired.** UI is English-only. |
| **Theming** | next-themes | ^0.4.6 | **Installed but not wired.** `ThemeProvider` is NOT mounted in `AppProviders`. Dark mode CSS exists in `globals.css` but is unreachable (P0 gap from audit Task 1-c). |
| **Bun** | bun-types | ^1.3.4 | Package manager + script runner (`bun install`, `bun run dev`). |
| **Other notable deps** | `pocketbase` (^0.26.9, **dead** — see §10), `next-auth` (^4.24.11, unused), `recharts` (^2.15.4, installed but charts are static CSS bars), `react-syntax-highlighter`, `vaul`, `cmdk`, `input-otp`, `@dnd-kit/*`, `react-resizable-panels`, `react-day-picker`, `@mdxeditor/editor`, `sharp`. |
| **Design system — Liquid Glass** | custom CSS in `globals.css` | n/a | Frosted-translucent surface system: `liquid-glass`, `liquid-glass-dark`, `liquid-glass-gold`, `liquid-glass-nav`, `liquid-glass-aurora`/`-blob-*`, `liquid-glass-sweep`/`-host`, `liquid-glass-cursor`, `liquid-glass-btn-gold`/`-navy`/`-ghost`, `liquid-glass-input`, `liquid-glass-pill`/`-light`, `liquid-glass-divider`/`-light`, `liquid-glass-footer`, `liquid-glass-scrim`, `liquid-glass-elevated`, `liquid-glass-stat`, `liquid-glass-tabs`, `glass-hover`. See §7.5. |
| **Design system — Bento Grid** | custom CSS in `globals.css` | n/a | Asymmetric responsive grid: `bento-grid` (1→2→4→6 cols at sm/lg/xl), `bento-sm`/`md`/`lg`/`xl`/`full`, `bento-tall`/`tall3`, `bento-cell`, `bento-orb-gold`/`-navy`/`-emerald`, `bento-sparkle`, `bento-chip`/`-gold`/`-light`, `bento-icon`/`-dark`. See §7.5. |
| **Design system — Spatial UI** | custom CSS in `globals.css` | n/a | Depth + parallax + 3D layering: `spatial-depth-1..4`/`-glow`, `spatial-float`/`-slow`/`-delayed`, `spatial-scene`, `spatial-3d`, `spatial-tilt`, `spatial-parallax`, `spatial-light`, `spatial-orb`/`-gold`/`-navy`/`-ember`/`-teal`, `spatial-glass`/`-dark`, `spatial-bento`, `spatial-sheen`, `spatial-rise`/`-pop`, `spatial-nav`, `spatial-divider`. Plus `gradient-navy` and `divider-gold` helpers. See §7.5. |

**Build commands** (from `package.json`):
- `bun run dev` — Next dev server on port 3000.
- `bun run build` — `prisma generate && prisma migrate deploy && next build`.
- `bun run lint` — `eslint .`.
- `bun run db:push` — `prisma db push` (schema sync without migration history).
- `bun run db:seed` — `bunx tsx prisma/seed.ts`.

---

## 3. Architecture Diagram (Textual ASCII)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            CLIENT (Browser)                                  │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │  React 19 + Tailwind 4 + shadcn/ui (New York) + lucide-react          │  │
│  │  ┌─────────────────────────────────────────────────────────────────┐  │  │
│  │  │  /  (single route, SPA)                                          │  │  │
│  │  │  ├── LandingPage.tsx (1,260 lines) — marketing + IntakeForm     │  │  │
│  │  │  ├── LoginScreen.tsx (341 lines) — auth UX                      │  │  │
│  │  │  └── HomePageClient.tsx (3,562 lines) — 12 views:                │  │  │
│  │  │       workbench, cases, leads, documents, consultations,         │  │  │
│  │  │       tasks, staff, analytics, pricing, org-chart,               │  │  │
│  │  │       subscription, communications                               │  │  │
│  │  └─────────────────────────────────────────────────────────────────┘  │  │
│  │  AuthProvider (useAuth hook) ←→ auth-token cookie + Bearer header     │  │
│  │  auth-fetch.ts — window.fetch patch, in-memory + localStorage token   │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │ HTTPS
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                          EDGE / VERCEL PROXY                                 │
│  src/proxy.ts (Next.js 16 "proxy" — formerly middleware.ts)                 │
│  ├── Security headers (CSP, HSTS, X-Frame-Options, etc.)                    │
│  ├── CORS for /api/*                                                        │
│  ├── Cache-Control: no-store for /api/*                                     │
│  └── Auth gate: blocks /api/* (except PUBLIC_API_ROUTES allowlist)          │
│     unless Bearer token or auth-token cookie present                        │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        API (Next.js Route Handlers)                          │
│  77 route.ts files across 33 route groups under src/app/api/                │
│  ├── auth/ (8 routes)         ├── communications/ (6 routes)                │
│  ├── ai/ (10 routes)          ├── consultations/ (2 routes)                 │
│  ├── cases/ (2 routes)        ├── contact/ (1 route)                        │
│  ├── documents/ (2 routes)    ├── crm/ (4 routes)                           │
│  ├── tasks/ (2 routes)        ├── hr/ (1 route)                             │
│  ├── leads/ (3 routes)        ├── management/ (1 route)                     │
│  ├── pricing/ (1 route)       ├── paralegal/ (1 route)                      │
│  ├── subscriptions/ (1 route) ├── sales/ (1 route)                          │
│  ├── payfast/ (4 routes)      ├── staff/ (1 route)                          │
│  ├── stripe/ (4 routes)       ├── admin/ (4 routes)                         │
│  ├── webhooks/ (1 route)      ├── backup/ (1 route)                         │
│  ├── messages/ (1 route)      ├── dashboard/ (1 route)                      │
│  ├── notifications/ (1 route) ├── analytics/ (1 route)                      │
│  ├── articles/ (2 routes)     ├── health/ (1 route)                         │
│  ├── holidays/ (1 route)      ├── intake/ (1 route)                         │
│  ├── integrations/ (1 route)  ├── report/ (1 route)                         │
│  ├── translate/ (1 route)     └── route.ts (root hello)                     │
│  Standard envelope: apiResponse({ data, pagination }) / apiError({ msg, code})│
│  Auth: requireAuth() reads Bearer header → validateLocalToken()              │
│  RBAC: requirePermission(role, PERMISSION_X) / requireRoles(role, [...])     │
│  CSRF: validateCSRF() on POST/PUT/PATCH/DELETE (skips Bearer-auth + /payfast/)│
│  Rate limit: checkRateLimit(request, limiter) — in-memory Map                │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DATA LAYER                                      │
│  Prisma 6 Client (singleton in src/lib/db.ts)                                │
│  └── Neon PostgreSQL (serverless, pooled via PgBouncer)                      │
│      34 models across 10 logical sections (see §4)                           │
│      • Auth/Users: User, Department, AdminSession*, OtpVerification          │
│      • Clients: Client, ConsentLog                                           │
│      • Pricing/Billing: PricingPlan, UserSubscription, PaymentRecord,        │
│                        Invoice, Refund                                       │
│      • Cases: Case, CaseParty, CaseTimeline, PrivilegedNote, Consultation,   │
│              Task, TimeEntry, Document, DocumentShare                        │
│      • Leads/Intake: IntakeSubmission, ContactMessage                        │
│      • Messaging: Message, Notification                                      │
│      • AI: AiIntakeSession, AiAnalysis, AiChatSession, AiChatMessage,        │
│           LegalMemo                                                          │
│      • Communications: CommunicationLog, EmailTemplate                       │
│      • Audit/Ops: AuditLog, WebhookEvent, BackupRecord, SystemSetting        │
│      • Knowledge Base: LegalArticle                                          │
│      (*AdminSession declared but unused — see §10)                           │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            INTEGRATIONS                                      │
│  ├── PayFast (sandbox.payfast.co.za / www.payfast.co.za) — payments + ITN    │
│  ├── Stripe (api.stripe.com) — optional payments + billing portal            │
│  ├── Resend (api.resend.com) — transactional email                           │
│  ├── SMTP (Nodemailer) — email fallback                                      │
│  ├── Twilio (api.twilio.com) — SMS                                           │
│  ├── Pinecone (api.pinecone.io) — vector DB for AI legal search              │
│  ├── PostHog (app.posthog.com) — product analytics                           │
│  ├── Sentry (sentry.io) — error tracking                                     │
│  ├── Upstash Redis (api.upstash.com) — rate limiting [PLANNED wiring]        │
│  ├── z-ai-web-dev-sdk — primary LLM/VLM/ASR/TTS/image-gen/web-search         │
│  ├── LibreTranslate (libretranslate.de et al.) — translation fallback        │
│  └── Clerk (clerk.com) — optional auth alternative                           │
└─────────────────────────────────────────────────────────────────────────────┘
```

**No WebSocket layer.** The app is request/response only. If real-time features (live chat, presence) are added later, a separate socket.io server on a different port or Vercel's Edge Functions with Server-Sent Events would be required.

---

## 4. Data Model Overview

The Prisma schema (`prisma/schema.prisma`, 1,335 lines) defines **34 models** across **10 logical sections**, separated by `// SECTION N — ...` header comments. The schema header (lines 1–24) is the best in-repo documentation of data-model intent.

### 4.1 Schema Provider & Configuration

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}
```

- **Provider:** PostgreSQL (Neon serverless). Schema header notes Json-vs-array backward compatibility and Postgres-native arrays/enums deferred to a future migration.
- **URL:** `DATABASE_URL` env var (Neon pooled connection string with `?pgbouncer=true&connection_limit=1`).
- **Migrations:** Currently using `prisma db push` (schema sync, no migration files). `prisma migrate` is on the roadmap (§10).

### 4.2 Models by Section

#### Section 1 — Auth, Users & Staff (lines 35–207)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `User` (lines 42–140) | Auth + staff + client accounts. 1:1 with `Client` for client-role users. | email (unique), password (bcrypt hash), role (17 enum values, /// CHECK: comment), department_id, manager_id (self-ref for org chart), id_number, practice_number, bar_admission_date, hourly_rate, is_active, email_verified, popi_consent, password_expires_at, clerk_id, employment_start_date, employment_end_date, emergency_contact (Json), next_of_kin (Json), notification_preferences (Json). |
| `Department` (lines 141–165) | Org-chart departments. | name, slug (unique), head_id (FK User), parent_id (self-ref), description. |
| `AdminSession` (lines 166–182) | **Dead code.** Comment says "Reserved — JWT is primary". Declared but never referenced. P3 to remove. |
| `OtpVerification` (lines 183–208) | OTP tokens for signup, email verification, password reset. | email, code (hashed), purpose, expires_at, used_at. **Bug:** `purpose` not always set (see §6). |

#### Section 2 — Clients (lines 209–274)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `Client` (lines 215–255) | Client profile, 1:1 with User. | user_id (unique FK), contract_number (unique), id_number, plan_id (FK PricingPlan), subscription_status, membership_number (unique), membership_card_issued, address (Json), employer, occupation, annual_income (Float), date_of_birth, referred_by, referrer_user_id (FK User), notes, tags (Json). |
| `ConsentLog` (lines 257–273) | POPIA consent record per user per consent_type. | user_id, consent_type (5 values), granted, ip_address, user_agent, version. **Gap:** No `revoked_at` field. |

#### Section 3 — Pricing & Billing (lines 276–470)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `PricingPlan` (lines 282–304) | The 3 plans (Civil, Labour, Extensive). | name, slug (unique), price_monthly (Float), price_annual (Float), currency (ZAR), features (Json array), max_cases, max_documents, is_popular, is_active, sort_order. |
| `UserSubscription` (lines 309–343) | Active subscription per client. | client_id (unique FK), plan_id (FK), status (5 values), billing_cycle (monthly/annual), current_period_start/end, cancel_at_period_end, auto_renew, trial_ends_at, cancelled_at, cancellation_reason, payfast_token, stripe_customer_id, stripe_subscription_id, stripe_price_id. |
| `PaymentRecord` (lines 348–405) | Payment events (PayFast + Stripe coexist). | subscription_id, case_id, client_id, amount (Float), currency, status (5 values), provider (stripe/payfast/manual), stripe_event_id, stripe_payment_id, stripe_customer_id, payfast_payment_id, payfast_token, fee_amount, net_amount, failure_code, failure_message, refunded_amount, metadata. **Gaps:** `stripe_event_id`, `[provider, provider_payment_id]`, `payfast_payment_id` are @@index not @@unique (idempotency risk). |
| `Invoice` (lines 407–443) | Invoices (model exists, no routes). | subscription_id, client_id, invoice_number (unique), issue_date, due_date, line_items (Json), subtotal, tax, total, amount_paid, amount_due, status (5 values), pdf_url, paid_at, notes. |
| `Refund` (lines 445–470) | Refunds (model exists, no routes). | payment_id, invoice_id, amount, reason, status, stripe_refund_id (unique), payfast_refund_id (index — should be unique), processed_at, processed_by. |

#### Section 4 — Cases & Legal Work (lines 472–793)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `Case` (lines 478–539) | Central case/matter record. | case_ref (unique), case_number (court-assigned), title, description, case_type (11 values), urgency (4 values), status (6 values), client_id, attorney_id, paralegal_id, opposing_party (legacy free-text), court_name, jurisdiction, estimated_value (Float), retainer_amount (Float), contingency_fee (Float — percentage), next_deadline, is_high_risk, closed_at, closed_reason (6 values), tags (Json), metadata (Json). 9 @@index entries. |
| `CaseParty` (lines 541–563) | Opposing parties, counsel, witnesses, experts. | case_id, name, party_type (8 values), email, phone, address (Json), notes. |
| `CaseTimeline` (lines 565–585) | Auto-populated timeline events. | case_id, event_type, title, description, created_by, metadata. |
| `PrivilegedNote` (lines 587–606) | Attorney-only notes (privileged). | case_id, author_id, content, is_privileged (default true). |
| `Consultation` (lines 608–647) | Scheduled consultations. | case_id, client_id (FK User — unusual, see §10), attorney_id, scheduled_at, duration_minutes, meeting_type (in_person/video_call/phone_call), status, location, notes, outcome. |
| `Task` (lines 649–686) | Tasks linked to cases. | case_id, title, description, assigned_to (FK User), created_by, priority (4 values), status (5 values), due_date, completed_at, completed_by. |
| `TimeEntry` (lines 688–719) | Billable time (model exists, no routes/UI). | case_id, user_id, date, hours (Float), hourly_rate (Float), description, billable, invoiced, invoice_id. |
| `Document` (lines 721–766) | Case documents + AI extraction fields. | case_id, uploaded_by, title, document_type (10 values), status (6 values), file_name, file_path, file_size (Int — should be BigInt), mime_type, file_hash (SHA-256), description, tags (Json), version, parent_document_id (self-ref hierarchy), ai_extracted_text, ai_summary, ai_categories (Json), is_confidential, download_count, expires_at, metadata. |
| `DocumentShare` (lines 768–793) | Time-limited access grants. | document_id, granted_by, granted_to, share_token (unique), passcode_hash, expires_at, max_views, views_count, ip_restriction. |

#### Section 5 — Leads & Intake (lines 795–897)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `IntakeSubmission` (lines 802–863) | Lead/intake record from public AI intake form. | client_id, case_id, status (15 values covering intake + lead lifecycle), case_type, case_description, opposing_party, estimated_value (Float), urgency, timeline, desired_outcome, previous_legal_help, documents_ready, first_name, last_name, source (6 values), lead_score, assigned_to (FK User), next_follow_up, notes, converted_at, personal_info (Json), case_details (Json), financial_info (Json), ai_extracted_data (Json), ai_confidence, ai_summary, ai_recommendations (Json), review_notes, reviewed_by, reviewed_at, submitted_at. |
| `ContactMessage` (lines 865–896) | Public contact form submissions. | name, email, phone, subject, message, status (4 values), popia_consent, ip_address, user_agent, client_id (FK if resolved), assigned_to, resolved_at, resolved_by, resolution_notes, metadata. **Bug:** `/api/contact` stores in `CommunicationLog` instead of this model. |

#### Section 6 — Messaging & Notifications (lines 899–966)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `Message` (lines 905–937) | Direct messages between users. | sender_id, recipient_id, subject, body, read_at, deleted_at (soft delete — only model with this), priority, case_id, metadata. |
| `Notification` (lines 939–965) | In-app notifications. | user_id, type, title, message, data (Json), read_at, priority, action_url, action_label, expires_at. |

#### Section 7 — AI Features (lines 968–1119)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `AiIntakeSession` (lines 974–1001) | Single-use AI intake flow sessions. | client_id, intake_submission_id, session_token (unique), status, conversation_history (Json), extracted_entities (Json), current_step, steps_completed (Json), steps_remaining (Json), ai_model_used, total_tokens, completed_at. |
| `AiAnalysis` (lines 1003–1039) | AI analyses (merit, risk, cost, timeline, etc.). | case_id, intake_id, analysis_type (7 values), status, input_data (Json), result (Json), summary, recommendations (Json), risk_flags (Json), confidence_score, ai_model_used, tokens_used, processing_time_ms, error_message, requested_by. |
| `AiChatSession` (lines 1041–1069) | Multi-turn chat sessions. | user_id (null for anonymous), session_token (unique), status, title, provider, model, total_tokens, message_count, started_at, last_message_at, metadata. |
| `AiChatMessage` (lines 1071–1093) | Individual chat messages. | session_id, role (system/user/assistant), content, provider, model, tokens_used, response_time_ms, cached, metadata. **Only model with explicit `onDelete: Cascade`.** |
| `LegalMemo` (lines 1095–1119) | AI-generated legal memos. | case_id, author_id, title, facts, issues, jurisdiction, content (markdown), provider, model, tokens_used, response_time_ms, version. |

#### Section 8 — Communications (lines 1121–1192)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `CommunicationLog` (lines 1127–1166) | Email + SMS tracking, inbound + outbound. | user_id, recipient_email, recipient_phone, sender, channel (email/sms), direction (inbound/outbound), subject, body, status, template_id, related_case_id, related_client_id, metadata, sent_at, delivered_at, error_message. |
| `EmailTemplate` (lines 1168–1192) | Reusable email/SMS templates. | name (unique), subject, body, type, variables (Json), is_active, version. |

#### Section 9 — Audit & Operations (lines 1194–1298)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `AuditLog` (lines 1200–1225) | Audit trail of sensitive actions. | user_id, action, resource_type, resource_id, details (Json), severity (4 values), session_id, ip_address, user_agent. |
| `WebhookEvent` (lines 1227–1251) | Webhook idempotency (Stripe/PayFast/Clerk). | provider, event_id, event_type, payload (Json), status, error_message, processed_at, user_id. `@@unique([provider, event_id])`. **Not wired into webhook routes (P1 gap).** |
| `BackupRecord` (lines 1253–1280) | Backup tracking. | filename, backup_type (3 values), status (4 values), size_bytes (Int — should be BigInt), storage_location, checksum, error_message, started_at, completed_at, initiated_by. |
| `SystemSetting` (lines 1282–1298) | Firm-wide config (key/value). | key (unique), value, type (string/number/boolean/json), description, updated_by. |

#### Section 10 — Knowledge Base (lines 1300–1335)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `LegalArticle` (lines 1306–1335) | Public legal knowledge articles. | slug (unique), title, subtitle, content (markdown), summary, category, tags (Json), cover_image_url, author_id, reading_time_min, view_count, is_published, is_featured, published_at, sort_order, metadata. |

#### Section 11 — Showcase / Marketing Content (lines 1337–1360)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| `ShowcaseSlide` (lines 1344–1360) | Public landing-page product-carousel slides. Each slide maps to one device-mockup image in `#showcase` (attorney dashboard + mobile-app screens). Consumed by `GET /api/showcase-slides`. | id (uuid), slug (unique), title, subtitle, image_url, image_type (`portrait` \| `landscape`, default `landscape`), cta_label (nullable), cta_href (nullable), sort_order (default 0), is_active (default true), created_at, updated_at. `@@index([is_active, sort_order])` for the public read query. No FKs — standalone marketing content. |

### 4.3 Key Relationships

| Relationship | Type | Notes |
|--------------|------|-------|
| `User` ↔ `Client` | 1:1 | One client profile per user with `role='client'`. |
| `Client` ↔ `Case` | 1:N | A client can have many cases. |
| `Case` ↔ `Document` | 1:N | Documents linked to a case (case_id nullable for standalone). |
| `Case` ↔ `Task` | 1:N | Tasks linked to a case. |
| `Case` ↔ `Consultation` | 1:N | Consultations linked to a case. |
| `Case` ↔ `CaseParty` | 1:N | Multiple opposing parties/counsel/witnesses per case. |
| `Case` ↔ `PrivilegedNote` | 1:N | Attorney-only notes per case. |
| `Case` ↔ `TimeEntry` | 1:N | Billable time entries per case. |
| `Case` ↔ `CaseTimeline` | 1:N | Auto-populated timeline events. |
| `Case` ↔ `AiAnalysis` | 1:N | AI analyses linked to a case. |
| `Case` ↔ `LegalMemo` | 1:N | AI-generated legal memos. |
| `Document` ↔ `DocumentShare` | 1:N | Time-limited access grants. |
| `Document` ↔ `Document` (parent) | self-ref | Document version hierarchy via `parent_document_id`. |
| `User` ↔ `User` (manager) | self-ref | Org-chart reporting line via `manager_id`. |
| `Department` ↔ `User` (head) | 1:N | Department head. |
| `Department` ↔ `Department` (parent) | self-ref | Department hierarchy. |
| `UserSubscription` ↔ `PaymentRecord` | 1:N | Payment events per subscription. |
| `UserSubscription` ↔ `Invoice` | 1:N | Invoices per subscription. |
| `PaymentRecord` ↔ `Refund` | 1:N | Refunds per payment. |
| `AiChatSession` ↔ `AiChatMessage` | 1:N | Messages per chat session. Only relation with `onDelete: Cascade`. |
| `IntakeSubmission` ↔ `AiIntakeSession` | 1:N | AI intake sessions per submission. |
| `IntakeSubmission` ↔ `AiAnalysis` | 1:N | AI analyses per submission. |
| `Client` ↔ `IntakeSubmission` | 1:N | Submissions per client. |
| `User` ↔ `Message` (sent) | 1:N | Messages sent by user. |
| `User` ↔ `Message` (received) | 1:N | Messages received by user. |
| `User` ↔ `Notification` | 1:N | Notifications per user. |
| `User` ↔ `AuditLog` | 1:N | Audit log entries per user. |

### 4.4 Dual Payment Provider Approach

Stripe and PayFast fields coexist on `UserSubscription` and `PaymentRecord` so a deployment can switch providers without schema changes (documented in `schema.prisma:21-22`):

```prisma
// UserSubscription
payfast_token          String?
stripe_customer_id     String?
stripe_subscription_id String?
stripe_price_id        String?

// PaymentRecord
provider              String  // 'stripe' | 'payfast' | 'manual'
stripe_event_id       String?
stripe_payment_id     String?
stripe_customer_id    String?
payfast_payment_id    String?
payfast_token         String?
```

UI selects provider at runtime: PayFast is used when `PAYFAST_MERCHANT_ID` is set; Stripe is used when `STRIPE_SECRET_KEY` is set. Both can be configured simultaneously (rare — usually only one is active per deployment).

### 4.5 Dual Auth Approach

Local JWT (primary) and Clerk (conditional) coexist by design:

```typescript
// src/lib/clerk-config.ts
export const isClerkEnabled = !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

// src/components/providers/AppProviders.tsx
function ClerkProviderWrapper({ children }) {
  if (!isClerkEnabled) return <>{children}</>;
  const { ClerkProvider } = require('@clerk/nextjs');
  return <ClerkProvider ...>{children}</ClerkProvider>;
}
```

When Clerk is disabled, `AuthProvider` (local JWT) is the only auth path. When enabled, Clerk handles sign-in/sign-up UI at `/sign-in` and `/sign-up` (currently broken — see §10). The `User.clerk_id` field (unique) links local users to Clerk users.

### 4.6 Known Schema Issues (from audit Task 1-b)

| Severity | Issue | Lines |
|----------|-------|-------|
| HIGH | 19 money fields use `Float` instead of `Decimal` (binary rounding risk) | 66, 228, 287-288, 353, 372-376, 415, 417-418, 448, 496-498, 623, 696, 812, 834, 1016 |
| HIGH | No native Postgres enums (~30 enum-like String fields with `/// CHECK:` comments, validated in API layer only) | Throughout |
| HIGH | Payment-idempotency fields are `@@index` not `@@unique` (duplicate payment records possible) | 369, 395, 396, 451 |
| MEDIUM | POPIA-sensitive fields (id_number, phone, emergency_contact, next_of_kin) stored as plaintext despite `encrypt()` function existing | 60, 47, 81, 82, 219, 868-869, 1130-1131 |
| MEDIUM | Soft-delete columns missing on `Document`, `Client`, `IntakeSubmission`, `User` (only `Message.deleted_at` exists) | Various |
| MEDIUM | `AdminSession` model is dead code | 166-178 |
| MEDIUM | Missing indexes on `Document.parent_document_id`, `Case.case_number`, `Case.next_deadline`, `UserSubscription.trial_ends_at`, `UserSubscription.cancelled_at` | 738, 481, 499, 321, 322 |
| LOW | Redundant `@@index` on `@unique` columns (User.email, Department.slug, PricingPlan.slug, EmailTemplate.name, LegalArticle.slug) | 127, 158, 302, 1186, 1329 |
| LOW | File-size fields use `Int` (overflow >2.1GB): `Document.file_size`, `BackupRecord.size_bytes` | 732, 1260 |
| LOW | Tags/specialization fields use `Json` instead of Postgres-native `String[]` | 65, 233, 505, 665, 736, 834, 1314 |
| LOW | `Consultation.client_id` references `User.id` not `Client.id` (every other client-FK references `Client.id`) | 611, 632 |
| LOW | `ConsentLog` has no `revoked_at` field (cannot track consent withdrawal) | 257-273 |

---

## 5. API Design

### 5.1 Overview

- **77 route handlers** across 33 route groups under `src/app/api/` (verified by `find ... -name route.ts | wc -l`).
- **Paradigm:** RESTful, JSON request/response, no GraphQL.
- **Standard response envelope** via `apiResponse()` / `apiError()` / `paginatedResponse()` in `src/lib/middleware.ts`:

```typescript
// Success
{ "success": true, "data": {...}, "pagination": { "page": 1, "perPage": 20, "total": 100, "totalPages": 5 } }

// Error
{ "success": false, "error": { "message": "Authentication required", "code": "AUTH_REQUIRED" } }
```

> **Note:** Response format is inconsistent across some routes — `/api/messages` uses raw `NextResponse.json` with double-nested `data.data`; `/api/ai/vlm`, `/api/ai/asr`, `/api/ai/tts`, `/api/ai/image-gen`, `/api/ai/web-search` use raw `{ success: false, error: 'string' }` instead of the `{ success: false, error: { message, code } }` shape (P2 gap).

### 5.2 Authentication

`requireAuth(request: NextRequest)` in `src/lib/middleware.ts` (lines 89–109):
1. Reads `Authorization: Bearer <token>` header.
2. Calls `validateLocalToken(token)` → verifies JWT signature (HMAC-SHA256, timing-safe compare), checks `iss='infinity-legal-za'`, checks `exp`, then queries DB to confirm user still exists + `is_active=true`.
3. Returns `{ authenticated: true, user: { userId, email, role, department } }` or `{ authenticated: false, error: apiError('Authentication required', 401) }`.

> **Note:** `requireAuth()` only checks the Bearer header, NOT the `auth-token` cookie. The cookie is checked by `src/proxy.ts` (Next.js 16 root proxy) at the edge — if the cookie is present, the proxy lets the request through, but the route handler still calls `requireAuth()` which only sees Bearer. The `auth-fetch.ts` client-side interceptor patches `window.fetch` to add the Bearer header from in-memory/localStorage, so in practice this works. A direct cookie-only request (e.g. curl with just the cookie) would pass the proxy but fail `requireAuth()`. This is a known design quirk, documented for future contributors.

### 5.3 Authorisation (RBAC)

17 roles × 35 permissions, defined in `src/lib/auth.ts`:

```typescript
// Check single permission
requirePermission(role, PERMISSIONS.VIEW_ALL_CASES)
  → returns null if allowed, apiError(403) if not

// Check role membership
requireRoles(role, ['managing_director', 'admin', 'systems_admin'])
  → returns null if allowed, apiError(403) if not

// Helpers
hasPermission(role, permission): boolean
hasAnyPermission(role, permissions): boolean
hasAllPermissions(role, permissions): boolean
isRoleAtLeast(role, minimumRole): boolean  // tier-based
canManageRole(actorRole, targetRole): boolean  // actor must outrank target
```

**Role groups** (`ROLE_GROUPS` in `auth.ts:205-212`):
- `LEGAL_STAFF`: attorney, associate, paralegal, candidate_attorney
- `OFFICERS`: legal_officer, supervising_officer
- `DIRECTORS`: managing_director, senior_partner
- `PORTAL_STAFF`: attorney, associate, paralegal, legal_officer, supervising_officer, candidate_attorney
- `ADMIN_STAFF`: managing_director, senior_partner, systems_admin, admin
- `ALL_STAFF`: 16 staff roles (excludes `client` and `guest`)

### 5.4 Rate Limiting

In-memory `RateLimiter` class in `src/lib/security.ts` (lines 17–71). 9 named limiters (see PRD §8.4). Per-IP, per-endpoint key: `${ip}:${endpoint}`.

**P1 gap:** In-memory `Map` does not work on serverless (Vercel) — each function invocation gets a cold start with empty memory. Effectively per-instance, not global. `Upstash Redis` client (`src/lib/upstash.ts`) is present but not wired to the rate limiter.

### 5.5 CSRF Protection

`validateCSRF(request)` in `src/lib/middleware.ts` (lines 221–312):
- Triggers on POST/PUT/PATCH/DELETE.
- Skips Bearer-auth requests (not vulnerable to CSRF).
- Validates Origin header against allowlist: `NEXT_PUBLIC_APP_URL`, `localhost:3000`, `infinitylegal.org`, `www.infinitylegal.org`, request's own host, `*.space-z.ai` (preview).
- Falls back to Referer if Origin absent.
- Blocks if both absent, except for `/api/payfast/` and `/api/auth/` (server-to-server).

### 5.6 Audit Logging

`createAuditLog({ user_id, action, resource_type, resource_id, details, ip_address, user_agent })` in `src/lib/audit.ts` (lines 20+). Writes to `AuditLog` table.

Currently logged actions: `USER_LOGIN`, `LOGIN_FAILED`, `USER_SIGNUP`, `PAYMENT_*` (partial), `DOCUMENT_*` (partial). Many sensitive routes (e.g. `/api/communications/send`, `/api/messages` POST) do NOT call `createAuditLog()` — P1 gap.

### 5.7 API Route Groups

| Group | Endpoints | Auth | Notes |
|-------|-----------|------|-------|
| `/api/auth/*` | 8 routes (login, signup, signout, profile, forgot-password, reset-password, verify, auto-confirm, callback, clerk-webhook) | Mixed (login/signup/forgot/reset public; profile requires auth) | Local JWT issuance + cookie setting. |
| `/api/ai/*` | 10 routes (intake, chat, memo, summarize, vlm, asr, tts, image-gen, web-search, providers) | All require auth except intake (anonymous) and chat (anonymous allowed) | Uses z-ai-web-dev-sdk primary, falls back to Google AI / Groq / OpenRouter / Cohere / Cloudflare. |
| `/api/cases/*` | 2 routes (list+create, by-id GET+PUT) | `requireAuth` + `requirePermission(VIEW_OWN_CASES)` or `VIEW_ALL_CASES` | Ownership check via `assertCaseAccess`. |
| `/api/documents/*` | 2 routes (list+upload, by-id GET+PUT+DELETE) | `requireAuth` + `requirePermission(VIEW_DOCUMENTS)` etc. | IDOR checks recently added (audit Task 1-b P0). |
| `/api/tasks/*` | 2 routes (list+create, by-id GET+PUT+DELETE) | `requireAuth` + `requirePermission(VIEW_TASKS)` etc. | IDOR checks recently added. |
| `/api/consultations/*` | 2 routes (list+create, by-id GET+PUT+DELETE) | `requireAuth` + ownership via `assertConsultationAccess` | Good ownership pattern. |
| `/api/leads/*` | 3 routes (list+create, by-id GET+PATCH+DELETE, by-id-convert POST) | `requireAuth` + `requirePermission(VIEW_LEADS)` etc. | Convert endpoint exists but no UI consumer. |
| `/api/pricing` | 1 route (list) | Public | No auth — used by landing page. |
| `/api/showcase-slides` | 1 route (list) | Public | `GET` returns `{ success: true, data: ShowcaseSlide[] }` of active slides ordered by `sort_order` asc, then `created_at` asc. `export const dynamic = 'force-dynamic'` so admin edits are always served fresh. Select excludes timestamps. Used by the landing-page `ShowcaseCarouselSection`. |
| `/api/subscriptions` | 1 route (GET, POST, PATCH, DELETE) | `requireAuth` | **P0 bug:** POST allows any user to subscribe to any plan without payment (audit Task 1-b). |
| `/api/payfast/*` | 4 routes (checkout, success, cancel, notify) | checkout requires auth; success/cancel/notify public | Notify is the ITN webhook (server-to-server). |
| `/api/stripe/*` | 4 routes (checkout, success, cancel, webhook) | checkout requires auth; success/cancel/webhook public | Webhook verifies Stripe signature. |
| `/api/communications/*` | 6 routes (send, logs, templates, status, welcome, verify) | All require auth except status (mixed) | **P1 bug:** `/send` allows any staff role to send to anyone. |
| `/api/messages` | 1 route (GET, POST, PUT, PATCH) | `requireAuth` | **No DELETE** (Message.deleted_at exists but no endpoint). P1: no sanitization, no audit log. |
| `/api/notifications` | 1 route (GET, PATCH, PUT) | `requireAuth` | **No DELETE** for stale notifications. |
| `/api/contact` | 1 route (POST) | Public, rate-limited | **P2 bug:** Stores in `CommunicationLog` instead of `ContactMessage` model. |
| `/api/articles/*` | 2 routes (list, by-slug) | Public | Knowledge base. |
| `/api/intake` | 1 route (POST) | Public, rate-limited | Direct intake submission (alternative to `/api/ai/intake`). |
| `/api/dashboard` | 1 route (GET) | `requireAuth` | Returns role-specific dashboard data (stats, charts, firm-health). |
| `/api/analytics` | 1 route (GET) | `requireAuth` + `requirePermission(VIEW_ANALYTICS)` | Returns analytics aggregates. |
| `/api/staff` | 1 route (GET) | `requireAuth` | Lists staff for Staff Portal. **No POST/PATCH/DELETE** (no invite UI). |
| `/api/crm/*` | 4 routes (root, activity, settings, subscriptions, users) | `requireAuth` + admin role | **All orphaned — no UI consumer.** |
| `/api/hr` | 1 route (GET) | `requireAuth` + hr role | **Orphaned — no UI consumer.** |
| `/api/management` | 1 route (GET) | `requireAuth` + admin role | **Orphaned — no UI consumer.** |
| `/api/sales` | 1 route (GET) | `requireAuth` + admin role | **Orphaned — no UI consumer.** |
| `/api/paralegal` | 1 route (GET) | `requireAuth` + paralegal role | **Orphaned — no UI consumer.** |
| `/api/integrations` | 1 route (GET) | `requireAuth` + admin role | **Orphaned — no UI consumer.** |
| `/api/admin/*` | 4 routes (migrate, seed-articles, seed-pricing, seed-staff) | `requireAuth` + admin role | Setup-only. **P0 bug:** `/seed-staff` returns plain-text passwords in response. |
| `/api/backup` | 1 route (POST) | `requireAuth` + `requirePermission(RUN_BACKUPS)` | **P2 bug:** Stores in `AuditLog` instead of `BackupRecord` model. |
| `/api/webhooks/clerk` | 1 route (POST) | Svix signature verification | **P1 bug:** Uses `request.json()` not `request.text()` — breaks svix signature verification. |
| `/api/health` | 1 route (GET) | Public | Health check. |
| `/api/holidays` | 1 route (GET) | Public | SA public holidays (computed locally). |
| `/api/report` | 1 route (GET) | `requireAuth` + staff role | PDF report download. |
| `/api/translate` | 1 route (POST) | Public | LibreTranslate fallback. **Orphaned — no UI consumer.** |
| `/api/route.ts` | 1 route (GET) | Public | Root hello-world. |

### 5.8 Public (Unauthenticated) Routes

The `src/proxy.ts` `PUBLIC_API_ROUTES` allowlist (lines 17-37):

```
/api/auth/login
/api/auth/signup
/api/auth/callback
/api/auth/auto-confirm
/api/auth/forgot-password
/api/auth/reset-password
/api/auth/signout
/api/auth/profile      (reads cookie itself)
/api/contact
/api/health
/api/payfast/notify    (server-to-server webhook)
/api/payfast/cancel    (PayFast redirect target)
/api/payfast/success   (PayFast redirect target)
/api/stripe/cancel     (Stripe redirect target)
/api/stripe/success    (Stripe redirect target)
/api/stripe/webhook    (server-to-server webhook)
/api/webhooks/clerk    (server-to-server webhook)
/api/pricing           (public plan list)
/api/showcase-slides   (public landing-page showcase carousel)
/api/articles          (public knowledge base)
/api/articles/[slug]   (public article reader)
/api/ai/intake         (anonymous AI intake)
/api/ai/chat           (anonymous AI chat — also auth'd path supported)
/api/intake            (anonymous direct intake)
/api/holidays          (public SA holidays)
/api/report            (PDF report — auth checked in handler)
```

All other `/api/*` routes require Bearer token or `auth-token` cookie at the proxy layer, then `requireAuth()` in the handler.

---

## 6. Authentication & Security

### 6.1 Local JWT Implementation

Custom JWT implementation in `src/lib/local-auth.ts` (no `jsonwebtoken` dependency):

```typescript
// Token generation
const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const body   = base64UrlEncode(JSON.stringify({ sub, email, role, iat, exp, iss }));
const sig    = createHmac('sha256', JWT_SECRET).update(`${header}.${body}`).digest('base64url');
return `${header}.${body}.${sig}`;

// Token validation
1. Split into 3 parts.
2. Recompute signature with JWT_SECRET.
3. timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig)) — constant-time compare.
4. Parse payload, check iss === 'infinity-legal-za'.
5. Check exp >= now.
6. Query DB to confirm user exists + is_active=true.
```

| Parameter | Value |
|-----------|-------|
| Algorithm | HMAC-SHA256 |
| Secret | `process.env.JWT_SECRET \|\| process.env.ENCRYPTION_KEY \|\| 'dev-only-jwt-secret-key-32ch!'` (P1: dev fallback is a known constant) |
| Expiry | 7 days (`7 * 24 * 60 * 60` seconds) |
| Issuer | `infinity-legal-za` |
| Cookie name | `auth-token` (httpOnly, path=/, sameSite=lax) |
| Header | `Authorization: Bearer <token>` |
| Storage (client) | In-memory variable + `localStorage` mirror (for page-refresh persistence) |

### 6.2 Password Hashing

- **Algorithm:** bcryptjs
- **Salt rounds:** 12 (`SALT_ROUNDS = 12` in `local-auth.ts:102` and `prisma/seed.ts:28`)
- **Verification:** `bcrypt.compare(password, hash)` — constant-time
- **Strength validation:** 8+ chars, uppercase, lowercase, digit, special char (`auth.ts:257-264`)
- **Expiry:** 90 days via `User.password_expires_at`. Login route returns `requiresPasswordChange: true` when expired. [PARTIAL: no UI to change expired password]
- **Reset flow:** `/api/auth/forgot-password` creates `OtpVerification` record → `/api/auth/reset-password` consumes it. **P0 bug:** reset-password doesn't filter by `purpose='password_reset'` — any OTP can reset any password (audit Task 1-b).

### 6.3 CSRF Protection

See §5.5. Origin/Referer validation with Bearer-auth bypass and `/api/payfast/` + `/api/auth/` allowlist.

### 6.4 Rate Limiting

See §5.4. In-memory `Map`-based, 9 named limiters. **P1 gap:** breaks on serverless.

### 6.5 POPIA Compliance Mechanisms

| Mechanism | Implementation |
|-----------|---------------|
| Consent capture | `ConsentLog` model + mandatory POPIA checkbox on signup (`LoginScreen.tsx`) + `User.popi_consent` flag |
| Audit trail | `AuditLog` model + `createAuditLog()` on sensitive actions |
| Data subject rights | `User.is_active` soft-delete (PII retained for legal hold) |
| Encryption at rest | `encrypt()` / `decrypt()` AES-256-GCM functions in `security.ts:149-181` — **NEVER CALLED on any field** (P1 gap) |
| PII redaction | `redactPII()` in `security.ts:183-202` — handles SA ID (13 digits), SA phone (+27 / 0-prefix), email, credit card — **not wired into console.log or audit log paths** (P2 gap) |

### 6.6 Security Headers

Set in `next.config.ts` `headers()` (see PRD §8.7). CSP allows PayFast, Clerk, PostHog, Sentry, Vercel, and `*.space-z.ai` for frame-ancestors.

### 6.7 Known Security Gaps (from audit Task 1-b)

**P0 (Critical — fix immediately):**
1. `/api/auth/auto-confirm` Prisma OR-clause bug — can auto-confirm arbitrary users' emails (route.ts lines 53-63).
2. `/api/auth/reset-password` doesn't filter by `purpose='password_reset'` (route.ts lines 54-61).
3. `/api/auth/forgot-password` doesn't set `purpose='password_reset'` on the OTP record (route.ts lines 67-76).
4. `/api/subscriptions` POST allows any authenticated user to subscribe to any plan without payment (route.ts lines 109-311).
5. `/api/admin/seed-staff` returns plain-text passwords in API response (route.ts lines 157-168).
6. IDOR on `/api/documents/[id]` and `/api/tasks/[id]` — checks permission but not ownership (recently fixed per audit; verify).

**P1 (High — fix before handling real client data):**
7. Wire `encrypt()` to actually encrypt `User.id_number` and `Client.id_number` at rest (POPIA s19).
8. Migrate money fields from `Float` to `Decimal`.
9. Tighten `/api/communications/send` authorization — require specific roles, not just `!client`. Add audit logging.
10. Add rate limiting + sanitization + audit log to `/api/messages` POST.
11. Redact PII from `/api/payfast/notify` console.log (line 32).
12. Fix `/api/webhooks/clerk` to use `request.text()` for raw body (svix signature verification).
13. Add `purpose: 'email_verification'` to OTP records created by `/api/communications/verify`.
14. Wire `WebhookEvent` idempotency into `/api/stripe/webhook`, `/api/payfast/notify`, `/api/webhooks/clerk`.

**P2 (Medium):**
15. Add missing indexes (`Document.parent_document_id`, `Case.case_number`, `Case.next_deadline`, `UserSubscription.trial_ends_at`/`cancelled_at`).
16. Add `@unique` constraints on `PaymentRecord.stripe_event_id`, `[provider, provider_payment_id]`, `payfast_payment_id`, `Refund.payfast_refund_id`.
17. Migrate `/api/contact` to use `ContactMessage` model. Migrate `/api/backup` to use `BackupRecord` model.
18. Add `deleted_at` soft-delete columns on `Document`, `Client`, `IntakeSubmission`, `User`.
19. Standardise response format — every route uses `apiResponse`/`apiError`.
20. Use Upstash Redis for rate limiting instead of in-memory `Map`.
21. Fix `getDashboardStats` to use Prisma `groupBy` instead of loading all rows into memory.
22. Add native Postgres enums for the ~30 enum-like String fields.

---

## 7. Frontend Architecture

### 7.1 Single-Page App Constraint

The product is deployed as a **single Next.js page at `/`** with all authenticated views switched via client-side `currentView` state. There is no `/dashboard/*` route tree. This is a deliberate UX constraint, documented for future contributors.

```
src/app/
├── layout.tsx        (264 lines — SEO/JSON-LD/Geo metadata + AppProviders + Toaster)
├── page.tsx          (Suspense → HomePageClient)
├── error.tsx         (route-level error boundary)
├── global-error.tsx  (shell-level error fallback)
├── not-found.tsx     (404 page)
├── loading.tsx       (root loading skeleton)
├── globals.css       (1,598 lines — see §7.5)
├── robots.ts         (robots.txt)
├── sitemap.ts        (sitemap.xml)
├── sign-in/          (Clerk page — will crash if Clerk disabled, see §10)
├── sign-up/          (Clerk page — will crash if Clerk disabled)
└── api/              (77 route.ts files)
```

### 7.2 HomePageClient.tsx (3,562 lines)

The SPA host. Contains:

- **Auth-state router** (lines 446-488): if `authLoading` → spinner; if `!isAuthenticated` → `LandingPage` or `LoginScreen`; else → main dashboard.
- **Role-based nav** via `getNavItems()` (lines 397-444) — returns nav items grouped by `Main`, `My Legal`, `Practice`, `Firm`, `More`, `Plan` depending on role.
- **12 views** switched via `currentView` state (line 54: `type View = 'workbench' | 'cases' | 'leads' | 'documents' | 'consultations' | 'tasks' | 'staff' | 'analytics' | 'pricing' | 'org-chart' | 'subscription' | 'communications'`).
- **Sidebar** (desktop + mobile drawer) with `sidebar-nav-item` styling.
- **Topbar** with search (⌘K hint — not wired), notifications dropdown, user-menu dropdown.
- **AskInfinityBubble** — floating gold AI chat popup (lines 3162-3389).
- **AskInfinityChat** — second chat component (lines 3394-3561) — **dead code, ~170 lines** (P3).
- **View components** (all in same file): `WorkbenchView`, `CasesView`, `LeadsView`, `DocumentsView`, `ConsultationsView`, `TasksView`, `StaffPortal`, `OrgChartView`, `AnalyticsView`, `PricingView`, `CommunicationsView`, `SubscriptionView`.

### 7.3 AuthProvider + useAuth Hook

`src/hooks/useAuth.tsx` — provides:
- `user`, `token`, `isAuthenticated`, `authLoading`
- `signIn(email, password)`, `signUp({ email, password, full_name, phone, popi_consent })`, `signOut()`
- `fetchCurrentUser()` — calls `/api/auth/profile` on mount
- Token stored in-memory + localStorage mirror via `auth-fetch.ts`

### 7.4 Cross-Origin Iframe-Safe Auth Transport

`src/lib/auth-fetch.ts` (167 lines) — client-side fetch interceptor:
- Patches `window.fetch` at module load (idempotent via `installed` flag).
- Attaches `Authorization: Bearer <token>` header to all same-origin `/api/*` requests.
- Token stored in-memory (line 37) + mirrored to `localStorage` (line 46-53) for page-refresh persistence.
- Solves the cross-origin iframe cookie problem (preview panel) where `auth-token` cookie is third-party and blocked.

### 7.5 Design System

**Source of truth:** `src/app/globals.css` (1,598 lines). The project's visual identity is a three-pillar design language — **Liquid Glass**, **Bento Grid**, and **Spatial UI** — layered on a navy + gold brand palette. All three pillars are plain CSS class utilities (no runtime JS), applied compositionally across `LandingPage.tsx`, `LoginScreen.tsx`, and `HomePageClient.tsx`.

**Brand palette** (declared as `@theme inline` CSS custom properties → Tailwind `--color-*` tokens):

| Token | Hex | Role |
|-------|-----|------|
| `--color-navy` | `#0c1e3c` | Primary brand surface |
| `--color-navy-light` | `#132d52` | Secondary surface, gradient mid-stop |
| `--color-navy-dark` | `#081428` | Deepest background, gradient start |
| `--color-gold` | `#c9a84c` | Accent / CTA / active state |
| `--color-gold-light` | `#dfc475` | Hover / specular highlight |
| `--color-gold-dark` | `#a88832` | Pressed / gradient end-stop |
| `--color-navy-50…900` | ramp | Tints for backgrounds + text |
| `--color-gold-50…800` | ramp | Tints for accents |

#### Pillar 1 — Liquid Glass (`liquid-glass*`)

Frosted-translucent surfaces built on `backdrop-filter: blur() + saturate()`, with specular edge sweeps (`::before` masked gradient border), refraction glows (`::after` radial halo), and animated aurora-mesh backgrounds (drifting brand-tinted blobs).

| Class | Purpose |
|-------|---------|
| `liquid-glass` | Light surface — white @ 55% alpha, blur(20px), saturate(180%), 20px radius. Default card / panel treatment. |
| `liquid-glass-dark` | Navy surface — gradient `rgba(26,51,88,.55)` → `rgba(12,30,60,.45)`, blur(22px). Used on dark sections (showcase carousel frame, nav). |
| `liquid-glass-gold` | Gold-tinted accent — `rgba(201,168,76,.18)` gradient, blur(20px). Used on popular / featured cards. |
| `liquid-glass-nav` | Sticky top nav — `rgba(10,22,40,.72)`, blur(24px). |
| `liquid-glass-aurora` / `-blob` / `-blob-gold` / `-blob-navy` / `-blob-ember` / `-blob-teal` | Animated aurora-mesh background (3 blobs drift on 18s/22s/26s loops). |
| `liquid-glass-sweep` / `-host` | Animated diagonal specular sheen — plays once on `:hover` / `:focus-within` of the host. |
| `liquid-glass-cursor` | Cursor-follow refraction glow (reads `--mx`/`--my` CSS vars set by JS). |
| `liquid-glass-btn-gold` / `-navy` / `-ghost` | Frosted CTA buttons. |
| `liquid-glass-input` / `-pill` / `-light` / `-divider` / `-light` / `-footer` / `-scrim` / `-elevated` / `-stat` / `-tabs` / `-grain` | Specialised glass treatments. |
| `glass-hover` | Lifts any glass cell by `translateY(-3px)` on hover with a 0.4s cubic-bezier transition + easing shadow bloom. Disabled under `prefers-reduced-motion`. |

#### Pillar 2 — Bento Grid (`bento-*`)

Asymmetric responsive grid of varied-weight cells. Mobile-first: 1 col → 2 cols (`sm`) → 4 cols (`lg`) → 6 cols (`xl`). On mobile every cell collapses to full-width so the bento reads top-to-bottom.

| Class | Purpose |
|-------|---------|
| `bento-grid` | Grid container — `grid-template-columns: repeat(1\|2\|4\|6, minmax(0,1fr))` at breakpoints. |
| `bento-sm` / `md` / `lg` / `xl` / `full` | Column spans (1/2/3/4/full-row). On `sm`–`md`, `lg`/`xl` cap at 2. |
| `bento-tall` / `tall3` | Row spans (2 / 3) for tall feature cells. |
| `bento-cell` | Base cell — 20px radius, padded, `min-height: 160px` (200px on lg+), flex-column. Pairs with `liquid-glass*` / `spatial-bento`. |
| `bento-orb-gold` / `-navy` / `-emerald` | Decorative blurred brand-colored glow orbs inside cells. |
| `bento-sparkle` | Gold corner sparkle (`::after` radial-gradient at top-right). |
| `bento-chip` / `-gold` / `-light` | Uppercase label chips (10px, 0.08em tracking). |
| `bento-icon` / `-dark` | Gradient-backed icon tiles (44px, 12px radius). |

#### Pillar 3 — Spatial UI (`spatial-*`)

Depth + parallax + 3D layering system. Used concurrently with liquid-glass + bento-grid.

| Class | Purpose |
|-------|---------|
| `spatial-depth-1` / `2` / `3` / `4` | Four z-axis depth shadow steps (1 = subtle, 4 = max elevation). |
| `spatial-depth-glow` | Gold-edged glow shadow for featured elements (popular plan, hero CTAs). |
| `spatial-float` / `-slow` / `-delayed` | Floating animation (8s / 12s / 10s with -3s delay). |
| `spatial-scene` | Perspective container (`perspective: 1200px`, origin 50% 30%). |
| `spatial-3d` | `transform-style: preserve-3d` child. |
| `spatial-tilt` | Subtle 3D rotation on hover (rotateX(2deg) rotateY(-3deg) translateY(-4px)). |
| `spatial-parallax` | Parallax layer (data-depth driven via JS). |
| `spatial-light` | Cursor-follow specular highlight (`::before` radial-gradient, soft-light blend). |
| `spatial-orb` / `-gold` / `-navy` / `-ember` / `-teal` | Floating ambient light orbs (60px blur, 0.5 opacity). |
| `spatial-glass` / `-dark` | Combined liquid-glass + spatial-depth panel (light / navy). |
| `spatial-bento` | Combined bento + spatial + glass cell with hover lift (`translateY(-6px)`). |
| `spatial-sheen` | Liquid light sweep on hover (`::after` skew gradient slides from -60% → 120%). |
| `spatial-rise` / `-pop` | Entrance animations (rise 32px + scale 0.98 → 0; pop scale 0.9 + rotateX(10deg) → 0). |
| `spatial-nav` | Floating glass-pill navigation. |
| `spatial-divider` | 1px gradient divider with depth. |
| `gradient-navy` | 3-stop navy gradient (`#081428` → `#0c1e3c` → `#132d52`) — default dark-section background. |
| `divider-gold` | 1px gold-fade divider (`transparent` → `rgba(201,168,76,.3)` → `transparent`). |

**Accessibility & fallbacks:** All three pillars ship with `@media (prefers-reduced-motion: reduce)` overrides (float / tilt / sheen / rise / pop animations disabled, transforms reset to none) and `@supports not (backdrop-filter)` solid-bg fallbacks (e.g. `liquid-glass` → `rgba(255,255,255,.92)`, `liquid-glass-dark` → `rgba(12,30,60,.92)`). The `glass-hover` transition is also disabled under reduced motion.

### 7.6 Dark Mode (NOT wired)

| Component | Status |
|-----------|--------|
| `next-themes` package | Installed (^0.4.6) |
| `useTheme` import | In `src/components/ui/sonner.tsx` |
| `suppressHydrationWarning` on `<html>` | Set in `layout.tsx` |
| `.dark` CSS variant | Defined in `globals.css` |
| **`ThemeProvider` mounted** | **NO** — `AppProviders.tsx` only wraps `ClerkProvider` + `PostHogProvider` + `AuthProvider`. No `ThemeProvider`. |
| Theme toggle UI | None |

**Result:** Dark mode is dead code. The `.dark` class is never applied to `<html>`. This is a P0 gap from audit Task 1-c — either remove the dark-mode scaffolding or wire `ThemeProvider` + add a toggle.

### 7.7 Other Frontend Issues (from audit Task 1-c)

- **Dead components** (~690 lines): `AskInfinityChat` (HomePageClient 3394-3561), `LandingIntakeForm.tsx` (15 lines), standalone `AIChatWidget.tsx` (115 lines), `PaymentSuccess.tsx` (145 lines), `PaymentCancel.tsx` (98 lines), `ErrorBoundary.tsx` (121 lines — not wired in AppProviders), `LoadingSkeleton.tsx` (62 lines).
- **Dead imports** in `HomePageClient.tsx`: `ArrowLeft`, `Heart`, `Tabs`, `TabsContent`, `TabsList`, `TabsTrigger`, `Progress`, `Switch`.
- **Dead buttons** (no onClick): LeadsView "New Lead" (line 1698), DocumentsView eye/download (lines 2092, 2096), AnalyticsView "Generate Report" (line 2848), AnalyticsView "Export" (line 2958).
- **`tailwind.config.ts` is dead** — Tailwind v4 ignores it (uses `@theme` in `globals.css`). The `hsl(var(--token))` syntax doesn't match the `oklch()` tokens.
- **Clerk routes (`/sign-in`, `/sign-up`) will crash** — import Clerk components unconditionally but Clerk is disabled.
- **⌘K hint misleading** — search input shows `<kbd>⌘K</kbd>` but no keydown listener.
- **Notifications + user-menu dropdowns don't close on click-outside** — only via X button.
- **No global 401 interceptor** — when access token expires, workbench silently shows empty data instead of bouncing to login.
- **Touch target violations** — multiple icon-only buttons at 28-32px (below 44px minimum).
- **Framer Motion unused** — `^12.23.2` installed (~80KB), project uses GSAP instead. Zero imports of `motion`, `AnimatePresence`, or `useAnimate`.

### 7.8 Landing Page Components (`LandingPage.tsx`)

The public homepage renders `LandingPage.tsx` when `isAuthenticated=false`. It is composed of stacked sections that all apply the three-pillar design language (§7.5). The two redesigned sections of interest:

#### `ShowcaseCarouselSection` (at `#showcase`)

A liquid-glass product showcase cycling device-mockup slides — the attorney dashboard (landscape, 16:10) plus 4 mobile-app screens (portrait, 9:16).

| Aspect | Implementation |
|--------|----------------|
| Carousel lib | shadcn `Carousel` / `CarouselContent` / `CarouselItem` / `CarouselPrevious` / `CarouselNext` / `CarouselApi` (wraps `embla-carousel-react`). |
| Slide data | DB-driven via `GET /api/showcase-slides` (`ShowcaseSlide` model — §4.2 Section 11). Falls back to a static `showcaseSlides` array (5 slides, the orphaned `/images/campaign/{dashboard.svg,app-1..4.png}` assets) when the API is unreachable or returns no rows. |
| Slide frame | Each slide is wrapped in a navy `bg-[#0c1e3c]` device-mockup frame with `ring-1 ring-white/15` + `shadow-2xl shadow-black/40` + 2xl radius. Portrait slides cap at `max-w-[300px] sm:max-w-[340px]` with `aspect-[9/16]`; landscape slides cap at `max-w-3xl` with `aspect-[16/10]`. The frame styling matches the `liquid-glass-dark` treatment (navy gradient + edge highlight). |
| Caption | Gradient scrim (`from-black/80 via-black/30 to-transparent`) over the bottom third; `<figcaption>` with white title + 75%-alpha subtitle. |
| Liquid-glass sweep | A `liquid-glass-sweep` sheen plays across the frame on hover/focus (`group` + `liquid-glass-sweep-host`). |
| Auto-rotate | `setInterval` every **4.5s** → `api.scrollNext()`. Pauses on `mouseenter`/`focus` and resumes on `mouseleave`/`blur` via a `pausedRef` (accessibility: WCAG 2.2.2 Pause/Stop/Hide). |
| Embla opts | `{ align: 'center', loop: true }`. |
| Prev / Next | Gold (`#c9a84c`) 36px round buttons with navy icons, hover gold-light (`#dfc475`). Positioned at the edges on mobile, `-left-14` / `-right-14` on `sm+`. |
| Dot indicators | Gold progress-bar style — active = 36px `linear-gradient(90deg, #c9a84c, #dfc475)`; inactive = 16px `rgba(255,255,255,.18)`. `role="tablist"` with `aria-label="Showcase slides"`; each dot is a `<button>` with `aria-label="Go to slide N"` + `aria-current={current===i}`. Clicking calls `api.scrollTo(i)`. |
| Section semantics | `<section id="showcase">` with `aria-label="Infinity Legal platform showcase"` on the `<Carousel>` (role defaults to `region`). Keyboard arrow navigation is provided by embla's default keydown handler. |
| Backdrop | `bg-gradient-to-b from-[#0c1e3c] to-[#081428]` (= `gradient-navy`) with two `bg-[#c9a84c]/[0.05]` ambient blur orbs (gold ambient glow). |
| Insertion point | Rendered after `<PlatformBentoSection />` and before the AI intake section. |

#### `PricingSection` (at `#pricing`)

A `bento-grid` of three pricing-plan cards with a billing toggle. Live data from `/api/pricing`.

| Aspect | Implementation |
|--------|----------------|
| Data | `useEffect` fetch of `/api/pricing` → filters `is_active` + sorts by `sort_order`. Loading state shows 3 animated `bento-cell bento-md spatial-glass` skeletons; error state shows a `spatial-glass` retry card. |
| Billing toggle | `spatial-glass` pill with two buttons — Monthly / Annual (annual shows a gold `-15%` label). Toggles `billing` state between `'monthly'` and `'annual'`; monthly price displayed = `price_monthly`, annual = `Math.round(price_annual / 12)` (with "Billed {currency} {price_annual}/year" sub-line). |
| Card layout | Each plan = `bento-cell spatial-bento spatial-light p-7 spatial-rise` with a staggered `animationDelay: ${i * 0.1}s`. Non-popular plans use `bento-md`; popular plan upgrades to `bento-lg bento-tall spatial-sheen`. |
| Popular plan | `spatial-depth-glow` shadow + `ring-2 ring-[#c9a84c]/30` + gold "MOST POPULAR" pill badge (`-top-3 left-1/2 -translate-x-1/2`, gradient `from-[#c9a84c] to-[#a88832]`, navy text). This is the `liquid-glass-gold` treatment in composed form. |
| Card content | Plan name (navy bold) + description (muted) + price (4xl navy bold with currency + `/mo`) + `spatial-divider` + features list (gold `CheckCircle2` icons) + CTA button. Popular CTA = gold gradient `from-[#c9a84c] to-[#a88832]` with `spatial-depth-1`; non-popular CTA = solid navy. |
| Hover | `spatial-bento` base lifts the card `translateY(-6px)` on hover with an easing shadow bloom; `spatial-sheen` adds a diagonal light sweep on the popular plan. |
| Backdrop | `spatial-orb spatial-orb-gold spatial-float-slow` ambient glow (450×450, top 20%, left -5%) behind the grid. |
| Section header | `spatial-glass` "PRICING" pill badge with gold `Zap` icon, navy headline "Simple, transparent pricing.", muted sub-text. |

---

## 8. Deployment & Infrastructure

### 8.1 Primary Deployment: Vercel

| Setting | Value |
|---------|-------|
| Platform | Vercel (Next.js native) |
| Framework preset | Next.js |
| Build command | `prisma generate && next build` (from `vercel.json`) |
| Install command | `bun install` |
| Region | `lhr1` (London — closest Vercel region to South Africa) |
| Node.js version | 20.x (Vercel default) |
| Output | `.next/` (Next.js standalone build) |

> **Note on region:** `lhr1` (London) is closer to South Africa than `iad1` (Washington DC, the previous region) but Vercel does not have a Cape Town or Johannesburg region. Neon Postgres region should match (`aws-ap-southeast-2` Sydney is closest to lhr1 with lowest latency from SA, or `aws-eu-west-1` Ireland for EU compliance). For SA-only deployments, consider self-hosting on a Cape Town VPS (Hetzner `cpt1`) for lower latency.

### 8.2 Database: Neon Postgres

| Setting | Value |
|---------|-------|
| Provider | Neon (serverless Postgres) |
| Connection | Pooled via PgBouncer (`?pgbouncer=true&connection_limit=1`) |
| Connection string env | `DATABASE_URL` |
| Direct connection env | `DIRECT_URL` (for migrations — currently unused) |
| Auto-scaling | Yes (Neon serverless) |
| Point-in-time recovery | Yes (Neon PITR) |
| Branching | Yes (Neon branches for preview environments) |

### 8.3 Build Pipeline

```
1. bun install                          (postinstall: prisma generate)
2. prisma generate                      (generates @prisma/client from schema.prisma)
3. prisma migrate deploy                (applies migrations — currently no migration files exist)
4. next build                           (compiles Next.js app)
5. Vercel deploys to lhr1 region        (Edge + serverless functions)
```

> **P2 gap:** No migration files exist. Schema sync uses `prisma db push` (developer runs locally). `prisma migrate deploy` in the build pipeline is a no-op. Adopt `prisma migrate dev` to create baseline migration from current schema (see §10).

### 8.4 Self-Healing / Bootstrap

**Pricing plans:** Seeded by `prisma/seed.ts` (`bun run db:seed`). Three plans (Civil, Labour, Extensive) + slug-migration cleanup. Idempotent — updates existing plans if they exist.

**Bootstrap admin:** Seeded by `prisma/seed.ts`. Single `managing_director` account:
- Email: `tidimalo@infinitylegal.org`
- Password: `Tidimalo@2025!`
- Purpose: Keeps platform accessible when Clerk auth keys are not configured. **Delete after Clerk is enabled.**

> **Note:** The task brief mentioned `ensureBootstrapUsers() in /api/auth/login` — this function **does not exist** in the codebase. Bootstrap happens via `bun run db:seed` (manual), not on every login. This is documented accurately here.

### 8.5 Environment Variables

35+ env vars across 9 integration categories (see `.env.example`, 108 lines). Full reference:

| Category | Variables |
|----------|-----------|
| **0. Core** | `DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `ENCRYPTION_KEY`, `NODE_ENV` |
| **1. Sentry** | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_RELEASE` |
| **2. Resend / SMTP** | `RESEND_API_KEY`, `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` |
| **3. Stripe** | `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_CIVIL`, `STRIPE_PRICE_LABOUR`, `STRIPE_PRICE_EXTENSIVE` |
| **4. Clerk** | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL`, `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` |
| **5. Upstash** | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |
| **6. Pinecone** | `PINECONE_API_KEY`, `PINECONE_INDEX_NAME` |
| **7. PostHog** | `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST` |
| **8. PayFast** | `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, `PAYFAST_PASSPHRASE`, `PAYFAST_MODE` (`sandbox` \| `live`) |
| **9. Twilio** | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` |

Plus implicit `JWT_SECRET` (falls back to `ENCRYPTION_KEY` or dev constant).

### 8.6 Alternative: Docker + k8s

`Dockerfile` (32 lines) + `k8s/*.yaml` (7 files) + `scripts/deploy.sh` (25 lines) + `Caddyfile` (23 lines) exist as an alternative self-hosted deployment path.

**P2 gap:** `k8s/deployment.yaml` still mounts a SQLite PVC at `/app/db` — incompatible with the Neon Postgres reality. The manifests are stale and need updating (remove PVC, add Neon connection secret) before they can be used.

### 8.7 Local Development

```bash
# Clone + install
git clone <repo>
cd my-project
bun install

# Configure env
cp .env.example .env
# Edit .env: set DATABASE_URL (Neon), JWT_SECRET, ENCRYPTION_KEY

# Sync schema + seed
bun run db:push
bun run db:seed

# Start dev server
bun run dev    # → http://localhost:3000

# Bootstrap admin login
# Email: tidimalo@infinitylegal.org
# Password: Tidimalo@2025!
```

---

## 9. Observability

### 9.1 Sentry (Error Tracking)

| Aspect | Implementation |
|--------|---------------|
| Package | `@sentry/nextjs` ^10.66.0 |
| Config | `sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts` |
| Integration | `withSentryConfig` wraps `next.config.ts` |
| Source maps | Uploaded only when `SENTRY_AUTH_TOKEN` set |
| Conditional | Initializes only when `SENTRY_DSN` present |
| Capture | Automatic for unhandled errors; manual via `Sentry.captureException()` |

### 9.2 PostHog (Product Analytics)

| Aspect | Implementation |
|--------|---------------|
| Package | `posthog-js` (browser) ^1.404.0, `posthog-node` (server) ^5.45.2 |
| Provider | `PostHogProviderWrapper` in `AppProviders.tsx` (conditional) |
| Conditional | Initializes only when `NEXT_PUBLIC_POSTHOG_KEY` present |
| Autocapture | Disabled (`autocapture: false`) — explicit `track()` calls only |
| Session recording | Enabled (`disable_session_recording: false`) |
| Pageview / pageleave | Auto-captured |

### 9.3 AuditLog (DB-Level Audit Trail)

`AuditLog` model + `createAuditLog()` in `src/lib/audit.ts`. Records `user_id`, `action`, `resource_type`, `resource_id`, `details` (Json), `severity`, `session_id`, `ip_address`, `user_agent`. Indexed for query by action+date, user+date, resource, severity, session, date.

**Gap:** No `/api/audit-logs` route and no admin UI to view audit logs. The table is effectively write-only from the running app's perspective.

### 9.4 Console Logging

Structured prefixes throughout the codebase:
- `[BootstrapSeed]` — `prisma/seed.ts`
- `[LocalAuth]` — `src/lib/local-auth.ts`
- `[Stripe]` — `src/lib/stripe.ts`
- `[PayFast]` — `src/lib/payfast.ts`
- `[Communications]` — `src/lib/email-service.ts`, `src/lib/sms-service.ts`
- `[Audit]` — `src/lib/audit.ts`

**P1 gap:** `/api/payfast/notify` logs the full ITN payload (including customer email, phone, name) to stdout — PII leak to Vercel logs. Should wrap in `redactPII()` before logging.

### 9.5 Vercel Analytics

Not configured. Vercel's built-in Web Analytics + Speed Insights are available but not enabled in `next.config.ts`.

---

## 10. Known Technical Debt & Migration Plan

Catalogued from audit Tasks 1-b (backend) and 1-c (frontend). Priorities: P0 (critical, fix now), P1 (high, fix before real client data), P2 (medium, code quality), P3 (low, cleanup).

### 10.1 P0 — Critical (fix immediately)

| # | Issue | File | Fix |
|---|-------|------|-----|
| 1 | `/api/auth/auto-confirm` Prisma OR-clause bug — can auto-confirm arbitrary users' emails | `src/app/api/auth/auto-confirm/route.ts:53-63` | Build OR clause conditionally; only include provided fields. |
| 2 | `/api/auth/reset-password` doesn't filter by `purpose='password_reset'` | `src/app/api/auth/reset-password/route.ts:54-61` | Add `purpose: 'password_reset'` to the where clause. |
| 3 | `/api/auth/forgot-password` doesn't set `purpose='password_reset'` on OTP record | `src/app/api/auth/forgot-password/route.ts:67-76` | Set `purpose: 'password_reset'` when creating OtpVerification. |
| 4 | `/api/subscriptions` POST allows any user to subscribe to any plan without payment | `src/app/api/subscriptions/route.ts:109-311` | Require admin role OR only create `status: 'trial'` pending webhook confirmation. |
| 5 | `/api/admin/seed-staff` returns plain-text passwords in API response | `src/app/api/admin/seed-staff/route.ts:157-168` | Generate random temp passwords; email them to staff; never return passwords in response. |
| 6 | Forgot-password UI link missing from LoginScreen | `src/components/LoginScreen.tsx` | Add "Forgot password?" link → forgot-password flow UI. |
| 7 | CommunicationsView Settings tab exposes infra config to clients | `src/components/CommunicationsView.tsx` | Gate Settings tab behind `isManagement` (computed but never used). |
| 8 | Dark mode is dead code (ThemeProvider not mounted) | `src/components/providers/AppProviders.tsx` | Mount `ThemeProvider` from `next-themes` + add toggle UI. |
| 9 | PayFast success/cancel routes return inline HTML, not the polished React components | `src/app/api/payfast/success/route.ts`, `src/app/api/payfast/cancel/route.ts` | Wire `PaymentSuccess.tsx` and `PaymentCancel.tsx` as route components. |

### 10.2 P1 — High (fix before handling real client data)

| # | Issue | File | Fix |
|---|-------|------|-----|
| 10 | `encrypt()` from `security.ts` never called — POPIA-sensitive fields in plaintext | `src/lib/security.ts:149` + `schema.prisma:60, 47, 81, 82, 219, 868-869, 1130-1131` | Wire `encrypt()`/`decrypt()` to `User.id_number`, `User.phone`, `User.emergency_contact`, `User.next_of_kin`, `Client.id_number`, `ContactMessage.email/phone`, `CommunicationLog.recipient_email/recipient_phone`. |
| 11 | 19 money fields use `Float` instead of `Decimal` | `schema.prisma:66, 228, 287-288, 353, 372-376, 415, 417-418, 448, 496-498, 623, 696, 812, 834, 1016` | Migrate to `@db.Decimal(12, 2)` for amounts, `@db.Decimal(5, 2)` for percentages. Coordinated schema + API refactor. |
| 12 | `/api/communications/send` auth too permissive (any staff can send to anyone) | `src/app/api/communications/send/route.ts:29` | Require specific roles (managing_director, systems_admin, attorney, paralegal). Add audit log. |
| 13 | `/api/messages` POST has no sanitization, no audit log, no recipient validation | `src/app/api/messages/route.ts:74-135` | Add `sanitizeString()` to subject/content; validate recipient_id exists and is staff (for client→staff); call `createAuditLog()`. |
| 14 | `/api/payfast/notify` logs full ITN payload (PII leak) | `src/app/api/payfast/notify/route.ts:32` | Wrap in `redactPII()` from `security.ts`. |
| 15 | `/api/webhooks/clerk` uses `request.json()` not `request.text()` (breaks svix sig) | `src/app/api/webhooks/clerk/route.ts:35-36` | Use `await request.text()` for raw body. |
| 16 | `/api/communications/verify` doesn't set `purpose` on OTP record | `src/app/api/communications/verify/route.ts` | Set `purpose: 'email_verification'`. |
| 17 | `WebhookEvent` model not wired into webhook routes (idempotency) | `src/app/api/stripe/webhook/route.ts`, `src/app/api/payfast/notify/route.ts`, `src/app/api/webhooks/clerk/route.ts` | Insert `WebhookEvent` row at start; check for existing `[provider, event_id]` before processing. |
| 18 | In-memory rate limiting breaks on serverless | `src/lib/security.ts:17-71` | Wire `Upstash Redis` (`src/lib/upstash.ts` already present) into `RateLimiter.check()`. |
| 19 | JWT_SECRET dev fallback is a known constant | `src/lib/local-auth.ts:19` | Throw in production if `JWT_SECRET` unset; log loud warning in dev. |
| 20 | Dead buttons in core views (LeadsView New Lead, DocumentsView eye/download, AnalyticsView Generate Report + Export) | `src/components/HomePageClient.tsx:1698, 2092, 2096, 2848, 2958` | Wire onClick handlers or remove buttons. |
| 21 | No onboarding after signup — users land in empty workbench | `src/components/HomePageClient.tsx` | Add guided tour / profile-completion step / plan-selection prompt. |
| 22 | AI features marketing ≠ reality (`/api/ai/memo`, `/api/ai/summarize` have no UI) | `src/components/HomePageClient.tsx`, `src/components/LandingPage.tsx:472` | Either remove the marketing claim or build the UI consumers. |
| 23 | Leads cannot be converted to clients from UI | `src/components/HomePageClient.tsx:1644-1794` | Add "Convert to Client" button on lead cards → POST `/api/leads/[id]/convert`. |

### 10.3 P2 — Medium (code quality & schema hygiene)

| # | Issue | Fix |
|---|-------|-----|
| 24 | Missing indexes (`Document.parent_document_id`, `Case.case_number`, `Case.next_deadline`, `UserSubscription.trial_ends_at`/`cancelled_at`) | Add `@@index` entries. |
| 25 | Missing `@unique` constraints on payment-idempotency fields (`PaymentRecord.stripe_event_id`, `[provider, provider_payment_id]`, `payfast_payment_id`, `Refund.payfast_refund_id`) | Change `@@index` to `@@unique`. |
| 26 | `/api/contact` stores in `CommunicationLog` instead of `ContactMessage` model | Migrate to `ContactMessage` (schema designed for it). |
| 27 | `/api/backup` stores in `AuditLog` instead of `BackupRecord` model | Migrate to `BackupRecord` (schema designed for it). |
| 28 | Soft-delete columns missing on `Document`, `Client`, `IntakeSubmission`, `User` | Add `deleted_at DateTime?` to each. |
| 29 | Response format inconsistent across routes | Standardise on `apiResponse`/`apiError` everywhere. |
| 30 | `getDashboardStats` loads all cases into memory | Use Prisma `groupBy`. |
| 31 | Native Postgres enums for ~30 enum-like String fields | Coordinated migration: create enum types, alter columns, remove `/// CHECK:` comments. |
| 32 | Adopt `prisma migrate` (no migration files exist, only `db push`) | Create baseline migration from current schema via `prisma migrate dev --name baseline`. |
| 33 | Fix `k8s/deployment.yaml` (still mounts SQLite PVC) | Remove PVC; reference Neon connection via Secret. |
| 34 | Mount `ThemeProvider` (already in P0 #8) | — |
| 35 | `tailwind.config.ts` is dead (Tailwind v4 uses `@theme` in CSS) | Delete file OR migrate its content into `@theme` block in `globals.css`. |
| 36 | Clerk routes (`/sign-in`, `/sign-up`) will crash when Clerk disabled | Add `isClerkEnabled` guard or remove routes. |
| 37 | ⌘K hint misleading (no keydown listener) | Wire shortcut or remove `<kbd>` hint. |
| 38 | Notifications + user-menu dropdowns don't close on click-outside | Wire `onBlur`/outside-click handlers. |
| 39 | Touch target violations (icon-only buttons at 28-32px) | Increase to `h-10 w-10` minimum. |
| 40 | No password visibility toggle / strength meter on LoginScreen | Add eye-icon toggle + strength meter. |
| 41 | No session-expiry handling (401 → silent empty data) | Add global 401 interceptor that bounces to LoginScreen. |
| 42 | Tasks cannot be marked complete / edited from UI | Replace decorative `<div>` checkbox with real `<input type="checkbox">` + PATCH `/api/tasks/[id]`. |
| 43 | Cases table has no detail view (rows not clickable) | Add case detail view with timeline, documents, tasks, consultations. |
| 44 | Documents eye/download buttons non-functional | Wire to actual file viewer / download endpoint. |
| 45 | Inconsistent form controls (raw `<select>`, `<input type="datetime-local">`, `<input type="checkbox">` instead of shadcn) | Replace with shadcn `Select`, `Calendar+Popover`, `Checkbox`. |
| 46 | `bg-slate-50` hardcoded in HomePageClient main container | Use `bg-background` token. |
| 47 | No markdown rendering in AI chat responses | Use `react-markdown` (already a dep). |
| 48 | Hover-only actions on StaffPortal | Always show email/call buttons on mobile. |
| 49 | No billing history UI for subscriptions | Add billing history view + `/api/invoices` + `/api/payments` routes. |
| 50 | No confirmation dialog on sign-out | Add `AlertDialog` before `signOut()`. |
| 51 | Missing CRUD routes: `/api/invoices/*`, `/api/payments/*`, `/api/time-entries/*`, `/api/audit-logs/*`, `/api/cases/[id]/parties/*`, `/api/cases/[id]/privileged-notes/*`, `/api/documents/[id]/share` | Build the routes per the existing Prisma models. |

### 10.4 P3 — Low (cleanup)

| # | Issue | Fix |
|---|-------|-----|
| 52 | Dead lib modules: `db-queries.ts` (466 lines), `pocketbase.ts` (220 lines), `pb-client.ts` (187 lines), `audit-pb.ts` (100 lines) | Delete — leftovers from PocketBase architecture. |
| 53 | Dead `AdminSession` model in schema | Remove or implement. |
| 54 | Redundant `@@index` on `@unique` columns (5 instances) | Remove redundant indexes. |
| 55 | File-size fields use `Int` (overflow >2.1GB) | Change `Document.file_size`, `BackupRecord.size_bytes` to `BigInt`. |
| 56 | Tags/specialization fields use `Json` instead of Postgres-native `String[]` | Migrate (coordinated with enum migration). |
| 57 | Stale SQLite comments in `db.ts`, `audit.ts`, `payfast.ts`, `.env.example` (`DATABASE_URL=file:...`) | Update to reflect Neon Postgres. |
| 58 | `trackApiEvent`/`logError` no-ops in `audit.ts` | Implement (add `ApiAnalytics` model) or remove. |
| 59 | Dead routes: `/api/translate`, `/api/paralegal`, `/api/hr`, `/api/sales`, `/api/management`, `/api/communications/verify` | Wire to UI or delete. |
| 60 | Dead React components (~690 lines): `AskInfinityChat`, `LandingIntakeForm`, `AIChatWidget` (standalone), `PaymentSuccess`, `PaymentCancel`, `ErrorBoundary`, `LoadingSkeleton` | Delete. |
| 61 | Dead imports in `HomePageClient.tsx`: `ArrowLeft`, `Heart`, `Tabs`, `TabsContent`, `TabsList`, `TabsTrigger`, `Progress`, `Switch` | Remove. |
| 62 | Framer Motion unused dependency (~80KB) | Remove from `package.json` OR migrate GSAP usage to Framer Motion. |
| 63 | `Consultation.client_id` references `User.id` not `Client.id` | Normalize in a future refactor. |
| 64 | `ConsentLog` has no `revoked_at` field | Add `revoked_at DateTime?` for consent withdrawal tracking. |
| 65 | Carousel auto-advances with no pause on hover/focus | The landing-page `ShowcaseCarouselSection` (`#showcase`) now pauses its 4.5s auto-rotate on `mouseenter`/`focus` and resumes on `mouseleave`/`blur` via a `pausedRef` (also auto-disables when `count <= 1`). See §7.8. The `LoginScreen` hero carousel (5s auto-rotate, 3 text slides) still auto-advances without pause — gap remains for that surface. | Partial — showcase fixed; LoginScreen still open. |
| 66 | No "remember me" / biometric / WebAuthn | Future enhancement (see PRD §10.1). |

### 10.5 Migration Plan (sequenced execution)

**Phase 1 — Stabilise (P0, weeks 1-2):**
1. Fix 5 P0 security bugs (auto-confirm, reset-password, forgot-password, subscriptions POST, seed-staff).
2. Wire IDOR ownership checks on documents/tasks routes (verify).
3. Wire WebhookEvent idempotency into all 3 webhook routes.
4. Add Forgot-password UI to LoginScreen.
5. Gate CommunicationsView Settings tab behind `isManagement`.
6. Mount ThemeProvider + add theme toggle.
7. Wire PaymentSuccess/PaymentCancel React components.

**Phase 2 — POPIA + Money (P1, weeks 3-4):**
1. Wire `encrypt()` to POPIA-sensitive fields (coordinated with data backfill script).
2. Migrate money fields Float → Decimal (migration + API update + backfill).
3. Tighten `/api/communications/send` + `/api/messages` authorization.
4. Wire Upstash Redis for rate limiting.
5. Redact PII in `/api/payfast/notify` logs.
6. Fix `/api/webhooks/clerk` to use `request.text()`.
7. Wire AI memo + summarize UI. Add Leads convert button. Add onboarding wizard.

**Phase 3 — Hygiene (P2, weeks 5-8):**
1. Add missing indexes + unique constraints.
2. Migrate `/api/contact` to `ContactMessage`. Migrate `/api/backup` to `BackupRecord`.
3. Add `deleted_at` soft-delete columns.
4. Standardise response format.
5. Fix `getDashboardStats` to use `groupBy`.
6. Native Postgres enums migration (coordinated).
7. Adopt `prisma migrate` (baseline migration).
8. Fix k8s manifests.
9. Delete `tailwind.config.ts`. Guard Clerk routes. Wire ⌘K. Click-outside handlers. Touch-target fixes. 401 interceptor. Case detail view. Tasks complete UI. Documents download UI.
10. Build missing CRUD routes (invoices, payments, time-entries, audit-logs, case-parties, privileged-notes, document-shares).

**Phase 4 — Cleanup (P3, weeks 9-10):**
1. Delete dead lib modules + dead components + dead imports.
2. Remove Framer Motion (or migrate).
3. Update stale comments.
4. Remove redundant indexes + dead `AdminSession` model.
5. BigInt for file sizes. `String[]` for tags. `ConsentLog.revoked_at`.

---

*End of TRD. For product vision, see `docs/PRD.md`. For operational change log, see `worklog.md`.*
