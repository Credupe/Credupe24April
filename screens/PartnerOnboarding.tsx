import { useEffect, useState } from "react";
import DemoCredentials, { ADMIN_PARTNER_ACCOUNTS } from "@/components/DemoCredentials";
import { CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAuth, refreshCredupeAuth } from "@/hooks/useAuth";
import { credupeApi } from "@/lib/credupe-api";
import ContactOtpSteps, { type DemoPartnerSeed } from "@/components/partner-onboarding/ContactOtpSteps";
import ProfileStep from "@/components/partner-onboarding/ProfileStep";
import { KycStep, AgreementStep, BankStep } from "@/components/partner-onboarding/LaterSteps";
import { humanize } from "@/components/ul/ul-utils";

const STEPS = ["Contact Details", "Mobile OTP", "Email OTP", "Business Profile", "KYC Documents", "Agreements & E-Sign", "Bank & Review"];
const EDITABLE = ["DRAFT", "RESUBMISSION_REQUIRED", "DOCUMENTS_PENDING", "AGREEMENT_PENDING", "BANK_VERIFICATION_PENDING"];

const DEMO_DOCS: Record<string, Array<{ docKey: string; label: string; mandatory: boolean }>> = {
  INDIVIDUAL: [
    { docKey: "PAN", label: "PAN Card", mandatory: true },
    { docKey: "AADHAAR", label: "Aadhaar Card", mandatory: true },
    { docKey: "CHEQUE", label: "Cancelled Cheque", mandatory: true },
    { docKey: "PHOTO", label: "Passport Size Photo", mandatory: true },
  ],
  SOLE_PROPRIETORSHIP: [
    { docKey: "PAN", label: "Proprietor PAN Card", mandatory: true },
    { docKey: "AADHAAR", label: "Aadhaar Card", mandatory: true },
    { docKey: "GST", label: "GST / Shop Act Certificate", mandatory: false },
    { docKey: "CHEQUE", label: "Cancelled Cheque", mandatory: true },
  ],
  PARTNERSHIP: [
    { docKey: "PAN", label: "Firm PAN Card", mandatory: true },
    { docKey: "PARTNERSHIP_DEED", label: "Partnership Deed", mandatory: true },
    { docKey: "LOA", label: "Letter of Authorization", mandatory: true },
    { docKey: "CHEQUE", label: "Cancelled Cheque", mandatory: true },
  ],
  PRIVATE_LIMITED: [
    { docKey: "PAN", label: "Company PAN Card", mandatory: true },
    { docKey: "COI", label: "Certificate of Incorporation", mandatory: true },
    { docKey: "LOA", label: "Board Resolution / LOA", mandatory: true },
    { docKey: "CHEQUE", label: "Cancelled Cheque", mandatory: true },
  ],
};

function createDemoPartnerState(seed: DemoPartnerSeed) {
  const docs = (DEMO_DOCS[seed.partnerType] ?? DEMO_DOCS.INDIVIDUAL).map((d) => ({ ...d, document: null }));
  return {
    isDemo: true,
    partner: {
      partnerCode: "CRP-DEMO-001",
      partnerStatus: "DRAFT",
      onboardingStage: 4,
      partnerType: seed.partnerType,
      contactPerson: seed.contactPerson,
      mobile: seed.mobile,
      email: seed.email,
    },
    profile: { business: {} },
    documents: docs,
    templates: [
      {
        id: "tpl-nda",
        agreementType: "NDA",
        version: 1,
        title: "Credupe Partner Non-Disclosure Agreement",
        body: "This Non-Disclosure Agreement governs confidential customer, lender, and platform information shared with the Referral Partner during onboarding and referral operations under RBI digital lending guidelines.",
      },
      {
        id: "tpl-ref",
        agreementType: "REFERRAL_AGREEMENT",
        version: 1,
        title: "Credupe Referral Partner Agreement",
        body: "The Referral Partner agrees to refer prospective borrowers transparently without collecting any fee from borrowers. Commissions accrue only upon verified loan disbursement by partner banks/NBFCs.",
      },
    ],
    agreements: [],
    bank: null,
  };
}

