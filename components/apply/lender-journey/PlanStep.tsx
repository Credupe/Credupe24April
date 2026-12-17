import { computePlan, fmt, type Plan } from "./lj-utils";

const PlanStep = ({ plan, feeText, tenure, setTenure }: { plan: Plan; feeText?: string | null; tenure: number; setTenure: (n: number) => void }) => {
  const opts = Array.from({ length: 10 }, (_, i) => (i + 1) * 12).filter((n) => n === tenure || (n >= (plan.minTenureMonths ?? 12) && n <= (plan.maxTenureMonths ?? 120)));
  const p = computePlan(plan, tenure, feeText);
  return (
    <div className="space-y-6" data-testid="lj-plan-step">
      <div className="border border-border rounded-2xl p-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-widest text-primary uppercase">Loan amount</p>
          <p className="text-sm text-muted-foreground mt-1">As per your selected offer. Final sanction is subject to the lender's verification.</p>
          <p className="text-4xl font-bold text-foreground mt-3" data-testid="lj-plan-amount">{fmt(p.amount)}</p>
        </div>
        <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary/10 text-primary">{p.rate}% p.a.</span>
      </div>
      <div>
        <p className="font-semibold text-foreground mb-3">Select Tenure</p>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
          {opts.map((n) => (
            <button key={n} onClick={() => setTenure(n)} data-testid={`lj-tenure-${n}`}
              className={`h-14 rounded-2xl border text-lg font-bold transition-colors ${tenure === n ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-foreground hover:border-primary/50"}`}>
              {n} <span className="text-sm font-normal">mo</span>
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-2xl bg-primary/5 border border-primary/15 p-6 space-y-3 text-sm" data-testid="lj-plan-summary">
        <div className="flex justify-between"><span className="text-muted-foreground">Loan amount</span><b>{fmt(p.amount)}</b></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Monthly EMI</span><b className="text-xl text-primary" data-testid="lj-plan-emi">{fmt(p.emi)}</b></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Interest rate</span><b>{p.rate}% p.a.</b></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Processing fee (incl. GST)</span><b>{p.feeTotal ? fmt(p.feeTotal) : feeText ?? "As per lender"}</b></div>
      </div>
    </div>
  );
};

export default PlanStep;
