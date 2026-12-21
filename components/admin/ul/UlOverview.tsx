import type React from "react";
import { useEffect, useState } from "react";
import { credupeApi } from "@/lib/credupe-api";
import { formatINR, humanize } from "@/components/ul/ul-utils";

export const selCls = "h-9 px-2.5 rounded-lg border border-border bg-background text-sm";
export const Stat = ({ label, value, testId }: { label: string; value: any; testId: string }) => (
  <div className="bg-background border border-border rounded-xl p-4" data-testid={testId}>
    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
    <p className="text-xl font-bold text-foreground mt-1">{value}</p>
  </div>
);
export const Table = ({ head, rows, testId }: { head: string[]; rows: React.ReactNode[][]; testId: string }) => (
  <div className="overflow-x-auto border border-border rounded-xl" data-testid={testId}>
    <table className="w-full text-sm">
      <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{head.map((h) => <th key={h} className="px-3 py-2 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
      <tbody>{rows.length ? rows.map((r, i) => <tr key={i} className="border-t border-border">{r.map((c, j) => <td key={j} className="px-3 py-2 whitespace-nowrap">{c}</td>)}</tr>) : <tr><td colSpan={head.length} className="px-3 py-6 text-center text-muted-foreground">No records</td></tr>}</tbody>
    </table>
  </div>
);

export const Filters = ({ value, onChange, purposes, lenders }: { value: Record<string, string>; onChange: (v: Record<string, string>) => void; purposes: any[]; lenders: any[] }) => {
  const set = (k: string) => (e: any) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="flex flex-wrap gap-2" data-testid="admin-ul-filters">
      <input type="date" className={selCls} value={value.from ?? ""} onChange={set("from")} data-testid="filter-from" />
      <input type="date" className={selCls} value={value.to ?? ""} onChange={set("to")} data-testid="filter-to" />
      <select className={selCls} value={value.purposeId ?? ""} onChange={set("purposeId")} data-testid="filter-purpose"><option value="">All purposes</option>{purposes.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
      <select className={selCls} value={value.lenderId ?? ""} onChange={set("lenderId")} data-testid="filter-lender"><option value="">All lenders</option>{lenders.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
      <select className={selCls} value={value.employment ?? ""} onChange={set("employment")} data-testid="filter-employment"><option value="">All employment</option><option value="SALARIED">Salaried</option><option value="SELF_EMPLOYED">Self-employed</option></select>
      <select className={selCls} value={value.source ?? ""} onChange={set("source")} data-testid="filter-source"><option value="">All sources</option><option value="DIRECT">Direct</option><option value="PARTNER">Partner</option></select>
      <input className={`${selCls} w-28`} placeholder="Min ₹" value={value.minAmount ?? ""} onChange={set("minAmount")} data-testid="filter-min-amount" />
      <input className={`${selCls} w-28`} placeholder="Max ₹" value={value.maxAmount ?? ""} onChange={set("maxAmount")} data-testid="filter-max-amount" />
      <input className={`${selCls} w-32`} placeholder="City / PIN" value={value.city ?? ""} onChange={set("city")} data-testid="filter-city" />
    </div>
  );
};
export const toQuery = (f: Record<string, string>) => { const q = Object.entries(f).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&"); return q ? `?${q}` : ""; };

const UlOverview = () => {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [stats, setStats] = useState<any>(null);
  const [purposes, setPurposes] = useState<any[]>([]);
  const [lenders, setLenders] = useState<any[]>([]);
  useEffect(() => { credupeApi.ulAdmin.purposes().then(setPurposes).catch(() => {}); credupeApi.ulAdmin.lenders().then(setLenders).catch(() => {}); }, []);
  useEffect(() => { credupeApi.ulAdmin.stats(toQuery(filters)).then(setStats).catch(() => setStats(null)); }, [filters]);
  const t = stats?.totals ?? {};
  return (
    <div className="space-y-6" data-testid="admin-ul-overview">
      <div><h2 className="text-lg font-bold">Marketplace Overview & MIS</h2><p className="text-sm text-muted-foreground">Individual Unsecured Loans — funnel, lender performance and purpose mix.</p></div>
      <Filters value={filters} onChange={setFilters} purposes={purposes} lenders={lenders} />
      <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
        <Stat label="Customers" value={t.registeredCustomers ?? 0} testId="stat-customers" />
        <Stat label="Applications" value={t.totalApplications ?? 0} testId="stat-applications" />
        <Stat label="Initiated" value={t.initiated ?? 0} testId="stat-initiated" />
        <Stat label="Completed" value={t.completed ?? 0} testId="stat-completed" />
        <Stat label="Bureau checks" value={t.bureauChecks ?? 0} testId="stat-bureau" />
        <Stat label="Eligible" value={t.eligible ?? 0} testId="stat-eligible" />
        <Stat label="Leads transferred" value={t.leadsTransferred ?? 0} testId="stat-transferred" />
        <Stat label="In process" value={t.inProcess ?? 0} testId="stat-in-process" />
        <Stat label="Approved" value={t.approved ?? 0} testId="stat-approved" />
        <Stat label="Disbursed" value={t.disbursed ?? 0} testId="stat-disbursed" />
        <Stat label="Disbursed value" value={formatINR(t.disbursementValueInr ?? 0)} testId="stat-disbursed-value" />
        <Stat label="Partner sourced" value={t.partnerSourced ?? 0} testId="stat-partner-sourced" />
      </div>
      <h3 className="font-semibold">Lender performance</h3>
      <Table testId="lender-performance-table" head={["Lender", "Submitted", "Accepted", "Completed", "Approved", "Disbursed", "Value", "Conversion", "Avg ticket", "Pending", "Rejection"]}
        rows={(stats?.lenderPerformance ?? []).map((l: any) => [l.name, l.leadsSubmitted, l.accepted, l.completed, l.approved, l.disbursed, formatINR(l.disbursedValueInr), `${l.conversionPct}%`, formatINR(l.avgTicketInr), l.pending, `${l.rejectionPct}%`])} />
      <h3 className="font-semibold">Purpose-wise distribution</h3>
      <Table testId="purpose-distribution-table" head={["Purpose", "Applications", "Requested", "Disbursed", "Disbursed value"]}
        rows={(stats?.byPurpose ?? []).map((p: any) => [p.title, p.applications, formatINR(p.requestedValueInr), p.disbursed, formatINR(p.disbursedValueInr)])} />
      <h3 className="font-semibold">Stale applications (past lender SLA)</h3>
      <Table testId="stale-applications-table" head={["Application", "Lender", "Status", "Since"]}
        rows={(stats?.staleApplications ?? []).map((s: any) => [s.applicationNo, s.lender, humanize(s.status), s.statusUpdatedAt])} />
    </div>
  );
};

export default UlOverview;
