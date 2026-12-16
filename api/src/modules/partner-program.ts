/**
 * Partner programme: 7-step dynamic onboarding (by partner type), referral attribution,
 * and the 6-tab partner dashboard. Steps 1-3 (contact + mobile/email OTP) reuse /partner-onboarding.
 * Partners only ever see their own referred customers.
 */
import { Hono } from "hono";
import { z } from "zod";
import { drizzle } from "drizzle-orm/d1";
import { eq, and, desc, asc, like, inArray } from "drizzle-orm";
import { verify } from "hono/jwt";
import type { AppEnv } from "../env";
import {
  users, partnerProfiles, documents, partnerDocRequirements, agreementTemplates, partnerAgreements,
  ulApplications, partnerCommissionLedger, partnerPayoutRuns, commissionRateCards, partnerChangeRequests,
  leads, loanPurposes, lenders, PARTNER_TYPES, referralEvents,
} from "../db/schema";
import { ok, fail } from "../lib/envelope";
import { newId, sha256 } from "../lib/ids";
import { hashPassword } from "../lib/password";
import { requireAuth, requireRole } from "../middleware/auth";
import { issueTokens } from "./auth";
import { audit, inr, paise, maskMobile, maskAccount, STATUS_LABELS, signReferral } from "../lib/ul";

const route = new Hono<AppEnv>();
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const EDITABLE = ["DRAFT", "RESUBMISSION_REQUIRED", "DOCUMENTS_PENDING", "AGREEMENT_PENDING", "BANK_VERIFICATION_PENDING"];

async function nextPartnerCode(db: any) {
  const rows = await db.select({ code: partnerProfiles.partnerCode }).from(partnerProfiles).where(like(partnerProfiles.partnerCode, "CRP%")).orderBy(desc(partnerProfiles.partnerCode)).limit(1);
  const n = rows.length ? parseInt(rows[0].code.replace("CRP", ""), 10) + 1 : 1;
  return `CRP${String(n).padStart(6, "0")}`;
}

async function templatesFor(db: any, partnerType: string) {
  const rows = await db.select().from(agreementTemplates).where(eq(agreementTemplates.active, true)).orderBy(desc(agreementTemplates.version));
  return ["NDA", "REFERRAL"].map((t) => rows.find((r: any) => r.agreementType === t && r.partnerType === partnerType) ?? rows.find((r: any) => r.agreementType === t && r.partnerType === "ALL")).filter(Boolean);
}

