import { CheckCircle2, XCircle, Ban, Clock, PartyPopper, X } from "lucide-react";
import { formatINR } from "@/components/ul/ul-utils";

const outcomeOf = (s: string) =>
  ["APPROVED", "DISBURSED"].includes(s) ? { k: "success", l: s === "DISBURSED" ? "Disbursed" : "Approved", i: CheckCircle2, tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40", bar: "border-l-emerald-500" }
  : s === "REJECTED" ? { k: "failed", l: "Not approved", i: XCircle, tone: "text-red-600 bg-red-50 dark:bg-red-950/40", bar: "border-l-red-500" }
  : s === "CUSTOMER_WITHDRAWN" ? { k: "cancelled", l: "Cancelled", i: Ban, tone: "text-slate-600 bg-slate-100 dark:bg-slate-800", bar: "border-l-slate-400" }
  : { k: "progress", l: "In progress", i: Clock, tone: "text-blue-600 bg-blue-50 dark:bg-blue-950/40", bar: "border-l-blue-500" };

const note = (a: any) =>
  a.status === "APPROVED" ? `Approved by ${a.lenderName ?? "your lender"} — disbursal to your bank account is in process.`
  : a.status === "DISBURSED" ? `Loan disbursed by ${a.lenderName ?? "your lender"}.`
  : a.status === "REJECTED" ? `${a.lenderName ?? "The lender"} could not approve this application. You can apply again with another lender.`
  : a.status === "CUSTOMER_WITHDRAWN" ? "You withdrew this application."
  : `${a.statusLabel}${a.lenderName ? ` with ${a.lenderName}` : ""}.`;

export const CompletedBanner = ({ a, onClose }: { a: any; onClose: () => void }) => (
  <div className="mt-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white p-6 flex items-start gap-4 relative" data-testid="loan-approved-banner">
    <span className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center shrink-0"><PartyPopper className="w-6 h-6" /></span>
    <div className="pr-8">
      <p className="text-xl font-bold">Congratulations! Your loan is approved</p>
      <p className="text-sm text-white/90 mt-1">{a.lenderName} has approved your personal loan of {formatINR(a.lenderJourney?.summary?.amountInr ?? a.amountInr)}. {a.lenderJourney?.summary ? `${formatINR(a.lenderJourney.summary.netDisbursalInr)} will be credited to your bank account after final checks.` : ""}</p>
    </div>
    <button onClick={onClose} className="absolute right-4 top-4 p-1 rounded-lg hover:bg-white/20" data-testid="loan-approved-banner-close"><X className="w-4 h-4" /></button>
  </div>
);

const RecentApplicationStatus = ({ apps }: { apps: any[] }) => {
  if (!apps.length) return null;
  return (
    <section className="mt-6" data-testid="recent-application-status">
      <h2 className="text-lg font-bold text-foreground mb-3">Your recent applications</h2>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {apps.slice(0, 3).map((a) => {
          const o = outcomeOf(a.status), s = a.lenderJourney?.summary;
          return (
            <div key={a.id} className={`bg-card border border-border border-l-4 ${o.bar} rounded-2xl p-5`} data-testid={`recent-app-${a.applicationNo}`}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-sm font-semibold text-foreground">{a.purposeTitle ?? "Personal Loan"}</p><p className="text-xs text-muted-foreground">{a.applicationNo} · {String(a.createdAt).slice(0, 10)}</p></div>
                <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${o.tone}`} data-testid={`recent-app-outcome-${o.k}`}><o.i className="w-3.5 h-3.5" />{o.l}</span>
              </div>
              <p className="text-2xl font-bold text-foreground mt-3">{formatINR(s?.amountInr ?? a.amountInr)}</p>
              <p className="text-sm text-muted-foreground mt-1">{note(a)}</p>
              {s && o.k === "success" && (
                <div className="grid grid-cols-3 gap-2 mt-4 text-center" data-testid="recent-app-emi-plan">
                  {[["EMI", formatINR(s.emiInr)], ["Tenure", `${s.tenureMonths} mo`], ["Rate", `${s.ratePct}%`]].map(([k, v]) => <div key={k} className="rounded-xl bg-muted/60 py-2"><p className="text-[10px] uppercase tracking-wide text-muted-foreground">{k}</p><p className="text-sm font-bold">{v}</p></div>)}
                </div>
              )}
              {a.lenderJourney?.agreementId && <p className="text-xs text-muted-foreground mt-3">Agreement ID <b className="font-mono text-foreground">{a.lenderJourney.agreementId}</b></p>}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default RecentApplicationStatus;
