import { useEffect, useState } from "react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from "recharts";
import { Users2, UserPlus, FileText, Clock, BadgeCheck, IndianRupee, Share2, Eye, Search, Copy, Settings } from "lucide-react";
import { credupeApi, CredupeApiError } from "@/lib/credupe-api";
import { useToast } from "@/hooks/use-toast";
import { formatINR, statusTone, humanize } from "@/components/ul/ul-utils";

const RANGES = [{ k: "all", l: "All time" }, { k: "30", l: "Last 30 days" }, { k: "90", l: "Last 90 days" }, { k: "365", l: "This year" }];
const q = (k: string) => (k === "all" ? "" : `?from=${new Date(Date.now() - Number(k) * 86400000).toISOString().slice(0, 10)}`);
const card = "bg-card border border-border rounded-2xl shadow-[0_1px_3px_rgba(16,24,40,0.06)]";

function buildFallbackAnalytics(home: any) {
  const p = home?.partner ?? {};
  const k = home?.kpis ?? {};
  const byStatus = home?.leadsByStatus ?? {};
  const totalLeads = Number(k.totalLeads ?? 0);
  const converted = Number(k.conversions ?? byStatus.CONVERTED ?? 0);
  const appCreated = Number(byStatus.APPLICATION_CREATED ?? 0);
  return {
    partner: {
      name: p.contactPerson || p.businessName || "Partner",
      organisation: p.businessName || "Credupe Partner",
      partnerCode: p.partnerCode || "—",
      partnerStatus: p.kycStatus === "VERIFIED" ? "APPROVED" : (p.kycStatus || "PENDING"),
    },
    referralLink: `/apply?ref=${encodeURIComponent(p.partnerCode || "")}`,
    cards: {
      customersReferred: totalLeads,
      leadsGenerated: totalLeads,
      applicationsSubmitted: appCreated + converted,
      underProcess: Number(byStatus.CONTACTED ?? 0) + Number(byStatus.QUALIFIED ?? 0),
      approved: converted,
      disbursedValueInr: 0,
      disbursedCount: converted,
      linkClicks: 0,
    },
    conversionPct: Number(k.conversionRate ?? 0),
    approvedVsRejected: { approved: converted, rejected: Number(byStatus.DROPPED ?? 0) },
    monthly: [{ month: new Date().toISOString().slice(0, 7), leads: totalLeads, applications: appCreated + converted, businessInr: 0 }],
    funnel: [
      { stage: "Leads", count: totalLeads },
      { stage: "Contacted", count: Number(byStatus.CONTACTED ?? 0) },
      { stage: "Qualified", count: Number(byStatus.QUALIFIED ?? 0) },
      { stage: "Applied", count: appCreated },
      { stage: "Converted", count: converted },
    ],
    recent: [],
    commission: { earnedInr: Number(k.totalCommissionEarned ?? 0), paidInr: Number(k.commissionPaid ?? 0) },
  };
}

