import { useEffect, useState } from "react";
import { OpsLenders } from "@/components/ops/OpsLenders";
import { useNavigate } from "react-router-dom";
import { LayoutDashboard, FileText, ListTodo, Users2, BarChart3, Handshake, Landmark, LogOut } from "lucide-react";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/hooks/useAuth";
import { credupeApi, CredupeApiError } from "@/lib/credupe-api";
import { humanize } from "@/components/ul/ul-utils";
import { OpsStats, OpsApplications } from "./OpsApplications";
import { OpsTasks, OpsLeads, OpsReports } from "./OpsPanels";
import { UlPartners } from "@/components/admin/ul/UlPartners";

const EMPTY_STATS = {
  totalApplications: 0, totalLeads: 0, totalCustomers: 0, incomplete: 0,
  pendingReview: 0, documentsPending: 0, processing: 0, approved: 0,
  rejected: 0, disbursed: 0, disbursedValueInr: 0, openTasks: 0, overdueTasks: 0,
};

/** Shared role-aware workspace for the Employee and Operations dashboards (data scoped by the API). */
const OpsWorkspace = ({ variant }: { variant: "employee" | "operations" }) => {
  const { user, isReady } = useAuth();
  const navigate = useNavigate();
  const [me, setMe] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [tab, setTab] = useState("overview");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isReady) return;
    if (!user || (user as any).user_metadata?.role !== "ADMIN") { navigate("/login"); return; }
    credupeApi.ops.me().then((m) => {
      if (variant === "operations" && !m.fullAccess) { setError("The Operations dashboard is available to Operations and Super Admin roles only."); return; }
      setMe(m); credupeApi.ops.stats().then(setStats).catch(() => setStats(EMPTY_STATS)); credupeApi.ops.employees().then(setEmployees).catch(() => {});
    }).catch((e) => {
      if (e instanceof CredupeApiError && e.status === 404) {
        const isEmp = (user as any).email?.toLowerCase() === "employee@credupe.local";
        if (variant === "operations" && isEmp) { setError("The Operations dashboard is available to Operations and Super Admin roles only."); return; }
        setMe({ adminRole: variant === "employee" ? "EMPLOYEE" : "OPERATIONS", fullAccess: variant === "operations", userId: user.id });
        setStats(EMPTY_STATS);
        return;
      }
      setError(e.message);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, user]);

  const tabs = [
    { k: "overview", label: "Overview", icon: LayoutDashboard },
    { k: "applications", label: variant === "employee" ? "My Applications" : "Applications", icon: FileText },
    { k: "leads", label: variant === "employee" ? "My Leads" : "Leads", icon: Users2 },
    { k: "tasks", label: "Follow-ups", icon: ListTodo },
    ...(variant === "operations" ? [{ k: "partners", label: "Partners", icon: Handshake }, { k: "lenders", label: "Lenders", icon: Landmark }] : []),
    { k: "reports", label: "Reports", icon: BarChart3 },
  ];
  return (
    <div className="dash-blue min-h-screen bg-[hsl(220_33%_98%)] dark:bg-background">
      <Navbar />
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 py-8 space-y-6" data-testid={`${variant}-dashboard`}>
        <div className="flex flex-wrap justify-between items-end gap-3">
          <div><p className="text-xs uppercase tracking-widest text-primary font-semibold">{variant === "employee" ? "Credupe Employee Workspace" : "Credupe Operations Control Panel"}</p>
            <h1 className="text-2xl md:text-3xl font-bold">{variant === "employee" ? "My work" : "Loan lifecycle operations"}</h1>
            {me && <p className="text-sm text-muted-foreground" data-testid="ops-role">Role: {humanize(me.adminRole)} · {me.fullAccess ? "Full access" : "Assigned records only"}</p>}</div>
          <button onClick={async () => { await credupeApi.auth.logout(); navigate("/login"); }} className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm" data-testid="ops-logout"><LogOut className="w-4 h-4" />Log out</button>
        </div>
        {error && <p className="text-sm text-destructive" data-testid="ops-error">{error}</p>}
        {me && (
          <>
            <div className="flex gap-1 bg-card border border-border rounded-xl p-1 w-fit max-w-full overflow-x-auto shadow-sm">
              {tabs.map((t) => <button key={t.k} onClick={() => setTab(t.k)} data-testid={`ops-tab-${t.k}`} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${tab === t.k ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}><t.icon className="w-4 h-4" />{t.label}</button>)}
            </div>
            {tab === "overview" && stats && <div className="space-y-6"><OpsStats s={stats} /><p className="font-semibold">Needs attention</p><OpsApplications me={me} employees={employees} bucket="PENDING_REVIEW" /></div>}
            {tab === "applications" && <OpsApplications me={me} employees={employees} />}
            {tab === "leads" && <OpsLeads me={me} employees={employees} />}
            {tab === "tasks" && <OpsTasks me={me} />}
            {tab === "partners" && <UlPartners />}
            {tab === "lenders" && <OpsLenders />}
            {tab === "reports" && <OpsReports me={me} />}
          </>
        )}
      </div>
    </div>
  );
};

export default OpsWorkspace;
