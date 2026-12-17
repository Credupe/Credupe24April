/**
 * Operations & Employee workspace: application lifecycle, assignment, remarks, follow-up tasks, reports.
 * SUPER_ADMIN / OPERATIONS see everything; EMPLOYEE, SALES_RM and CUSTOMER_SUPPORT see only what is assigned to them.
 */
import { Hono } from "hono";
import { drizzle } from "drizzle-orm/d1";
import { eq, desc, and } from "drizzle-orm";
import type { AppEnv } from "../env";
import { users, ulApplications, ulTasks, ulRemarks, leads, partnerProfiles, loanPurposes, lenders, documents, customerProfiles, referralEvents, ADMIN_ROLES } from "../db/schema";
import { ok, fail } from "../lib/envelope";
import { newId } from "../lib/ids";
import { requireAuth, requireRole } from "../middleware/auth";
import { STATUS_LABELS, inr, maskMobile, setStatus, audit, parseConfig } from "../lib/ul";
import { UL_STATUSES } from "../db/schema";
import { applicationDetail, serializeApp } from "./ul-journey";
import { filteredApps } from "./ul-admin";

type Role = (typeof ADMIN_ROLES)[number];
const route = new Hono<AppEnv & { Variables: { adminRole: Role } }>();
const FULL: Role[] = ["SUPER_ADMIN", "OPERATIONS"];
const EMP_STATUSES = ["APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW"];
const PENDING_REVIEW = ["LEAD_SUBMITTED", "LENDER_SELECTED"];
const PROCESSING = ["APPLICATION_IN_PROGRESS", "UNDER_REVIEW"];

route.use("*", requireAuth, requireRole("ADMIN"));
route.use("*", async (c, next) => {
  const u = (await drizzle(c.env.DB).select().from(users).where(eq(users.id, c.get("user")!.sub)).limit(1))[0];
  if (!u?.isActive) return fail(c, 403, "FORBIDDEN", "Account disabled");
  c.set("adminRole", (u.adminRole as Role) || "SUPER_ADMIN");
  await next();
});
const isFull = (c: any) => FULL.includes(c.get("adminRole"));
const needFull = (c: any) => (isFull(c) ? null : fail(c, 403, "FORBIDDEN", "Only Operations can perform this action"));

async function scopedApps(c: any) {
  const rows = await filteredApps(c);
  return isFull(c) ? rows : rows.filter((a: any) => a.assignedTo === c.get("user")!.sub);
}
async function lookups(db: any) {
  const [ps, ls, pp, us] = await Promise.all([db.select().from(loanPurposes), db.select().from(lenders), db.select().from(partnerProfiles), db.select().from(users).where(eq(users.role, "ADMIN"))]);
  return { purpose: Object.fromEntries(ps.map((x: any) => [x.id, x.title])), lender: Object.fromEntries(ls.map((x: any) => [x.id, x.name])), partner: Object.fromEntries(pp.map((x: any) => [x.id, x])), employee: Object.fromEntries(us.map((x: any) => [x.id, x.email])) };
}
const bucket = (s: string) => (["APPLICATION_STARTED", "DETAILS_SUBMITTED", "BUREAU_CHECK_PENDING", "BUREAU_CHECK_COMPLETED", "ELIGIBILITY_COMPLETED"].includes(s) ? "INCOMPLETE" : PENDING_REVIEW.includes(s) ? "PENDING_REVIEW" : s === "DOCUMENTS_PENDING" ? "DOCUMENTS_PENDING" : PROCESSING.includes(s) ? "PROCESSING" : s);

route.get("/me", (c) => ok(c, { adminRole: c.get("adminRole"), fullAccess: isFull(c), userId: c.get("user")!.sub }));

route.get("/lenders", async (c) => {
  const deny = needFull(c); if (deny) return deny;
  const rows = await drizzle(c.env.DB).select().from(lenders);
  return ok(c, rows.map((l) => {
    const cfg = parseConfig(l.ulConfigJson);
    return { id: l.id, name: l.name, lenderType: l.lenderType, active: l.active, ulEnabled: l.ulEnabled, minAmountInr: cfg.minAmountInr ?? null, maxAmountInr: cfg.maxAmountInr ?? null };
  }));
});

