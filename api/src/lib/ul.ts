/**
 * Shared helpers for the Individual Unsecured Loans marketplace:
 * PII encryption, masking, EMI maths, status transitions, notifications,
 * audit logging and the configurable lender matching engine.
 * Credupe is an LSP — no money flows through the platform; lenders own the credit decision.
 */
import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import {
  ulApplications, ulStatusHistory, notifications, auditLogs, UL_STATUSES,
  partnerCommissionLedger, commissionRateCards,
} from "../db/schema";
import { newId } from "./ids";

export type UlStatus = (typeof UL_STATUSES)[number];
export const OPEN_STATUSES: UlStatus[] = [
  "APPLICATION_STARTED", "DETAILS_SUBMITTED", "BUREAU_CHECK_PENDING", "BUREAU_CHECK_COMPLETED",
  "ELIGIBILITY_COMPLETED", "LENDER_SELECTED", "LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS",
  "DOCUMENTS_PENDING", "UNDER_REVIEW", "APPROVED",
];
/** Platform-wide loan amount range derived from active lenders' configured min/max (set in Ops → Lenders). */
export async function amountBounds(env: any) {
  const rows = (await env.DB.prepare("SELECT ul_config_json FROM lenders WHERE active = 1 AND ul_enabled = 1").all()).results as any[];
  const cfgs = rows.map((r) => parseConfig(r.ul_config_json));
  const mins = cfgs.map((c) => c.minAmountInr).filter((v): v is number => typeof v === "number" && v > 0);
  const maxs = cfgs.map((c) => c.maxAmountInr).filter((v): v is number => typeof v === "number" && v > 0);
  return { minAmountInr: mins.length ? Math.min(...mins) : null, maxAmountInr: maxs.length ? Math.max(...maxs) : null };
}

export const inAmountRange = (cfg: { minAmountInr?: number; maxAmountInr?: number }, amount: number) =>
  (cfg.minAmountInr == null || amount >= cfg.minAmountInr) && (cfg.maxAmountInr == null || amount <= cfg.maxAmountInr);
export const CONSENT_TEXT_VERSION = "bureau-consent-v1";
export const CONSENT_TEXT =
  "I authorise Credupe Techfin Private Limited, acting as a Lending Service Provider, to obtain my credit information " +
  "from Credit Information Companies (including TransUnion CIBIL) for evaluating my eligibility with its partner lenders. " +
  "I understand this is not a loan sanction and that the final decision rests with the lender.";

export const STATUS_LABELS: Record<UlStatus, string> = {
  APPLICATION_STARTED: "Application Started",
  DETAILS_SUBMITTED: "Details Submitted",
  BUREAU_CHECK_PENDING: "Bureau Check Pending",
  BUREAU_CHECK_COMPLETED: "Bureau Check Completed",
  ELIGIBILITY_COMPLETED: "Eligibility Completed",
  LENDER_SELECTED: "Lender Selected",
  LEAD_SUBMITTED: "Lead Submitted",
  APPLICATION_IN_PROGRESS: "Application in Progress",
  DOCUMENTS_PENDING: "Documents Pending",
  UNDER_REVIEW: "Under Review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  DISBURSED: "Disbursed",
  CUSTOMER_WITHDRAWN: "Customer Withdrawn",
};

const enc = new TextEncoder();
const dec = new TextDecoder();
const toB64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

async function aesKey(secret: string) {
  const raw = await crypto.subtle.digest("SHA-256", enc.encode(secret));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptPII(secret: string, value: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(secret), enc.encode(value));
  return `${toB64(iv)}.${toB64(ct)}`;
}

export async function decryptPII(secret: string, payload: string): Promise<string> {
  const [iv, ct] = payload.split(".");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, await aesKey(secret), fromB64(ct));
  return dec.decode(pt);
}

export const maskPan = (last4?: string | null) => (last4 ? `XXXXXX${last4}` : null);
export const maskMobile = (m?: string | null) => (m ? `${m.slice(0, 2)}XXXXXX${m.slice(-2)}` : null);
export const maskAccount = (a?: string | null) => (a ? `XXXX${String(a).slice(-4)}` : null);
export const inr = (paise?: number | null) => (paise == null ? null : Math.round(paise / 100));
export const paise = (rupees?: number | null) => (rupees == null ? null : Math.round(Number(rupees) * 100));

export function emiInr(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 12 / 100;
  if (!r) return Math.round(principal / months);
  const f = Math.pow(1 + r, months);
  return Math.round((principal * r * f) / (f - 1));
}

export function ageFromDob(dob?: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age--;
  return age;
}

export async function audit(env: any, actorId: string | null, action: string, entityType: string, entityId: string | null, meta?: unknown) {
  await drizzle(env.DB).insert(auditLogs).values({
    id: newId("al"), actorId, action, entityType, entityId,
    metadataJson: meta ? JSON.stringify(meta) : null,
  });
}