route.get("/config", async (c) => {
  const type = c.req.query("partnerType") || "INDIVIDUAL";
  const db = drizzle(c.env.DB);
  const docs = await db.select().from(partnerDocRequirements).where(and(eq(partnerDocRequirements.partnerType, type), eq(partnerDocRequirements.active, true))).orderBy(asc(partnerDocRequirements.displayOrder));
  return ok(c, { partnerTypes: PARTNER_TYPES, documentRequirements: docs, agreements: await templatesFor(db, type), maxFileSizeMb: 5, allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png"], otpResendSeconds: 30 });
});

/** After mobile + email OTP verification, create the partner account in DRAFT. */
route.post("/onboarding/create", async (c) => {
  const parsed = z.object({ onboardingToken: z.string(), partnerType: z.enum(PARTNER_TYPES), password: z.string().min(8, "Password must be at least 8 characters") }).safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "VALIDATION_ERROR", parsed.error.issues.map((i) => i.message));
  let session: any;
  try { session = await verify(parsed.data.onboardingToken, c.env.JWT_ACCESS_SECRET, "HS256"); } catch { return fail(c, 401, "EXPIRED_SESSION", "Onboarding session expired — please start again"); }
  if (session.aud !== "partner-onboarding" || !session.mobileVerified || !session.emailVerified) return fail(c, 400, "VALIDATION_ERROR", "Verify both mobile and email first");
  const db = drizzle(c.env.DB);
  if ((await db.select().from(users).where(eq(users.email, session.email)).limit(1)).length) return fail(c, 409, "UNIQUE_VIOLATION", "An account with this email already exists. Please log in.");
  if ((await db.select().from(users).where(eq(users.mobile, session.mobile)).limit(1)).length) return fail(c, 409, "UNIQUE_VIOLATION", "An account with this mobile already exists. Please log in.");
  const userId = newId("u");
  const now = new Date().toISOString();
  await db.insert(users).values({ id: userId, email: session.email, mobile: session.mobile, role: "PARTNER", passwordHash: await hashPassword(parsed.data.password, Number(c.env.BCRYPT_SALT_ROUNDS || 10)) });
  const id = newId("pp");
  const partnerCode = await nextPartnerCode(db);
  await db.insert(partnerProfiles).values({
    id, userId, partnerCode, businessName: session.contactPerson, contactPerson: session.contactPerson, email: session.email, mobile: session.mobile,
    partnerType: parsed.data.partnerType, partnerStatus: "DRAFT", onboardingStage: 4, onboardingStep: "EMAIL_VERIFIED",
    mobileVerifiedAt: now, emailVerifiedAt: now,
  });
  await audit(c.env, userId, "PARTNER_REGISTERED", "partner", id, { partnerType: parsed.data.partnerType });
  return ok(c, { ...(await issueTokens(c, { id: userId, email: session.email, role: "PARTNER" })), partnerCode }, 201);
});

route.use("/*", requireAuth, requireRole("PARTNER"));

async function me(c: any) {
  const db = drizzle(c.env.DB);
  const p = (await db.select().from(partnerProfiles).where(eq(partnerProfiles.userId, c.get("user")!.sub)).limit(1))[0];
  return { db, p };
}

async function onboardingState(db: any, p: any) {
  const profile = JSON.parse(p.profileJson || "{}");
  const reqs = await db.select().from(partnerDocRequirements).where(and(eq(partnerDocRequirements.partnerType, p.partnerType ?? "INDIVIDUAL"), eq(partnerDocRequirements.active, true))).orderBy(asc(partnerDocRequirements.displayOrder));
  const docs = await db.select().from(documents).where(eq(documents.ownerUserId, p.userId));
  const agreements = await db.select().from(partnerAgreements).where(eq(partnerAgreements.partnerId, p.id));
  const bank = p.bankAccount ? JSON.parse(p.bankAccount) : null;
  return {
    partner: { id: p.id, partnerCode: p.partnerCode, partnerType: p.partnerType, partnerStatus: p.partnerStatus, onboardingStage: p.onboardingStage, contactPerson: p.contactPerson, email: p.email, mobile: p.mobile, adminRemarks: p.adminRemarks, submittedAt: p.submittedAt },
    profile: { ...profile, documents: undefined },
    documents: reqs.map((r: any) => {
      const d = docs.filter((x: any) => x.documentName === r.docKey).sort((a: any, b: any) => (a.createdAt < b.createdAt ? 1 : -1))[0];
      return { ...r, document: d ? { id: d.id, fileName: d.fileName, status: d.status === "UPLOADED" ? "PENDING" : d.status === "REJECTED" ? "REUPLOAD_REQUIRED" : d.status, rejectionReason: d.rejectionReason, url: d.storageKey, mimeType: d.mimeType } : null };
    }),
    agreements, templates: await templatesFor(db, p.partnerType ?? "INDIVIDUAL"),
    bank: bank ? { ...bank, accountNumber: maskAccount(bank.accountNumber), confirmAccountNumber: undefined } : null, bankStatus: p.bankStatus,
  };
}

route.get("/onboarding", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  return ok(c, await onboardingState(db, p));
});