route.patch("/lenders/:id/amount-limits", async (c) => {
  const deny = needFull(c); if (deny) return deny;
  const b = await c.req.json().catch(() => ({}));
  const min = Number(b?.minAmountInr), max = Number(b?.maxAmountInr);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max <= 0) return fail(c, 400, "VALIDATION_ERROR", "Enter valid minimum and maximum loan amounts");
  if (min >= max) return fail(c, 400, "VALIDATION_ERROR", "Minimum loan amount must be less than the maximum");
  const db = drizzle(c.env.DB);
  const l = (await db.select().from(lenders).where(eq(lenders.id, c.req.param("id"))).limit(1))[0];
  if (!l) return fail(c, 404, "NOT_FOUND", "Lender not found");
  const cfg = { ...parseConfig(l.ulConfigJson), minAmountInr: Math.round(min), maxAmountInr: Math.round(max) };
  await db.update(lenders).set({ ulConfigJson: JSON.stringify(cfg) }).where(eq(lenders.id, l.id));
  await audit(c.env, c.get("user")!.sub, "LENDER_AMOUNT_LIMITS_UPDATED", "lender", l.id, { minAmountInr: cfg.minAmountInr, maxAmountInr: cfg.maxAmountInr });
  return ok(c, { id: l.id, minAmountInr: cfg.minAmountInr, maxAmountInr: cfg.maxAmountInr });
});

route.get("/employees", async (c) => {
  const rows = await drizzle(c.env.DB).select().from(users).where(eq(users.role, "ADMIN"));
  return ok(c, rows.filter((u) => u.isActive).map((u) => ({ id: u.id, email: u.email, adminRole: u.adminRole || "SUPER_ADMIN" })));
});

route.get("/stats", async (c) => {
  const db = drizzle(c.env.DB);
  const apps = await scopedApps(c);
  const ld = await db.select().from(leads);
  const myLeads = isFull(c) ? ld : ld.filter((l) => l.assignedEmployeeId === c.get("user")!.sub);
  const count = (b: string) => apps.filter((a: any) => bucket(a.status) === b).length;
  const tasks = await db.select().from(ulTasks).where(eq(ulTasks.assignedTo, c.get("user")!.sub));
  return ok(c, {
    totalApplications: apps.length, totalLeads: myLeads.length, totalCustomers: new Set(apps.map((a: any) => a.userId)).size,
    incomplete: count("INCOMPLETE"), pendingReview: count("PENDING_REVIEW"), documentsPending: count("DOCUMENTS_PENDING"), processing: count("PROCESSING"),
    approved: count("APPROVED"), rejected: count("REJECTED"), disbursed: count("DISBURSED"), withdrawn: count("CUSTOMER_WITHDRAWN"),
    disbursedValueInr: apps.filter((a: any) => a.status === "DISBURSED").reduce((t: number, a: any) => t + (inr(a.disbursedAmountPaise) ?? 0), 0),
    openTasks: tasks.filter((t) => t.status === "OPEN").length, overdueTasks: tasks.filter((t) => t.status === "OPEN" && t.dueAt && t.dueAt < new Date().toISOString()).length,
  });
});

route.get("/applications", async (c) => {
  const db = drizzle(c.env.DB);
  const L = await lookups(db);
  let rows = await scopedApps(c);
  if (c.req.query("bucket")) rows = rows.filter((a: any) => bucket(a.status) === c.req.query("bucket"));
  return ok(c, rows.slice(0, 200).map((a: any) => ({
    ...serializeApp(a), mobile: isFull(c) ? a.mobile : maskMobile(a.mobile), purposeTitle: L.purpose[a.purposeId] ?? null, lenderName: L.lender[a.lenderId] ?? null,
    partnerCode: L.partner[a.partnerId]?.partnerCode ?? null, partnerName: L.partner[a.partnerId]?.businessName ?? null, assignedTo: a.assignedTo, assignedEmail: L.employee[a.assignedTo] ?? null, bucket: bucket(a.status),
  })));
});

