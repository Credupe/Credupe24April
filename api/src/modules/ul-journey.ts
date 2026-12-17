/**
 * Unified Individual Unsecured Loan journey (customer-facing).
 * OTP → Basic Details → Loan Requirement → Bureau Consent & Check → Matching → Offers → Lender handoff.
 */
import { Hono } from "hono";
import { z } from "zod";
import { drizzle } from "drizzle-orm/d1";
import { eq, and, desc, inArray, ne, or, asc } from "drizzle-orm";
import type { AppEnv } from "../env";
import {
  users, customerProfiles, otpCodes, loanPurposes, lenders, ulApplications, ulBureauReports,
  ulOffers, ulStatusHistory, ulHandoffs, partnerProfiles, leads, notifications,
} from "../db/schema";
import { ok, fail } from "../lib/envelope";
import { newId, newReferenceNo, sha256 } from "../lib/ids";
import { requireAuth } from "../middleware/auth";
import { sendOTP } from "./sms";
import { issueTokens } from "./auth";
import {
  OPEN_STATUSES, amountBounds, inAmountRange, CONSENT_TEXT, CONSENT_TEXT_VERSION, STATUS_LABELS,
  encryptPII, decryptPII, maskPan, inr, paise, ageFromDob, parseConfig, evaluateLender, setStatus, audit, verifyReferral, signReferral,
} from "../lib/ul";
import { fetchBureau, BureauError, scoreCategory } from "../lib/bureau";
import { siteSettings, referralEvents } from "../db/schema";

const ATTRIBUTION_WINDOW_DAYS = 90;

const route = new Hono<AppEnv>();
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const MOBILE_RE = /^[6-9]\d{9}$/;

const lenderPublic = (l: any) => {
  const cfg = parseConfig(l.ulConfigJson);
  return {
    id: l.id, name: l.name, slug: l.slug, logoUrl: l.logoUrl, type: l.lenderType, integrationType: l.integrationMode,
    minAmountInr: cfg.minAmountInr ?? null, maxAmountInr: cfg.maxAmountInr ?? null,
    minRatePct: cfg.minRatePct ?? null, maxRatePct: cfg.maxRatePct ?? null,
    processingFee: cfg.processingFee ?? null, prepaymentCharges: cfg.prepaymentCharges ?? null,
    otherCharges: cfg.otherCharges ?? null, terms: cfg.terms ?? null, realtimeOffers: cfg.realtimeOffers !== false,
  };
};

export const serializeApp = (a: any) => ({
  id: a.id, applicationNo: a.applicationNo, status: a.status, statusLabel: STATUS_LABELS[a.status as keyof typeof STATUS_LABELS],
  currentStep: a.currentStep, purposeId: a.purposeId, purposeOther: a.purposeOther,
  amountInr: inr(a.amountPaise), tenureMonths: a.tenureMonths, existingEmiInr: inr(a.existingEmiPaise), preferredEmiInr: inr(a.preferredEmiPaise),
  employmentCategory: a.employmentCategory, monthlyIncomeInr: inr(a.monthlyIncomePaise),
  fullName: a.fullName, dob: a.dob, gender: a.gender, email: a.email, panMasked: maskPan(a.panLast4), hasPan: !!a.panHash,
  pincode: a.pincode, city: a.city, state: a.state, mobile: a.mobile,
  lenderId: a.lenderId, lenderReference: a.lenderReference, selectedOfferId: a.selectedOfferId,
  attributionSource: a.attributionSource, partnerId: a.partnerId, isTopup: a.isTopup,
  sanctionedAmountInr: inr(a.sanctionedAmountPaise), disbursedAmountInr: inr(a.disbursedAmountPaise), disbursedAt: a.disbursedAt,
  emiAmountInr: inr(a.emiAmountPaise), emiDay: a.emiDay, lenderRatePct: a.lenderRateBps != null ? a.lenderRateBps / 100 : null,
  createdAt: a.createdAt, updatedAt: a.updatedAt, statusUpdatedAt: a.statusUpdatedAt,
});

const serializeOffer = (o: any, l?: any) => ({
  id: o.id, lenderId: o.lenderId, eligibility: o.eligibility, reasons: JSON.parse(o.reasonsJson || "[]"),
  amountInr: inr(o.amountPaise), rateMinPct: o.rateMinBps != null ? o.rateMinBps / 100 : null, rateMaxPct: o.rateMaxBps != null ? o.rateMaxBps / 100 : null,
  tenureMonths: o.tenureMonths, emiInr: inr(o.emiPaise), fees: o.feesText, selected: o.selected,
  lender: l ? lenderPublic(l) : null,
});

async function logReferral(env: any, partnerId: string, event: string, extra: Record<string, unknown> = {}) {
  await drizzle(env.DB).insert(referralEvents).values({ id: newId("rev"), partnerId, event, userId: (extra.userId as string) ?? null, applicationId: (extra.applicationId as string) ?? null, visitorId: (extra.visitorId as string) ?? null, metaJson: JSON.stringify(extra) });
}

/** Referral links carry a signed token (CRP000001-ab12cd34ef); unsigned/altered codes are rejected. */
async function partnerFromToken(env: any, db: any, token?: string | null) {
  const code = await verifyReferral(env, token);
  return code ? findPartnerByCode(db, code) : null;
}

async function findPartnerByCode(db: any, code?: string | null) {
  if (!code) return null;
  const p = (await db.select().from(partnerProfiles).where(eq(partnerProfiles.partnerCode, code.trim().toUpperCase())).limit(1))[0];
  return p && p.partnerStatus === "APPROVED" ? p : null;
}

