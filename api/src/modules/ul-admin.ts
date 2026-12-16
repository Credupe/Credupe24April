/**
 * Admin console for the Individual Unsecured Loans marketplace and partner programme.
 * Role-based: users.admin_role (null = SUPER_ADMIN for legacy admins).
 */
import { Hono } from "hono";
import type { MiddlewareHandler } from "hono";
import { drizzle } from "drizzle-orm/d1";
import { eq, and, desc, asc, inArray, isNull } from "drizzle-orm";
import type { AppEnv } from "../env";
import {
  users, lenders, loanPurposes, ulApplications, ulBureauReports, ulHandoffs, partnerProfiles, documents,
  partnerAgreements, partnerDocRequirements, agreementTemplates, commissionRateCards, partnerCommissionLedger,
  partnerPayoutRuns, partnerChangeRequests, auditLogs, leads, siteSettings, ADMIN_ROLES, PARTNER_STATUSES, UL_STATUSES,
} from "../db/schema";
import { ok, fail } from "../lib/envelope";
import { newId, newReferenceNo } from "../lib/ids";
import { hashPassword } from "../lib/password";
import { requireAuth, requireRole } from "../middleware/auth";
import { OPEN_STATUSES, STATUS_LABELS, inr, paise, parseConfig, setStatus, audit, notify, maskAccount, maskMobile } from "../lib/ul";
import { applicationDetail, serializeApp } from "./ul-journey";

type AdminRole = (typeof ADMIN_ROLES)[number];
const route = new Hono<AppEnv & { Variables: { adminRole: AdminRole } }>();
route.use("*", requireAuth, requireRole("ADMIN"));
route.use("*", async (c, next) => {
  const u = (await drizzle(c.env.DB).select().from(users).where(eq(users.id, c.get("user")!.sub)).limit(1))[0];
  c.set("adminRole", ((u?.adminRole as AdminRole) || "SUPER_ADMIN"));
  await next();
});
const allow = (...roles: AdminRole[]): MiddlewareHandler<any> => async (c, next) => {
  const r = c.get("adminRole");
  if (r !== "SUPER_ADMIN" && !roles.includes(r)) return fail(c, 403, "FORBIDDEN", "Your admin role does not permit this action");
  await next();
};
const SENSITIVE: AdminRole[] = ["SUPER_ADMIN", "OPERATIONS"];

route.get("/settings/:key", async (c) => {
  const row = (await drizzle(c.env.DB).select().from(siteSettings).where(eq(siteSettings.key, c.req.param("key"))).limit(1))[0];
  return ok(c, row ? JSON.parse(row.value) : null);
});
route.put("/settings/:key", allow("LENDER_MANAGEMENT", "OPERATIONS"), async (c) => {
  const b = await c.req.json().catch(() => null);
  if (!b || typeof b !== "object") return fail(c, 400, "VALIDATION_ERROR", "JSON object required");
  const db = drizzle(c.env.DB);
  await db.delete(siteSettings).where(eq(siteSettings.key, c.req.param("key")));
  await db.insert(siteSettings).values({ key: c.req.param("key"), value: JSON.stringify(b), updatedBy: c.get("user")!.sub });
  await audit(c.env, c.get("user")!.sub, "SETTING_UPDATED", "setting", c.req.param("key"), b);
  return ok(c, b);
});

route.get("/me", (c) => ok(c, { adminRole: c.get("adminRole"), roles: ADMIN_ROLES }));

/* ─────────── filters shared by stats/applications/export ─────────── */
export async function filteredApps(c: any) {
  const q = c.req.query();
  const db = drizzle(c.env.DB);
  let rows = await db.select().from(ulApplications).orderBy(desc(ulApplications.createdAt));
  if (q.from) rows = rows.filter((a) => a.createdAt.slice(0, 10) >= q.from);
  if (q.to) rows = rows.filter((a) => a.createdAt.slice(0, 10) <= q.to);
  if (q.purposeId) rows = rows.filter((a) => a.purposeId === q.purposeId);
  if (q.lenderId) rows = rows.filter((a) => a.lenderId === q.lenderId);
  if (q.status) rows = rows.filter((a) => a.status === q.status);
  if (q.employment) rows = rows.filter((a) => a.employmentCategory === q.employment);
  if (q.city) rows = rows.filter((a) => (a.city ?? "").toLowerCase().includes(q.city.toLowerCase()) || (a.pincode ?? "").startsWith(q.city));
  if (q.source) rows = rows.filter((a) => q.source === "PARTNER" ? !!a.partnerId : a.attributionSource === q.source);
  if (q.minAmount) rows = rows.filter((a) => (inr(a.amountPaise) ?? 0) >= Number(q.minAmount));
  if (q.maxAmount) rows = rows.filter((a) => (inr(a.amountPaise) ?? 0) <= Number(q.maxAmount));
  if (q.partnerId) rows = rows.filter((a) => a.partnerId === q.partnerId);
  if (q.assignedTo) rows = rows.filter((a) => a.assignedTo === q.assignedTo);
  if (q.search) {
    const s = q.search.toLowerCase();
    rows = rows.filter((a) => a.applicationNo.toLowerCase().includes(s) || (a.fullName ?? "").toLowerCase().includes(s) || a.mobile.includes(s) || (a.lenderReference ?? "").toLowerCase().includes(s));
  }
  return rows;
}