route.get("/applications/:id", async (c) => {
  const db = drizzle(c.env.DB);
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, c.req.param("id"))).limit(1))[0];
  if (!app || (!isFull(c) && app.assignedTo !== c.get("user")!.sub)) return fail(c, 404, "NOT_FOUND", "Application not found");
  const L = await lookups(db);
  const d = await applicationDetail(db, app);
  const remarks = await db.select().from(ulRemarks).where(eq(ulRemarks.applicationId, app.id)).orderBy(desc(ulRemarks.createdAt));
  const tasks = await db.select().from(ulTasks).where(eq(ulTasks.applicationId, app.id)).orderBy(desc(ulTasks.createdAt));
  const docs = await db.select().from(documents).where(eq(documents.ownerUserId, app.userId));
  const refs = app.partnerId ? await db.select().from(referralEvents).where(and(eq(referralEvents.partnerId, app.partnerId), eq(referralEvents.userId, app.userId))).orderBy(desc(referralEvents.createdAt)) : [];
  return ok(c, {
    ...d, application: { ...d.application, mobile: isFull(c) ? app.mobile : maskMobile(app.mobile), panMasked: isFull(c) ? d.application.panMasked : null },
    bureau: isFull(c) ? d.bureau : d.bureau ? { restricted: true } : null,
    reviewFlags: JSON.parse(app.reviewFlagsJson || "[]"), assignedTo: app.assignedTo, assignedEmail: L.employee[app.assignedTo ?? ""] ?? null,
    partner: app.partnerId ? { id: app.partnerId, partnerCode: L.partner[app.partnerId]?.partnerCode, businessName: L.partner[app.partnerId]?.businessName } : null,
    remarks: remarks.map((r) => ({ ...r, author: L.employee[r.authorId] ?? r.authorId })), tasks: tasks.map((t) => ({ ...t, assignee: L.employee[t.assignedTo] })),
    documents: docs.map((x) => ({ id: x.id, name: x.documentName ?? x.fileName, status: x.status, url: x.storageKey, rejectionReason: x.rejectionReason })),
    referralHistory: refs,
  });
});

route.post("/applications/:id/assign", async (c) => {
  const e = needFull(c); if (e) return e;
  const b = await c.req.json().catch(() => ({}));
  const db = drizzle(c.env.DB);
  const emp = (await db.select().from(users).where(and(eq(users.id, String(b?.employeeId ?? "")), eq(users.role, "ADMIN"))).limit(1))[0];
  if (!emp) return fail(c, 400, "VALIDATION_ERROR", "Select a valid employee");
  await db.update(ulApplications).set({ assignedTo: emp.id, updatedAt: new Date().toISOString() }).where(eq(ulApplications.id, c.req.param("id")));
  await audit(c.env, c.get("user")!.sub, "APPLICATION_ASSIGNED", "ul_application", c.req.param("id"), { to: emp.email });
  return ok(c, { assignedTo: emp.id });
});

route.post("/applications/:id/remarks", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b?.body || String(b.body).trim().length < 2) return fail(c, 400, "VALIDATION_ERROR", "Remark is required");
  const db = drizzle(c.env.DB);
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, c.req.param("id"))).limit(1))[0];
  if (!app || (!isFull(c) && app.assignedTo !== c.get("user")!.sub)) return fail(c, 404, "NOT_FOUND", "Application not found");
  await db.insert(ulRemarks).values({ id: newId("rmk"), applicationId: app.id, authorId: c.get("user")!.sub, body: String(b.body).trim() });
  return ok(c, { saved: true }, 201);
});

