import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { useToast } from "@/hooks/use-toast";
import { formatINR, statusTone, humanize, UL_STATUS_OPTIONS } from "@/components/ul/ul-utils";
import { Table, selCls, Stat } from "@/components/admin/ul/UlOverview";

export const OpsStats = ({ s }: { s: any }) => (
  <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3" data-testid="ops-stats">
    {[["Applications", s.totalApplications], ["Leads", s.totalLeads], ["Customers", s.totalCustomers], ["Incomplete", s.incomplete], ["Pending review", s.pendingReview], ["Documents pending", s.documentsPending],
      ["Under process", s.processing], ["Approved", s.approved], ["Rejected", s.rejected], ["Disbursed", s.disbursed], ["Disbursed value", formatINR(s.disbursedValueInr)], ["My open tasks", `${s.openTasks}${s.overdueTasks ? ` (${s.overdueTasks} overdue)` : ""}`]]
      .map(([l, v]) => <Stat key={l} label={l} value={v} testId={`ops-stat-${String(l).toLowerCase().replace(/\s+/g, "-")}`} />)}
  </div>
);

const Detail = ({ id, me, employees, onClose, onChanged }: { id: string; me: any; employees: any[]; onClose: () => void; onChanged: () => void }) => {
  const [d, setD] = useState<any>(null);
  const [f, setF] = useState<any>({});
  const { toast } = useToast();
  const load = () => credupeApi.ops.application(id).then((x) => { setD(x); setF((o: any) => ({ ...o, status: x.application.status })); });
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);
  const run = async (fn: () => Promise<any>, msg: string) => { try { await fn(); toast({ title: msg }); load(); onChanged(); } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); } };
  if (!d) return null;
  const a = d.application;
  const statuses = me.fullAccess ? UL_STATUS_OPTIONS : ["APPLICATION_IN_PROGRESS", "DOCUMENTS_PENDING", "UNDER_REVIEW"];
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <div className="w-full max-w-2xl h-full bg-card overflow-y-auto p-6 space-y-5" onClick={(e) => e.stopPropagation()} data-testid="ops-app-detail">
        <div className="flex justify-between"><div><h3 className="font-bold">{a.applicationNo} · {a.statusLabel}</h3><p className="text-xs text-muted-foreground">{a.fullName} · {a.mobile} · {a.email ?? "—"} · {a.panMasked ?? "PAN restricted"}</p></div><button onClick={onClose} data-testid="ops-detail-close"><X className="w-5 h-5" /></button></div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <p>Purpose: <b>{d.purpose?.title ?? "—"}</b></p><p>Amount: <b>{formatINR(a.amountInr)}</b> · {a.tenureMonths ?? "—"}m</p>
          <p>Employment: <b>{humanize(a.employmentCategory)}</b> · {formatINR(a.monthlyIncomeInr)}/m</p><p>Location: <b>{[a.city, a.pincode].filter(Boolean).join(" ") || "—"}</b></p>
          <p>Lead source: <b>{humanize(a.attributionSource)}</b></p><p>Partner: <b>{d.partner ? `${d.partner.partnerCode} · ${d.partner.businessName}` : "Direct"}</b></p>
          <p>Lender: <b>{d.lender?.name ?? "—"}</b> {a.lenderReference ? `(${a.lenderReference})` : ""}</p><p>Credit score: <b>{d.bureau?.restricted ? "Restricted" : d.bureau?.score ?? "—"}</b></p>
          <p>Assigned to: <b data-testid="ops-assigned-to">{d.assignedEmail ?? "Unassigned"}</b></p>
        </div>
        {d.reviewFlags.length > 0 && <p className="text-xs text-amber-600">Review flags: {d.reviewFlags.join(", ")}</p>}
        {me.fullAccess && (
          <div className="flex gap-2 items-center"><select className={selCls} value={f.assignee ?? ""} onChange={(e) => setF({ ...f, assignee: e.target.value })} data-testid="ops-assign-select"><option value="">Assign to…</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.email} ({humanize(e.adminRole)})</option>)}</select>
            <button className="h-9 px-4 rounded-lg border border-border text-sm" disabled={!f.assignee} onClick={() => run(() => credupeApi.ops.assign(id, f.assignee), "Assigned")} data-testid="ops-assign-btn">Assign</button></div>
        )}
        <div className="space-y-2 border-t border-border pt-4">
          <p className="text-sm font-semibold">Update status</p>
          <div className="flex flex-wrap gap-2">
            <select className={selCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} data-testid="ops-status-select">{statuses.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
            {f.status === "DISBURSED" && <input className={selCls} placeholder="Disbursed ₹" onChange={(e) => setF({ ...f, disbursedAmountInr: e.target.value })} data-testid="ops-disbursed-input" />}
            <input className={`${selCls} flex-1`} placeholder="Note" onChange={(e) => setF({ ...f, note: e.target.value })} />
            <button className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" onClick={() => run(() => credupeApi.ops.setStatus(id, { status: f.status, note: f.note, disbursedAmountInr: f.disbursedAmountInr }), "Status updated")} data-testid="ops-status-save">Save</button>
          </div>
        </div>
        <div className="border-t border-border pt-4"><p className="text-sm font-semibold mb-2">Documents</p>
          {d.documents.length ? d.documents.map((x: any) => (
            <div key={x.id} className="flex justify-between text-xs py-1" data-testid="ops-doc-row"><a href={x.url} target="_blank" rel="noreferrer" className="text-primary underline">{x.name}</a><span>{humanize(x.status)}</span>
              {me.fullAccess && <span className="flex gap-2"><button className="text-green-600" onClick={() => run(() => credupeApi.documents.adminVerify(x.id, "VERIFIED"), "Verified")}>Verify</button><button className="text-destructive" onClick={() => { const r = window.prompt("Reason"); if (r) run(() => credupeApi.documents.adminVerify(x.id, "REJECTED", r), "Rejected"); }}>Reject</button></span>}</div>
          )) : <p className="text-xs text-muted-foreground">No documents submitted to Credupe — the lender collects documents on its platform.</p>}
        </div>
        <div className="border-t border-border pt-4 space-y-2"><p className="text-sm font-semibold">Internal remarks</p>
          <div className="flex gap-2"><input className={`${selCls} flex-1`} value={f.remark ?? ""} onChange={(e) => setF({ ...f, remark: e.target.value })} placeholder="Add a remark" data-testid="ops-remark-input" /><button className="h-9 px-4 rounded-lg border border-border text-sm" onClick={() => run(async () => { await credupeApi.ops.remark(id, f.remark); setF({ ...f, remark: "" }); }, "Remark added")} data-testid="ops-remark-save">Add</button></div>
          {d.remarks.map((r: any) => <p key={r.id} className="text-xs"><b>{r.author}</b> · {r.createdAt}: {r.body}</p>)}
        </div>
        <div className="border-t border-border pt-4 space-y-2"><p className="text-sm font-semibold">Follow-up tasks</p>
          <div className="flex flex-wrap gap-2"><input className={`${selCls} flex-1`} placeholder="Task (e.g. call customer)" value={f.task ?? ""} onChange={(e) => setF({ ...f, task: e.target.value })} data-testid="ops-task-input" /><input type="date" className={selCls} onChange={(e) => setF({ ...f, due: e.target.value })} />
            <button className="h-9 px-4 rounded-lg border border-border text-sm" onClick={() => run(async () => { await credupeApi.ops.createTask({ applicationId: id, title: f.task, dueAt: f.due ? `${f.due}T18:00:00.000Z` : null, assignedTo: d.assignedTo ?? undefined }); setF({ ...f, task: "" }); }, "Task created")} data-testid="ops-task-save">Add task</button></div>
          {d.tasks.map((t: any) => <p key={t.id} className="text-xs">{t.status === "DONE" ? "✓" : "○"} {t.title} · {t.assignee} {t.dueAt ? `· due ${t.dueAt.slice(0, 10)}` : ""}</p>)}
        </div>
        <div className="border-t border-border pt-4"><p className="text-sm font-semibold mb-1">Application history</p>{d.history.map((h: any) => <p key={h.id} className="text-xs text-muted-foreground">{h.createdAt} · {h.toLabel} {h.note ? `— ${h.note}` : ""}</p>)}
          {d.referralHistory.length > 0 && <><p className="text-sm font-semibold mt-3 mb-1">Referral history</p>{d.referralHistory.map((r: any) => <p key={r.id} className="text-xs text-muted-foreground">{r.createdAt} · {r.event}</p>)}</>}</div>
      </div>
    </div>
  );
};