route.get("/stats", async (c) => {
  const db = drizzle(c.env.DB);
  const apps = await filteredApps(c);
  const ls = await db.select().from(lenders);
  const ps = await db.select().from(loanPurposes);
  const customers = await db.select({ id: users.id }).from(users).where(eq(users.role, "CUSTOMER"));
  const reached = (s: string[]) => apps.filter((a) => s.includes(a.status)).length;
  const afterSubmit = ["LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "DISBURSED"];
  const disbursed = apps.filter((a) => a.status === "DISBURSED");
  const sum = (xs: any[], k: string) => xs.reduce((t, a) => t + (inr(a[k]) ?? 0), 0);
  const perf = ls.filter((l) => l.ulEnabled).map((l) => {
    const la = apps.filter((a) => a.lenderId === l.id);
    const sub = la.filter((a) => afterSubmit.includes(a.status));
    const dis = la.filter((a) => a.status === "DISBURSED");
    const rej = la.filter((a) => a.status === "REJECTED");
    const appr = la.filter((a) => ["APPROVED", "DISBURSED"].includes(a.status));
    return {
      lenderId: l.id, name: l.name, leadsSubmitted: sub.length, accepted: sub.filter((a) => a.lenderReference).length,
      completed: la.filter((a) => ["UNDER_REVIEW", "APPROVED", "REJECTED", "DISBURSED"].includes(a.status)).length,
      approved: appr.length, disbursed: dis.length, disbursedValueInr: sum(dis, "disbursedAmountPaise"),
      conversionPct: sub.length ? Math.round((dis.length / sub.length) * 1000) / 10 : 0,
      avgTicketInr: dis.length ? Math.round(sum(dis, "disbursedAmountPaise") / dis.length) : 0,
      pending: la.filter((a) => ["LEAD_SUBMITTED", "APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW"].includes(a.status)).length,
      rejectionPct: sub.length ? Math.round((rej.length / sub.length) * 1000) / 10 : 0,
    };
  });
  const byPurpose = ps.map((p) => {
    const pa = apps.filter((a) => a.purposeId === p.id);
    const dis = pa.filter((a) => a.status === "DISBURSED");
    return { purposeId: p.id, title: p.title, applications: pa.length, disbursed: dis.length, disbursedValueInr: sum(dis, "disbursedAmountPaise"), requestedValueInr: sum(pa, "amountPaise") };
  });
  const now = Date.now();
  const stale = apps.filter((a) => OPEN_STATUSES.includes(a.status as any) && a.lenderId).filter((a) => {
    const sla = parseConfig(ls.find((l) => l.id === a.lenderId)?.ulConfigJson).slaHours?.[a.status] ?? 72;
    return now - new Date(a.statusUpdatedAt.replace(" ", "T") + (a.statusUpdatedAt.includes("Z") ? "" : "Z")).getTime() > sla * 3600000;
  }).map((a) => ({ id: a.id, applicationNo: a.applicationNo, status: a.status, statusUpdatedAt: a.statusUpdatedAt, lender: ls.find((l) => l.id === a.lenderId)?.name }));
  return ok(c, {
    totals: {
      registeredCustomers: customers.length, totalApplications: apps.length,
      initiated: reached(["APPLICATION_STARTED", "DETAILS_SUBMITTED", "BUREAU_CHECK_PENDING"]),
      completed: apps.filter((a) => a.currentStep >= 6).length,
      bureauChecks: apps.filter((a) => a.bureauReportId).length,
      eligible: apps.filter((a) => a.currentStep >= 5).length,
      leadsTransferred: reached(afterSubmit), inProcess: reached(["APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW"]),
      approved: reached(["APPROVED", "DISBURSED"]), disbursed: disbursed.length, disbursementValueInr: sum(disbursed, "disbursedAmountPaise"),
      withdrawn: reached(["CUSTOMER_WITHDRAWN"]), partnerSourced: apps.filter((a) => a.partnerId).length,
    },
    lenderPerformance: perf, byPurpose,
    byStatus: UL_STATUSES.map((s) => ({ status: s, label: STATUS_LABELS[s], count: apps.filter((a) => a.status === s).length })),
    staleApplications: stale,
  });
});

/* ─────────── Applications ─────────── */
const APP_VIEW: AdminRole[] = ["OPERATIONS", "SALES_RM", "CUSTOMER_SUPPORT", "MIS_REPORTING"];
route.get("/applications", allow(...APP_VIEW), async (c) => {
  const rows = await filteredApps(c);
  const page = Math.max(1, Number(c.req.query("page") || 1));
  const size = Math.min(100, Number(c.req.query("pageSize") || 25));
  const db = drizzle(c.env.DB);
  const ls = Object.fromEntries((await db.select().from(lenders)).map((l) => [l.id, l.name]));
  const ps = Object.fromEntries((await db.select().from(loanPurposes)).map((p) => [p.id, p.title]));
  const pp = Object.fromEntries((await db.select().from(partnerProfiles)).map((p) => [p.id, p.partnerCode]));
  const sens = SENSITIVE.includes(c.get("adminRole"));
  return ok(c, {
    total: rows.length, page, pageSize: size,
    items: rows.slice((page - 1) * size, page * size).map((a) => ({
      ...serializeApp(a), mobile: sens ? a.mobile : maskMobile(a.mobile), panMasked: sens ? serializeApp(a).panMasked : null,
      lenderName: a.lenderId ? ls[a.lenderId] : null, purposeTitle: a.purposeId ? ps[a.purposeId] : null,
      partnerCode: a.partnerId ? pp[a.partnerId] : null, reviewFlags: JSON.parse(a.reviewFlagsJson || "[]"),
    })),
  });
});

route.get("/applications/export.csv", allow("MIS_REPORTING", "OPERATIONS"), async (c) => {
  const rows = await filteredApps(c);
  const db = drizzle(c.env.DB);
  const ls = Object.fromEntries((await db.select().from(lenders)).map((l) => [l.id, l.name]));
  const ps = Object.fromEntries((await db.select().from(loanPurposes)).map((p) => [p.id, p.title]));
  const pp = Object.fromEntries((await db.select().from(partnerProfiles)).map((p) => [p.id, p.partnerCode]));
  const head = ["Application No", "Created", "Status", "Purpose", "Amount (INR)", "Tenure", "Employment", "City", "PIN", "Lender", "Lender Ref", "Source", "Partner", "Disbursed (INR)"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((a) => [a.applicationNo, a.createdAt, STATUS_LABELS[a.status as keyof typeof STATUS_LABELS], ps[a.purposeId ?? ""], inr(a.amountPaise), a.tenureMonths, a.employmentCategory, a.city, a.pincode, ls[a.lenderId ?? ""], a.lenderReference, a.attributionSource, pp[a.partnerId ?? ""], inr(a.disbursedAmountPaise)].map(esc).join(","));
  return new Response([head.join(","), ...lines].join("\n"), { headers: { "content-type": "text/csv", "content-disposition": "attachment; filename=credupe-applications.csv" } });
});

route.get("/applications/:id", allow(...APP_VIEW), async (c) => {
  const db = drizzle(c.env.DB);
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, c.req.param("id"))).limit(1))[0];
  if (!app) return fail(c, 404, "NOT_FOUND", "Application not found");
  const detail = await applicationDetail(db, app);
  const sens = SENSITIVE.includes(c.get("adminRole"));
  const handoffs = await db.select().from(ulHandoffs).where(eq(ulHandoffs.applicationId, app.id));
  const partner = app.partnerId ? (await db.select().from(partnerProfiles).where(eq(partnerProfiles.id, app.partnerId)).limit(1))[0] : null;
  return ok(c, {
    ...detail, bureau: sens ? detail.bureau : detail.bureau ? { restricted: true, simulated: detail.bureau.simulated } : null,
    application: { ...detail.application, mobile: sens ? app.mobile : maskMobile(app.mobile), panMasked: sens ? detail.application.panMasked : null },
    reviewFlags: JSON.parse(app.reviewFlagsJson || "[]"), handoffs,
    partner: partner ? { id: partner.id, partnerCode: partner.partnerCode, businessName: partner.businessName } : null,
  });
});