async function loadOwnApp(c: any) {
  const db = drizzle(c.env.DB);
  const user = c.get("user")!;
  const app = (await db.select().from(ulApplications).where(and(eq(ulApplications.id, c.req.param("id")), eq(ulApplications.userId, user.sub))).limit(1))[0];
  return { db, user, app };
}

/* ─────────── Public catalogue ─────────── */
route.get("/purposes", async (c) => {
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(loanPurposes).where(eq(loanPurposes.isActive, true)).orderBy(asc(loanPurposes.displayOrder));
  return ok(c, rows);
});

route.get("/lenders", async (c) => {
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(lenders).where(and(eq(lenders.active, true), eq(lenders.ulEnabled, true))).orderBy(asc(lenders.displayOrder));
  return ok(c, rows.map(lenderPublic));
});

route.get("/amount-range", async (c) => ok(c, await amountBounds(c.env)));

route.get("/consent-text", (c) => ok(c, { version: CONSENT_TEXT_VERSION, text: CONSENT_TEXT }));

route.get("/settings/promo", async (c) => {
  const row = (await drizzle(c.env.DB).select().from(siteSettings).where(eq(siteSettings.key, "promo_banner")).limit(1))[0];
  return ok(c, row ? JSON.parse(row.value) : { enabled: false });
});

route.get("/referral/:code", async (c) => {
  const p = await partnerFromToken(c.env, drizzle(c.env.DB), c.req.param("code"));
  if (!p) return fail(c, 404, "NOT_FOUND", "Invalid or tampered referral link");
  if (c.req.query("track") === "1") await logReferral(c.env, p.id, "CLICK", { visitorId: c.req.query("v") ?? null });
  return ok(c, { partnerCode: p.partnerCode, businessName: p.businessName });
});

/* ─────────── Step 1: Mobile OTP ─────────── */
route.post("/otp/send", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const mobile = String(body?.mobile ?? "").replace(/\D/g, "").slice(-10);
  if (!MOBILE_RE.test(mobile)) return fail(c, 400, "VALIDATION_ERROR", "Enter a valid 10-digit Indian mobile number");
  const isDev = c.env.ENV === "development" || c.env.ENV === "local";
  const code = isDev ? "123456" : String(Math.floor(100000 + Math.random() * 900000));
  const db = drizzle(c.env.DB);
  await db.insert(otpCodes).values({
    id: newId("otp"), channel: "mobile", destination: mobile, codeHash: await sha256(code),
    purpose: "ul-login", expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  });
  const res = await sendOTP(mobile, code, c.env, "ul-login");
  if (!res.success && !isDev) return fail(c, 500, "SMS_SEND_FAILED", res.error || "Failed to send OTP");
  return ok(c, { mobile, expiresInSec: 300, resendAfterSec: 30, ...(isDev ? { devOtp: code } : {}) });
});

route.post("/otp/verify", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const mobile = String(body?.mobile ?? "").replace(/\D/g, "").slice(-10);
  const code = String(body?.code ?? "");
  const db = drizzle(c.env.DB);
  const otp = (await db.select().from(otpCodes)
    .where(and(eq(otpCodes.destination, mobile), eq(otpCodes.purpose, "ul-login")))
    .orderBy(desc(otpCodes.createdAt)).limit(1))[0];
  if (!otp || otp.consumedAt || new Date(otp.expiresAt) < new Date()) return fail(c, 401, "INVALID_OTP", "OTP invalid or expired");
  if (otp.attempts >= 5) return fail(c, 401, "INVALID_OTP", "Too many attempts. Request a new OTP.");
  const match = otp.codeHash === (await sha256(code));
  await db.update(otpCodes).set({ attempts: otp.attempts + 1, consumedAt: match ? new Date().toISOString() : null }).where(eq(otpCodes.id, otp.id));
  if (!match) return fail(c, 401, "INVALID_OTP", "Incorrect OTP");

  let user = (await db.select().from(users).where(or(eq(users.mobile, mobile), eq(users.email, mobile))).limit(1))[0];
  if (user && user.role !== "CUSTOMER") return fail(c, 409, "ROLE_CONFLICT", "This mobile is registered as a partner/admin account. Use a different number.");
  if (!user) {
    const id = newId("u");
    await db.insert(users).values({ id, email: `${mobile}@mobile.credupe.local`, mobile, role: "CUSTOMER" });
    await db.insert(customerProfiles).values({ id: newId("cp"), userId: id });
    user = (await db.select().from(users).where(eq(users.id, id)).limit(1))[0];
  } else if (!user.mobile) {
    await db.update(users).set({ mobile }).where(eq(users.id, user.id));
  }
  await db.update(users).set({ lastLoginAt: new Date().toISOString() }).where(eq(users.id, user.id));
  const refPartner = await partnerFromToken(c.env, db, body?.ref);
  if (refPartner) {
    const prof = (await db.select().from(customerProfiles).where(eq(customerProfiles.userId, user.id)).limit(1))[0];
    const fresh = !prof?.referredAt || Date.now() - new Date(prof.referredAt).getTime() > ATTRIBUTION_WINDOW_DAYS * 86400000;
    if (prof && (fresh || prof.referredPartnerId === refPartner.id)) {
      await db.update(customerProfiles).set({ referredPartnerId: refPartner.id, referredAt: prof.referredPartnerId === refPartner.id && prof.referredAt ? prof.referredAt : new Date().toISOString() }).where(eq(customerProfiles.id, prof.id));
      await logReferral(c.env, refPartner.id, "REGISTER", { userId: user.id });
    } else if (prof) await logReferral(c.env, refPartner.id, "REFERRAL_IGNORED", { userId: user.id, reason: "Customer already attributed to another partner within window" });
  }
  const prior = await db.select().from(ulApplications).where(eq(ulApplications.userId, user.id)).orderBy(desc(ulApplications.createdAt)).limit(1);
  return ok(c, { ...(await issueTokens(c, user)), mobile, returningCustomer: prior.length > 0 });
});

