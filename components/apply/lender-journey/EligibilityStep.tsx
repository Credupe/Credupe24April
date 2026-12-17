import { Zap, Fingerprint, CheckCircle2, Info } from "lucide-react";
import { field, cardBox } from "./lj-utils";
import { DobSelect, Label } from "./LJFields";

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const categoryOf = (s: number) => (s >= 750 ? "Excellent" : s >= 700 ? "Good" : s >= 650 ? "Fair" : s >= 550 ? "Poor" : "Very Poor");

const EligibilityStep = ({ lender, kyc, setKyc, bureau, checked, onCheck }: any) => {
  const valid = kyc.firstName && kyc.lastName && /^\d{4}-\d{2}-\d{2}$/.test(kyc.dob || "") && PAN_RE.test(kyc.pan || "") && kyc.eligConsent;
  const pct = bureau ? Math.max(0, Math.min(1, (bureau.score - 300) / 600)) : 0;
  return (
    <div className="space-y-5" data-testid="lj-eligibility-step">
      <div className="rounded-2xl bg-primary/5 border border-primary/15 p-5 flex gap-4">
        <Zap className="w-6 h-6 text-primary shrink-0" />
        <div><p className="font-semibold text-foreground">Instant Eligibility Pre-Check</p><p className="text-sm text-muted-foreground">Soft credit pull — no impact on your credit score.</p></div>
      </div>
      <div className={cardBox}>
        <p className="font-semibold text-foreground flex items-center gap-2"><Fingerprint className="w-5 h-5 text-primary" />Verify your Credit Score</p>
        <p className="text-sm text-muted-foreground mb-4">Confirm your details and PAN. Your credit score is fetched securely from the bureau.</p>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><Label tag={kyc.firstName ? "Auto-fetched" : undefined}>First Name</Label><input className={field} value={kyc.firstName} onChange={(e) => setKyc({ firstName: e.target.value })} data-testid="lj-elig-first-name" /></div>
          <div><Label tag={kyc.lastName ? "Auto-fetched" : undefined}>Last Name</Label><input className={field} value={kyc.lastName} onChange={(e) => setKyc({ lastName: e.target.value })} data-testid="lj-elig-last-name" /></div>
          <div><Label>Date of Birth</Label><DobSelect value={kyc.dob} onChange={(v) => setKyc({ dob: v })} testid="lj-elig-dob" /></div>
          <div><Label>PAN Card Number</Label><input className={field} maxLength={10} value={kyc.pan} onChange={(e) => setKyc({ pan: e.target.value.toUpperCase() })} data-testid="lj-elig-pan" /></div>
        </div>
        <label className="flex items-start gap-2 mt-4 text-sm text-muted-foreground">
          <input type="checkbox" className="mt-1 accent-[hsl(var(--primary))]" checked={!!kyc.eligConsent} onChange={(e) => setKyc({ eligConsent: e.target.checked })} data-testid="lj-elig-consent" />
          <span>I authorize Credupe & {lender.name} to fetch my credit score via a <b className="text-foreground">soft pull</b> for eligibility. This will <b className="text-foreground">not</b> impact my credit score.</span>
        </label>
        <button disabled={!valid} onClick={onCheck} className="mt-4 h-11 px-6 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50 hover:opacity-90 transition-opacity" data-testid="lj-elig-check-btn">Check Credit Score</button>
      </div>
      {checked && bureau && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-6 flex flex-wrap items-center gap-6" data-testid="lj-elig-result">
          <div className="relative w-36 h-20">
            <svg viewBox="0 0 120 64" className="w-full h-full"><path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="hsl(var(--muted))" strokeWidth="10" strokeLinecap="round" />
              <path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="#22c55e" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${157 * pct} 157`} /></svg>
            <div className="absolute inset-x-0 bottom-0 text-center"><p className="text-2xl font-bold text-foreground leading-none" data-testid="lj-elig-score">{bureau.score}</p><p className="text-[10px] text-muted-foreground">/ 900</p></div>
          </div>
          <div><p className="text-lg font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2"><CheckCircle2 className="w-5 h-5" />{categoryOf(bureau.score)} credit profile</p><p className="text-sm text-muted-foreground">Your details are verified for this {lender.name} application. Final approval is subject to the lender's checks.</p></div>
        </div>
      )}
      {checked && !bureau && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-5 flex gap-3" data-testid="lj-elig-unavailable">
          <Info className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-sm text-amber-800 dark:text-amber-300">The credit bureau is not connected yet, so no score is shown. Your details are saved and {lender.name} will run its credit check during review. You can continue.</p>
        </div>
      )}
      <ul className="space-y-2 text-sm text-foreground">
        {["No hidden charges — all fees shown upfront", "Powered by RBI-regulated lending partners", "Quick digital approval — minimal paperwork"].map((t) => <li key={t} className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5" />{t}</li>)}
      </ul>
    </div>
  );
};

export default EligibilityStep;