export async function notify(env: any, userId: string, title: string, body: string, meta?: unknown) {
  await drizzle(env.DB).insert(notifications).values({
    id: newId("ntf"), userId, channel: "IN_APP", title, body, status: "SENT",
    metadataJson: meta ? JSON.stringify(meta) : null,
  });
}

const CUSTOMER_MESSAGES: Partial<Record<UlStatus, string>> = {
  BUREAU_CHECK_COMPLETED: "Your credit bureau check is complete.",
  ELIGIBILITY_COMPLETED: "Lender matching is done. Compare your indicative offers.",
  LEAD_SUBMITTED: "Your application has been shared with your selected lender.",
  DOCUMENTS_PENDING: "Your lender has requested documents to continue.",
  UNDER_REVIEW: "Your application is under review by the lender.",
  APPROVED: "Your lender has approved your loan application.",
  REJECTED: "Your lender was unable to approve your application at this time.",
  DISBURSED: "Your loan has been disbursed by the lender.",
  CUSTOMER_WITHDRAWN: "Your application has been withdrawn.",
};

export async function setStatus(env: any, appId: string, to: UlStatus, actor: string | null, note?: string, extra: Record<string, unknown> = {}) {
  const db = drizzle(env.DB);
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, appId)).limit(1))[0];
  if (!app) return null;
  const now = new Date().toISOString();
  await db.update(ulApplications).set({ ...extra, status: to, statusUpdatedAt: now, updatedAt: now } as any).where(eq(ulApplications.id, appId));
  if (app.status !== to) {
    await db.insert(ulStatusHistory).values({ id: newId("ush"), applicationId: appId, fromStatus: app.status, toStatus: to, note: note ?? null, changedBy: actor });
    const msg = CUSTOMER_MESSAGES[to];
    if (msg) await notify(env, app.userId, `${STATUS_LABELS[to]} · ${app.applicationNo}`, msg, { applicationId: appId, status: to });
  }
  if (to === "DISBURSED" && app.partnerId) await accrueCommission(env, appId);
  return { ...app, ...extra, status: to };
}

/** Commission engine: picks the most specific active rate card (lender+purpose > lender > purpose > default). */
export async function accrueCommission(env: any, appId: string) {
  const db = drizzle(env.DB);
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, appId)).limit(1))[0];
  if (!app?.partnerId) return;
  const exists = await db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.applicationId, appId)).limit(1);
  if (exists.length) return;
  const cards = (await db.select().from(commissionRateCards).where(eq(commissionRateCards.active, true)))
    .filter((c) => c.outcome === "DISBURSED")
    .filter((c) => (!c.lenderId || c.lenderId === app.lenderId) && (!c.purposeId || c.purposeId === app.purposeId))
    .sort((a, b) => (Number(!!b.lenderId) * 2 + Number(!!b.purposeId)) - (Number(!!a.lenderId) * 2 + Number(!!a.purposeId)) || b.version - a.version);
  const card = cards[0];
  const base = app.disbursedAmountPaise ?? app.sanctionedAmountPaise ?? app.amountPaise ?? 0;
  const amount = !card ? 0 : card.ruleType === "FLAT" ? (card.flatAmountPaise ?? 0) : Math.round((base * (card.payoutBps ?? 0)) / 10000);
  await db.insert(partnerCommissionLedger).values({
    id: newId("pcl"), partnerId: app.partnerId, applicationId: appId,
    rateCardId: card?.id ?? null, rateCardVersion: card?.version ?? null,
    baseAmountPaise: base, commissionPaise: amount, status: "PENDING",
  });
}

/* ───────────────────────── Matching engine ───────────────────────── */
export type LenderUlConfig = {
  minAmountInr?: number; maxAmountInr?: number;
  minRatePct?: number; maxRatePct?: number;
  minTenureMonths?: number; maxTenureMonths?: number;
  minCibilScore?: number; minMonthlyIncomeInr?: number;
  minAge?: number; maxAge?: number;
  employmentTypes?: string[]; allowedStates?: string[]; allowedPincodePrefixes?: string[];
  maxFoirPct?: number; processingFee?: string; prepaymentCharges?: string; otherCharges?: string; terms?: string;
  realtimeOffers?: boolean; redirectUrlTemplate?: string; apiEndpoint?: string; webhookSecret?: string;
  bureauValidityDays?: number; autoRejectBelowScore?: boolean; slaHours?: Record<string, number>;
  purposesExcluded?: string[];
};

export const parseConfig = (json?: string | null): LenderUlConfig => {
  try { return JSON.parse(json || "{}"); } catch { return {}; }
};

export type MatchInput = {
  amountInr: number; tenureMonths: number; employmentCategory?: string | null; monthlyIncomeInr?: number | null;
  existingEmiInr?: number | null; age?: number | null; state?: string | null; pincode?: string | null;
  score?: number | null; purposeId?: string | null;
};