/* ─────────── Applications ─────────── */
route.use("/applications/*", requireAuth);
route.use("/applications", requireAuth);
route.use("/dashboard", requireAuth);

route.post("/applications", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const user = c.get("user")!;
  if (user.role !== "CUSTOMER") return fail(c, 403, "FORBIDDEN", "Only customers can apply");
  const db = drizzle(c.env.DB);
  const u = (await db.select().from(users).where(eq(users.id, user.sub)).limit(1))[0];
  const mobile = u?.mobile ?? "";

  // Duplicate check: one open application per customer/mobile — resume instead of creating another.
  const open = (await db.select().from(ulApplications)
    .where(and(or(eq(ulApplications.userId, user.sub), eq(ulApplications.mobile, mobile)), inArray(ulApplications.status, OPEN_STATUSES)))
    .orderBy(desc(ulApplications.createdAt)).limit(1))[0];
  const purpose = body?.purposeSlug
    ? (await db.select().from(loanPurposes).where(eq(loanPurposes.slug, String(body.purposeSlug))).limit(1))[0]
    : null;
  if (open && body?.fresh === true) return fail(c, 409, "OPEN_APPLICATION_EXISTS", "You already have an application in progress. Please withdraw your current application to raise a fresh application.");
  if (open) {
    if (purpose && !open.purposeId) await db.update(ulApplications).set({ purposeId: purpose.id }).where(eq(ulApplications.id, open.id));
    return ok(c, { application: serializeApp({ ...open, purposeId: open.purposeId ?? purpose?.id ?? null }), resumed: true });
  }

  // Attribution — first-touch wins and cannot be overwritten later by the customer.
  let partnerId: string | null = null;
  let source = "DIRECT";
  let leadId: string | null = null;
  // Attribution policy: (1) signed referral captured on the customer profile within 90 days (first-touch),
  // (2) signed ref on this request, (3) partner-referred lead for this mobile, (4) partner of the previous application.
  const prof = (await db.select().from(customerProfiles).where(eq(customerProfiles.userId, user.sub)).limit(1))[0];
  const profPartner = prof?.referredPartnerId && prof.referredAt && Date.now() - new Date(prof.referredAt).getTime() <= ATTRIBUTION_WINDOW_DAYS * 86400000
    ? (await db.select().from(partnerProfiles).where(eq(partnerProfiles.id, prof.referredPartnerId)).limit(1))[0] : null;
  const refPartner = (profPartner?.partnerStatus === "APPROVED" ? profPartner : null) ?? await partnerFromToken(c.env, db, body?.ref);
  const partnerLead = (await db.select().from(leads).where(and(eq(leads.customerMobile, mobile), ne(leads.status, "DROPPED"))).orderBy(desc(leads.createdAt)).limit(1))[0];
  const previous = (await db.select().from(ulApplications).where(eq(ulApplications.userId, user.sub)).orderBy(desc(ulApplications.createdAt)).limit(1))[0];
  if (refPartner) { partnerId = refPartner.id; source = "PARTNER_LINK"; }
  else if (partnerLead) { partnerId = partnerLead.partnerId; source = "PARTNER_LEAD"; leadId = partnerLead.id; }
  else if (previous?.partnerId) { partnerId = previous.partnerId; source = "REPEAT_PARTNER"; }
  if (partnerId && partnerLead && partnerLead.partnerId === partnerId) leadId = partnerLead.id;

  const id = newId("ula");
  const isTopup = !!(await db.select().from(ulApplications).where(and(eq(ulApplications.userId, user.sub), eq(ulApplications.status, "DISBURSED"))).limit(1)).length;
  const prefill = previous?.fullName && previous?.panHash ? {
    fullName: previous.fullName, dob: previous.dob, gender: previous.gender, email: previous.email,
    panEncrypted: previous.panEncrypted, panHash: previous.panHash, panLast4: previous.panLast4,
    pincode: previous.pincode, city: previous.city, state: previous.state,
    employmentCategory: previous.employmentCategory, monthlyIncomePaise: previous.monthlyIncomePaise,
  } : {};
  await db.insert(ulApplications).values({
    id, applicationNo: newReferenceNo("CRDUL"), userId: user.sub, mobile, purposeId: purpose?.id ?? null,
    partnerId, attributionSource: source, leadId, isTopup, ...prefill,
    status: prefill.fullName ? "DETAILS_SUBMITTED" : "APPLICATION_STARTED",
    currentStep: prefill.fullName ? 3 : 2,
  });
  await db.insert(ulStatusHistory).values({ id: newId("ush"), applicationId: id, toStatus: prefill.fullName ? "DETAILS_SUBMITTED" : "APPLICATION_STARTED", note: prefill.fullName ? "Returning customer — profile pre-filled" : "Application started", changedBy: user.sub });
  if (leadId) await db.update(leads).set({ status: "APPLICATION_CREATED", updatedAt: new Date().toISOString() }).where(eq(leads.id, leadId));
  if (partnerId) { await audit(c.env, user.sub, "ATTRIBUTION_SET", "ul_application", id, { partnerId, source }); await logReferral(c.env, partnerId, "APPLICATION", { userId: user.sub, applicationId: id, source }); }
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, id)).limit(1))[0];
  return ok(c, { application: serializeApp(app), resumed: false, prefilled: !!prefill.fullName }, 201);
});

