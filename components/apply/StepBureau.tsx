import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { PrimaryButton, ErrorBox } from "./ApplyStepper";
import CreditFetch from "@/components/ul/CreditFetch";

const StepBureau = ({ app, onDone, onBack }: { app: any; onDone: (detail: any) => void; onBack: () => void }) => {
  const [consent, setConsent] = useState<{ version: string; text: string } | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  useEffect(() => { credupeApi.ul.consentText().then(setConsent).catch(() => setConsent(null)); }, []);

  const [fetching, setFetching] = useState(false);
  const [result, setResult] = useState<any>(null);
  const skip = async () => {
    setErrors([]); setLoading(true);
    try { onDone(await credupeApi.ul.bureau(app.id, consent!.version, true)); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };
  if (fetching) return (
    <div className="space-y-4" data-testid="step-bureau-fetching">
      <CreditFetch fetcher={async () => { const d = await credupeApi.ul.bureau(app.id, consent!.version); setResult(d); return d.bureau?.score ?? null; }} onSkip={skip} />
      <ErrorBox messages={errors} />
      {result && <div className="text-center"><PrimaryButton testId="bureau-view-offers-btn" onClick={() => onDone(result)}>View matched lenders</PrimaryButton></div>}
    </div>
  );

  return (
    <div className="space-y-5" data-testid="step-bureau">
      <div>
        <h2 className="text-xl font-bold text-foreground">Credit bureau consent</h2>
        <p className="text-sm text-muted-foreground mt-1">We check your credit profile once and use it to match you with suitable lenders.</p>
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
        <PrimaryButton testId="bureau-check-btn" onClick={() => setFetching(true)} loading={loading} disabled={!agreed || !consent}>Check eligibility</PrimaryButton>
      </div>
    </div>
  );
};

export default StepBureau;