route.post("/applications/:id/status", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!UL_STATUSES.includes(b?.status)) return fail(c, 400, "VALIDATION_ERROR", "Invalid status");
  const db = drizzle(c.env.DB);
  const app = (await db.select().from(ulApplications).where(eq(ulApplications.id, c.req.param("id"))).limit(1))[0];
  if (!app || (!isFull(c) && app.assignedTo !== c.get("user")!.sub)) return fail(c, 404, "NOT_FOUND", "Application not found");
  if (!isFull(c) && !EMP_STATUSES.includes(b.status)) return fail(c, 403, "FORBIDDEN", "Your role can only move applications to In Progress, Documents Pending or Under Review");
  if (["CUSTOMER_WITHDRAWN", "DISBURSED", "REJECTED"].includes(app.status) && c.get("adminRole") !== "SUPER_ADMIN") return fail(c, 409, "INVALID_TRANSITION", "This application is closed and its status can no longer be changed");
  if (b.status === "DISBURSED" && !b.disbursedAmountInr) return fail(c, 400, "VALIDATION_ERROR", "Disbursed amount is required");
  const extra: Record<string, unknown> = {};
  if (b.disbursedAmountInr) { extra.disbursedAmountPaise = Math.round(Number(b.disbursedAmountInr) * 100); extra.disbursedAt = new Date().toISOString(); }
  if (b.lenderReference) extra.lenderReference = String(b.lenderReference);
  const u = await setStatus(c.env, app.id, b.status, c.get("user")!.sub, b.note || "Updated from operations", extra);
  await audit(c.env, c.get("user")!.sub, "UL_STATUS_UPDATE", "ul_application", app.id, { status: b.status });
  return ok(c, serializeApp(u));
});

/* Follow-up tasks */
route.get("/tasks", async (c) => {
  const db = drizzle(c.env.DB);
  const L = await lookups(db);
  const all = await db.select().from(ulTasks).orderBy(desc(ulTasks.createdAt));
  const rows = c.req.query("scope") === "all" && isFull(c) ? all : all.filter((t) => t.assignedTo === c.get("user")!.sub);
  const apps = Object.fromEntries((await db.select().from(ulApplications)).map((a) => [a.id, a.applicationNo]));
  return ok(c, rows.map((t) => ({ ...t, assignee: L.employee[t.assignedTo], applicationNo: t.applicationId ? apps[t.applicationId] : null, overdue: t.status === "OPEN" && !!t.dueAt && t.dueAt < new Date().toISOString() })));
});
route.post("/tasks", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b?.title) return fail(c, 400, "VALIDATION_ERROR", "Task title is required");
  const assignedTo = isFull(c) && b.assignedTo ? String(b.assignedTo) : c.get("user")!.sub;
  const id = newId("tsk");
  await drizzle(c.env.DB).insert(ulTasks).values({ id, applicationId: b.applicationId ?? null, leadId: b.leadId ?? null, assignedTo, title: String(b.title), dueAt: b.dueAt ?? null, createdBy: c.get("user")!.sub });
  return ok(c, { id }, 201);
});
route.patch("/tasks/:id", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const db = drizzle(c.env.DB);
  const t = (await db.select().from(ulTasks).where(eq(ulTasks.id, c.req.param("id"))).limit(1))[0];
  if (!t || (!isFull(c) && t.assignedTo !== c.get("user")!.sub)) return fail(c, 404, "NOT_FOUND", "Task not found");
  const status = b?.status === "DONE" ? "DONE" : "OPEN";
  await db.update(ulTasks).set({ status, completedAt: status === "DONE" ? new Date().toISOString() : null }).where(eq(ulTasks.id, t.id));
  return ok(c, { status });
});

/* Leads */
route.get("/leads", async (c) => {
  const db = drizzle(c.env.DB);
  const L = await lookups(db);
  const all = await db.select().from(leads).orderBy(desc(leads.createdAt));
  const rows = isFull(c) ? all : all.filter((l) => l.assignedEmployeeId === c.get("user")!.sub);
  const apps = await db.select().from(ulApplications);
  return ok(c, rows.slice(0, 300).map((l) => {
    const app = apps.find((a) => a.leadId === l.id);
    return { id: l.id, customerName: l.customerName, mobile: isFull(c) ? l.customerMobile : maskMobile(l.customerMobile), status: l.status, partnerCode: L.partner[l.partnerId]?.partnerCode, partnerName: L.partner[l.partnerId]?.businessName, amountInr: inr(l.amountRequestedPaise), createdAt: l.createdAt, assignedTo: l.assignedEmployeeId, assignedEmail: L.employee[l.assignedEmployeeId ?? ""] ?? null, applicationNo: app?.applicationNo ?? null, applicationStatus: app ? STATUS_LABELS[app.status as keyof typeof STATUS_LABELS] : null };
  }));
});
route.post("/leads/:id/assign", async (c) => {
  const e = needFull(c); if (e) return e;
  const b = await c.req.json().catch(() => ({}));
  await drizzle(c.env.DB).update(leads).set({ assignedEmployeeId: b?.employeeId || null, updatedAt: new Date().toISOString() }).where(eq(leads.id, c.req.param("id")));
  await audit(c.env, c.get("user")!.sub, "LEAD_ASSIGNED", "lead", c.req.param("id"), { to: b?.employeeId });
  return ok(c, { assigned: true });
});