export const OpsApplications = ({ me, employees, bucket }: { me: any; employees: any[]; bucket?: string }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState<any>({ bucket: bucket ?? "" });
  const [open, setOpen] = useState<string | null>(null);
  const qs = () => { const p = Object.entries(q).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&"); return p ? `?${p}` : ""; };
  const load = () => credupeApi.ops.applications(qs()).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [q]);
  return (
    <div className="space-y-3" data-testid="ops-applications">
      <div className="flex flex-wrap gap-2">
        <input className={`${selCls} w-64`} placeholder="Customer, mobile, application ID" onChange={(e) => setQ({ ...q, search: e.target.value })} data-testid="ops-search" />
        <select className={selCls} value={q.bucket} onChange={(e) => setQ({ ...q, bucket: e.target.value })} data-testid="ops-bucket-filter"><option value="">All stages</option>{["INCOMPLETE", "PENDING_REVIEW", "DOCUMENTS_PENDING", "PROCESSING", "APPROVED", "REJECTED", "DISBURSED", "CUSTOMER_WITHDRAWN"].map((b) => <option key={b} value={b}>{humanize(b)}</option>)}</select>
        <input type="date" className={selCls} onChange={(e) => setQ({ ...q, from: e.target.value })} data-testid="ops-from" /><input type="date" className={selCls} onChange={(e) => setQ({ ...q, to: e.target.value })} />
        <select className={selCls} onChange={(e) => setQ({ ...q, source: e.target.value })}><option value="">All sources</option><option value="DIRECT">Direct</option><option value="PARTNER">Partner</option></select>
        {me.fullAccess && <select className={selCls} onChange={(e) => setQ({ ...q, assignedTo: e.target.value })} data-testid="ops-assignee-filter"><option value="">Any assignee</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.email}</option>)}</select>}
      </div>
      <Table testId="ops-applications-table" head={["Application", "Date", "Customer", "Amount", "Partner", "Assigned", "Status", ""]}
        rows={rows.map((a) => [a.applicationNo, String(a.createdAt).slice(0, 10), `${a.fullName ?? "—"} · ${a.mobile}`, formatINR(a.amountInr), a.partnerCode ? `${a.partnerCode}` : humanize(a.attributionSource), a.assignedEmail ?? "—",
          <span className={`text-[11px] px-2 py-0.5 rounded-full ${statusTone(a.status)}`}>{a.statusLabel}</span>, <button className="text-primary text-xs font-semibold" onClick={() => setOpen(a.id)} data-testid={`ops-view-${a.applicationNo}`}>Open</button>])} />
      {open && <Detail id={open} me={me} employees={employees} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
};