route.get("/applications", async (c) => {
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(ulApplications).where(eq(ulApplications.userId, c.get("user")!.sub)).orderBy(desc(ulApplications.createdAt));
  return ok(c, rows.map(serializeApp));
});

export async function applicationDetail(db: any, app: any) {
  const offers = await db.select().from(ulOffers).where(eq(ulOffers.applicationId, app.id));
  const lenderRows = offers.length || app.lenderId ? await db.select().from(lenders) : [];
  const byId = Object.fromEntries(lenderRows.map((l: any) => [l.id, l]));
  const history = await db.select().from(ulStatusHistory).where(eq(ulStatusHistory.applicationId, app.id)).orderBy(asc(ulStatusHistory.createdAt));
  const handoff = (await db.select().from(ulHandoffs).where(eq(ulHandoffs.applicationId, app.id)).orderBy(desc(ulHandoffs.createdAt)).limit(1))[0] ?? null;
  const bureau = app.bureauReportId ? (await db.select().from(ulBureauReports).where(eq(ulBureauReports.id, app.bureauReportId)).limit(1))[0] : null;
  const purpose = app.purposeId ? (await db.select().from(loanPurposes).where(eq(loanPurposes.id, app.purposeId)).limit(1))[0] : null;
  return {
    application: serializeApp(app),
    purpose: purpose ? { id: purpose.id, slug: purpose.slug, title: purpose.title } : null,
    offers: offers.map((o: any) => serializeOffer(o, byId[o.lenderId])),
    lender: app.lenderId && byId[app.lenderId] ? lenderPublic(byId[app.lenderId]) : null,
    history: history.map((h: any) => ({ ...h, toLabel: STATUS_LABELS[h.toStatus as keyof typeof STATUS_LABELS] })),
    handoff: handoff ? { mode: handoff.mode, status: handoff.status, lenderReference: handoff.lenderReference, redirectUrl: handoff.redirectUrl, simulated: JSON.parse(handoff.responseSummaryJson || "{}").simulated ?? false } : null,
    bureau: bureau && !bureau.isSimulated ? { category: scoreCategory(bureau.score), score: bureau.score, bureau: bureau.bureau, reference: bureau.bureauReference, consentAt: bureau.consentAt, validUntil: bureau.validUntil, simulated: bureau.isSimulated, report: JSON.parse(bureau.reportJson || "{}") } : null,
  };
}

route.get("/applications/:id", async (c) => {
  const { db, app } = await loadOwnApp(c);
  if (!app) return fail(c, 404, "NOT_FOUND", "Application not found");
  return ok(c, await applicationDetail(db, app));
});

const ensureOpen = (c: any, app: any) =>
  !app ? fail(c, 404, "NOT_FOUND", "Application not found")
    : !OPEN_STATUSES.includes(app.status) ? fail(c, 409, "APPLICATION_CLOSED", "This application is closed")
    : null;

/* Step 2: Basic details */
route.put("/applications/:id/basic", async (c) => {
  const { db, user, app } = await loadOwnApp(c);
  const err = ensureOpen(c, app); if (err) return err;
  if (app!.lenderId) return fail(c, 409, "LOCKED", "Details cannot be changed after lender selection");
  const parsed = z.object({
    fullName: z.string().min(3, "Enter your full name as per PAN"),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth is required"),
    gender: z.string().optional(),
    email: z.string().email("Enter a valid email"),
    pan: z.string().transform((s) => s.trim().toUpperCase()).refine((s) => PAN_RE.test(s), "Enter a valid PAN (e.g. ABCDE1234F)"),
  }).safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "VALIDATION_ERROR", parsed.error.issues.map((i) => i.message));
  const d = parsed.data;
  const age = ageFromDob(d.dob);
  if (age == null || age < 18 || age > 75) return fail(c, 400, "VALIDATION_ERROR", "Applicant must be between 18 and 75 years old");
  const panHash = await sha256(d.pan);
  const dupe = (await db.select().from(ulApplications).where(and(eq(ulApplications.panHash, panHash), ne(ulApplications.id, app!.id), inArray(ulApplications.status, OPEN_STATUSES))).limit(1))[0];
  if (dupe) return fail(c, 409, "DUPLICATE_APPLICATION", "An open application already exists for this PAN. Please resume it from your dashboard.");
  const flags: string[] = JSON.parse(app!.reviewFlagsJson || "[]");
  const samePan = (await db.select().from(ulApplications).where(and(eq(ulApplications.panHash, panHash), ne(ulApplications.id, app!.id))).limit(5));
  if (samePan.some((p) => p.fullName && p.fullName.toLowerCase() !== d.fullName.toLowerCase())) flags.push("PAN_NAME_MISMATCH");
  if (samePan.some((p) => p.userId !== user.sub)) flags.push("PAN_USED_BY_OTHER_MOBILE");
  await db.update(ulApplications).set({
    fullName: d.fullName, dob: d.dob, gender: d.gender ?? null, email: d.email.toLowerCase(),
    panEncrypted: await encryptPII(c.env.PII_ENCRYPTION_KEY, d.pan), panHash, panLast4: d.pan.slice(-4),
    reviewFlagsJson: JSON.stringify([...new Set(flags)]), currentStep: Math.max(app!.currentStep, 3),
  }).where(eq(ulApplications.id, app!.id));
  const [first, ...rest] = d.fullName.split(" ");
  await db.update(customerProfiles).set({ firstName: first, lastName: rest.join(" ") || null, dob: d.dob, gender: d.gender ?? null, panLast4: d.pan.slice(-4), updatedAt: new Date().toISOString() }).where(eq(customerProfiles.userId, user.sub));
  const updated = await setStatus(c.env, app!.id, app!.status === "APPLICATION_STARTED" ? "DETAILS_SUBMITTED" : app!.status as any, user.sub, "Basic details submitted");
  return ok(c, { application: serializeApp({ ...updated, currentStep: Math.max(app!.currentStep, 3), fullName: d.fullName, panLast4: d.pan.slice(-4), panHash }) });
});