const PartnerOnboarding = () => {
  const { user, isReady } = useAuth();
  const [stage, setStage] = useState(1);
  const [state, setState] = useState<any>(null);
  const role = (user as any)?.user_metadata?.role;

  const loadState = async () => { const s = await credupeApi.partnerProgram.state(); setState(s); setStage(EDITABLE.includes(s.partner.partnerStatus) ? Math.max(4, s.partner.onboardingStage) : 8); };
  useEffect(() => { if (isReady && role === "PARTNER") loadState().catch(() => {}); }, [isReady, role]);
  const handleCreated = (demo?: DemoPartnerSeed) => {
    if (demo) { setState(createDemoPartnerState(demo)); setStage(4); return; }
    refreshCredupeAuth();
    loadState();
  };
  const handleSubmitted = () => {
    if (state?.isDemo) {
      setState((prev: any) => prev ? { ...prev, partner: { ...prev.partner, partnerStatus: "SUBMITTED", onboardingStage: 8 } } : prev);
      setStage(8);
      return;
    }
    loadState();
  };
  const onSaved = (s: any) => { setState(s); setStage(stage + 1); };
  const pct = Math.round((Math.min(stage, 8) - 1) / 7 * 100);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-4xl mx-auto px-6 py-8 md:py-12 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Credupe Partner Programme</p>
          <h1 className="text-2xl md:text-3xl font-bold mt-1">Become a referral partner</h1>
          {!user && <div className="mt-3 max-w-xl"><DemoCredentials accounts={[ADMIN_PARTNER_ACCOUNTS[3], { owner: "New partner OTPs", login: "Mobile OTP 123456", note: "email OTP shown on screen in test mode" }]} /></div>}
          {!user && <p className="text-sm text-muted-foreground mt-1">Already registered? <Link to="/login" className="text-primary font-semibold" data-testid="po-login-link">Partner login</Link> to resume.</p>}
          {state && <p className="text-sm text-muted-foreground mt-1" data-testid="po-partner-id">Partner ID <b>{state.partner.partnerCode}</b> · {humanize(state.partner.partnerStatus)}</p>}
        </div>
        <div data-testid="po-progress">
          <div className="flex justify-between text-xs text-muted-foreground mb-2"><span>{stage <= 7 ? `Step ${stage} of 7 · ${STEPS[stage - 1]}` : "Submitted"}</span><span data-testid="po-progress-pct">{pct}%</span></div>
          <div className="flex gap-1.5">{STEPS.map((s, i) => <div key={s} className={`h-1.5 flex-1 rounded-full ${i + 1 < stage || stage > 7 ? "bg-primary" : i + 1 === stage ? "bg-primary/60" : "bg-muted"}`} title={s} />)}</div>
        </div>
        {state?.partner.adminRemarks && EDITABLE.includes(state.partner.partnerStatus) && <p className="text-sm rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-900/20 px-4 py-2" data-testid="po-admin-remarks">Note from Credupe: {state.partner.adminRemarks}</p>}
        <div className="bg-card border border-border rounded-2xl p-6 md:p-8 shadow-sm">
          {isReady && user && role !== "PARTNER" && <p className="text-sm text-destructive">You are signed in as a {String(role).toLowerCase()}. Log out to register as a partner.</p>}
          {!(user && role === "PARTNER") && !state && <div className={stage <= 3 ? "" : "hidden"}><ContactOtpSteps stage={stage} setStage={setStage} onCreated={handleCreated} /></div>}
          {state && stage <= 3 && (
            <div className="space-y-4" data-testid="po-contact-summary">
              <h2 className="text-xl font-bold">Contact details (verified)</h2>
              <p className="text-sm text-muted-foreground">{state.partner.contactPerson} · {state.partner.mobile} · {state.partner.email} · {humanize(state.partner.partnerType)}</p>
              <button onClick={() => setStage(4)} className="h-11 px-6 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="po-contact-continue-btn">Continue</button>
            </div>
          )}
          {state && stage === 4 && <ProfileStep state={state} onSaved={onSaved} onBack={() => setStage(3)} />}
          {state && stage === 5 && <KycStep state={state} onSaved={setState} onNext={onSaved} onBack={() => setStage(4)} />}
          {state && stage === 6 && <AgreementStep state={state} onSaved={onSaved} onBack={() => setStage(5)} />}
          {state && stage === 7 && <BankStep state={state} onSaved={setState} onSubmitted={handleSubmitted} onBack={() => setStage(6)} />}
          {state && stage === 8 && (
            <div className="text-center space-y-3 py-6" data-testid="po-submitted">
              <CheckCircle2 className="w-12 h-12 text-primary mx-auto" />
              <h2 className="text-xl font-bold">Application {humanize(state.partner.partnerStatus)}</h2>
              <p className="text-sm text-muted-foreground">Our team verifies your KYC, agreements and bank details. You'll be notified once approved.</p>
              <Link to="/partner-dashboard" className="text-primary font-semibold text-sm">Go to partner dashboard →</Link>
            </div>
          )}
        </div>
      </div>
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-20"><Footer /></div>
    </div>
  );
};

export default PartnerOnboarding;