const profileSchemas: Record<string, z.ZodTypeAny> = {
  INDIVIDUAL: z.object({ fullName: z.string().min(3), dob: z.string().min(8), pan: z.string(), address: z.string().min(5), city: z.string().min(2), state: z.string().min(2), pincode: z.string().regex(/^\d{6}$/), occupation: z.string().min(2), professionalProfile: z.string().optional() }),
  SOLE_PROPRIETORSHIP: z.object({ proprietorName: z.string().min(3), tradeName: z.string().min(2), establishedOn: z.string().min(8), pan: z.string(), gstin: z.string().optional(), udyam: z.string().optional(), address: z.string().min(5), city: z.string().min(2), state: z.string().min(2), pincode: z.string().regex(/^\d{6}$/), businessCategory: z.string().min(2), website: z.string().optional() }),
  PARTNERSHIP: z.object({ firmName: z.string().min(2), establishedOn: z.string().min(8), pan: z.string(), gstin: z.string().optional(), address: z.string().min(5), city: z.string().min(2), state: z.string().min(2), pincode: z.string().regex(/^\d{6}$/), natureOfBusiness: z.string().min(2), registrationDetails: z.string().optional(), partners: z.array(z.object({ name: z.string().min(2), pan: z.string().optional(), mobile: z.string().optional() })).min(2, "Add at least two partners"), signatory: z.object({ name: z.string().min(2), designation: z.string().min(2), contact: z.string().min(10) }) }),
  PRIVATE_LIMITED: z.object({ companyName: z.string().min(2), cin: z.string().min(10), incorporatedOn: z.string().min(8), pan: z.string(), gstin: z.string().optional(), address: z.string().min(5), city: z.string().min(2), state: z.string().min(2), pincode: z.string().regex(/^\d{6}$/), natureOfBusiness: z.string().min(2), signatory: z.object({ name: z.string().min(2), designation: z.string().min(2) }), directors: z.array(z.object({ name: z.string().min(2), din: z.string().optional(), pan: z.string().optional() })).min(1, "Add at least one director"), website: z.string().optional() }),
};