/* Step 3: Loan requirement */
route.put("/applications/:id/requirement", async (c) => {
  const { db, user, app } = await loadOwnApp(c);
  const err = ensureOpen(c, app); if (err) return err;
  if (app!.lenderId) return fail(c, 409, "LOCKED", "Requirement cannot be changed after lender selection");
  if (!app!.panHash) return fail(c, 400, "STEP_ORDER", "Complete basic details first");
  const parsed = z.object({
    amountInr: z.coerce.number().positive("Enter the loan amount you need"),
    purposeSlug: z.string().min(1, "Select a loan purpose"),
    purposeOther: z.string().optional(),
    tenureMonths: z.coerce.number().int().min(12, "Minimum tenure is 1 year").max(120, "Maximum tenure is 10 years"),
    existingEmiInr: z.coerce.number().min(0).default(0),
    preferredEmiInr: z.coerce.number().min(0).optional().nullable(),
    employmentCategory: z.enum(["SALARIED", "SELF_EMPLOYED"]),
    monthlyIncomeInr: z.coerce.number().min(1, "Enter your monthly income"),
    pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
    city: z.string().optional(),
    state: z.string().optional(),
  }).safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "VALIDATION_ERROR", parsed.error.issues.map((i) => i.message));
  const d = parsed.data;
  const b = await amountBounds(c.env);
  if ((b.minAmountInr != null && d.amountInr < b.minAmountInr) || (b.maxAmountInr != null && d.amountInr > b.maxAmountInr))
    return fail(c, 400, "VALIDATION_ERROR", `Our lenders currently offer loans${b.minAmountInr != null ? ` from ₹${b.minAmountInr.toLocaleString("en-IN")}` : ""}${b.maxAmountInr != null ? ` up to ₹${b.maxAmountInr.toLocaleString("en-IN")}` : ""}`);
  const purpose = (await db.select().from(loanPurposes).where(and(eq(loanPurposes.slug, d.purposeSlug), eq(loanPurposes.isActive, true))).limit(1))[0];
  if (!purpose) return fail(c, 400, "VALIDATION_ERROR", "Invalid loan purpose");
  const flags: string[] = JSON.parse(app!.reviewFlagsJson || "[]");
  const prevPins = await db.select({ pincode: ulApplications.pincode }).from(ulApplications).where(and(eq(ulApplications.userId, user.sub), ne(ulApplications.id, app!.id)));
  if (new Set([...prevPins.map((p) => p.pincode).filter(Boolean), d.pincode]).size >= 3) flags.push("ADDRESS_CHURN");
  await db.update(ulApplications).set({
    amountPaise: paise(d.amountInr), purposeId: purpose.id, purposeOther: purpose.slug === "other" ? d.purposeOther ?? null : null,
    tenureMonths: d.tenureMonths, existingEmiPaise: paise(d.existingEmiInr), preferredEmiPaise: paise(d.preferredEmiInr ?? null),
    employmentCategory: d.employmentCategory, monthlyIncomePaise: paise(d.monthlyIncomeInr),
    pincode: d.pincode, city: d.city ?? null, state: d.state ?? null,
    reviewFlagsJson: JSON.stringify([...new Set(flags)]), currentStep: Math.max(app!.currentStep, 4),
  }).where(eq(ulApplications.id, app!.id));
  await db.update(customerProfiles).set({ employmentType: d.employmentCategory, monthlyIncomePaise: paise(d.monthlyIncomeInr), city: d.city ?? null, state: d.state ?? null, pincode: d.pincode }).where(eq(customerProfiles.userId, user.sub));
  const next = ["APPLICATION_STARTED", "DETAILS_SUBMITTED"].includes(app!.status) ? "BUREAU_CHECK_PENDING" : app!.status;
  const updated = await setStatus(c.env, app!.id, next as any, user.sub, "Loan requirement captured");
  return ok(c, { application: serializeApp(updated) });
});

async function runMatching(env: any, appId: string) {
  const db = drizzle(env.DB);
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, appId)).limit(1))[0]!;
  const bureau = app.bureauReportId ? (await db.select().from(ulBureauReports).where(eq(ulBureauReports.id, app.bureauReportId)).limit(1))[0] : null;
  const report = bureau ? JSON.parse(bureau.reportJson || "{}") : {};
  const pool = await db.select().from(lenders).where(and(eq(lenders.active, true), eq(lenders.ulEnabled, true)));
  await db.delete(ulOffers).where(eq(ulOffers.applicationId, appId));
  const input = {
    amountInr: inr(app.amountPaise)!, tenureMonths: app.tenureMonths!, employmentCategory: app.employmentCategory,
    monthlyIncomeInr: inr(app.monthlyIncomePaise), age: ageFromDob(app.dob), state: app.state, pincode: app.pincode,
    existingEmiInr: Math.max(inr(app.existingEmiPaise) ?? 0, report.monthlyObligationsInr ?? 0),
    score: bureau?.score ?? null, purposeId: app.purposeId,
  };
  for (const l of pool) {
    const cfg = parseConfig(l.ulConfigJson);
    if (!inAmountRange(cfg, input.amountInr)) continue;
    const r = evaluateLender(cfg, input);
    await db.insert(ulOffers).values({
      id: newId("ulo"), applicationId: appId, lenderId: l.id, eligibility: r.eligibility, reasonsJson: JSON.stringify(r.reasons),
      amountPaise: paise(r.amountInr), rateMinBps: r.rateMinPct != null ? Math.round(r.rateMinPct * 100) : null,
      rateMaxBps: r.rateMaxPct != null ? Math.round(r.rateMaxPct * 100) : null, tenureMonths: r.tenureMonths,
      emiPaise: paise(r.emiInr), feesText: r.fees,
    });
  }
}

