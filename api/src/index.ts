/**
 * Credupe API — Cloudflare Workers entry point.
 *
 * Layout:
 *   /api/v1/health
 *   /api/v1/auth/*               — register, login, refresh, logout, me, otp/*
 *   /api/v1/users/*              — me, [admin] list
 *   /api/v1/customers/me         — GET/PATCH
 *   /api/v1/partners/me          — GET/PATCH
 *   /api/v1/lenders              — list, [:slug] detail
 *   /api/v1/loan-products        — list + POST /eligibility
 *   /api/v1/quotes               — create, get, share, public-slug, apply
 *   /api/v1/loan-applications    — CRUD + transition
 *   /api/v1/leads                — CRUD, bulk, follow-ups, reassign
 *   /api/v1/documents            — presign, register, mine, verify
 *   /api/v1/notifications        — list, read, read-all
 *   /api/v1/analytics            — admin/funnel, partner/summary
 *   /api/v1/ul                   — unified Individual Unsecured Loan journey
 *   /api/v1/admin/ul             — marketplace admin (MIS, lenders, purposes, partners, payouts)
 *   /api/v1/partner-program      — partner onboarding (7 steps) + partner dashboard
 */
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import type { AppEnv } from "./env";
import { ok, fail } from "./lib/envelope";
import { processScheduledReport } from "./modules/leads-report";

import health from "./modules/health";
import auth from "./modules/auth";
import users from "./modules/users";
import customers from "./modules/customers";
import partners from "./modules/partners";
import lenders from "./modules/lenders";
import loanProducts from "./modules/loan-products";
import quotes from "./modules/quotes";
import loanApplications from "./modules/loan-applications";
import leads from "./modules/leads";
import documents from "./modules/documents";
import notifications from "./modules/notifications";
import analytics from "./modules/analytics";
import uiConfig from "./modules/ui-config";
import partnerOnboarding from "./modules/partner-onboarding";
import partnerDashboard from "./modules/partner-dashboard";
import { feedback, adminFeedback } from "./modules/feedback";
import creditScore from "./modules/credit-score";
import ulJourney from "./modules/ul-journey";
import ulAdmin from "./modules/ul-admin";
import partnerProgram from "./modules/partner-program";
import ops from "./modules/ops";
import ulLenderJourney from "./modules/ul-lender-journey";


const app = new Hono<AppEnv>();

// ── global middleware ────────────────────────────────────────────────────
app.use("*", logger());
app.use("*", secureHeaders({
  xFrameOptions: false,
  crossOriginResourcePolicy: false,
}));
app.use("*", async (c, next) => {
  const origins = (c.env.CORS_ORIGINS || "*").split(",").map((s) => s.trim());
  return cors({
    origin: origins.length === 1 && origins[0] === "*" ? "*" : origins,
    allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["authorization", "content-type", "x-request-id"],
    credentials: false,
  })(c, next);
});

// ── root → version info ──────────────────────────────────────────────────
app.get("/", (c) => ok(c, { name: "credupe-api", version: "1.0.0", runtime: "cloudflare-workers" }));

// ── /api/v1 mount ────────────────────────────────────────────────────────
const v1 = new Hono<AppEnv>();
v1.route("/health", health);
v1.route("/auth", auth);
v1.route("/users", users);
v1.route("/customers", customers);
v1.route("/partners", partners);
v1.route("/lenders", lenders);
v1.route("/loan-products", loanProducts);
v1.route("/admin/loan-products", loanProducts);
v1.route("/quotes", quotes);
v1.route("/loan-applications", loanApplications);
v1.route("/leads", leads);
v1.route("/documents", documents);
v1.route("/notifications", notifications);
v1.route("/analytics", analytics);
v1.route("/ui-config", uiConfig);
v1.route("/partner-onboarding", partnerOnboarding);
v1.route("/partner-dashboard", partnerDashboard);
v1.route("/feedback", feedback);
v1.route("/admin/feedback", adminFeedback);
v1.route("/credit-score", creditScore);
v1.route("/ul", ulJourney);
v1.route("/ul", ulLenderJourney);
v1.route("/admin/ul", ulAdmin);
v1.route("/partner-program", partnerProgram);
v1.route("/ops", ops);

app.route("/api/v1", v1);
app.route("/api/feedback", feedback);
app.route("/api/admin/feedback", adminFeedback);

// ── 404 fallback ─────────────────────────────────────────────────────────
app.notFound((c) => fail(c, 404, "NOT_FOUND", `Route ${c.req.method} ${c.req.path} not found`));

// ── error handler ────────────────────────────────────────────────────────
app.onError((err, c) => {
  console.error("[credupe-api] unhandled error:", err);
  return fail(c, 500, "INTERNAL_ERROR", err instanceof Error ? err.message : String(err));
});

export default {
  fetch: app.fetch,
  async scheduled(event: ScheduledEvent, env: any, ctx: ExecutionContext) {
    ctx.waitUntil(processScheduledReport(env));
  }
};
