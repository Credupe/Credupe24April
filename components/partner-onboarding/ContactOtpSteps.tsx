import { useEffect, useState } from "react";
import { credupeApi } from "@/lib/credupe-api";
import { Field, inputCls, PrimaryButton, ErrorBox } from "@/components/apply/ApplyStepper";

const TYPES = [
  { key: "INDIVIDUAL", label: "Individual" }, { key: "SOLE_PROPRIETORSHIP", label: "Sole Proprietorship" },
  { key: "PARTNERSHIP", label: "Partnership Firm" }, { key: "PRIVATE_LIMITED", label: "Private Limited Company" },
];

const OtpBox = ({ channel, destination, token, onVerified, onChange }: { channel: "mobile" | "email"; destination: string; token: string; onVerified: (t: string) => void; onChange: () => void }) => {
  const [code, setCode] = useState("");
  const [dev, setDev] = useState<string>();
  const [count, setCount] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const send = async () => {
    try { const r = await credupeApi.partnerOnboarding.requestOtp({ channel, destination, onboardingToken: token }); setDev(r.devOtp); setCount(30); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); }
  };
  useEffect(() => { send(); /* eslint-disable-next-line */ }, []);
  useEffect(() => { if (count > 0) { const t = setTimeout(() => setCount(count - 1), 1000); return () => clearTimeout(t); } }, [count]);
  const verify = async () => {
    setLoading(true); setErrors([]);
    try { const r = await credupeApi.partnerOnboarding.verifyOtp({ channel, destination, code, onboardingToken: token }); onVerified(r.onboardingToken); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };
  return (
    <div className="space-y-4" data-testid={`po-${channel}-otp-step`}>
      <h2 className="text-xl font-bold">{channel === "mobile" ? "Verify mobile number" : "Verify work email"}</h2>
      <p className="text-sm text-muted-foreground">Enter the 6-digit code sent to <b>{destination}</b></p>
      <Field label="OTP" hint={dev ? `Test mode OTP: ${dev}` : undefined}><input className={`${inputCls} tracking-[0.5em]`} maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} data-testid={`po-${channel}-otp-input`} /></Field>
      <ErrorBox messages={errors} />
      <div className="flex flex-wrap gap-3 items-center">
        <PrimaryButton testId={`po-${channel}-verify-btn`} onClick={verify} loading={loading} disabled={code.length !== 6}>Verify</PrimaryButton>
        <button className="text-sm text-primary disabled:text-muted-foreground" disabled={count > 0} onClick={send}>{count > 0 ? `Resend in ${count}s` : "Resend OTP"}</button>
        <button type="button" className="h-11 px-5 rounded-lg border border-border text-sm" onClick={onChange} data-testid={`po-back-${channel}-btn`}>Back</button>
      </div>
    </div>
  );
};

export type DemoPartnerSeed = { contactPerson: string; mobile: string; email: string; partnerType: string };

/** Steps 1–3: contact details, mobile OTP, email OTP, then account creation with partner type. */
const ContactOtpSteps = ({ stage, setStage, onCreated }: { stage: number; setStage: (n: number) => void; onCreated: (demo?: DemoPartnerSeed) => void }) => {
  const [f, setF] = useState({ contactPerson: "", mobile: "", email: "", partnerType: "INDIVIDUAL", password: "" });
  const [token, setToken] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const start = async () => {
    setErrors([]); setLoading(true);
    try { const r = await credupeApi.partnerOnboarding.start({ contactPerson: f.contactPerson, mobile: f.mobile, email: f.email }); setToken(r.onboardingToken); setStage(2); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };
  const create = async () => {
    if (f.password.length < 8) { setErrors(["Password must be at least 8 characters"]); return; }
    setErrors([]); setLoading(true);
    try { await credupeApi.partnerProgram.create({ onboardingToken: token, partnerType: f.partnerType, password: f.password }); onCreated(); }
    catch (e: any) {
      if (e?.status === 404) {
        onCreated({ contactPerson: f.contactPerson, mobile: f.mobile, email: f.email, partnerType: f.partnerType });
        return;
      }
      setErrors(e.messages ?? [e.message]);
    } finally { setLoading(false); }
  };
  if (stage === 2) return <OtpBox key="mobile" channel="mobile" destination={f.mobile} token={token} onVerified={(t) => { setToken(t); setStage(3); }} onChange={() => setStage(1)} />;
  if (stage === 3 && !verified) return <OtpBox key="email" channel="email" destination={f.email} token={token} onVerified={(t) => { setToken(t); setVerified(true); }} onChange={() => setStage(2)} />;
  if (stage === 3 && verified) return (
    <div className="space-y-4" data-testid="po-create-account-step">
      <h2 className="text-xl font-bold">Both verified — set up your partner account</h2>
      <Field label="Partner type">
        <div className="grid sm:grid-cols-2 gap-2">{TYPES.map((t) => (
          <button key={t.key} type="button" onClick={() => setF({ ...f, partnerType: t.key })} data-testid={`po-type-${t.key}`}
            className={`h-11 rounded-lg border text-sm font-medium ${f.partnerType === t.key ? "border-primary bg-primary/10 text-primary" : "border-border"}`}>{t.label}</button>
        ))}</div>
      </Field>
      <Field label="Create password" hint="Minimum 8 characters — you'll use this with your email on Partner Login"><input type="password" className={inputCls} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} data-testid="po-password-input" /></Field>
      <ErrorBox messages={errors} />
      <div className="flex gap-3"><button type="button" onClick={() => { setVerified(false); setStage(1); }} className="h-11 px-5 rounded-lg border border-border text-sm" data-testid="po-back-create-btn">Back</button>
      <PrimaryButton testId="po-create-account-btn" onClick={create} loading={loading}>Save & Continue</PrimaryButton></div>
    </div>
  );
  return (
    <div className="space-y-4" data-testid="po-contact-step">
      <h2 className="text-xl font-bold">Contact details</h2>
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Contact person full name"><input className={inputCls} value={f.contactPerson} onChange={(e) => setF({ ...f, contactPerson: e.target.value })} data-testid="po-contact-name-input" /></Field>
        <Field label="Mobile number (+91)"><input className={inputCls} maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, "") })} data-testid="po-mobile-input" /></Field>
        <Field label="Work email ID"><input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} data-testid="po-email-input" /></Field>
      </div>
      <ErrorBox messages={errors} />
      <PrimaryButton testId="po-send-otps-btn" onClick={start} loading={loading} disabled={!f.contactPerson || f.mobile.length !== 10 || !f.email}>Send OTPs</PrimaryButton>
    </div>
  );
};

export default ContactOtpSteps;
