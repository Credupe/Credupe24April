# Credupe – Individual Unsecured Loans Marketplace

## Original requests
1. Load the preview from the repo; keep language & code structure unchanged.
2. Enhance existing platform per "Credupe Complete Development Brief" (unified unsecured-loan journey, lender marketplace, admin, partner module). Keep existing UI/stack (Next.js + Tailwind/shadcn, Hono on Cloudflare Workers + D1 + Drizzle). User choices: keep codebase structure per doc (Tailwind), backend in existing Hono+D1 API, all 5 phases, hide secured-loan pages completely, simulated bureau labelled as test.

## Architecture (unchanged stack)
- Web: Next.js 16 app/ → screens/ (alias @/pages), components/, lib/credupe-api.ts
- API: api/src (Hono). New: modules/ul-journey.ts (/api/v1/ul), modules/ul-admin.ts (/api/v1/admin/ul), modules/partner-program.ts (/api/v1/partner-program), lib/ul.ts (matching engine, PII AES-GCM, status/notification/commission engine)
- DB: migration api/migrations/0011_unsecured_loans.sql (loan_purposes, ul_applications, ul_bureau_reports, ul_offers, ul_status_history, ul_handoffs, partner_doc_requirements, agreement_templates, partner_agreements, commission_rate_cards, partner_commission_ledger, partner_payout_runs, partner_change_requests; ALTERs on lenders, users.admin_role, partner_profiles). Local seed: api/scripts/seed.sql
- New secret: PII_ENCRYPTION_KEY (api/.dev.vars locally; must be set as Worker secret in staging/prod)
- Preview launchers: /app/frontend (yarn start → next dev), /app/backend/server.py (wrangler dev + proxy)

## Implemented (2026-12-16)
- Homepage hero "One Loan. Every Purpose.", ₹50k–₹15L range, configurable purpose cards (all → /apply?purpose=), LSP trust/disclosure strip with live lenders
- /apply unified journey: mobile OTP → basic (PAN encrypted, hash) → requirement → bureau consent (SIMULATED, versioned consent record) → matching (eligible / needs info / ineligible) → offers comparison → consent to share → handoff (API/redirect/manual, idempotent) ; resume, returning customer pre-fill & top-up, duplicate/fraud flags, referral ?ref= first-touch attribution
- Customer dashboard: applications + timeline, pending actions, active loans (post-disbursement), notifications, profile, withdraw
- Admin: Overview/MIS with filters, lender performance, purpose distribution, stale SLA; applications (detail, status update, attribution correction, CSV export); lender config (eligibility rules, integration mode, fees, SLA, webhook secret); purposes; users & roles (6 roles, sensitive-data restriction); partners (review, doc verify, status workflow 11 states, remarks, audit, change requests, KYC checklist & agreement versioning); commissions (versioned rate cards, ledger approve/reverse, payout runs maker-checker, CSV export)
- Partner: 7-step onboarding by partner type at /partner-gateway (auto-save, dynamic docs, NDA+Referral acceptance w/ IP/timestamp/hash, bank w/ IFSC/name-match); CRP000001 IDs; dashboard tabs Overview+funnel, Customers & Leads (refer customer), Referral (link/QR/WhatsApp/SMS/email), Earnings & Payouts, Documents & Agreements, Profile change requests
- Secured loan pages (home, LAP, car, used car, two-wheeler, gold) + old personal-loan redirect to /unsecured-loans; removed from nav/footer/search/cards

## Update (2026-12-16, round 3)
- Platform now offers ONLY Individual Unsecured Loans: removed Education/Business/Micro/Personal/secured loan pages, Credit Cards, Loan Intelligence, study-abroad/study-in-India pages (routes deleted; old URLs redirect to /unsecured-loans, other calculators → /calculators)
- Navbar/footer/search/homepage/contact/partner dashboard/mobile app lists cleaned; backend accepts only PERSONAL_LOAN (ACTIVE_LOAN_TYPES) for new leads, legacy applications and products; UI-config toggles for removed products dropped
- Login credentials panel (components/DemoCredentials.tsx) under /login, /employee-login, /apply mobile step, /partner-gateway; hide with NEXT_PUBLIC_HIDE_DEMO_CREDENTIALS=true

## Update (round 4)
- Added unsecured/personal loan content modelled on credupe.com: data/unsecuredLoanContent.ts + components/ul/UlInfoSections.tsx, UlDetailsSections.tsx, UlFaqs.tsx. /unsecured-loans now has what-is + at-a-glance, features & benefits, eligibility, documents, rates/fees/charges + sample EMIs + live lender terms, how it works, EMI calculator, tips, CTA, 12 FAQs. Homepage shows intro, features, steps, eligibility/docs and 6 FAQs.