route.put("/onboarding/step/:step", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  if (!EDITABLE.includes(p.partnerStatus)) return fail(c, 409, "LOCKED", "Your application is with our team and cannot be edited right now");
  const step = Number(c.req.param("step"));
  const b = await c.req.json().catch(() => ({}));
  const draft = b?.draft === true;
  const profile = JSON.parse(p.profileJson || "{}");
  const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  const type = p.partnerType ?? "INDIVIDUAL";
  if (step === 4) {
    if (draft) profile.business = { ...(profile.business ?? {}), ...b.data };
    else {
      const parsed = profileSchemas[type].safeParse(b.data);
      if (!parsed.success) return fail(c, 400, "VALIDATION_ERROR", parsed.error.issues.map((i: any) => `${i.path.join(".")}: ${i.message}`));
      const d: any = parsed.data;
      d.pan = String(d.pan).toUpperCase();
      if (!PAN_RE.test(d.pan)) return fail(c, 400, "VALIDATION_ERROR", "Enter a valid PAN");
      profile.business = d;
      Object.assign(patch, {
        businessName: d.fullName ?? d.tradeName ?? d.firmName ?? d.companyName, businessType: type, panNumber: d.pan, panLast4: d.pan.slice(-4),
        gstNumber: d.gstin || null, address: d.address, city: d.city, state: d.state, pincode: d.pincode, dob: d.dob ?? null,
        onboardingStage: Math.max(p.onboardingStage, 5), onboardingStep: "BUSINESS_DETAILS",
      });
    }
  } else if (step === 5) {
    const map: Record<string, string> = b?.documents ?? {};
    const ids = Object.values(map);
    if (ids.length) {
      const owned = await db.select().from(documents).where(and(eq(documents.ownerUserId, p.userId), inArray(documents.id, ids)));
      for (const [key, docId] of Object.entries(map)) if (owned.some((d) => d.id === docId)) await db.update(documents).set({ documentName: key }).where(eq(documents.id, docId));
    }
    if (!draft) {
      const reqs = await db.select().from(partnerDocRequirements).where(and(eq(partnerDocRequirements.partnerType, type), eq(partnerDocRequirements.active, true), eq(partnerDocRequirements.mandatory, true)));
      const docs = await db.select().from(documents).where(eq(documents.ownerUserId, p.userId));
      const missing = reqs.filter((r) => !docs.some((d) => d.documentName === r.docKey && d.status !== "REJECTED"));
      if (missing.length) return fail(c, 400, "VALIDATION_ERROR", missing.map((m) => `Upload ${m.label}`));
      Object.assign(patch, { onboardingStage: Math.max(p.onboardingStage, 6), onboardingStep: "KYC_DOCS" });
    }
  } else if (step === 6) {
    const parsed = z.object({ signatoryName: z.string().min(3), signatoryDesignation: z.string().optional(), acceptedTemplateIds: z.array(z.string()).min(2) }).safeParse(b);
    if (!parsed.success) return fail(c, 400, "VALIDATION_ERROR", "Review and accept both the NDA and the Referral Agreement");
    const tpls = await templatesFor(db, type);
    if (!tpls.every((t: any) => parsed.data.acceptedTemplateIds.includes(t.id))) return fail(c, 400, "VALIDATION_ERROR", "Accept the latest version of both agreements");
    await db.delete(partnerAgreements).where(eq(partnerAgreements.partnerId, p.id));
    const at = new Date().toISOString();
    for (const t of tpls as any[]) {
      await db.insert(partnerAgreements).values({
        id: newId("pag"), partnerId: p.id, templateId: t.id, agreementType: t.agreementType, version: t.version,
        signatoryName: parsed.data.signatoryName, signatoryDesignation: parsed.data.signatoryDesignation ?? null, acceptedAt: at,
        ip: c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for") ?? null, userAgent: c.req.header("user-agent") ?? null,
        contentHash: await sha256(`${t.body}|${parsed.data.signatoryName}|${at}`), esignStatus: "ACCEPTED",
      });
    }
    Object.assign(patch, { agreementSignedAt: at, onboardingStage: Math.max(p.onboardingStage, 7), onboardingStep: "AGREEMENT" });
    await audit(c.env, p.userId, "AGREEMENTS_ACCEPTED", "partner", p.id, { templates: tpls.map((t: any) => `${t.agreementType}-v${t.version}`) });
  } else if (step === 7) {
    const parsed = z.object({ accountHolder: z.string().min(3), bankName: z.string().min(2), accountNumber: z.string().regex(/^\d{9,18}$/, "Enter a valid account number"), confirmAccountNumber: z.string(), ifsc: z.string().transform((s) => s.toUpperCase()), branch: z.string().optional(), accountType: z.enum(["SAVINGS", "CURRENT"]), proofDocumentId: z.string().optional() }).safeParse(b);
    if (!parsed.success) return fail(c, 400, "VALIDATION_ERROR", parsed.error.issues.map((i) => i.message));
    const d = parsed.data;
    if (d.accountNumber !== d.confirmAccountNumber) return fail(c, 400, "VALIDATION_ERROR", "Account numbers do not match");
    if (!IFSC_RE.test(d.ifsc)) return fail(c, 400, "VALIDATION_ERROR", "Enter a valid IFSC code");
    const legal = (profile.business?.fullName ?? profile.business?.tradeName ?? profile.business?.firmName ?? profile.business?.companyName ?? p.contactPerson ?? "").toLowerCase();
    const nameMatch = !!legal && (d.accountHolder.toLowerCase().includes(legal.split(" ")[0]) || legal.includes(d.accountHolder.toLowerCase().split(" ")[0]));
    if (d.proofDocumentId) await db.update(documents).set({ documentName: "BANK_PROOF" }).where(and(eq(documents.id, d.proofDocumentId), eq(documents.ownerUserId, p.userId)));
    const { confirmAccountNumber, ...bank } = d;
    Object.assign(patch, { bankAccount: JSON.stringify({ ...bank, nameMatch, verification: "SIMULATED_FORMAT_CHECK" }), bankStatus: "PENDING", onboardingStep: "BANK_DETAILS" });
  } else return fail(c, 400, "VALIDATION_ERROR", "Invalid step");
  patch.profileJson = JSON.stringify(profile);
  await db.update(partnerProfiles).set(patch as any).where(eq(partnerProfiles.id, p.id));
  const fresh = (await db.select().from(partnerProfiles).where(eq(partnerProfiles.id, p.id)).limit(1))[0];
  return ok(c, await onboardingState(db, fresh));
});