route.post("/applications/:id/status", allow("OPERATIONS"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!UL_STATUSES.includes(b?.status)) return fail(c, 400, "VALIDATION_ERROR", "Invalid status");
  const extra: Record<string, unknown> = {};
  if (b.lenderReference) extra.lenderReference = String(b.lenderReference);
  if (b.sanctionedAmountInr) extra.sanctionedAmountPaise = paise(b.sanctionedAmountInr);
  if (b.disbursedAmountInr) { extra.disbursedAmountPaise = paise(b.disbursedAmountInr); extra.disbursedAt = new Date().toISOString(); }
  if (b.emiAmountInr) extra.emiAmountPaise = paise(b.emiAmountInr);
  if (b.emiDay) extra.emiDay = Number(b.emiDay);
  if (b.ratePct) extra.lenderRateBps = Math.round(Number(b.ratePct) * 100);
  if (b.status === "DISBURSED" && !b.disbursedAmountInr) return fail(c, 400, "VALIDATION_ERROR", "Disbursed amount is required");
  const user = c.get("user")!;
  const updated = await setStatus(c.env, c.req.param("id"), b.status, user.sub, b.note || "Updated by admin", extra);
  if (!updated) return fail(c, 404, "NOT_FOUND", "Application not found");
  if (b.lenderReference) await drizzle(c.env.DB).update(ulHandoffs).set({ lenderReference: b.lenderReference, status: "SUBMITTED", updatedAt: new Date().toISOString() }).where(eq(ulHandoffs.applicationId, updated.id));
  await audit(c.env, user.sub, "UL_STATUS_UPDATE", "ul_application", updated.id, { status: b.status, note: b.note });
  return ok(c, serializeApp(updated));
});

route.put("/applications/:id/attribution", allow(), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b?.remarks || String(b.remarks).trim().length < 5) return fail(c, 400, "VALIDATION_ERROR", "Remarks are mandatory for attribution correction");
  const db = drizzle(c.env.DB);
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, c.req.param("id"))).limit(1))[0];
  if (!app) return fail(c, 404, "NOT_FOUND", "Application not found");
  let partnerId: string | null = null;
  if (b.partnerCode) {
    const p = (await db.select().from(partnerProfiles).where(eq(partnerProfiles.partnerCode, String(b.partnerCode).toUpperCase())).limit(1))[0];
    if (!p) return fail(c, 404, "NOT_FOUND", "Partner not found");
    partnerId = p.id;
  }
  const ledger = (await db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.applicationId, app.id)).limit(1))[0];
  if (ledger?.status === "PAID") return fail(c, 409, "LOCKED", "Commission already paid for this application");
  if (ledger) await db.delete(partnerCommissionLedger).where(eq(partnerCommissionLedger.id, ledger.id));
  await db.update(ulApplications).set({ partnerId, attributionSource: partnerId ? "ADMIN_CORRECTION" : "DIRECT" }).where(eq(ulApplications.id, app.id));
  await audit(c.env, c.get("user")!.sub, "ATTRIBUTION_CORRECTED", "ul_application", app.id, { from: app.partnerId, to: partnerId, remarks: b.remarks });
  if (app.status === "DISBURSED" && partnerId) await setStatus(c.env, app.id, "DISBURSED", c.get("user")!.sub);
  return ok(c, { partnerId });
});