## Update (round 5)
- Removed My Portfolio tab + page (/portfolio → /customer-dashboard) and Employee Login tab + page (/employee-login → /login; employees/admins sign in at /login)
- Navbar "Partner Login" replaced with highlighted "Become Our Partner" → /partner-gateway (7-step onboarding; existing partners use the login link there)

## Mocked / simulated
- CIBIL bureau pull (deterministic simulated score), PAN verification (format only), bank verification (format + name match), e-sign (click-accept with audit), API lender handoff without apiEndpoint (SIM reference), SMS OTP in non-prod (123456)

## Backlog
- P0: real bureau (CIC) integration, real PAN/bank (penny-drop) verification, Aadhaar e-sign provider, real lender API adapters
- P1: KFS display from lender, cooling-off tracking, SMS/WhatsApp/email notification templates, regional languages
- P2: drizzle meta snapshot regeneration for 0011, mobile app (Expo) parity


## Dec 2026 — Enhancement round (10 areas)
- Credit fetch experience (CreditFetch.tsx): staged animation, gauge, honest "bureau not connected" state + retry; simulated scores never shown
- Configurable promo banner (site_settings promo_banner; admin editor in UI Configs); shown only to customers with no applications
- One-pending-application rule (UI tooltip + API), withdrawal
- Partner onboarding Back navigation
- /employee-dashboard (assigned records only) & /operations-dashboard (full) via /api/v1/ops/*; employees blocked from legacy admin routes
- Partner dashboard home redesign (PartnerHome.tsx, /partner-program/analytics) — awaiting user's reference screenshot
- Signed referral links (HMAC), click tracking, attribution to customer/lead/application
- /calculators 4 interactive calculators; /become-partner page; credit-score page PAN+consent
- Blue/white .dash-blue theme on dashboards only
- Migration 0012_ops_referrals.sql

## Backlog / open points
- P0: Real credit bureau provider (user to choose)
- P1: Referral attribution when customer returns days later on a different device (server-side visitor resolution); legacy unsigned ref links (?ref=CRP000001)
- P1: Atomic DB guard against duplicate pending applications from concurrent tabs
- P2: Ops drawer authenticated document download, pagination, error states, history entries for assignment/doc verify, partner analytics period grouping by disbursement date

## Dec 17 2026
- Customer dashboard: added LoanPurposePromos (Recommended carousel, Explore personal loans icon grid, Personalised offers) below applications; CTAs go to /apply?purpose=<slug>, blocked with exact pending-application message when one is open
- Calculator Quick Navigation reduced to Personal Loan EMI + Personal Loan Eligibility calculators

## Dec 17 2026 — CreduPe Changes.pdf
- Step 6 Lender Journey pop-up (components/apply/lender-journey/*): Plan → Eligibility → Digital KYC details → E-KYC (Aadhaar OTP, location, live selfie / Video KYC) → Review + KFS → Sign & AutoPay → closure; prefilled from application; branded with lender name; progress saved server-side (migration 0013_lender_journey.sql, /api/v1/ul/applications/:id/lender-journey GET/PUT, /complete POST). Aadhaar/e-sign/AutoPay are TEST MODE (OTP 123456), no score shown unless a real bureau report exists
- Credit score page: added 0 (NH) and -1 (NA) score rows; sub-menu tabs now scroll to sections (added SBI CIBIL Score and CIBIL Dispute sections as targets)

## Dec 17 2026 — Post lender-journey completion
- Completing the lender journey now sets the application to APPROVED (test mode), stores EMI summary; Done/close → /customer-dashboard?completed=<id>
- Customer dashboard: "Congratulations! Your loan is approved" banner + "Your recent applications" cards (Approved/Disbursed = success, Rejected = not approved, Withdrawn = cancelled, else in progress) above tabs; promos/explore loans remain below

## Dec 17 2026 — Lender amount limits
- Removed hard-coded ₹50,000–₹15,00,000 mentions (hero, at-a-glance, CTA banner, apply header, become-partner, share message, eligibility row, FAQ)
- Ops dashboard → Lenders tab (Operations/Super Admin only): edit each lender's min/max loan amount (PATCH /api/v1/ops/lenders/:id/amount-limits, audited)
- Matching: lenders whose min/max doesn't cover the requested amount are not shown; requirement validation + apply slider use the combined range of active lenders (GET /api/v1/ul/amount-range)

## Dec 17 2026 — Tenure 1–10 years
- Loan requirement "Tenure (in months)" dropdown: 12–120 months (1–10 years); API validates 12–120; lender-journey plan step offers the same yearly options within the lender's tenure limits
