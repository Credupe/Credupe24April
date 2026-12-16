import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { credupeApi } from "@/lib/credupe-api";
import { useToast } from "@/hooks/use-toast";
import { formatINR, humanize } from "@/components/ul/ul-utils";
import { Table, selCls } from "@/components/admin/ul/UlOverview";

export const OpsTasks = ({ me }: { me: any }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [scope, setScope] = useState("");
  const load = () => credupeApi.ops.tasks(scope).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [scope]);
  return (
    <div className="space-y-3" data-testid="ops-tasks">
      {me.fullAccess && <select className={selCls} value={scope} onChange={(e) => setScope(e.target.value)} data-testid="ops-task-scope"><option value="">My tasks</option><option value="all">All team tasks</option></select>}
      <Table testId="ops-tasks-table" head={["Task", "Application", "Assignee", "Due", "Status", ""]}
        rows={rows.map((t) => [t.title, t.applicationNo ?? "—", t.assignee, t.dueAt ? t.dueAt.slice(0, 10) : "—", <span className={t.overdue ? "text-destructive font-semibold" : ""}>{t.overdue ? "Overdue" : humanize(t.status)}</span>,
          <button className="text-primary text-xs font-semibold" onClick={async () => { await credupeApi.ops.updateTask(t.id, t.status === "DONE" ? "OPEN" : "DONE"); load(); }} data-testid={`ops-task-toggle-${t.id}`}>{t.status === "DONE" ? "Reopen" : "Mark done"}</button>])} />
    </div>
  );
};

export const OpsLeads = ({ me, employees }: { me: any; employees: any[] }) => {
  const [rows, setRows] = useState<any[]>([]);
  const { toast } = useToast();
  const load = () => credupeApi.ops.leads().then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, []);
  return (
    <Table testId="ops-leads-table" head={["Customer", "Mobile", "Partner", "Amount", "Lead stage", "Application", "Assigned", ""]}
      rows={rows.map((l) => [l.customerName, l.mobile, l.partnerCode ? `${l.partnerCode} · ${l.partnerName}` : "—", formatINR(l.amountInr), humanize(l.status), l.applicationNo ? `${l.applicationNo} · ${l.applicationStatus}` : "Not started", l.assignedEmail ?? "—",
        me.fullAccess ? <select className={selCls} defaultValue="" onChange={async (e) => { if (e.target.value) { await credupeApi.ops.assignLead(l.id, e.target.value); toast({ title: "Lead assigned" }); load(); } }} data-testid={`ops-lead-assign-${l.id}`}><option value="">Assign…</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.email}</option>)}</select> : null])} />
  );
};

export const OpsReports = ({ me }: { me: any }) => {
  const [period, setPeriod] = useState("monthly");
  const [r, setR] = useState<any>(null);
  useEffect(() => { credupeApi.ops.reports(period).then(setR).catch(() => setR(null)); }, [period]);
  if (!r) return null;
  const grp = (rows: any[], extra: string[] = []) => rows.map((x) => [x.name, ...extra.map((k) => x[k]), x.applications, x.approved, x.disbursed, formatINR(x.disbursedValueInr), `${x.conversionPct}%`]);
  return (
    <div className="space-y-6" data-testid="ops-reports">
      <div className="flex gap-2">{["daily", "weekly", "monthly"].map((p) => <button key={p} onClick={() => setPeriod(p)} className={`h-9 px-4 rounded-lg text-sm font-semibold ${period === p ? "bg-primary text-primary-foreground" : "border border-border"}`} data-testid={`ops-period-${p}`}>{humanize(p)}</button>)}</div>
      <div className="dash-card p-4 h-72" data-testid="ops-trend-chart">
        <p className="text-sm font-semibold mb-2">Approval & disbursement trend</p>
        <ResponsiveContainer width="100%" height="88%"><BarChart data={r.series}><CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="period" fontSize={11} /><YAxis fontSize={11} allowDecimals={false} /><Tooltip /><Legend />
          <Bar dataKey="applications" fill="hsl(221 83% 53%)" radius={[6, 6, 0, 0]} /><Bar dataKey="approved" fill="#22c55e" radius={[6, 6, 0, 0]} /><Bar dataKey="rejected" fill="#ef4444" radius={[6, 6, 0, 0]} /><Bar dataKey="disbursed" fill="#0ea5e9" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
      </div>
      <Table testId="ops-business-report" head={["Period", "Applications", "Approved", "Rejected", "Disbursed", "Value"]} rows={r.series.map((s: any) => [s.period, s.applications, s.approved, s.rejected, s.disbursed, formatINR(s.disbursedValueInr)])} />
      {me.fullAccess && <><p className="font-semibold">Partner-wise performance</p><Table testId="ops-partner-report" head={["Partner", "Leads", "Applications", "Approved", "Disbursed", "Value", "Conversion"]} rows={grp(r.partnerWise, ["leads"])} /></>}
      <p className="font-semibold">Employee-wise performance</p>
      <Table testId="ops-employee-report" head={["Employee", "Open tasks", "Done tasks", "Applications", "Approved", "Disbursed", "Value", "Conversion"]} rows={grp(r.employeeWise, ["openTasks", "doneTasks"])} />
      <p className="font-semibold">Product / purpose-wise applications</p><Table testId="ops-product-report" head={["Purpose", "Applications", "Approved", "Disbursed", "Value", "Conversion"]} rows={grp(r.productWise)} />
      <p className="font-semibold">Lead sources</p><Table testId="ops-source-report" head={["Source", "Applications", "Approved", "Disbursed", "Value", "Conversion"]} rows={grp(r.leadSources)} />
      <p className="font-semibold">Incomplete applications needing follow-up</p><Table testId="ops-incomplete-report" head={["Application", "Customer", "Stopped at step", "Last update", "Partner"]} rows={r.incomplete.map((a: any) => [a.applicationNo, a.fullName ?? "—", `${a.step} of 6`, a.updatedAt, a.partnerCode ?? "Direct"])} />
    </div>
  );
};