/* ─────────── Lenders ─────────── */
const lenderOut = (l: any) => ({ ...l, ulConfig: parseConfig(l.ulConfigJson), ulConfigJson: undefined });
route.get("/lenders", allow("LENDER_MANAGEMENT", "OPERATIONS", "MIS_REPORTING"), async (c) => {
  const rows = await drizzle(c.env.DB).select().from(lenders).orderBy(asc(lenders.displayOrder));
  return ok(c, rows.map(lenderOut));
});

const lenderPatch = (b: any) => {
  const out: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (b.name !== undefined) out.name = String(b.name);
  if (b.logoUrl !== undefined) out.logoUrl = b.logoUrl || null;
  if (b.lenderType !== undefined) out.lenderType = b.lenderType;
  if (b.active !== undefined) out.active = !!b.active;
  if (b.ulEnabled !== undefined) out.ulEnabled = !!b.ulEnabled;
  if (b.integrationMode !== undefined) out.integrationMode = ["API", "REDIRECT", "MANUAL"].includes(b.integrationMode) ? b.integrationMode : "MANUAL";
  if (b.displayOrder !== undefined) out.displayOrder = Number(b.displayOrder) || 0;
  if (b.ulConfig !== undefined) out.ulConfigJson = JSON.stringify(b.ulConfig ?? {});
  return out;
};

route.post("/lenders", allow("LENDER_MANAGEMENT"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b?.name) return fail(c, 400, "VALIDATION_ERROR", "Lender name is required");
  const db = drizzle(c.env.DB);
  const slug = String(b.slug || b.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  if ((await db.select().from(lenders).where(eq(lenders.slug, slug)).limit(1)).length) return fail(c, 409, "UNIQUE_VIOLATION", "A lender with this name already exists");
  const id = newId("lnd");
  await db.insert(lenders).values({ id, slug, name: b.name, integrationMode: "MANUAL", ulEnabled: true, ...lenderPatch(b) } as any);
  await audit(c.env, c.get("user")!.sub, "LENDER_CREATED", "lender", id, { name: b.name });
  return ok(c, lenderOut((await db.select().from(lenders).where(eq(lenders.id, id)).limit(1))[0]), 201);
});

route.put("/lenders/:id", allow("LENDER_MANAGEMENT"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const db = drizzle(c.env.DB);
  await db.update(lenders).set(lenderPatch(b) as any).where(eq(lenders.id, c.req.param("id")));
  await audit(c.env, c.get("user")!.sub, "LENDER_UPDATED", "lender", c.req.param("id"), { keys: Object.keys(b) });
  const row = (await db.select().from(lenders).where(eq(lenders.id, c.req.param("id"))).limit(1))[0];
  return row ? ok(c, lenderOut(row)) : fail(c, 404, "NOT_FOUND", "Lender not found");
});

/* ─────────── Purposes ─────────── */
route.get("/purposes", async (c) => ok(c, await drizzle(c.env.DB).select().from(loanPurposes).orderBy(asc(loanPurposes.displayOrder))));
const purposePatch = (b: any) => {
  const o: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  for (const k of ["title", "description", "icon"]) if (b[k] !== undefined) o[k] = b[k];
  if (b.displayOrder !== undefined) o.displayOrder = Number(b.displayOrder) || 0;
  if (b.isActive !== undefined) o.isActive = !!b.isActive;
  if (b.showOnHomepage !== undefined) o.showOnHomepage = !!b.showOnHomepage;
  return o;
};
route.post("/purposes", allow("LENDER_MANAGEMENT"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b?.title) return fail(c, 400, "VALIDATION_ERROR", "Title is required");
  const db = drizzle(c.env.DB);
  const slug = String(b.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  if ((await db.select().from(loanPurposes).where(eq(loanPurposes.slug, slug)).limit(1)).length) return fail(c, 409, "UNIQUE_VIOLATION", "Purpose already exists");
  const id = newId("pur");
  await db.insert(loanPurposes).values({ id, slug, title: b.title, ...purposePatch(b) } as any);
  return ok(c, (await db.select().from(loanPurposes).where(eq(loanPurposes.id, id)).limit(1))[0], 201);
});
route.put("/purposes/:id", allow("LENDER_MANAGEMENT"), async (c) => {
  const db = drizzle(c.env.DB);
  await db.update(loanPurposes).set(purposePatch(await c.req.json().catch(() => ({}))) as any).where(eq(loanPurposes.id, c.req.param("id")));
  return ok(c, (await db.select().from(loanPurposes).where(eq(loanPurposes.id, c.req.param("id"))).limit(1))[0]);
});