export type MatchResult = {
  eligibility: "ELIGIBLE" | "NEEDS_INFO" | "INELIGIBLE"; reasons: string[];
  amountInr: number | null; rateMinPct: number | null; rateMaxPct: number | null; tenureMonths: number | null; emiInr: number | null; fees: string | null;
};

export function evaluateLender(cfg: LenderUlConfig, i: MatchInput): MatchResult {
  const hard: string[] = [];
  const info: string[] = [];
  const minAmt = cfg.minAmountInr ?? 0;
  const maxAmt = cfg.maxAmountInr ?? Infinity;
  if (cfg.purposesExcluded?.includes(i.purposeId ?? "")) hard.push("Loan purpose not supported by this lender");
  if (i.amountInr < minAmt) hard.push(`Minimum loan amount is ₹${minAmt.toLocaleString("en-IN")}`);
  if (i.amountInr > maxAmt) hard.push(`Maximum loan amount is ₹${maxAmt.toLocaleString("en-IN")}`);
  if (cfg.employmentTypes?.length && i.employmentCategory && !cfg.employmentTypes.includes(i.employmentCategory)) hard.push("Employment category not covered");
  if (cfg.minAge != null && i.age != null && i.age < cfg.minAge) hard.push(`Minimum age is ${cfg.minAge}`);
  if (cfg.maxAge != null && i.age != null && i.age > cfg.maxAge) hard.push(`Maximum age is ${cfg.maxAge}`);
  if (cfg.allowedStates?.length) {
    if (!i.state) info.push("State required");
    else if (!cfg.allowedStates.map((s) => s.toLowerCase()).includes(i.state.toLowerCase())) hard.push("Location not serviced");
  }
  if (cfg.allowedPincodePrefixes?.length) {
    if (!i.pincode) info.push("PIN code required");
    else if (!cfg.allowedPincodePrefixes.some((p) => i.pincode!.startsWith(p))) hard.push("PIN code not serviced");
  }
  if (cfg.minCibilScore != null) {
    if (i.score == null) info.push("Credit score unavailable — lender will assess");
    else if (i.score < cfg.minCibilScore) (cfg.autoRejectBelowScore ? hard : info).push(`Credit score below lender's preferred ${cfg.minCibilScore}`);
  }
  if (cfg.minMonthlyIncomeInr != null) {
    if (!i.monthlyIncomeInr) info.push("Monthly income required");
    else if (i.monthlyIncomeInr < cfg.minMonthlyIncomeInr) hard.push(`Minimum monthly income is ₹${cfg.minMonthlyIncomeInr.toLocaleString("en-IN")}`);
  }
  const tenure = Math.min(Math.max(i.tenureMonths, cfg.minTenureMonths ?? 6), cfg.maxTenureMonths ?? 60);
  let amount = i.amountInr;
  const rateMin = cfg.minRatePct ?? null;
  const rateMax = cfg.maxRatePct ?? rateMin;
  if (cfg.maxFoirPct != null && i.monthlyIncomeInr && rateMax != null) {
    const capacity = (i.monthlyIncomeInr * cfg.maxFoirPct) / 100 - (i.existingEmiInr ?? 0);
    if (capacity <= 0) hard.push("Existing obligations exceed the lender's FOIR limit");
    else {
      const perLakh = emiInr(100000, rateMax, tenure);
      const maxByFoir = Math.floor((capacity / perLakh) * 100000 / 1000) * 1000;
      if (maxByFoir < minAmt) hard.push("Existing obligations exceed the lender's FOIR limit");
      else amount = Math.min(amount, maxByFoir);
    }
  }
  const eligibility = hard.length ? "INELIGIBLE" : info.length ? "NEEDS_INFO" : "ELIGIBLE";
  const showTerms = eligibility !== "INELIGIBLE" && cfg.realtimeOffers !== false;
  return {
    eligibility, reasons: [...hard, ...info],
    amountInr: showTerms ? amount : null,
    rateMinPct: showTerms ? rateMin : null,
    rateMaxPct: showTerms ? rateMax : null,
    tenureMonths: showTerms ? tenure : null,
    emiInr: showTerms && rateMin != null ? emiInr(amount, rateMin, tenure) : null,
    fees: cfg.processingFee ?? null,
  };
}

/* ─────────── Signed referral tokens (tamper-proof partner IDs) ─────────── */
async function hmac8(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].slice(0, 5).map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const signReferral = async (env: any, partnerCode: string) => `${partnerCode}-${await hmac8(env.PII_ENCRYPTION_KEY, `ref:${partnerCode}`)}`;
export async function verifyReferral(env: any, token?: string | null): Promise<string | null> {
  if (!token) return null;
  const t = token.trim().toUpperCase();
  const i = t.lastIndexOf("-");
  if (i < 1) return null;
  const code = t.slice(0, i);
  return (await hmac8(env.PII_ENCRYPTION_KEY, `ref:${code}`)).toUpperCase() === t.slice(i + 1) ? code : null;
}
