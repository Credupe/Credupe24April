import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { PrimaryButton, ErrorBox } from "./ApplyStepper";

const StepBureau = ({ app, onDone, onBack }: { app: any; onDone: (detail: any) => void; onBack: () => void }) => {
  const [consent, setConsent] = useState<{ version: string; text: string } | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  useEffect(() => { credupeApi.ul.consentText().then(setConsent).catch(() => setConsent(null)); }, []);

  const run = async () => {
    setErrors([]); setLoading(true);
    try { onDone(await credupeApi.ul.bureau(app.id, consent!.version)); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-5" data-testid="step-bureau">
      <div>
        <h2 className="text-xl font-bold text-foreground">Credit bureau consent</h2>
        <p className="text-sm text-muted-foreground mt-1">We check your credit profile once and use it to match you with suitable lenders.</p>
      </div>
      <div className="rounded-xl border border-amber-300/60 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 text-xs px-4 py-2.5" data-testid="bureau-test-mode-banner">
        TEST MODE: the credit bureau check is simulated. No real CIBIL report is pulled.
      </div>
      <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground flex gap-3">
        <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <p data-testid="bureau-consent-text">{consent?.text ?? "Loading consent…"}</p>
      </div>
      <label className="flex items-start gap-3 text-sm cursor-pointer">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 accent-[hsl(var(--primary))]" data-testid="bureau-consent-checkbox" />
        <span>I give my explicit consent for the credit check described above (version {consent?.version}).</span>
      </label>
      <p className="text-xs text-muted-foreground">Results are indicative. A lower score does not by itself mean rejection — each lender applies its own policy.</p>
      <ErrorBox messages={errors} />
      <div className="flex gap-3">
        <button onClick={onBack} className="h-11 px-5 rounded-lg border border-border text-sm font-medium hover:bg-muted" data-testid="bureau-back-btn">Back</button>
        <PrimaryButton testId="bureau-check-btn" onClick={run} loading={loading} disabled={!agreed || !consent}>Check eligibility</PrimaryButton>
      </div>
    </div>
  );
};

export default StepBureau;