route.post("/onboarding/submit", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  if (!EDITABLE.includes(p.partnerStatus)) return fail(c, 409, "LOCKED", "Already submitted");
  const errs: string[] = [];
  if (!JSON.parse(p.profileJson || "{}").business?.pan) errs.push("Complete the business/partner profile");
  if (p.onboardingStage < 6) errs.push("Upload all mandatory KYC documents");
  if (!(await db.select().from(partnerAgreements).where(eq(partnerAgreements.partnerId, p.id))).length) errs.push("Accept the NDA and Referral Agreement");
  if (!p.bankAccount) errs.push("Add bank details");
  if (errs.length) return fail(c, 400, "INCOMPLETE", errs);
  await db.update(partnerProfiles).set({ partnerStatus: "SUBMITTED", submittedAt: new Date().toISOString(), onboardingStep: "COMPLETE", kycStatus: "PENDING" }).where(eq(partnerProfiles.id, p.id));
  await audit(c.env, p.userId, "PARTNER_SUBMITTED", "partner", p.id, {});
  return ok(c, { partnerStatus: "SUBMITTED" });
});

/* ─────────── Dashboard ─────────── */
route.get("/dashboard", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  const apps = await db.select().from(ulApplications).where(eq(ulApplications.partnerId, p.id));
  const myLeads = await db.select().from(leads).where(eq(leads.partnerId, p.id));
  const ledger = await db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.partnerId, p.id));
  const sum = (s: string[]) => inr(ledger.filter((l) => s.includes(l.status)).reduce((t, l) => t + l.commissionPaise, 0));
  const disbursed = apps.filter((a) => a.status === "DISBURSED");
  const funnel = ["NEW", "CONTACTED", "QUALIFIED", "APPLICATION_CREATED", "CONVERTED"].map((s) => ({ stage: s, count: myLeads.filter((l) => l.status === s).length, dropped: 0 }));
  const dropped = myLeads.filter((l) => l.status === "DROPPED").length;
  return ok(c, {
    partner: { partnerCode: p.partnerCode, businessName: p.businessName, partnerStatus: p.partnerStatus, partnerType: p.partnerType, onboardingStage: p.onboardingStage },
    overview: {
      totalLeadsReferred: myLeads.length + apps.filter((a) => !a.leadId).length,
      applicationsInitiated: apps.length,
      applicationsSubmitted: apps.filter((a) => a.currentStep >= 6).length,
      loansApproved: apps.filter((a) => ["APPROVED", "DISBURSED"].includes(a.status)).length,
      loansDisbursed: disbursed.length,
      totalEligibleBusinessInr: inr(disbursed.reduce((t, a) => t + (a.disbursedAmountPaise ?? 0), 0)),
      pendingCommissionInr: sum(["PENDING", "APPROVED"]), commissionPaidInr: sum(["PAID"]),
    },
    funnel, droppedLeads: dropped,
  });
});

