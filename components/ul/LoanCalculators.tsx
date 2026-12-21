import { useMemo, useState } from "react";
import { formatINR } from "@/components/ul/ul-utils";

const emiOf = (p: number, rate: number, n: number) => { const r = rate / 1200; return r ? (p * r * (1 + r) ** n) / ((1 + r) ** n - 1) : p / n; };

const Slider = ({ label, value, set, min, max, step, fmt, testId }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step: number; fmt: (n: number) => string; testId: string }) => (
  <label className="block">
    <div className="flex justify-between text-sm"><span className="text-muted-foreground">{label}</span>
      <input type="number" value={value} min={min} max={max} step={step} onChange={(e) => set(Math.min(max, Math.max(min, Number(e.target.value) || min)))} className="w-32 text-right font-semibold bg-transparent border-b border-border focus:outline-none" data-testid={`${testId}-input`} /></div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="w-full mt-2 accent-[hsl(var(--primary))]" data-testid={`${testId}-slider`} />
    <div className="flex justify-between text-[11px] text-muted-foreground"><span>{fmt(min)}</span><span>{fmt(max)}</span></div>
  </label>
);
const Out = ({ items, testId }: { items: [string, string, boolean?][]; testId: string }) => (
  <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5 space-y-3" data-testid={testId}>
    {items.map(([k, v, big]) => <div key={k} className="flex justify-between items-baseline"><span className="text-sm text-muted-foreground">{k}</span><span className={big ? "text-2xl font-bold text-primary" : "font-semibold"}>{v}</span></div>)}
  </div>
);
const pct = (n: number) => `${n}%`;
const mo = (n: number) => `${n} m`;

