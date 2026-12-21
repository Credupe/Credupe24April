import { useState } from "react";
import { PartyPopper, CheckCircle2, FileSignature, CalendarDays } from "lucide-react";
import { fmt, firstEmiDate, schedule } from "./lj-utils";

const ClosureStep = ({ p, lender, agreementId, applicationNo }: any) => {
  const [view, setView] = useState<"none" | "agreement" | "schedule">("none");
  const start = firstEmiDate();
  const rows = schedule(p.amount, p.rate, p.tenure, start);
  const d = (x: Date) => x.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  return (
    <div className="space-y-5" data-testid="lj-closure">
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center mx-auto"><PartyPopper className="w-8 h-8 text-emerald-600" /></div>
        <p className="text-2xl font-bold mt-4">You're all set!</p>
        <p className="text-sm text-muted-foreground">Your {lender.name} personal loan application is complete and sent for final approval & disbursal.</p>
      </div>
      <div className="rounded-2xl border border-border p-5 space-y-2 text-sm">
        <p className="font-semibold text-base mb-1">Loan Summary</p>
        <div className="flex justify-between"><span className="text-muted-foreground">Loan amount</span><b>{fmt(p.amount)}</b></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Processing fee (incl. GST)</span><b>{fmt(p.feeTotal)}</b></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Amount to be disbursed</span><b className="text-primary">{fmt(p.net)}</b></div>
      </div>
      <div className="rounded-2xl border border-border p-5">
        <p className="font-semibold mb-3">Your EMI Plan</p>
        <div className="grid grid-cols-3 gap-3">{[["EMI", fmt(p.emi)], ["Tenure", `${p.tenure} mo`], ["First EMI", d(start)]].map(([k, v]) => <div key={k} className="rounded-xl bg-primary/5 p-3 text-center"><p className="text-[11px] tracking-wide uppercase text-muted-foreground">{k}</p><p className="font-bold mt-1" data-testid={`lj-closure-${k.toLowerCase().replace(" ", "-")}`}>{v}</p></div>)}</div>
      </div>
      <div className="rounded-2xl border border-border p-5">
        <p className="font-semibold mb-3">Agreement Status</p>
        <ul className="space-y-2 text-sm">{["Agreement signed", "AutoPay set up", "KYC submitted", "Sent to lender for final approval"].map((t) => <li key={t} className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5" />{t}</li>)}</ul>
        <p className="text-xs text-muted-foreground border-t border-border mt-4 pt-3">Agreement ID: <b className="font-mono text-foreground" data-testid="lj-agreement-id">{agreementId}</b> · Application {applicationNo}</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <button onClick={() => setView(view === "agreement" ? "none" : "agreement")} className="h-11 rounded-full border border-primary text-primary text-sm font-semibold flex items-center justify-center gap-2" data-testid="lj-view-agreement"><FileSignature className="w-4 h-4" />View Agreement</button>
        <button onClick={() => setView(view === "schedule" ? "none" : "schedule")} className="h-11 rounded-full border border-primary text-primary text-sm font-semibold flex items-center justify-center gap-2" data-testid="lj-view-schedule"><CalendarDays className="w-4 h-4" />View Repayment Schedule</button>
      </div>
      {view === "agreement" && <p className="text-xs leading-relaxed text-muted-foreground bg-muted/50 rounded-xl p-4" data-testid="lj-closure-agreement">Signed electronically · {lender.name} · {fmt(p.amount)} at {p.rate}% p.a. for {p.tenure} months, EMI {fmt(p.emi)}. Agreement ID {agreementId}.</p>}
      {view === "schedule" && (
        <div className="max-h-64 overflow-y-auto rounded-xl border border-border" data-testid="lj-schedule">
          <table className="w-full text-xs"><thead className="bg-muted/60 sticky top-0"><tr>{["#", "Date", "EMI", "Principal", "Interest", "Balance"].map((h) => <th key={h} className="p-2 text-left font-medium">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.no} className="border-t border-border"><td className="p-2">{r.no}</td><td className="p-2">{d(r.date)}</td><td className="p-2">{fmt(r.emi)}</td><td className="p-2">{fmt(r.principal)}</td><td className="p-2">{fmt(r.interest)}</td><td className="p-2">{fmt(r.balance)}</td></tr>)}</tbody></table>
        </div>
      )}
    </div>
  );
};

export default ClosureStep;