/* ─────────── Admin users & roles ─────────── */
route.get("/users", allow(), async (c) => {
  const rows = await drizzle(c.env.DB).select().from(users).where(eq(users.role, "ADMIN"));
  return ok(c, rows.map((u) => ({ id: u.id, email: u.email, adminRole: u.adminRole || "SUPER_ADMIN", isActive: u.isActive, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt })));
});
route.post("/users", allow(), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b?.email || !b?.password || String(b.password).length < 8) return fail(c, 400, "VALIDATION_ERROR", "Email and a password of at least 8 characters are required");
  if (!ADMIN_ROLES.includes(b.adminRole)) return fail(c, 400, "VALIDATION_ERROR", "Invalid admin role");
  const db = drizzle(c.env.DB);
  const email = String(b.email).toLowerCase().trim();
  if ((await db.select().from(users).where(eq(users.email, email)).limit(1)).length) return fail(c, 409, "UNIQUE_VIOLATION", "Email already registered");
  const id = newId("u");
  await db.insert(users).values({ id, email, role: "ADMIN", adminRole: b.adminRole, passwordHash: await hashPassword(b.password, Number(c.env.BCRYPT_SALT_ROUNDS || 10)) });
  await audit(c.env, c.get("user")!.sub, "ADMIN_USER_CREATED", "user", id, { email, adminRole: b.adminRole });
  return ok(c, { id, email, adminRole: b.adminRole }, 201);
});
route.put("/users/:id", allow(), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const o: Record<string, unknown> = {};
  if (b.adminRole !== undefined) { if (!ADMIN_ROLES.includes(b.adminRole)) return fail(c, 400, "VALIDATION_ERROR", "Invalid role"); o.adminRole = b.adminRole; }
  if (b.isActive !== undefined) o.isActive = !!b.isActive;
  if (c.req.param("id") === c.get("user")!.sub) return fail(c, 400, "VALIDATION_ERROR", "You cannot change your own role or status");
  await drizzle(c.env.DB).update(users).set(o as any).where(and(eq(users.id, c.req.param("id")), eq(users.role, "ADMIN")));
  await audit(c.env, c.get("user")!.sub, "ADMIN_USER_UPDATED", "user", c.req.param("id"), o);
  return ok(c, { updated: true });
});

/* ─────────── Partners ─────────── */
const PARTNER_VIEW: AdminRole[] = ["OPERATIONS", "SALES_RM"];
route.get("/partners", allow(...PARTNER_VIEW), async (c) => {
  const { type, status, search } = c.req.query();
  const db = drizzle(c.env.DB);
  let rows = await db.select().from(partnerProfiles).orderBy(desc(partnerProfiles.createdAt));
  if (type) rows = rows.filter((p) => p.partnerType === type);
  if (status) rows = rows.filter((p) => p.partnerStatus === status);
  if (search) { const s = search.toLowerCase(); rows = rows.filter((p) => [p.partnerCode, p.businessName, p.contactPerson, p.email, p.mobile].some((v) => (v ?? "").toLowerCase().includes(s))); }
  const apps = await db.select({ partnerId: ulApplications.partnerId, status: ulApplications.status }).from(ulApplications);
  return ok(c, rows.map((p) => ({
    id: p.id, partnerCode: p.partnerCode, businessName: p.businessName, contactPerson: p.contactPerson, email: p.email, mobile: maskMobile(p.mobile),
    partnerType: p.partnerType, partnerStatus: p.partnerStatus, onboardingStage: p.onboardingStage, submittedAt: p.submittedAt, createdAt: p.createdAt,
    referredApplications: apps.filter((a) => a.partnerId === p.id).length, disbursed: apps.filter((a) => a.partnerId === p.id && a.status === "DISBURSED").length,
  })));
});

route.get("/partners/:id", allow(...PARTNER_VIEW), async (c) => {
  const db = drizzle(c.env.DB);
  const p = (await db.select().from(partnerProfiles).where(eq(partnerProfiles.id, c.req.param("id"))).limit(1))[0];
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner not found");
  const docs = await db.select().from(documents).where(eq(documents.ownerUserId, p.userId));
  const agreements = await db.select().from(partnerAgreements).where(eq(partnerAgreements.partnerId, p.id));
  const audits = await db.select().from(auditLogs).where(and(eq(auditLogs.entityType, "partner"), eq(auditLogs.entityId, p.id))).orderBy(desc(auditLogs.createdAt)).limit(50);
  const reqs = await db.select().from(partnerDocRequirements).where(eq(partnerDocRequirements.partnerType, p.partnerType ?? "INDIVIDUAL"));
  const changes = await db.select().from(partnerChangeRequests).where(eq(partnerChangeRequests.partnerId, p.id)).orderBy(desc(partnerChangeRequests.createdAt));
  const profile = JSON.parse(p.profileJson || "{}");
  const bank = p.bankAccount ? JSON.parse(p.bankAccount) : null;
  return ok(c, {
    partner: { ...p, profileJson: undefined, bankAccount: undefined, panNumber: p.panNumber ? `XXXXXX${p.panNumber.slice(-4)}` : null },
    profile: { ...profile, documents: undefined }, bank: bank ? { ...bank, accountNumber: maskAccount(bank.accountNumber) } : null,
    documents: docs.map((d) => ({ id: d.id, docKey: d.documentName, fileName: d.fileName, status: d.status, rejectionReason: d.rejectionReason, url: d.storageKey, createdAt: d.createdAt })),
    requirements: reqs, agreements, audit: audits, changeRequests: changes,
  });
});