route.get("/analytics", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  const from = c.req.query("from") || "0000"; const to = c.req.query("to") || "9999";
  const inRange = (d: string) => d.slice(0, 10) >= from && d.slice(0, 10) <= to;
  const apps = (await db.select().from(ulApplications).where(eq(ulApplications.partnerId, p.id))).filter((a) => inRange(a.createdAt));
  const myLeads = (await db.select().from(leads).where(eq(leads.partnerId, p.id))).filter((l) => inRange(l.createdAt));
  const ledger = await db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.partnerId, p.id));
  const clicks = (await db.select().from(referralEvents).where(and(eq(referralEvents.partnerId, p.id), eq(referralEvents.event, "CLICK")))).filter((e) => inRange(e.createdAt)).length;
  const months: string[] = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); months.push(d.toISOString().slice(0, 7)); }
  const has = (a: any, s: string[]) => s.includes(a.status);
  const APPROVED = ["APPROVED", "DISBURSED"];
  const SUBMITTED = ["LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "DISBURSED"];
  const DOCS_OK = ["UNDER_REVIEW", "APPROVED", "REJECTED", "DISBURSED"];
  const disb = apps.filter((a) => a.status === "DISBURSED");
  const sumInr = (xs: any[]) => xs.reduce((t, a) => t + (inr(a.disbursedAmountPaise) ?? 0), 0);
  const customers = new Set([...apps.map((a) => a.mobile), ...myLeads.map((l) => l.customerMobile)]).size;
  const lname = Object.fromEntries((await db.select().from(lenders)).map((l) => [l.id, l.name]));
  return ok(c, {
    partner: { name: p.contactPerson, organisation: p.businessName, partnerCode: p.partnerCode, partnerType: p.partnerType, partnerStatus: p.partnerStatus, email: p.email },
    referralLink: `/apply?ref=${await signReferral(c.env, p.partnerCode)}`,
    cards: {
      customersReferred: customers, leadsGenerated: myLeads.length + apps.filter((a) => !a.leadId).length, applicationsSubmitted: apps.filter((a) => has(a, SUBMITTED)).length,
      underProcess: apps.filter((a) => has(a, ["LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW"])).length,
      approved: apps.filter((a) => has(a, APPROVED)).length, disbursedValueInr: sumInr(disb), disbursedCount: disb.length, linkClicks: clicks,
    },
    monthly: months.map((m) => {
      const ma = apps.filter((a) => a.createdAt.startsWith(m));
      return { month: m, leads: myLeads.filter((l) => l.createdAt.startsWith(m)).length + ma.filter((a) => !a.leadId).length, applications: ma.length, approved: ma.filter((a) => has(a, APPROVED)).length, rejected: ma.filter((a) => a.status === "REJECTED").length, businessInr: sumInr(ma.filter((a) => a.status === "DISBURSED")) };
    }),
    funnel: [
      { stage: "Leads Generated", count: myLeads.length + apps.filter((a) => !a.leadId).length },
      { stage: "Application Started", count: apps.length },
      { stage: "Application Submitted", count: apps.filter((a) => has(a, SUBMITTED)).length },
      { stage: "Documents Verified", count: apps.filter((a) => has(a, DOCS_OK)).length },
      { stage: "Loan Approved", count: apps.filter((a) => has(a, APPROVED)).length },
      { stage: "Loan Disbursed", count: disb.length },
    ],
    approvedVsRejected: { approved: apps.filter((a) => has(a, APPROVED)).length, rejected: apps.filter((a) => a.status === "REJECTED").length },
    conversionPct: apps.length ? Math.round((disb.length / apps.length) * 1000) / 10 : 0,
    commission: { earnedInr: inr(ledger.filter((l) => l.status !== "REVERSED").reduce((t, l) => t + l.commissionPaise, 0)), paidInr: inr(ledger.filter((l) => l.status === "PAID").reduce((t, l) => t + l.commissionPaise, 0)) },
    recent: apps.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, 8).map((a) => ({ id: a.id, customerName: a.fullName ?? "—", mobile: maskMobile(a.mobile), applicationNo: a.applicationNo, createdAt: a.createdAt, amountInr: inr(a.amountPaise), status: STATUS_LABELS[a.status as keyof typeof STATUS_LABELS], statusKey: a.status, lender: a.lenderId ? lname[a.lenderId] : null, updatedAt: a.updatedAt })),
  });
});