/* Step 4: Bureau consent + check (SIMULATED for test) → matching */
route.post("/applications/:id/bureau", async (c) => {
  const { db, user, app } = await loadOwnApp(c);
  const err = ensureOpen(c, app); if (err) return err;
  if (app!.lenderId) return fail(c, 409, "LOCKED", "Lender already selected");
  if (!app!.amountPaise || !app!.panHash) return fail(c, 400, "STEP_ORDER", "Complete basic details and loan requirement first");
  const body = await c.req.json().catch(() => ({}));
  if (body?.consent !== true) return fail(c, 400, "CONSENT_REQUIRED", "Bureau consent is required to check eligibility");
  const now = new Date();
  // Reuse a valid bureau pull (prevents duplicate pulls) within the strictest lender validity window.
  const pool = await db.select().from(lenders).where(and(eq(lenders.active, true), eq(lenders.ulEnabled, true)));
  const validityDays = Math.min(30, ...pool.map((l) => parseConfig(l.ulConfigJson).bureauValidityDays ?? 30));
  const existing = (await db.select().from(ulBureauReports).where(and(eq(ulBureauReports.userId, user.sub), eq(ulBureauReports.panHash, app!.panHash!), eq(ulBureauReports.isSimulated, false))).orderBy(desc(ulBureauReports.createdAt)).limit(1))[0];
  let reportId: string | null = null;
  let reused = false;
  if (existing && existing.score != null && new Date(existing.createdAt.replace(" ", "T") + (existing.createdAt.includes("Z") ? "" : "Z")).getTime() > now.getTime() - validityDays * 86400000) {
    reportId = existing.id; reused = true;
  } else if (body?.continueWithoutScore !== true) {
    try {
      const pan = await decryptPII(c.env.PII_ENCRYPTION_KEY, app!.panEncrypted!);
      const res = await fetchBureau(c.env, { pan, fullName: app!.fullName ?? "", mobile: app!.mobile, dob: app!.dob });
      reportId = newId("ulb");
      await db.insert(ulBureauReports).values({
        id: reportId, userId: user.sub, applicationId: app!.id, panHash: app!.panHash, bureau: res.provider,
        consentStatus: "GRANTED", consentTextVersion: String(body?.consentTextVersion ?? CONSENT_TEXT_VERSION), consentAt: now.toISOString(),
        consentIp: c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for") ?? null,
        bureauReference: res.reference, status: "COMPLETED", score: res.score, reportJson: JSON.stringify(res.report),
        isSimulated: false, validUntil: new Date(now.getTime() + 30 * 86400000).toISOString(),
      });
    } catch (e: any) {
      const code = e instanceof BureauError ? e.code : "BUREAU_FAILED";
      await audit(c.env, user.sub, "BUREAU_CHECK_FAILED", "ul_application", app!.id, { code, consentTextVersion: body?.consentTextVersion ?? CONSENT_TEXT_VERSION });
      return fail(c, code === "BUREAU_NOT_CONNECTED" ? 503 : 502, code, e.message);
    }
  }
  await db.update(ulApplications).set({ bureauReportId: reportId, currentStep: 5 }).where(eq(ulApplications.id, app!.id));
  await setStatus(c.env, app!.id, "BUREAU_CHECK_COMPLETED", user.sub, reportId ? (reused ? "Reused valid bureau report" : "Bureau check completed") : "Continued without bureau score — lenders will assess");
  await runMatching(c.env, app!.id);
  const updated = await setStatus(c.env, app!.id, "ELIGIBILITY_COMPLETED", user.sub, "Lender matching completed");
  return ok(c, { ...(await applicationDetail(db, updated)), bureauReused: reused });
});

