/** In-app lender journey (Plan → Eligibility → KYC → Review → Sign & AutoPay). Test mode: no real KYC/e-sign/mandate. */
import { Hono } from "hono";
import { drizzle } from "drizzle-orm/d1";
import { eq, and } from "drizzle-orm";
import type { AppEnv } from "../env";
import { ulApplications, ulOffers, lenders, ulBureauReports } from "../db/schema";
import { ok, fail } from "../lib/envelope";
import { newReferenceNo } from "../lib/ids";
import { requireAuth } from "../middleware/auth";
import { decryptPII, inr, parseConfig, audit, setStatus } from "../lib/ul";

const route = new Hono<AppEnv>();

const ALLOWED = ["tenureMonths", "eligibilityChecked", "kyc", "aadhaarConsent", "aadhaarVerified", "videoKyc", "location", "selfieCaptured", "kfsViewed", "termsAccepted", "agreementSigned", "autopay"];

async function load(c: any) {
  const db = drizzle(c.env.DB);
  const user = c.get("user")!;
  const app = (await db.select().from(ulApplications).where(and(eq(ulApplications.id, c.req.param("id")), eq(ulApplications.userId, user.sub))).limit(1))[0];
  const row = app ? await c.env.DB.prepare("SELECT * FROM ul_lender_journeys WHERE application_id = ?").bind(app.id).first() : null;
  return { db, user, app, row: row as any };
}

const view = (row: any) => row ? { step: row.step, data: JSON.parse(row.data_json || "{}"), agreementId: row.agreement_id, completedAt: row.completed_at } : { step: 1, data: {}, agreementId: null, completedAt: null };

route.get("/applications/:id/lender-journey", requireAuth, async (c) => {
  const { db, app, row } = await load(c);
  if (!app) return fail(c, 404, "NOT_FOUND", "Application not found");
  if (!app.lenderId) return fail(c, 409, "NO_LENDER", "Select a lender first");
  const lender = (await db.select().from(lenders).where(eq(lenders.id, app.lenderId)).limit(1))[0]!;
  const offer = app.selectedOfferId ? (await db.select().from(ulOffers).where(eq(ulOffers.id, app.selectedOfferId)).limit(1))[0] : null;
  const bureau = app.bureauReportId ? (await db.select().from(ulBureauReports).where(eq(ulBureauReports.id, app.bureauReportId)).limit(1))[0] : null;
  const cfg = parseConfig(lender.ulConfigJson);
  const pan = app.panEncrypted ? await decryptPII(c.env.PII_ENCRYPTION_KEY, app.panEncrypted).catch(() => "") : "";
  const [firstName, ...rest] = (app.fullName ?? "").trim().split(/\s+/);
  return ok(c, {
    journey: view(row),
    lender: { name: lender.name, logoUrl: lender.logoUrl, processingFee: cfg.processingFee ?? null, prepaymentCharges: cfg.prepaymentCharges ?? null },
    plan: {
      amountInr: inr(offer?.amountPaise ?? app.amountPaise), ratePct: offer?.rateMinBps != null ? offer.rateMinBps / 100 : (cfg.minRatePct ?? null),
      tenureMonths: offer?.tenureMonths ?? app.tenureMonths, minAmountInr: cfg.minAmountInr ?? null, maxAmountInr: cfg.maxAmountInr ?? null, minTenureMonths: cfg.minTenureMonths ?? 12, maxTenureMonths: cfg.maxTenureMonths ?? 60,
    },
    prefill: {
      firstName: firstName ?? "", lastName: rest.join(" "), dob: app.dob, gender: app.gender, email: app.email, pan,
      employment: app.employmentCategory, pincode: app.pincode, city: app.city, state: app.state, mobile: app.mobile,
    },
    bureau: bureau && !bureau.isSimulated ? { score: bureau.score, bureau: bureau.bureau } : null,
    applicationNo: app.applicationNo,
  });
});