route.get("/leads", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  const apps = await db.select().from(ulApplications).where(eq(ulApplications.partnerId, p.id)).orderBy(desc(ulApplications.createdAt));
  const myLeads = await db.select().from(leads).where(eq(leads.partnerId, p.id)).orderBy(desc(leads.createdAt));
  const ps = Object.fromEntries((await db.select().from(loanPurposes)).map((x) => [x.id, x.title]));
  const ls = Object.fromEntries((await db.select().from(lenders)).map((x) => [x.id, x.name]));
  const rows = [
    ...apps.map((a) => ({ type: "APPLICATION", id: a.id, leadId: a.leadId ?? a.applicationNo, customerName: a.fullName ?? "—", mobile: maskMobile(a.mobile), applicationDate: a.createdAt, product: `Individual Unsecured Loan${a.purposeId ? ` · ${ps[a.purposeId]}` : ""}`, status: STATUS_LABELS[a.status as keyof typeof STATUS_LABELS], amountInr: inr(a.amountPaise), lender: a.lenderId ? ls[a.lenderId] : null, disbursementStatus: a.status === "DISBURSED" ? `Disbursed ₹${(inr(a.disbursedAmountPaise) ?? 0).toLocaleString("en-IN")}` : "Not disbursed", referralCode: p.partnerCode, source: a.attributionSource })),
    ...myLeads.filter((l) => !apps.some((a) => a.leadId === l.id)).map((l) => ({ type: "LEAD", id: l.id, leadId: l.id, customerName: l.customerName, mobile: maskMobile(l.customerMobile), applicationDate: l.createdAt, product: "Individual Unsecured Loan", status: l.status.replace(/_/g, " "), amountInr: inr(l.amountRequestedPaise), lender: null, disbursementStatus: "—", referralCode: p.partnerCode, source: "PARTNER_LEAD" })),
  ];
  return ok(c, rows);
});

route.post("/refer", async (c) => {
  const { db, p } = await me(c);
  if (!p || p.partnerStatus !== "APPROVED") return fail(c, 403, "NOT_ACTIVE", "Your partner account must be approved to refer customers");
  const parsed = z.object({ customerName: z.string().min(2), mobile: z.string().regex(/^[6-9]\d{9}$/, "Enter a valid mobile"), email: z.string().email().optional().or(z.literal("")), amountInr: z.coerce.number().min(50000).max(1500000).optional(), purposeSlug: z.string().optional(), city: z.string().optional(), consent: z.literal(true, { errorMap: () => ({ message: "Customer consent to be contacted is required" }) }) }).safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return fail(c, 400, "VALIDATION_ERROR", parsed.error.issues.map((i) => i.message));
  const d = parsed.data;
  const existingApp = (await db.select().from(ulApplications).where(eq(ulApplications.mobile, d.mobile)).limit(1))[0];
  if (existingApp?.partnerId && existingApp.partnerId !== p.id) return fail(c, 409, "ALREADY_ATTRIBUTED", "This customer is already attributed to another channel");
  const dupe = (await db.select().from(leads).where(and(eq(leads.customerMobile, d.mobile), eq(leads.partnerId, p.id))).limit(1))[0];
  if (dupe) return fail(c, 409, "DUPLICATE_LEAD", "You have already referred this customer");
  const id = newId("ld");
  await db.insert(leads).values({ id, partnerId: p.id, createdById: p.userId, customerName: d.customerName, customerMobile: d.mobile, customerEmail: d.email || null, loanType: "PERSONAL_LOAN", amountRequestedPaise: paise(d.amountInr ?? null), city: d.city ?? null, status: "NEW", notes: d.purposeSlug ? `purpose:${d.purposeSlug}` : null });
  await audit(c.env, p.userId, "LEAD_REFERRED", "partner", p.id, { leadId: id });
  return ok(c, { leadId: id, applyPath: `/apply?ref=${await signReferral(c.env, p.partnerCode)}${d.purposeSlug ? `&purpose=${d.purposeSlug}` : ""}` }, 201);
});

route.patch("/leads/:id", async (c) => {
  const { db, p } = await me(c);
  const b = await c.req.json().catch(() => ({}));
  if (!["NEW", "CONTACTED", "QUALIFIED", "DROPPED"].includes(b?.status)) return fail(c, 400, "VALIDATION_ERROR", "Invalid stage");
  await db.update(leads).set({ status: b.status, updatedAt: new Date().toISOString() }).where(and(eq(leads.id, c.req.param("id")), eq(leads.partnerId, p!.id)));
  return ok(c, { status: b.status });
});