/* Step 5: Select lender → handoff (API / redirect / assisted) */
route.post("/applications/:id/select", async (c) => {
  const { db, user, app } = await loadOwnApp(c);
  const err = ensureOpen(c, app); if (err) return err;
  const body = await c.req.json().catch(() => ({}));
  const offer = (await db.select().from(ulOffers).where(and(eq(ulOffers.id, String(body?.offerId ?? "")), eq(ulOffers.applicationId, app!.id))).limit(1))[0];
  if (!offer) return fail(c, 404, "NOT_FOUND", "Offer not found");
  if (offer.eligibility === "INELIGIBLE") return fail(c, 400, "INELIGIBLE", "You are not eligible for this lender");
  if (app!.lenderId && app!.lenderId !== offer.lenderId) return fail(c, 409, "ALREADY_SUBMITTED", "Your application has already been sent to another lender");
  if (body?.shareConsent !== true) return fail(c, 400, "CONSENT_REQUIRED", "Consent to share your details with the selected lender is required");
  const lender = (await db.select().from(lenders).where(eq(lenders.id, offer.lenderId)).limit(1))[0]!;
  const cfg = parseConfig(lender.ulConfigJson);
  const key = `${app!.id}:${lender.id}`;
  const prior = (await db.select().from(ulHandoffs).where(eq(ulHandoffs.idempotencyKey, key)).limit(1))[0];
  if (prior && prior.status !== "FAILED") return ok(c, { ...(await applicationDetail(db, app!)), duplicate: true });

  await db.update(ulOffers).set({ selected: false }).where(eq(ulOffers.applicationId, app!.id));
  await db.update(ulOffers).set({ selected: true }).where(eq(ulOffers.id, offer.id));
  await db.update(ulApplications).set({ lenderId: lender.id, selectedOfferId: offer.id, currentStep: 6 }).where(eq(ulApplications.id, app!.id));
  await setStatus(c.env, app!.id, "LENDER_SELECTED", user.sub, `Selected ${lender.name}`);
  await audit(c.env, user.sub, "LENDER_SHARE_CONSENT", "ul_application", app!.id, { lenderId: lender.id, at: new Date().toISOString() });

  const mode = ["API", "REDIRECT"].includes(lender.integrationMode) ? lender.integrationMode : "MANUAL";
  let lenderReference: string | null = null;
  let redirectUrl: string | null = null;
  let status = "QUEUED_FOR_OPS";
  let response: Record<string, unknown> = {};
  if (mode === "API") {
    if (cfg.apiEndpoint) {
      for (let attempt = 1; attempt <= 3 && !lenderReference; attempt++) {
        try {
          const r = await fetch(cfg.apiEndpoint, { method: "POST", headers: { "content-type": "application/json", "idempotency-key": key }, body: JSON.stringify({ applicationNo: app!.applicationNo, name: app!.fullName, mobile: app!.mobile, amount: inr(app!.amountPaise), tenureMonths: app!.tenureMonths }) });
          const j: any = await r.json().catch(() => ({}));
          if (r.ok) { lenderReference = j.referenceId ?? j.reference ?? null; response = { httpStatus: r.status }; }
          else response = { httpStatus: r.status, attempt };
        } catch (e: any) { response = { error: String(e?.message ?? e), attempt }; }
      }
      status = lenderReference ? "SUBMITTED" : "FAILED";
    } else {
      lenderReference = `SIM-${lender.slug.toUpperCase()}-${newReferenceNo("L").slice(-8)}`;
      status = "SUBMITTED"; response = { simulated: true };
    }
  } else if (mode === "REDIRECT") {
    const tpl = cfg.redirectUrlTemplate || "";
    redirectUrl = tpl
      .replace("{applicationNo}", encodeURIComponent(app!.applicationNo))
      .replace("{mobile}", encodeURIComponent(app!.mobile))
      .replace("{amount}", String(inr(app!.amountPaise) ?? ""))
      .replace("{tenure}", String(app!.tenureMonths ?? ""))
      .replace("{name}", encodeURIComponent(app!.fullName ?? "")) || null;
    status = redirectUrl ? "REDIRECTED" : "QUEUED_FOR_OPS";
    response = { simulated: !tpl };
  }
  const summary = JSON.stringify({ applicationNo: app!.applicationNo, mobile: `XXXXXX${app!.mobile.slice(-4)}`, amountInr: inr(app!.amountPaise) });
  if (prior) {
    await db.update(ulHandoffs).set({ status, lenderReference, redirectUrl, responseSummaryJson: JSON.stringify(response), attempts: prior.attempts + 1, updatedAt: new Date().toISOString() }).where(eq(ulHandoffs.id, prior.id));
  } else {
    await db.insert(ulHandoffs).values({
      id: newId("ulh"), applicationId: app!.id, lenderId: lender.id, mode, idempotencyKey: key, status, lenderReference, redirectUrl,
      requestSummaryJson: summary, responseSummaryJson: JSON.stringify(response),
    });
  }
  if (status === "FAILED") {
    await db.update(ulApplications).set({ lenderId: null, selectedOfferId: null, currentStep: 5 }).where(eq(ulApplications.id, app!.id));
    await db.update(ulOffers).set({ selected: false }).where(eq(ulOffers.applicationId, app!.id));
    await setStatus(c.env, app!.id, "ELIGIBILITY_COMPLETED", user.sub, `Handoff to ${lender.name} failed — customer can retry`);
    return fail(c, 502, "HANDOFF_FAILED", `We couldn't reach ${lender.name} right now. Please try again or choose another lender.`);
  }
  const final = await setStatus(c.env, app!.id, "LEAD_SUBMITTED", user.sub, `Handed off via ${mode}`, lenderReference ? { lenderReference } : {});
  return ok(c, await applicationDetail(db, { ...final, lenderId: lender.id, selectedOfferId: offer.id, currentStep: 6, lenderReference }));
});

route.post("/applications/:id/withdraw", async (c) => {
  const { user, app } = await loadOwnApp(c);
  const err = ensureOpen(c, app); if (err) return err;
  const updated = await setStatus(c.env, app!.id, "CUSTOMER_WITHDRAWN", user.sub, "Withdrawn by customer");
  return ok(c, { application: serializeApp(updated) });
});

