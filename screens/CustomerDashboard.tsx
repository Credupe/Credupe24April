import { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { User, FileText, CreditCard, Bell, ListTodo, CheckCircle2, ArrowRight } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { credupeApi } from "@/lib/credupe-api";
import { useAuth } from "@/hooks/useAuth";
import PromoBanner from "@/components/ul/PromoBanner";
import LoanPurposePromos from "@/components/ul/LoanPurposePromos";
import RecentApplicationStatus, { CompletedBanner } from "@/components/ul/RecentApplicationStatus";
import { formatINR, statusTone, TIMELINE, timelineIndex, humanize } from "@/components/ul/ul-utils";

type Tab = "applications" | "pending" | "loans" | "notifications" | "profile";

const Timeline = ({ status }: { status: string }) => {
  const idx = timelineIndex(status);
  return (
    <div className="flex justify-between mt-4">
      {TIMELINE.map((t, i) => (
        <div key={t.label} className="flex flex-col items-center flex-1">
          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold mb-1 ${i <= idx ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
            {i < idx ? <CheckCircle2 className="w-3 h-3" /> : i + 1}
          </div>
          <span className={`text-[10px] text-center ${i <= idx ? "text-foreground font-medium" : "text-muted-foreground"}`}>{t.label}</span>
        </div>
      ))}
    </div>
  );
};

const AppCard = ({ a, onWithdraw }: { a: any; onWithdraw: (id: string) => void }) => (
  <div className="bg-card border border-border rounded-xl p-5" data-testid={`customer-app-${a.applicationNo}`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-sm font-semibold text-foreground">Individual Unsecured Loan{a.purposeTitle ? ` · ${a.purposeTitle}` : ""}</p>
        <p className="text-xs text-muted-foreground">{a.applicationNo} • {String(a.createdAt).slice(0, 10)}{a.lenderName ? ` • ${a.lenderName}` : ""}{a.lenderReference ? ` • Ref ${a.lenderReference}` : ""}</p>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold text-primary">{formatINR(a.amountInr)}</p>
        <span className={`inline-block mt-1 text-[11px] px-2 py-0.5 rounded-full font-medium ${statusTone(a.status)}`} data-testid="customer-app-status">{a.statusLabel}</span>
      </div>
    </div>
    {a.status !== "CUSTOMER_WITHDRAWN" && <Timeline status={a.status} />}
    <div className="flex gap-4 mt-4 text-sm">
      {a.currentStep < 6 && !["CUSTOMER_WITHDRAWN", "REJECTED"].includes(a.status) && <Link to={`/apply?id=${a.id}`} className="text-primary font-semibold" data-testid="customer-app-resume">Resume application</Link>}
      {!["CUSTOMER_WITHDRAWN", "REJECTED", "DISBURSED"].includes(a.status) && <button onClick={() => onWithdraw(a.id)} className="text-muted-foreground hover:text-destructive" data-testid="customer-app-withdraw">Withdraw</button>}
    </div>
  </div>
);

const CustomerDashboard = () => {
  const [tab, setTab] = useState<Tab>("applications");
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const { user, isReady } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const completedApp = data?.applications?.find((a: any) => a.id === params.get("completed") && a.status === "APPROVED");

  const load = () => credupeApi.ul.dashboard().then(setData).catch((e) => setError(e.message));
  useEffect(() => {
    if (!isReady) return;
    if (!user) { navigate("/apply"); return; }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, user]);

  const withdraw = async (id: string) => { if (window.confirm("Withdraw this application?")) { await credupeApi.ul.withdraw(id); load(); } };
  const tabs = [
    { key: "applications", label: "My Applications", icon: FileText },
    { key: "pending", label: `Pending Actions${data?.pendingActions?.length ? ` (${data.pendingActions.length})` : ""}`, icon: ListTodo },
    { key: "loans", label: "Active Loans", icon: CreditCard },
    { key: "notifications", label: "Notifications", icon: Bell },
    { key: "profile", label: "My Profile", icon: User },
  ] as const;

  return (
    <div className="min-h-screen bg-background max-w-[1440px] mx-auto px-6 md:px-12 lg:px-20">
      <Navbar />
      <div className="py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-1">Customer Dashboard</h1>
            <p className="text-sm text-muted-foreground">Track applications, complete pending steps and view your active loans.</p>
          </div>
          {data?.hasOpenApplication ? (
            <span className="relative group" data-testid="customer-new-application-disabled">
              <button disabled aria-disabled className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-muted text-muted-foreground text-sm font-semibold cursor-not-allowed" data-testid="customer-new-application-btn">New application <ArrowRight className="w-4 h-4" /></button>
              <span role="tooltip" className="pointer-events-none absolute right-0 top-full mt-2 w-72 rounded-lg bg-foreground text-background text-xs p-3 opacity-0 group-hover:opacity-100 transition-opacity z-20" data-testid="customer-new-application-tooltip">You already have an application in progress. Please withdraw your current application to raise a fresh application.</span>
            </span>
          ) : (
            <Link to="/apply" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold" data-testid="customer-new-application-btn">
              {data?.topupEligible ? "Apply for a top-up loan" : "New application"} <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
        {error && <p className="text-sm text-destructive mt-4">{error}</p>}
        {data && data.applications.length === 0 && <PromoBanner />}
        {completedApp && <CompletedBanner a={completedApp} onClose={() => setParams({})} />}
        {data && <RecentApplicationStatus apps={data.applications} />}

        <div className="flex gap-1 mt-6 bg-muted rounded-xl p-1 w-fit max-w-full overflow-x-auto">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} data-testid={`customer-tab-${t.key}`}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${tab === t.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              <t.icon className="w-4 h-4" />{t.label}
            </button>
          ))}
        </div>

        {!data && !error && <p className="text-sm text-muted-foreground mt-6">Loading…</p>}
        {data && tab === "applications" && (
          <div className="mt-6 space-y-4">
            {data.applications.length ? data.applications.map((a: any) => <AppCard key={a.id} a={a} onWithdraw={withdraw} />) : <p className="text-sm text-muted-foreground" data-testid="customer-no-apps">No applications yet. <Link to="/apply" className="text-primary">Start one</Link>.</p>}
          </div>
        )}
        {data && tab === "pending" && (
          <div className="mt-6 space-y-3">
            {data.pendingActions.length ? data.pendingActions.map((p: any) => (
              <div key={p.applicationId + p.type} className="bg-card border border-border rounded-xl p-4 flex items-center justify-between" data-testid="customer-pending-action">
                <div><p className="text-sm font-semibold">{p.label}</p><p className="text-xs text-muted-foreground">{p.applicationNo}</p></div>
                {p.type === "RESUME" && <Link to={`/apply?id=${p.applicationId}`} className="text-sm text-primary font-semibold">Resume</Link>}
              </div>
            )) : <p className="text-sm text-muted-foreground">You're all caught up.</p>}
          </div>
        )}
        {data && tab === "loans" && (
          <div className="mt-6 space-y-3">
            {data.activeLoans.length ? data.activeLoans.map((l: any) => (
              <div key={l.id} className="bg-card border border-border rounded-xl p-5" data-testid="customer-active-loan">
                <div className="flex items-center justify-between mb-3">
                  <div><p className="text-sm font-semibold">{l.lenderName}</p><p className="text-xs text-muted-foreground">{l.applicationNo}{l.purposeTitle ? ` · ${l.purposeTitle}` : ""}</p></div>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-green-100 text-green-700 font-medium">Active</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div><p className="text-[10px] text-muted-foreground uppercase">Disbursed</p><p className="font-semibold">{formatINR(l.disbursedAmountInr)}</p></div>
                  <div><p className="text-[10px] text-muted-foreground uppercase">Tenure</p><p className="font-semibold">{l.tenureMonths} months</p></div>
                  <div><p className="text-[10px] text-muted-foreground uppercase">EMI</p><p className="font-semibold">{formatINR(l.emiAmountInr)}</p></div>
                  <div><p className="text-[10px] text-muted-foreground uppercase">EMI date</p><p className="font-semibold">{l.emiDay ? `${l.emiDay} of every month` : "—"}</p></div>
                </div>
              </div>
            )) : <p className="text-sm text-muted-foreground">No active loans yet.</p>}
          </div>
        )}
        {data && tab === "notifications" && (
          <div className="mt-6 space-y-2">
            {data.notifications.length ? data.notifications.map((n: any) => (
              <div key={n.id} className="bg-card border border-border rounded-xl p-4" data-testid="customer-notification">
                <p className="text-sm font-semibold">{n.title}</p><p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>
                <p className="text-[10px] text-muted-foreground mt-1">{n.createdAt}</p>
              </div>
            )) : <p className="text-sm text-muted-foreground">No notifications yet.</p>}
          </div>
        )}
        {data && tab === "profile" && (
          <div className="mt-6 bg-card border border-border rounded-xl p-6 max-w-2xl space-y-1" data-testid="customer-profile">
            {[
              ["Name", data.profile.name], ["Mobile", data.profile.mobile], ["Email", data.profile.email], ["Date of birth", data.profile.dob],
              ["PAN", data.profile.panMasked], ["KYC status", humanize(data.profile.kycStatus)], ["Employment", humanize(data.profile.employmentCategory)],
              ["Monthly income", formatINR(data.profile.monthlyIncomeInr)], ["Address", data.profile.address],
              ["Credit score", data.profile.creditScore ? String(data.profile.creditScore) : null],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                <span className="text-sm text-muted-foreground">{k}</span><span className="text-sm font-medium text-foreground">{v || "—"}</span>
              </div>
            ))}
          </div>
        )}
        {data && <LoanPurposePromos blocked={!!data.hasOpenApplication} />}
      </div>
      <Footer />
    </div>
  );
};

export default CustomerDashboard;