const EmiCalc = () => {
  const [p, setP] = useState(500000); const [r, setR] = useState(12); const [n, setN] = useState(36);
  const e = emiOf(p, r, n);
  return <div className="grid md:grid-cols-2 gap-6"><div className="space-y-5"><Slider label="Loan amount" value={p} set={setP} min={50000} max={1500000} step={10000} fmt={formatINR} testId="calc-emi-amount" /><Slider label="Interest rate (p.a.)" value={r} set={setR} min={8} max={30} step={0.25} fmt={pct} testId="calc-emi-rate" /><Slider label="Tenure (months)" value={n} set={setN} min={6} max={84} step={1} fmt={mo} testId="calc-emi-tenure" /></div>
    <Out testId="calc-emi-result" items={[["Monthly EMI", formatINR(e), true], ["Total interest", formatINR(e * n - p)], ["Total repayment", formatINR(e * n)]]} /></div>;
};
const EligibilityCalc = () => {
  const [inc, setInc] = useState(60000); const [ex, setEx] = useState(5000); const [r, setR] = useState(12); const [n, setN] = useState(48);
  const capacity = Math.max(0, inc * 0.5 - ex);
  const eligible = Math.min(1500000, Math.floor((capacity / emiOf(1, r, n)) / 1000) * 1000);
  return <div className="grid md:grid-cols-2 gap-6"><div className="space-y-5"><Slider label="Net monthly income" value={inc} set={setInc} min={15000} max={500000} step={1000} fmt={formatINR} testId="calc-elig-income" /><Slider label="Existing EMIs per month" value={ex} set={setEx} min={0} max={200000} step={500} fmt={formatINR} testId="calc-elig-emi" /><Slider label="Interest rate (p.a.)" value={r} set={setR} min={8} max={30} step={0.25} fmt={pct} testId="calc-elig-rate" /><Slider label="Tenure (months)" value={n} set={setN} min={6} max={84} step={1} fmt={mo} testId="calc-elig-tenure" /></div>
    <Out testId="calc-elig-result" items={[["Estimated eligible amount", eligible >= 50000 ? formatINR(eligible) : "Below ₹50,000", true], ["Affordable EMI (50% FOIR)", formatINR(capacity)], ["Monthly EMI on this amount", formatINR(eligible >= 50000 ? emiOf(eligible, r, n) : 0)], ["Total repayment", formatINR(eligible >= 50000 ? emiOf(eligible, r, n) * n : 0)]]} /></div>;
};
const InterestCalc = () => {
  const [p, setP] = useState(300000); const [r, setR] = useState(13); const [n, setN] = useState(24);
  const e = emiOf(p, r, n); const simple = (p * r * n) / 1200;
  return <div className="grid md:grid-cols-2 gap-6"><div className="space-y-5"><Slider label="Principal" value={p} set={setP} min={50000} max={1500000} step={10000} fmt={formatINR} testId="calc-int-amount" /><Slider label="Interest rate (p.a.)" value={r} set={setR} min={8} max={30} step={0.25} fmt={pct} testId="calc-int-rate" /><Slider label="Tenure (months)" value={n} set={setN} min={6} max={84} step={1} fmt={mo} testId="calc-int-tenure" /></div>
    <Out testId="calc-int-result" items={[["Total interest (reducing balance)", formatINR(e * n - p), true], ["Monthly EMI", formatINR(e)], ["Total repayment", formatINR(e * n)], ["Flat-rate interest (for comparison)", formatINR(simple)]]} /></div>;
};
const TenureCalc = () => {
  const [p, setP] = useState(500000); const [r, setR] = useState(12); const [e, setE] = useState(15000);
  const res = useMemo(() => { const i = r / 1200; if (e <= p * i) return null; const n = Math.ceil(-Math.log(1 - (p * i) / e) / Math.log(1 + i)); return { n, total: emiOf(p, r, n) * n, emi: emiOf(p, r, n) }; }, [p, r, e]);
  return <div className="grid md:grid-cols-2 gap-6"><div className="space-y-5"><Slider label="Loan amount" value={p} set={setP} min={50000} max={1500000} step={10000} fmt={formatINR} testId="calc-ten-amount" /><Slider label="Interest rate (p.a.)" value={r} set={setR} min={8} max={30} step={0.25} fmt={pct} testId="calc-ten-rate" /><Slider label="EMI you can pay" value={e} set={setE} min={1000} max={200000} step={500} fmt={formatINR} testId="calc-ten-emi" /></div>
    <Out testId="calc-ten-result" items={res ? [["Tenure needed", `${res.n} months (${(res.n / 12).toFixed(1)} yrs)`, true], ["Actual EMI", formatINR(res.emi)], ["Total interest", formatINR(res.total - p)], ["Total repayment", formatINR(res.total)]] : [["Tenure needed", "EMI too low to cover interest", true]]} /></div>;
};

const CALCS = [{ k: "emi", label: "Personal Loan EMI", C: EmiCalc }, { k: "eligibility", label: "Loan Eligibility", C: EligibilityCalc }, { k: "interest", label: "Interest", C: InterestCalc }, { k: "tenure", label: "Loan Tenure", C: TenureCalc }];

const LoanCalculators = () => {
  const [k, setK] = useState("emi");
  const { C } = CALCS.find((c) => c.k === k)!;
  return (
    <section className="py-8" data-testid="loan-calculators">
      <h2 className="text-3xl md:text-4xl font-bold text-foreground">Personal loan calculators</h2>
      <p className="text-sm text-muted-foreground mt-2">Real-time results using the standard reducing-balance EMI formula. Results are indicative; lenders set final terms.</p>
      <div className="flex flex-wrap gap-2 mt-6">{CALCS.map((c) => <button key={c.k} onClick={() => setK(c.k)} className={`h-10 px-5 rounded-full text-sm font-semibold ${k === c.k ? "bg-primary text-primary-foreground" : "border border-border"}`} data-testid={`calc-tab-${c.k}`}>{c.label}</button>)}</div>
      <div className="mt-6 bg-card border border-border rounded-2xl p-6"><C /></div>
    </section>
  );
};

export default LoanCalculators;