const PartnerHome = ({ onNavigate, home }: { onNavigate: (tab: string) => void; home?: any }) => {
  const [range, setRange] = useState("all");
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const { toast } = useToast();
  useEffect(() => {
    setD(null);
    setErr(null);
    credupeApi.partnerProgram.analytics(q(range))
      .then(setD)
      .catch((e) => {
        if (e instanceof CredupeApiError && e.status === 404 && home) {
          setD(buildFallbackAnalytics(home));
        } else {
          setErr(e.message);
        }
      });
  }, [range, home]);
  if (err) return <p className="text-sm text-destructive" data-testid="ph-error">{err}</p>;
  if (!d) return <div className="grid grid-cols-2 md:grid-cols-6 gap-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className={`${card} h-24 animate-pulse`} />)}</div>;
  const c = d.cards;
  const link = `${window.location.origin}${d.referralLink}`;
  const copy = () => { navigator.clipboard.writeText(link); toast({ title: "Referral link copied" }); };
  const cards = [
    { l: "Customers Referred", v: c.customersReferred, i: Users2, t: "ph-card-customers" }, { l: "Leads Generated", v: c.leadsGenerated, i: UserPlus, t: "ph-card-leads" },
    { l: "Applications Submitted", v: c.applicationsSubmitted, i: FileText, t: "ph-card-submitted" }, { l: "Under Process", v: c.underProcess, i: Clock, t: "ph-card-process" },
    { l: "Approved", v: c.approved, i: BadgeCheck, t: "ph-card-approved" }, { l: "Total Loan Disbursed", v: formatINR(c.disbursedValueInr), i: IndianRupee, t: "ph-card-disbursed" },
  ];
  const max = Math.max(1, ...d.funnel.map((f: any) => f.count));
  const pie = [{ name: "Approved", value: d.approvedVsRejected.approved }, { name: "Rejected", value: d.approvedVsRejected.rejected }];
  return (
    <div className="space-y-6" data-testid="partner-home">
      <div className={`${card} p-6 flex flex-wrap items-center justify-between gap-4`} data-testid="ph-welcome">
        <div><p className="text-sm text-muted-foreground">Welcome back,</p><h2 className="text-2xl font-bold text-foreground">{d.partner.name}</h2>
          <p className="text-sm text-muted-foreground">{d.partner.organisation} · Partner ID <b className="text-primary" data-testid="ph-partner-id">{d.partner.partnerCode}</b> · {humanize(d.partner.partnerStatus)}</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={range} onChange={(e) => setRange(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-background text-sm" data-testid="ph-date-filter">{RANGES.map((r) => <option key={r.k} value={r.k}>{r.l}</option>)}</select>
          <button onClick={() => onNavigate("profile")} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-border text-sm" data-testid="ph-settings"><Settings className="w-4 h-4" />Profile & settings</button>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {cards.map((x) => <div key={x.l} className={`${card} p-5`} data-testid={x.t}><div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><x.i className="w-5 h-5" /></div><p className="text-2xl font-bold mt-3 text-foreground">{x.v}</p><p className="text-xs text-muted-foreground mt-0.5">{x.l}</p></div>)}
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className={`${card} p-5 lg:col-span-2 h-72`} data-testid="ph-trend-chart"><p className="font-semibold mb-2">Monthly leads & applications</p>
          <ResponsiveContainer width="100%" height="88%"><AreaChart data={d.monthly}><defs><linearGradient id="gL" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(221 83% 53%)" stopOpacity={0.35} /><stop offset="100%" stopColor="hsl(221 83% 53%)" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" opacity={0.25} /><XAxis dataKey="month" fontSize={11} /><YAxis fontSize={11} allowDecimals={false} /><Tooltip />
            <Area type="monotone" dataKey="leads" stroke="hsl(221 83% 53%)" fill="url(#gL)" strokeWidth={2} /><Area type="monotone" dataKey="applications" stroke="#0ea5e9" fill="transparent" strokeWidth={2} /></AreaChart></ResponsiveContainer></div>
        <div className={`${card} p-5 h-72`} data-testid="ph-approval-chart"><p className="font-semibold">Approved vs rejected</p><p className="text-xs text-muted-foreground">Conversion <b className="text-primary" data-testid="ph-conversion">{d.conversionPct}%</b> (disbursed / applications)</p>
          <ResponsiveContainer width="100%" height="80%"><PieChart><Pie data={pie} dataKey="value" innerRadius={50} outerRadius={75} paddingAngle={3}><Cell fill="#22c55e" /><Cell fill="#ef4444" /></Pie><Tooltip /></PieChart></ResponsiveContainer></div>
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className={`${card} p-5 lg:col-span-2`} data-testid="ph-funnel"><p className="font-semibold mb-4">Customer / application funnel</p>
          <div className="space-y-2.5">{d.funnel.map((f: any) => <div key={f.stage} className="flex items-center gap-3"><span className="w-44 text-sm text-muted-foreground">{f.stage}</span><div className="flex-1 h-7 bg-muted rounded-lg overflow-hidden"><div className="h-full bg-primary/80 rounded-lg flex items-center justify-end pr-2 text-xs text-primary-foreground font-semibold" style={{ width: `${Math.max(6, (f.count / max) * 100)}%` }}>{f.count}</div></div></div>)}</div></div>
        <div className={`${card} p-5 space-y-2`} data-testid="ph-quick-actions"><p className="font-semibold mb-2">Quick actions</p>
          {[["Refer a Customer", UserPlus, () => onNavigate("leads"), "ph-qa-refer"], ["Copy Referral Link", Copy, copy, "ph-qa-copy"], ["Share Referral Link", Share2, () => onNavigate("referral"), "ph-qa-share"], ["View Customers", Users2, () => onNavigate("leads"), "ph-qa-customers"], ["View Applications", Eye, () => onNavigate("leads"), "ph-qa-applications"], ["Track Application Status", Search, () => onNavigate("leads"), "ph-qa-track"]].map(([l, I, fn, t]: any) => (
            <button key={l} onClick={fn} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border border-border hover:border-primary/40 hover:bg-primary/5 text-sm font-medium transition-colors" data-testid={t}><I className="w-4 h-4 text-primary" />{l}</button>))}
        </div>
      </div>
      <div className={`${card} p-5`} data-testid="ph-recent"><p className="font-semibold mb-3">Recent customer activity</p>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-xs text-muted-foreground text-left"><tr>{["Customer", "Mobile", "Application ID", "Applied", "Amount", "Status", "Last updated"].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}</tr></thead>
          <tbody>{d.recent.length ? d.recent.map((r: any) => <tr key={r.id} className="border-t border-border"><td className="py-2 pr-4 font-medium">{r.customerName}</td><td className="pr-4">{r.mobile}</td><td className="pr-4">{r.applicationNo}</td><td className="pr-4">{String(r.createdAt).slice(0, 10)}</td><td className="pr-4">{formatINR(r.amountInr)}</td><td className="pr-4"><span className={`text-[11px] px-2 py-0.5 rounded-full ${statusTone(r.statusKey)}`}>{r.status}</span></td><td>{String(r.updatedAt).slice(0, 10)}</td></tr>)
            : <tr><td colSpan={7} className="py-6 text-center text-muted-foreground" data-testid="ph-recent-empty">No referred customers yet — share your referral link to get started.</td></tr>}</tbody></table></div></div>
      <div className="grid lg:grid-cols-3 gap-4" data-testid="ph-performance">
        <div className={`${card} p-5 lg:col-span-2 h-64`}><p className="font-semibold mb-2">Monthly business generated</p>
          <ResponsiveContainer width="100%" height="85%"><BarChart data={d.monthly}><CartesianGrid strokeDasharray="3 3" opacity={0.25} /><XAxis dataKey="month" fontSize={11} /><YAxis fontSize={11} /><Tooltip formatter={(v: any) => formatINR(Number(v))} /><Bar dataKey="businessInr" fill="hsl(221 83% 53%)" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div>
        <div className={`${card} p-5 space-y-3`}><p className="font-semibold">Partner performance</p>
          {[["Total business generated", formatINR(c.disbursedValueInr)], ["Loans disbursed", c.disbursedCount], ["Conversion ratio", `${d.conversionPct}%`], ["Referral link clicks", c.linkClicks], ["Commission earned", formatINR(d.commission.earnedInr)], ["Commission paid", formatINR(d.commission.paidInr)]].map(([k, v]) => <div key={k as string} className="flex justify-between text-sm border-b border-border last:border-0 pb-2"><span className="text-muted-foreground">{k}</span><b>{v}</b></div>)}</div>
      </div>
    </div>
  );
};

export default PartnerHome;
