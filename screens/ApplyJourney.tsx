import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAuth, refreshCredupeAuth } from "@/hooks/useAuth";
import { credupeApi } from "@/lib/credupe-api";
import ApplyStepper, { ErrorBox } from "@/components/apply/ApplyStepper";
import StepMobile from "@/components/apply/StepMobile";
import StepBasic from "@/components/apply/StepBasic";
import StepRequirement from "@/components/apply/StepRequirement";
import StepBureau from "@/components/apply/StepBureau";
import StepOffers from "@/components/apply/StepOffers";
import StepDone from "@/components/apply/StepDone";
import TrustStrip from "@/components/ul/TrustStrip";

const REF_KEY = "credupe_ref";

const ApplyJourney = () => {
  const [params] = useSearchParams();
  const { user, isReady } = useAuth();
  const [purposes, setPurposes] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [step, setStep] = useState(1);
  const [referrer, setReferrer] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const purposeSlug = params.get("purpose");

  useEffect(() => {
    credupeApi.ul.purposes().then(setPurposes).catch(() => setPurposes([]));
    const ref = params.get("ref");
    if (ref && !localStorage.getItem(REF_KEY)) localStorage.setItem(REF_KEY, ref.toUpperCase());
    const stored = localStorage.getItem(REF_KEY);
    if (stored) {
      let v = localStorage.getItem("credupe_vid");
      if (!v) { v = Math.random().toString(36).slice(2); localStorage.setItem("credupe_vid", v); }
      const call = ref ? credupeApi.ul.trackReferral(stored, v) : credupeApi.ul.referral(stored);
      call.then((r: any) => setReferrer(r.businessName)).catch(() => localStorage.removeItem(REF_KEY));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async () => {
    setErrors([]);
    try {
      const id = params.get("id");
      const d = id
        ? await credupeApi.ul.application(id)
        : await credupeApi.ul.application((await credupeApi.ul.createApplication({ purposeSlug, ref: localStorage.getItem(REF_KEY) })).application.id);
      setDetail(d);
      setStep(Math.max(2, d.application.currentStep));
    } catch (e: any) { setErrors(e.messages ?? [e.message]); }
  }, [params, purposeSlug]);

  const role = (user as any)?.user_metadata?.role;
  const started = useRef(false);
  const startOnce = useCallback(() => { if (started.current) return; started.current = true; load(); }, [load]);
  useEffect(() => {
    if (!isReady || detail) return;
    if (user && role === "CUSTOMER") startOnce();
  }, [isReady, user, role, detail, startOnce]);

  const onVerified = () => { refreshCredupeAuth(); startOnce(); };
  const patchApp = (a: any, next: number) => { setDetail({ ...detail, application: a }); setStep(next); };
  const closed = detail && ["REJECTED", "DISBURSED", "CUSTOMER_WITHDRAWN"].includes(detail.application.status);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-4xl mx-auto px-6 py-8 md:py-12 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Individual Unsecured Loan · ₹50,000 – ₹15,00,000</p>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mt-1">Apply once. Compare lenders.</h1>
          {referrer && <p className="text-sm text-muted-foreground mt-1" data-testid="apply-referrer">Referred by <b>{referrer}</b></p>}
          {detail?.application && <p className="text-xs text-muted-foreground mt-1" data-testid="apply-application-no">Application ID: {detail.application.applicationNo}{detail.application.isTopup ? " · Top-up" : ""}</p>}
        </div>
        <ApplyStepper current={closed ? 6 : step} />
        <div className="bg-card border border-border rounded-2xl p-6 md:p-8 shadow-sm">
          {user && role && role !== "CUSTOMER" && <ErrorBox messages={["You are signed in with a partner/admin account. Please log out to apply as a customer."]} />}
          <ErrorBox messages={errors} />
          {closed && <p className="text-sm" data-testid="apply-closed">This application is {detail.application.statusLabel}. Visit your dashboard for details.</p>}
          {!closed && step === 1 && !user && <StepMobile onVerified={onVerified} />}
          {!closed && step === 1 && user && role === "CUSTOMER" && <p className="text-sm text-muted-foreground">Loading your application…</p>}
          {!closed && step === 2 && detail && <StepBasic app={detail.application} onSaved={(a) => patchApp(a, 3)} />}
          {!closed && step === 3 && detail && <StepRequirement app={detail.application} purposes={purposes} initialPurpose={purposeSlug ?? undefined} onSaved={(a) => patchApp(a, 4)} onBack={() => setStep(2)} />}
          {!closed && step === 4 && detail && <StepBureau app={detail.application} onDone={(d) => { setDetail(d); setStep(5); }} onBack={() => setStep(3)} />}
          {!closed && step === 5 && detail && <StepOffers detail={detail} onSelected={(d) => { setDetail(d); setStep(6); }} />}
          {!closed && step === 6 && detail && <StepDone detail={detail} />}
        </div>
        <TrustStrip />
      </div>
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-20"><Footer /></div>
    </div>
  );
};

export default ApplyJourney;
