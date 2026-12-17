import { useEffect, useMemo, useState } from "react";
import { credupeApi } from "@/lib/credupe-api";
import { Field, inputCls, PrimaryButton, ErrorBox } from "./ApplyStepper";
import { formatINR } from "@/components/ul/ul-utils";

const TENURES = Array.from({ length: 10 }, (_, i) => (i + 1) * 12);

const StepRequirement = ({ app, purposes, initialPurpose, onSaved, onBack }: { app: any; purposes: any[]; initialPurpose?: string; onSaved: (a: any) => void; onBack: () => void }) => {
  const currentSlug = purposes.find((p) => p.id === app.purposeId)?.slug ?? initialPurpose ?? "";
  const [f, setF] = useState({
    amountInr: app.amountInr ?? 300000, purposeSlug: currentSlug, purposeOther: app.purposeOther ?? "", tenureMonths: app.tenureMonths && app.tenureMonths % 12 === 0 && app.tenureMonths <= 120 ? app.tenureMonths : 36,
    existingEmiInr: app.existingEmiInr ?? 0, preferredEmiInr: app.preferredEmiInr ?? "", employmentCategory: app.employmentCategory ?? "SALARIED",
    monthlyIncomeInr: app.monthlyIncomeInr ?? "", pincode: app.pincode ?? "", city: app.city ?? "", state: app.state ?? "",
  });
  const [range, setRange] = useState<{ min: number; max: number }>({ min: 10000, max: 5000000 });
  useEffect(() => {
    credupeApi.ul.amountRange().then((r) => {
      const min = r.minAmountInr ?? 10000, max = r.maxAmountInr ?? 5000000;
      setRange({ min, max });
      setF((p) => ({ ...p, amountInr: Math.min(Math.max(Number(p.amountInr), min), max) }));
    }).catch(() => {});
  }, []);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const estEmi = useMemo(() => { const r = 0.14 / 12; const n = Number(f.tenureMonths); const p = Number(f.amountInr); return Math.round((p * r * (1 + r) ** n) / ((1 + r) ** n - 1)); }, [f.amountInr, f.tenureMonths]);

  const save = async () => {
    setErrors([]); setLoading(true);
    try { const r = await credupeApi.ul.saveRequirement(app.id, { ...f, preferredEmiInr: f.preferredEmiInr === "" ? null : f.preferredEmiInr }); onSaved(r.application); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-5" data-testid="step-requirement">
      <div>
        <h2 className="text-xl font-bold text-foreground">Your loan requirement</h2>
        <p className="text-sm text-muted-foreground mt-1">Every purpose follows the same application — choose what describes your need.</p>
      </div>
      <Field label={`Loan amount: ${formatINR(Number(f.amountInr))}`}>
        <input type="range" min={range.min} max={range.max} step={Math.max(1000, Math.round((range.max - range.min) / 200 / 1000) * 1000)} value={f.amountInr} onChange={set("amountInr")} className="w-full accent-[hsl(var(--primary))]" data-testid="req-amount-slider" />
        <div className="flex justify-between text-xs text-muted-foreground"><span data-testid="req-amount-min">{formatINR(range.min)}</span><span data-testid="req-amount-max">{formatINR(range.max)}</span></div>
      </Field>
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Loan purpose">
          <select className={inputCls} value={f.purposeSlug} onChange={set("purposeSlug")} data-testid="req-purpose-select">
            <option value="">Select purpose</option>
            {purposes.map((p) => <option key={p.id} value={p.slug}>{p.title}</option>)}
          </select>
        </Field>
        {f.purposeSlug === "other" && <Field label="Describe your need"><input className={inputCls} value={f.purposeOther} onChange={set("purposeOther")} data-testid="req-purpose-other-input" /></Field>}
        <Field label="Tenure (in months)">
          <select className={inputCls} value={f.tenureMonths} onChange={set("tenureMonths")} data-testid="req-tenure-select">
            {TENURES.map((t) => <option key={t} value={t}>{t} months ({t / 12} {t === 12 ? "year" : "years"})</option>)}
          </select>
        </Field>
        <Field label="Employment category">
          <select className={inputCls} value={f.employmentCategory} onChange={set("employmentCategory")} data-testid="req-employment-select">
            <option value="SALARIED">Salaried</option><option value="SELF_EMPLOYED">Self-employed</option>
          </select>
        </Field>
        <Field label="Net monthly income (₹)"><input className={inputCls} inputMode="numeric" value={f.monthlyIncomeInr} onChange={set("monthlyIncomeInr")} data-testid="req-income-input" /></Field>
        <Field label="Existing EMIs per month (₹)"><input className={inputCls} inputMode="numeric" value={f.existingEmiInr} onChange={set("existingEmiInr")} data-testid="req-existing-emi-input" /></Field>
        <Field label="Preferred EMI (₹, optional)" hint={`Approx. EMI at 14% p.a.: ${formatINR(estEmi)} (illustrative)`}><input className={inputCls} inputMode="numeric" value={f.preferredEmiInr} onChange={set("preferredEmiInr")} data-testid="req-preferred-emi-input" /></Field>
        <Field label="Current residence PIN code"><input className={inputCls} inputMode="numeric" maxLength={6} value={f.pincode} onChange={set("pincode")} data-testid="req-pincode-input" /></Field>
        <Field label="City"><input className={inputCls} value={f.city} onChange={set("city")} data-testid="req-city-input" /></Field>
        <Field label="State"><input className={inputCls} value={f.state} onChange={set("state")} data-testid="req-state-input" /></Field>
      </div>
      <ErrorBox messages={errors} />
      <div className="flex gap-3">
        <button onClick={onBack} className="h-11 px-5 rounded-lg border border-border text-sm font-medium hover:bg-muted" data-testid="req-back-btn">Back</button>
        <PrimaryButton testId="req-continue-btn" onClick={save} loading={loading}>Save & Continue</PrimaryButton>
      </div>
    </div>
  );
};

export default StepRequirement;