route.get("/earnings", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  const ledger = await db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.partnerId, p.id)).orderBy(desc(partnerCommissionLedger.createdAt));
  const apps = Object.fromEntries((await db.select().from(ulApplications).where(eq(ulApplications.partnerId, p.id))).map((a) => [a.id, a]));
  const cards = await db.select().from(commissionRateCards).where(eq(commissionRateCards.active, true));
  const ps = Object.fromEntries((await db.select().from(loanPurposes)).map((x) => [x.id, x.title]));
  const ls = Object.fromEntries((await db.select().from(lenders)).map((x) => [x.id, x.name]));
  const runIds = [...new Set(ledger.map((l) => l.payoutRunId).filter(Boolean))] as string[];
  const runs = runIds.length ? await db.select().from(partnerPayoutRuns).where(inArray(partnerPayoutRuns.id, runIds)) : [];
  const total = (s?: string[]) => inr(ledger.filter((l) => !s || s.includes(l.status)).reduce((t, l) => t + l.commissionPaise, 0));
  return ok(c, {
    summary: { totalInr: total(["PENDING", "APPROVED", "PAID"]), paidInr: total(["PAID"]), approvedInr: total(["APPROVED"]), pendingInr: total(["PENDING"]), reversedInr: total(["REVERSED"]), eligibleBusinessInr: inr(ledger.reduce((t, l) => t + l.baseAmountPaise, 0)) },
    rateCards: cards.map((r) => ({ id: r.id, version: r.version, scope: [r.lenderId ? ls[r.lenderId] : "All lenders", r.purposeId ? ps[r.purposeId] : "All purposes"].join(" · "), outcome: r.outcome, rate: r.ruleType === "PERCENT" ? `${(r.payoutBps ?? 0) / 100}% of disbursed amount` : `₹${(inr(r.flatAmountPaise) ?? 0).toLocaleString("en-IN")} flat` })),
    transactions: ledger.map((l) => ({ id: l.id, applicationNo: apps[l.applicationId]?.applicationNo, customerName: apps[l.applicationId]?.fullName, baseAmountInr: inr(l.baseAmountPaise), commissionInr: inr(l.commissionPaise), status: l.status, rateCardVersion: l.rateCardVersion, createdAt: l.createdAt, payoutRef: runs.find((r) => r.id === l.payoutRunId)?.paymentReference ?? null })),
  });
});

route.get("/documents", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  const s = await onboardingState(db, p);
  return ok(c, { documents: s.documents, agreements: s.agreements, templates: s.templates, bank: s.bank, bankStatus: s.bankStatus, agreementRenewalDue: p.agreementSignedAt ? new Date(new Date(p.agreementSignedAt).getTime() + 365 * 86400000).toISOString() : null });
});

route.get("/profile", async (c) => {
  const { db, p } = await me(c);
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner profile not found");
  const s = await onboardingState(db, p);
  const pending = await db.select().from(partnerChangeRequests).where(and(eq(partnerChangeRequests.partnerId, p.id), eq(partnerChangeRequests.status, "PENDING")));
  return ok(c, { ...s.partner, businessName: p.businessName, address: p.address, city: p.city, state: p.state, pincode: p.pincode, gstNumber: p.gstNumber, panMasked: p.panLast4 ? `XXXXXX${p.panLast4}` : null, profile: s.profile, bank: s.bank, pendingChangeRequests: pending.map((r) => ({ ...r, changes: JSON.parse(r.changesJson) })) });
});

route.post("/profile/change-request", async (c) => {
  const { db, p } = await me(c);
  const b = await c.req.json().catch(() => ({}));
  if (!b?.changes || typeof b.changes !== "object" || !Object.keys(b.changes).length) return fail(c, 400, "VALIDATION_ERROR", "No changes provided");
  if (b.changes.bank?.ifsc && !IFSC_RE.test(String(b.changes.bank.ifsc).toUpperCase())) return fail(c, 400, "VALIDATION_ERROR", "Invalid IFSC");
  const id = newId("pcr");
  await db.insert(partnerChangeRequests).values({ id, partnerId: p!.id, changesJson: JSON.stringify(b.changes) });
  await audit(c.env, p!.userId, "PROFILE_CHANGE_REQUESTED", "partner", p!.id, { requestId: id });
  return ok(c, { id, status: "PENDING" }, 201);
});

export default route;