/* Reports */
route.get("/reports", async (c) => {
  const db = drizzle(c.env.DB);
  const L = await lookups(db);
  const apps = await scopedApps(c);
  const period = c.req.query("period") || "monthly";
  const key = (d: string) => {
    const dt = new Date(d.replace(" ", "T") + (d.includes("Z") ? "" : "Z"));
    if (period === "daily") return dt.toISOString().slice(0, 10);
    if (period === "weekly") { const m = new Date(dt); m.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7)); return `Wk ${m.toISOString().slice(0, 10)}`; }
    return dt.toISOString().slice(0, 7);
  };
  const series: Record<string, any> = {};
  for (const a of apps as any[]) {
    const k = key(a.createdAt);
    series[k] ??= { period: k, applications: 0, approved: 0, rejected: 0, disbursed: 0, disbursedValueInr: 0 };
    series[k].applications++;
    if (["APPROVED", "DISBURSED"].includes(a.status)) series[k].approved++;
    if (a.status === "REJECTED") series[k].rejected++;
    if (a.status === "DISBURSED") { series[k].disbursed++; series[k].disbursedValueInr += inr(a.disbursedAmountPaise) ?? 0; }
  }
  const group = (fn: (a: any) => string | null, label: (k: string) => string) => {
    const m: Record<string, any> = {};
    for (const a of apps as any[]) { const k = fn(a); if (!k) continue; m[k] ??= { key: k, name: label(k), applications: 0, approved: 0, disbursed: 0, disbursedValueInr: 0 }; m[k].applications++; if (["APPROVED", "DISBURSED"].includes(a.status)) m[k].approved++; if (a.status === "DISBURSED") { m[k].disbursed++; m[k].disbursedValueInr += inr(a.disbursedAmountPaise) ?? 0; } }
    return Object.values(m).map((x: any) => ({ ...x, conversionPct: x.applications ? Math.round((x.disbursed / x.applications) * 1000) / 10 : 0 })).sort((a: any, b: any) => b.applications - a.applications);
  };
  const tasks = await db.select().from(ulTasks);
  const employeeWise = group((a) => a.assignedTo, (k) => L.employee[k] ?? k).map((e: any) => ({ ...e, openTasks: tasks.filter((t) => t.assignedTo === e.key && t.status === "OPEN").length, doneTasks: tasks.filter((t) => t.assignedTo === e.key && t.status === "DONE").length }));
  const ld = await db.select().from(leads);
  return ok(c, {
    series: Object.values(series).sort((a: any, b: any) => (a.period < b.period ? -1 : 1)),
    partnerWise: group((a) => a.partnerId, (k) => `${L.partner[k]?.partnerCode ?? ""} · ${L.partner[k]?.businessName ?? ""}`).map((p: any) => ({ ...p, leads: ld.filter((l) => l.partnerId === p.key).length })),
    employeeWise, productWise: group((a) => a.purposeId, (k) => L.purpose[k] ?? k),
    leadSources: group((a) => a.attributionSource, (k) => k.replace(/_/g, " ")),
    incomplete: (apps as any[]).filter((a) => bucket(a.status) === "INCOMPLETE").map((a) => ({ id: a.id, applicationNo: a.applicationNo, fullName: a.fullName, step: a.currentStep, updatedAt: a.updatedAt, partnerCode: L.partner[a.partnerId]?.partnerCode ?? null })),
  });
});

export default route;