/* Customer dashboard */
route.get("/dashboard", async (c) => {
  const user = c.get("user")!;
  const db = drizzle(c.env.DB);
  const u = (await db.select().from(users).where(eq(users.id, user.sub)).limit(1))[0];
  const profile = (await db.select().from(customerProfiles).where(eq(customerProfiles.userId, user.sub)).limit(1))[0] ?? null;
  const apps = await db.select().from(ulApplications).where(eq(ulApplications.userId, user.sub)).orderBy(desc(ulApplications.createdAt));
  const allLenders = await db.select().from(lenders);
  const lname = Object.fromEntries(allLenders.map((l) => [l.id, l.name]));
  const purposes = await db.select().from(loanPurposes);
  const pname = Object.fromEntries(purposes.map((p) => [p.id, p.title]));
  const notes = await db.select().from(notifications).where(eq(notifications.userId, user.sub)).orderBy(desc(notifications.createdAt)).limit(30);
  const latest = apps[0];
  const pending = apps.filter((a) => OPEN_STATUSES.includes(a.status as any)).flatMap((a) => {
    if (a.currentStep < 6) return [{ applicationId: a.id, applicationNo: a.applicationNo, type: "RESUME", label: "Complete your application", step: a.currentStep }];
    if (a.status === "DOCUMENTS_PENDING") return [{ applicationId: a.id, applicationNo: a.applicationNo, type: "DOCUMENTS", label: `Upload documents requested by ${lname[a.lenderId!] ?? "your lender"}` }];
    return [];
  });
  const jrows = apps.length ? ((await c.env.DB.prepare(`SELECT application_id, agreement_id, completed_at, data_json FROM ul_lender_journeys WHERE application_id IN (${apps.map(() => "?").join(",")})`).bind(...apps.map((a) => a.id)).all()).results as any[]) : [];
  const journeys = Object.fromEntries(jrows.map((j) => [j.application_id, { agreementId: j.agreement_id, completedAt: j.completed_at, summary: JSON.parse(j.data_json || "{}").summary ?? null }]));
  const latestBureau = (await db.select().from(ulBureauReports).where(and(eq(ulBureauReports.userId, user.sub), eq(ulBureauReports.isSimulated, false))).orderBy(desc(ulBureauReports.createdAt)).limit(1))[0];
  return ok(c, {
    profile: {
      name: latest?.fullName ?? ([profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || null),
      mobile: u?.mobile ?? null, email: latest?.email ?? (u?.email?.endsWith("@mobile.credupe.local") ? null : u?.email),
      dob: latest?.dob ?? profile?.dob ?? null, gender: latest?.gender ?? profile?.gender ?? null,
      panMasked: maskPan(latest?.panLast4 ?? profile?.panLast4), kycStatus: latest?.panHash ? "PAN_CAPTURED" : "PENDING",
      employmentCategory: latest?.employmentCategory ?? profile?.employmentType ?? null, monthlyIncomeInr: inr(latest?.monthlyIncomePaise ?? profile?.monthlyIncomePaise),
      address: [latest?.city ?? profile?.city, latest?.state ?? profile?.state, latest?.pincode ?? profile?.pincode].filter(Boolean).join(", ") || null,
      creditScore: latestBureau?.score ?? null, creditScoreSimulated: latestBureau?.isSimulated ?? null,
    },
    applications: apps.map((a) => ({ ...serializeApp(a), lenderName: a.lenderId ? lname[a.lenderId] : null, purposeTitle: a.purposeId ? pname[a.purposeId] : null, lenderJourney: journeys[a.id] ?? null })),
    pendingActions: pending,
    activeLoans: apps.filter((a) => a.status === "DISBURSED").map((a) => ({ ...serializeApp(a), lenderName: lname[a.lenderId!] ?? null, purposeTitle: a.purposeId ? pname[a.purposeId] : null })),
    notifications: notes,
    hasOpenApplication: apps.some((a) => OPEN_STATUSES.includes(a.status as any)),
    topupEligible: apps.some((a) => a.status === "DISBURSED") && !apps.some((a) => OPEN_STATUSES.includes(a.status as any)),
  });
});

/* Lender status webhook (per-lender shared secret) */
route.post("/lender-webhook/:slug", async (c) => {
  const db = drizzle(c.env.DB);
  const lender = (await db.select().from(lenders).where(eq(lenders.slug, c.req.param("slug"))).limit(1))[0];
  const cfg = parseConfig(lender?.ulConfigJson);
  if (!lender || !cfg.webhookSecret || c.req.header("x-webhook-secret") !== cfg.webhookSecret) return fail(c, 401, "UNAUTHORIZED", "Invalid webhook credentials");
  const b = await c.req.json().catch(() => ({}));
  const app = (await db.select().from(ulApplications).where(and(eq(ulApplications.lenderId, lender.id), or(eq(ulApplications.applicationNo, String(b?.applicationNo ?? "")), eq(ulApplications.lenderReference, String(b?.lenderReference ?? ""))))).limit(1))[0];
  if (!app) return fail(c, 404, "NOT_FOUND", "Application not found");
  const allowed = ["APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "DISBURSED"];
  if (!allowed.includes(b?.status)) return fail(c, 400, "VALIDATION_ERROR", "Unsupported status");
  const extra: Record<string, unknown> = {};
  if (b.lenderReference) extra.lenderReference = String(b.lenderReference);
  if (b.sanctionedAmountInr) extra.sanctionedAmountPaise = paise(b.sanctionedAmountInr);
  if (b.disbursedAmountInr) { extra.disbursedAmountPaise = paise(b.disbursedAmountInr); extra.disbursedAt = new Date().toISOString(); }
  if (b.emiAmountInr) extra.emiAmountPaise = paise(b.emiAmountInr);
  if (b.emiDay) extra.emiDay = Number(b.emiDay);
  if (b.ratePct) extra.lenderRateBps = Math.round(Number(b.ratePct) * 100);
  await setStatus(c.env, app.id, b.status, `lender:${lender.slug}`, b.note ?? "Lender status update", extra);
  return ok(c, { received: true });
});

export default route;