route.put("/partners/:id/status", allow("OPERATIONS"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!PARTNER_STATUSES.includes(b?.status)) return fail(c, 400, "VALIDATION_ERROR", "Invalid partner status");
  if (["REJECTED", "RESUBMISSION_REQUIRED", "DOCUMENTS_PENDING", "SUSPENDED", "DEACTIVATED"].includes(b.status) && !b.remarks) return fail(c, 400, "VALIDATION_ERROR", "Remarks are required for this action");
  const db = drizzle(c.env.DB);
  const p = (await db.select().from(partnerProfiles).where(eq(partnerProfiles.id, c.req.param("id"))).limit(1))[0];
  if (!p) return fail(c, 404, "NOT_FOUND", "Partner not found");
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { partnerStatus: b.status, adminRemarks: b.remarks ?? p.adminRemarks, updatedAt: now };
  if (b.status === "APPROVED") Object.assign(patch, { kycStatus: "VERIFIED", activatedAt: p.activatedAt ?? now, onboardingStep: "COMPLETE", bankStatus: "VERIFIED" });
  if (b.status === "RESUBMISSION_REQUIRED" || b.status === "DOCUMENTS_PENDING") patch.onboardingStage = 5;
  await db.update(partnerProfiles).set(patch as any).where(eq(partnerProfiles.id, p.id));
  await audit(c.env, c.get("user")!.sub, "PARTNER_STATUS_CHANGED", "partner", p.id, { from: p.partnerStatus, to: b.status, remarks: b.remarks });
  await notify(c.env, p.userId, `Partner application: ${b.status.replace(/_/g, " ")}`, b.remarks || "Your partner account status has been updated.");
  return ok(c, { partnerStatus: b.status });
});

route.post("/partners/:id/remarks", allow(...PARTNER_VIEW), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b?.remarks) return fail(c, 400, "VALIDATION_ERROR", "Remarks required");
  await audit(c.env, c.get("user")!.sub, "PARTNER_REMARK", "partner", c.req.param("id"), { remarks: b.remarks });
  return ok(c, { saved: true });
});

route.get("/change-requests", allow("OPERATIONS"), async (c) => {
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(partnerChangeRequests).where(eq(partnerChangeRequests.status, "PENDING")).orderBy(desc(partnerChangeRequests.createdAt));
  const ps = Object.fromEntries((await db.select().from(partnerProfiles)).map((p) => [p.id, p]));
  return ok(c, rows.map((r) => ({ ...r, changes: JSON.parse(r.changesJson), partnerCode: ps[r.partnerId]?.partnerCode, businessName: ps[r.partnerId]?.businessName })));
});
route.put("/change-requests/:id", allow("OPERATIONS"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const db = drizzle(c.env.DB);
  const r = (await db.select().from(partnerChangeRequests).where(eq(partnerChangeRequests.id, c.req.param("id"))).limit(1))[0];
  if (!r || r.status !== "PENDING") return fail(c, 404, "NOT_FOUND", "Request not found");
  const approve = b?.action === "approve";
  if (approve) {
    const p = (await db.select().from(partnerProfiles).where(eq(partnerProfiles.id, r.partnerId)).limit(1))[0]!;
    const ch = JSON.parse(r.changesJson);
    const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    for (const k of ["businessName", "contactPerson", "address", "city", "state", "pincode", "gstNumber"]) if (ch[k] !== undefined) patch[k] = ch[k];
    if (ch.bank) patch.bankAccount = JSON.stringify({ ...(p.bankAccount ? JSON.parse(p.bankAccount) : {}), ...ch.bank });
    if (ch.signatory) patch.profileJson = JSON.stringify({ ...JSON.parse(p.profileJson || "{}"), signatory: ch.signatory });
    await db.update(partnerProfiles).set(patch as any).where(eq(partnerProfiles.id, p.id));
  }
  await db.update(partnerChangeRequests).set({ status: approve ? "APPROVED" : "REJECTED", reviewedBy: c.get("user")!.sub, remarks: b?.remarks ?? null }).where(eq(partnerChangeRequests.id, r.id));
  await audit(c.env, c.get("user")!.sub, approve ? "PROFILE_CHANGE_APPROVED" : "PROFILE_CHANGE_REJECTED", "partner", r.partnerId, { requestId: r.id });
  return ok(c, { status: approve ? "APPROVED" : "REJECTED" });
});