route.put("/applications/:id/lender-journey", requireAuth, async (c) => {
  const { app, row } = await load(c);
  if (!app || !app.lenderId) return fail(c, 404, "NOT_FOUND", "Application not found");
  if (row?.completed_at) return fail(c, 409, "COMPLETED", "This lender journey is already complete");
  const body = await c.req.json().catch(() => ({}));
  const step = Math.min(6, Math.max(1, Number(body?.step) || 1));
  const merged = { ...(row ? JSON.parse(row.data_json || "{}") : {}) };
  for (const k of ALLOWED) if (body?.data && k in body.data) merged[k] = body.data[k];
  await c.env.DB.prepare(
    "INSERT INTO ul_lender_journeys (application_id, step, data_json) VALUES (?, ?, ?) ON CONFLICT(application_id) DO UPDATE SET step = excluded.step, data_json = excluded.data_json, updated_at = CURRENT_TIMESTAMP",
  ).bind(app.id, step, JSON.stringify(merged)).run();
  return ok(c, { step, data: merged, agreementId: null, completedAt: null });
});

route.post("/applications/:id/lender-journey/complete", requireAuth, async (c) => {
  const { db, user, app, row } = await load(c);
  if (!app || !app.lenderId) return fail(c, 404, "NOT_FOUND", "Application not found");
  if (row?.completed_at) return ok(c, view(row));
  const data = row ? JSON.parse(row.data_json || "{}") : {};
  if (!data.agreementSigned || !data.autopay?.method) return fail(c, 400, "INCOMPLETE", "Sign the agreement and set up AutoPay to continue");
  if (!["LENDER_SELECTED", "LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW", "APPROVED"].includes(app.status)) return fail(c, 409, "APPLICATION_CLOSED", "This application can no longer be completed");
  const lender = (await db.select().from(lenders).where(eq(lenders.id, app.lenderId)).limit(1))[0]!;
  const offer = app.selectedOfferId ? (await db.select().from(ulOffers).where(eq(ulOffers.id, app.selectedOfferId)).limit(1))[0] : null;
  const amount = inr(offer?.amountPaise ?? app.amountPaise) ?? 0;
  const ratePct = offer?.rateMinBps != null ? offer.rateMinBps / 100 : Number(parseConfig(lender.ulConfigJson).minRatePct ?? 0);
  const tenure = Number(data.tenureMonths) || offer?.tenureMonths || app.tenureMonths || 12;
  const r = ratePct / 1200;
  const emi = r ? (amount * r * Math.pow(1 + r, tenure)) / (Math.pow(1 + r, tenure) - 1) : amount / tenure;
  const feePct = Number(String(parseConfig(lender.ulConfigJson).processingFee ?? "").match(/(\d+(?:\.\d+)?)\s*%/)?.[1] ?? 0);
  const feeTotal = Math.round(((amount * feePct) / 100) * 1.18);
  const agreementId = `AGR-${newReferenceNo("L").slice(-8)}`;
  const now = new Date().toISOString();
  const summary = { amountInr: amount, ratePct, tenureMonths: tenure, emiInr: Math.round(emi), feeInr: feeTotal, netDisbursalInr: amount - feeTotal };
  data.summary = summary;
  await c.env.DB.prepare("UPDATE ul_lender_journeys SET step = 6, data_json = ?, agreement_id = ?, completed_at = ?, updated_at = ? WHERE application_id = ?").bind(JSON.stringify(data), agreementId, now, now, app.id).run();
  await setStatus(c.env, app.id, "APPROVED", user.sub, `Lender journey completed with ${lender.name} (agreement ${agreementId}, test mode)`);
  await audit(c.env, user.sub, "LENDER_JOURNEY_COMPLETED", "ul_application", app.id, { agreementId });
  return ok(c, { step: 6, data, agreementId, completedAt: now });
});

export default route;
