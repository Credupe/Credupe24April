import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { useToast } from "@/hooks/use-toast";
import { formatINR, statusTone, UL_STATUS_OPTIONS, humanize } from "@/components/ul/ul-utils";
import { Filters, Table, toQuery, selCls } from "./UlOverview";

const Detail = ({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) => {
  const [d, setD] = useState<any>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [attr, setAttr] = useState({ partnerCode: "", remarks: "" });
  const { toast } = useToast();
  const load = () => credupeApi.ulAdmin.application(id).then((x) => { setD(x); setF({ status: x.application.status }); });
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);
  const run = async (fn: () => Promise<any>, msg: string) => { try { await fn(); toast({ title: msg }); load(); onChanged(); } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); } };
  if (!d) return null;
  const a = d.application;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <div className="w-full max-w-xl h-full bg-card overflow-y-auto p-6 space-y-5" onClick={(e) => e.stopPropagation()} data-testid="admin-app-detail">
        <div className="flex justify-between"><div><h3 className="font-bold">{a.applicationNo}</h3><p className="text-xs text-muted-foreground">{a.fullName} · {a.mobile} · {a.panMasked ?? "PAN restricted"}</p></div><button onClick={onClose} data-testid="admin-app-detail-close"><X className="w-5 h-5" /></button></div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <p>Purpose: <b>{d.purpose?.title ?? "—"}</b></p><p>Amount: <b>{formatINR(a.amountInr)}</b></p>
          <p>Tenure: <b>{a.tenureMonths ?? "—"} m</b></p><p>Employment: <b>{humanize(a.employmentCategory)}</b></p>
          <p>Income: <b>{formatINR(a.monthlyIncomeInr)}</b></p><p>Source: <b>{humanize(a.attributionSource)}{d.partner ? ` (${d.partner.partnerCode})` : ""}</b></p>
          <p>Bureau: <b>{d.bureau?.restricted ? "Restricted for your role" : d.bureau ? `${d.bureau.score}${d.bureau.simulated ? " (simulated)" : ""}` : "Pending"}</b></p>
          <p>Lender ref: <b>{a.lenderReference ?? "—"}</b></p>
        </div>
        {d.reviewFlags.length > 0 && <p className="text-xs text-amber-600" data-testid="admin-app-flags">Review flags: {d.reviewFlags.join(", ")}</p>}
        <div><p className="text-sm font-semibold mb-2">Matching results</p>{d.offers.map((o: any) => <p key={o.id} className="text-xs">{o.lender?.name}: <b>{humanize(o.eligibility)}</b>{o.selected ? " ✓ selected" : ""} {o.reasons.length ? `— ${o.reasons.join("; ")}` : ""}</p>)}</div>
        <div><p className="text-sm font-semibold mb-2">Handoffs</p>{d.handoffs.map((h: any) => <p key={h.id} className="text-xs">{h.mode} · {h.status} · {h.lenderReference ?? "no ref"} · attempts {h.attempts}</p>)}</div>
        <div className="space-y-2 border-t border-border pt-4">
          <p className="text-sm font-semibold">Update status</p>
          <select className={`${selCls} w-full`} value={f.status} onChange={set("status")} data-testid="admin-status-select">{UL_STATUS_OPTIONS.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
          <div className="grid grid-cols-2 gap-2">
            <input className={selCls} placeholder="Lender reference" onChange={set("lenderReference")} data-testid="admin-status-lender-ref" />
            <input className={selCls} placeholder="Sanctioned ₹" onChange={set("sanctionedAmountInr")} />
            <input className={selCls} placeholder="Disbursed ₹" onChange={set("disbursedAmountInr")} data-testid="admin-status-disbursed" />
            <input className={selCls} placeholder="EMI ₹" onChange={set("emiAmountInr")} />
            <input className={selCls} placeholder="EMI day (1-28)" onChange={set("emiDay")} />
            <input className={selCls} placeholder="Rate %" onChange={set("ratePct")} />
          </div>
          <input className={`${selCls} w-full`} placeholder="Note" onChange={set("note")} />
          <button className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="admin-status-save" onClick={() => run(() => credupeApi.ulAdmin.setStatus(id, f), "Status updated")}>Save status</button>
        </div>
        <div className="space-y-2 border-t border-border pt-4">
          <p className="text-sm font-semibold">Correct partner attribution</p>
          <input className={`${selCls} w-full`} placeholder="Partner code (blank = direct)" onChange={(e) => setAttr({ ...attr, partnerCode: e.target.value })} data-testid="admin-attr-code" />
          <input className={`${selCls} w-full`} placeholder="Mandatory remarks" onChange={(e) => setAttr({ ...attr, remarks: e.target.value })} data-testid="admin-attr-remarks" />
          <button className="h-9 px-4 rounded-lg border border-border text-sm" data-testid="admin-attr-save" onClick={() => run(() => credupeApi.ulAdmin.setAttribution(id, attr), "Attribution updated")}>Update attribution</button>
        </div>
        <div className="border-t border-border pt-4"><p className="text-sm font-semibold mb-2">History</p>{d.history.map((h: any) => <p key={h.id} className="text-xs text-muted-foreground">{h.createdAt} · {h.toLabel} {h.note ? `— ${h.note}` : ""}</p>)}</div>
      </div>
    </div>
  );
};

const UlApplications = () => {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [data, setData] = useState<any>({ items: [], total: 0 });
  const [purposes, setPurposes] = useState<any[]>([]);
  const [lenders, setLenders] = useState<any[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const load = () => credupeApi.ulAdmin.applications(toQuery({ ...filters, pageSize: "100" })).then(setData).catch(() => {});
  useEffect(() => { credupeApi.ulAdmin.purposes().then(setPurposes).catch(() => {}); credupeApi.ulAdmin.lenders().then(setLenders).catch(() => {}); }, []);
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filters]);
  return (
    <div className="space-y-4" data-testid="admin-ul-applications">
      <div className="flex flex-wrap justify-between gap-3"><h2 className="text-lg font-bold">Applications ({data.total})</h2>
        <button onClick={() => credupeApi.ulAdmin.download(`/applications/export.csv${toQuery(filters)}`, "credupe-applications.csv")} className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm" data-testid="admin-export-mis-btn"><Download className="w-4 h-4" /> Export MIS</button></div>
      <div className="flex gap-2 flex-wrap">
        <input className={`${selCls} w-56`} placeholder="Search ID, name, mobile, ref" onChange={(e) => setFilters({ ...filters, search: e.target.value })} data-testid="admin-app-search" />
        <select className={selCls} onChange={(e) => setFilters({ ...filters, status: e.target.value })} data-testid="admin-app-status-filter"><option value="">All statuses</option>{UL_STATUS_OPTIONS.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
      </div>
      <Filters value={filters} onChange={setFilters} purposes={purposes} lenders={lenders} />
      <Table testId="admin-applications-table" head={["Application", "Date", "Customer", "Purpose", "Amount", "Lender", "Source", "Status", ""]}
        rows={data.items.map((a: any) => [a.applicationNo, String(a.createdAt).slice(0, 10), `${a.fullName ?? "—"} · ${a.mobile}`, a.purposeTitle ?? "—", formatINR(a.amountInr), a.lenderName ?? "—", a.partnerCode ?? humanize(a.attributionSource),
          <span className={`text-[11px] px-2 py-0.5 rounded-full ${statusTone(a.status)}`}>{a.statusLabel}</span>,
          <button className="text-primary text-xs font-semibold" onClick={() => setOpen(a.id)} data-testid={`admin-app-view-${a.applicationNo}`}>View</button>])} />
      {open && <Detail id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
};

export default UlApplications;