/* ─────────── Partner configuration ─────────── */
route.get("/partner-config", allow("OPERATIONS"), async (c) => {
  const db = drizzle(c.env.DB);
  return ok(c, {
    documentRequirements: await db.select().from(partnerDocRequirements).orderBy(asc(partnerDocRequirements.partnerType), asc(partnerDocRequirements.displayOrder)),
    agreementTemplates: await db.select().from(agreementTemplates).orderBy(desc(agreementTemplates.version)),
  });
});
route.post("/partner-config/documents", allow("OPERATIONS"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b?.partnerType || !b?.label) return fail(c, 400, "VALIDATION_ERROR", "partnerType and label required");
  const docKey = String(b.docKey || b.label).toUpperCase().replace(/[^A-Z0-9]+/g, "_");
  await drizzle(c.env.DB).insert(partnerDocRequirements).values({ id: newId("pdr"), partnerType: b.partnerType, docKey, label: b.label, mandatory: b.mandatory !== false, displayOrder: Number(b.displayOrder) || 99 });
  return ok(c, { docKey }, 201);
});
route.put("/partner-config/documents/:id", allow("OPERATIONS"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const o: Record<string, unknown> = {};
  if (b.mandatory !== undefined) o.mandatory = !!b.mandatory;
  if (b.active !== undefined) o.active = !!b.active;
  if (b.label !== undefined) o.label = b.label;
  await drizzle(c.env.DB).update(partnerDocRequirements).set(o as any).where(eq(partnerDocRequirements.id, c.req.param("id")));
  return ok(c, { updated: true });
});
route.post("/partner-config/agreements", allow(), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!["NDA", "REFERRAL"].includes(b?.agreementType) || !b?.title || !b?.body) return fail(c, 400, "VALIDATION_ERROR", "agreementType, title and body required");
  const db = drizzle(c.env.DB);
  const pt = b.partnerType || "ALL";
  const prev = (await db.select().from(agreementTemplates).where(and(eq(agreementTemplates.agreementType, b.agreementType), eq(agreementTemplates.partnerType, pt))).orderBy(desc(agreementTemplates.version)).limit(1))[0];
  await db.update(agreementTemplates).set({ active: false }).where(and(eq(agreementTemplates.agreementType, b.agreementType), eq(agreementTemplates.partnerType, pt)));
  const id = newId("agt");
  await db.insert(agreementTemplates).values({ id, agreementType: b.agreementType, partnerType: pt, version: (prev?.version ?? 0) + 1, title: b.title, body: b.body });
  return ok(c, { id, version: (prev?.version ?? 0) + 1 }, 201);
});

/* ─────────── Commission rate cards, ledger & payouts ─────────── */
route.get("/rate-cards", allow("OPERATIONS", "MIS_REPORTING"), async (c) => ok(c, await drizzle(c.env.DB).select().from(commissionRateCards).orderBy(desc(commissionRateCards.createdAt))));
route.post("/rate-cards", allow(), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!["PERCENT", "FLAT"].includes(b?.ruleType)) return fail(c, 400, "VALIDATION_ERROR", "ruleType must be PERCENT or FLAT");
  const db = drizzle(c.env.DB);
  const purposeId = b.purposeId || null, lenderId = b.lenderId || null;
  const same = (await db.select().from(commissionRateCards)).filter((r) => r.purposeId === purposeId && r.lenderId === lenderId && r.outcome === "DISBURSED");
  const version = Math.max(0, ...same.map((r) => r.version)) + 1;
  for (const r of same) await db.update(commissionRateCards).set({ active: false }).where(eq(commissionRateCards.id, r.id));
  const id = newId("crc");
  await db.insert(commissionRateCards).values({
    id, version, purposeId, lenderId, outcome: "DISBURSED", ruleType: b.ruleType,
    payoutBps: b.ruleType === "PERCENT" ? Math.round(Number(b.payoutPct) * 100) : null,
    flatAmountPaise: b.ruleType === "FLAT" ? paise(Number(b.flatAmountInr)) : null, notes: b.notes ?? null, createdBy: c.get("user")!.sub,
  });
  await audit(c.env, c.get("user")!.sub, "RATE_CARD_CREATED", "rate_card", id, { version, purposeId, lenderId });
  return ok(c, { id, version }, 201);
});

route.get("/commissions", allow("OPERATIONS", "MIS_REPORTING"), async (c) => {
  const db = drizzle(c.env.DB);
  const status = c.req.query("status");
  let rows = await db.select().from(partnerCommissionLedger).orderBy(desc(partnerCommissionLedger.createdAt));
  if (status) rows = rows.filter((r) => r.status === status);
  const ps = Object.fromEntries((await db.select().from(partnerProfiles)).map((p) => [p.id, p]));
  const apps = Object.fromEntries((await db.select().from(ulApplications)).map((a) => [a.id, a]));
  return ok(c, rows.map((r) => ({ ...r, baseAmountInr: inr(r.baseAmountPaise), commissionInr: inr(r.commissionPaise), partnerCode: ps[r.partnerId]?.partnerCode, businessName: ps[r.partnerId]?.businessName, applicationNo: apps[r.applicationId]?.applicationNo })));
});
route.put("/commissions/:id", allow("OPERATIONS"), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!["APPROVED", "REVERSED"].includes(b?.status)) return fail(c, 400, "VALIDATION_ERROR", "Status must be APPROVED or REVERSED");
  const db = drizzle(c.env.DB);
  const r = (await db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.id, c.req.param("id"))).limit(1))[0];
  if (!r) return fail(c, 404, "NOT_FOUND", "Entry not found");
  if (r.status === "PAID" && b.status === "APPROVED") return fail(c, 409, "LOCKED", "Already paid");
  await db.update(partnerCommissionLedger).set({ status: b.status, notes: b.notes ?? r.notes, updatedAt: new Date().toISOString() }).where(eq(partnerCommissionLedger.id, r.id));
  await audit(c.env, c.get("user")!.sub, `COMMISSION_${b.status}`, "commission", r.id, { notes: b.notes });
  return ok(c, { status: b.status });
});

