import { useEffect, useMemo, useState } from "react";
import { ShieldCheck, ArrowLeft, ArrowRight, Loader2, X, ScrollText } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import LJStepper from "./LJStepper";
import PlanStep from "./PlanStep";
import EligibilityStep from "./EligibilityStep";
import KycDetailsStep from "./KycDetailsStep";
import EkycStep from "./EkycStep";
import ReviewStep, { KfsView } from "./ReviewStep";
import SignStep from "./SignStep";
import ClosureStep from "./ClosureStep";
import { computePlan } from "./lj-utils";

const TITLES = ["", "Step 1: Choose Your Loan Plan", "Step 2: Instant Eligibility Pre-Check", "Step 3: Digital Identity Verification (KYC)", "Step 3: Digital Identity Verification (KYC)", "Step 4: Application Review & Final Decision", "Step 5: Review, Sign & Set Up AutoPay"];
const KYC_REQ = ["firstName", "lastName", "fatherName", "dob", "gender", "marital", "email", "pan", "employment"];

const LenderJourneyModal = ({ applicationId, onClose, onComplete }: { applicationId: string; onClose: () => void; onComplete?: () => void }) => {
  const [ctx, setCtx] = useState<any>(null);
  const [err, setErr] = useState("");
  const [step, setStep] = useState(1);
  const [data, setData] = useState<any>({});
  const [kfs, setKfs] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);

  useEffect(() => {
    credupeApi.ul.lenderJourney(applicationId).then((r) => {
      setCtx(r);
      const pf = r.prefill;
      const saved = r.journey.data || {};
      setData({ tenureMonths: r.plan.tenureMonths, ...saved, kyc: { ...pf, ...(saved.kyc || {}) } });
      setStep(r.journey.step || 1);
      if (r.journey.completedAt) setDone(r.journey);
    }).catch((e) => setErr(e.message));
  }, [applicationId]);

  const p = useMemo(() => (ctx ? computePlan(ctx.plan, data.tenureMonths ?? ctx.plan.tenureMonths, ctx.lender.processingFee) : null), [ctx, data.tenureMonths]);
  const set = (patch: any) => setData((d: any) => ({ ...d, ...patch }));
  const setKyc = (patch: any) => setData((d: any) => ({ ...d, kyc: { ...d.kyc, ...patch } }));

  const canNext = () => {
    if (step === 2) return !!data.eligibilityChecked;
    if (step === 3) return KYC_REQ.every((k) => String(data.kyc?.[k] ?? "").trim()) && /^\S+@\S+\.\S+$/.test(data.kyc.email);
    if (step === 4) return !!data.aadhaarVerified && data.location?.lat != null && (data.selfieCaptured || data.videoKyc) && /^\d{6}$/.test(data.location?.pincode ?? "");
    if (step === 6) return !!data.agreementSigned && !!data.autopay?.method;
    return true;
  };
  const persist = async (nextStep: number) => {
    const { selfiePreview, ...rest } = data;
    void selfiePreview;
    return credupeApi.ul.saveLenderJourney(applicationId, nextStep, rest);
  };
  const next = async () => {
    setBusy(true); setErr("");
    try {
      if (step === 6) { await persist(6); setDone(await credupeApi.ul.completeLenderJourney(applicationId)); }
      else { await persist(step + 1); setStep(step + 1); }
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const back = () => { if (kfs) return setKfs(false); if (step > 1) { setStep(step - 1); persist(step - 1).catch(() => {}); } };
  const check = async () => { set({ eligibilityChecked: true }); };

  const name = data.kyc ? `${data.kyc.firstName} ${data.kyc.lastName}`.trim() : "";
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 text-left" data-testid="lender-journey-modal">
      <div className="bg-card w-full max-w-2xl max-h-[80vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-border space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2.5" data-testid="lj-title">
              {ctx?.lender.logoUrl ? <img src={ctx.lender.logoUrl} alt="" className="w-7 h-7 rounded-lg object-contain" /> : <ShieldCheck className="w-6 h-6 text-primary" />}
              {ctx ? `${ctx.lender.name} Personal Loan Application` : "Lender Journey"}
            </p>
            <button onClick={done && onComplete ? onComplete : onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground" data-testid="lj-close"><X className="w-5 h-5" /></button>
          </div>
          {ctx && <LJStepper step={step} done={!!done} />}
          <p className="text-sm font-semibold text-foreground" data-testid="lj-step-title">{done ? "All Done" : kfs ? "Step 4: Key Facts Statement" : TITLES[step]}</p>
        </div>
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
          {!ctx && !err && <div className="py-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>}
          {err && <p className="text-sm text-destructive mb-4" data-testid="lj-error">{err}</p>}
          {ctx && p && (done ? <ClosureStep p={p} lender={ctx.lender} agreementId={done.agreementId} applicationNo={ctx.applicationNo} />
            : kfs ? <KfsView p={p} lender={ctx.lender} name={name} onBack={() => setKfs(false)} />
            : step === 1 ? <PlanStep plan={ctx.plan} feeText={ctx.lender.processingFee} tenure={data.tenureMonths} setTenure={(n) => set({ tenureMonths: n })} />
            : step === 2 ? <EligibilityStep lender={ctx.lender} kyc={data.kyc} setKyc={setKyc} bureau={ctx.bureau} checked={!!data.eligibilityChecked} onCheck={check} />
            : step === 3 ? <KycDetailsStep kyc={data.kyc} setKyc={setKyc} panVerified={!!ctx.bureau} />
            : step === 4 ? <EkycStep data={data} set={set} prefill={ctx.prefill} />
            : step === 5 ? <><ReviewStep p={p} lender={ctx.lender} /><button onClick={() => { setKfs(true); set({ kfsViewed: true }); }} className="mt-5 text-sm font-semibold text-primary flex items-center gap-2" data-testid="lj-view-kfs"><ScrollText className="w-4 h-4" />View Key Facts Statement (KFS)</button></>
            : <SignStep data={data} set={set} p={p} name={name} lender={ctx.lender} />)}
          {ctx && <p className="text-[11px] text-amber-600 mt-6" data-testid="lj-test-mode-note">Test mode: Aadhaar, e-sign and AutoPay steps are simulated — no real KYC, signature or mandate is created.</p>}
        </div>
        {ctx && (
          <div className="px-5 sm:px-6 py-3 border-t border-dashed border-border flex items-center justify-between">
            {done ? <span /> : <button onClick={back} disabled={step === 1 && !kfs} className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-40" data-testid="lj-back"><ArrowLeft className="w-4 h-4" />Back</button>}
            {done ? <button onClick={onComplete ?? onClose} className="h-10 px-8 rounded-full bg-primary text-primary-foreground text-sm font-semibold" data-testid="lj-done">Done</button>
              : kfs ? <button onClick={() => setKfs(false)} className="h-10 px-8 rounded-full bg-primary text-primary-foreground text-sm font-semibold" data-testid="lj-kfs-done">Done</button>
              : <button onClick={next} disabled={!canNext() || busy} className="h-10 px-7 rounded-full bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-2 disabled:opacity-40 hover:opacity-90 transition-opacity" data-testid="lj-continue">
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}{step === 6 ? "Confirm & Activate" : step === 3 ? "Continue to verification" : "Continue"}<ArrowRight className="w-4 h-4" /></button>}
          </div>
        )}
      </div>
    </div>
  );
};

export default LenderJourneyModal;