route.get("/payout-runs", allow("OPERATIONS", "MIS_REPORTING"), async (c) => {
  const rows = await drizzle(c.env.DB).select().from(partnerPayoutRuns).orderBy(desc(partnerPayoutRuns.createdAt));
  return ok(c, rows.map((r) => ({ ...r, totalInr: inr(r.totalPaise) })));
});
route.post("/payout-runs", allow("OPERATIONS"), async (c) => {
  const db = drizzle(c.env.DB);
  const entries = await db.select().from(partnerCommissionLedger).where(and(eq(partnerCommissionLedger.status, "APPROVED"), isNull(partnerCommissionLedger.payoutRunId)));
  if (!entries.length) return fail(c, 400, "NOTHING_TO_PAY", "No approved commissions pending payout");
  const id = newId("ppr");
  const total = entries.reduce((t, e) => t + e.commissionPaise, 0);
  await db.insert(partnerPayoutRuns).values({ id, runNo: newReferenceNo("PAYOUT"), status: "DRAFT", totalPaise: total, entryCount: entries.length, createdBy: c.get("user")!.sub });
  await db.update(partnerCommissionLedger).set({ payoutRunId: id }).where(inArray(partnerCommissionLedger.id, entries.map((e) => e.id)));
  await audit(c.env, c.get("user")!.sub, "PAYOUT_RUN_CREATED", "payout_run", id, { total, count: entries.length });
  return ok(c, { id, totalInr: inr(total), entryCount: entries.length }, 201);
});
route.put("/payout-runs/:id", allow(), async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const db = drizzle(c.env.DB);
  const run = (await db.select().from(partnerPayoutRuns).where(eq(partnerPayoutRuns.id, c.req.param("id"))).limit(1))[0];
  if (!run) return fail(c, 404, "NOT_FOUND", "Payout run not found");
  const now = new Date().toISOString();
  const actor = c.get("user")!.sub;
  if (b?.action === "approve" && run.status === "DRAFT") {
    if (run.createdBy === actor) return fail(c, 403, "MAKER_CHECKER", "A different admin must approve this payout run");
    await db.update(partnerPayoutRuns).set({ status: "APPROVED", approvedBy: actor, approvedAt: now }).where(eq(partnerPayoutRuns.id, run.id));
  } else if (b?.action === "mark_paid" && run.status === "APPROVED") {
    if (!b.paymentReference) return fail(c, 400, "VALIDATION_ERROR", "Payment reference is required");
    await db.update(partnerPayoutRuns).set({ status: "PAID", paidAt: now, paymentReference: b.paymentReference }).where(eq(partnerPayoutRuns.id, run.id));
    const entries = await db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.payoutRunId, run.id));
    await db.update(partnerCommissionLedger).set({ status: "PAID", updatedAt: now }).where(eq(partnerCommissionLedger.payoutRunId, run.id));
    const ps = Object.fromEntries((await db.select().from(partnerProfiles)).map((p) => [p.id, p]));
    for (const pid of new Set(entries.map((e) => e.partnerId))) {
      const amt = entries.filter((e) => e.partnerId === pid).reduce((t, e) => t + e.commissionPaise, 0);
      if (ps[pid]) await notify(c.env, ps[pid].userId, "Commission payout processed", `₹${(inr(amt) ?? 0).toLocaleString("en-IN")} has been paid. Ref: ${b.paymentReference}`);
    }
  } else if (b?.action === "cancel" && run.status === "DRAFT") {
    await db.update(partnerCommissionLedger).set({ payoutRunId: null }).where(eq(partnerCommissionLedger.payoutRunId, run.id));
    await db.update(partnerPayoutRuns).set({ status: "CANCELLED" }).where(eq(partnerPayoutRuns.id, run.id));
  } else return fail(c, 400, "INVALID_TRANSITION", `Cannot ${b?.action} a ${run.status} run`);
  await audit(c.env, actor, `PAYOUT_RUN_${String(b.action).toUpperCase()}`, "payout_run", run.id, { paymentReference: b.paymentReference });
  return ok(c, { updated: true });
});
route.get("/payout-runs/:id/export.csv", allow("OPERATIONS", "MIS_REPORTING"), async (c) => {
  const db = drizzle(c.env.DB);
  const entries = await db.select().from(partnerCommissionLedger).where(eq(partnerCommissionLedger.payoutRunId, c.req.param("id")));
  const ps = Object.fromEntries((await db.select().from(partnerProfiles)).map((p) => [p.id, p]));
  const apps = Object.fromEntries((await db.select().from(ulApplications)).map((a) => [a.id, a]));
  const lines = entries.map((e) => {
    const p = ps[e.partnerId]; const bank = p?.bankAccount ? JSON.parse(p.bankAccount) : {};
    return [p?.partnerCode, p?.businessName, bank.accountHolder, bank.accountNumber, bank.ifsc, apps[e.applicationId]?.applicationNo, inr(e.baseAmountPaise), inr(e.commissionPaise), e.status].map((v) => `"${String(v ?? "")}"`).join(",");
  });
  return new Response(["Partner ID,Name,Account Holder,Account Number,IFSC,Application No,Disbursed (INR),Commission (INR),Status", ...lines].join("\n"), { headers: { "content-type": "text/csv", "content-disposition": "attachment; filename=payout-run.csv" } });
});

route.get("/leads", allow(...PARTNER_VIEW), async (c) => {
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(leads).orderBy(desc(leads.createdAt)).limit(200);
  return ok(c, rows.map((l) => ({ ...l, customerMobile: maskMobile(l.customerMobile) })));
});

export default route;
