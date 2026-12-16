import { useEffect, useState } from "react";
import DemoCredentials from "@/components/DemoCredentials";
import { credupeApi } from "@/lib/credupe-api";
import { Field, inputCls, PrimaryButton, ErrorBox } from "./ApplyStepper";

const StepMobile = ({ onVerified }: { onVerified: () => void }) => {
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string>();
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const send = async () => {
    setErrors([]); setLoading(true);
    try {
      const r = await credupeApi.ul.sendOtp(mobile);
      setSent(true); setDevOtp(r.devOtp); setCountdown(r.resendAfterSec);
    } catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };
  const verify = async () => {
    setErrors([]); setLoading(true);
    try { await credupeApi.ul.verifyOtp(mobile, code, localStorage.getItem("credupe_ref")); onVerified(); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-5" data-testid="step-mobile">
      <div>
        <h2 className="text-xl font-bold text-foreground">Let's start with your mobile number</h2>
        <p className="text-sm text-muted-foreground mt-1">We'll create your profile and save your progress so you can resume anytime.</p>
      </div>
      <Field label="Mobile number">
        <div className="flex gap-2">
          <span className="h-11 px-3 inline-flex items-center rounded-lg border border-border bg-muted text-sm">+91</span>
          <input className={inputCls} inputMode="numeric" maxLength={10} value={mobile} disabled={sent} data-testid="apply-mobile-input"
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))} placeholder="10-digit mobile number" />
        </div>
      </Field>
      {sent && (
        <Field label="Enter 6-digit OTP" hint={devOtp ? `Test mode OTP: ${devOtp}` : undefined}>
          <input className={`${inputCls} tracking-[0.5em] font-semibold`} inputMode="numeric" maxLength={6} value={code} data-testid="apply-otp-input"
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
        </Field>
      )}
      <ErrorBox messages={errors} />
      <div className="flex flex-wrap items-center gap-3">
        {!sent ? (
          <PrimaryButton testId="apply-send-otp-btn" onClick={send} loading={loading} disabled={mobile.length !== 10}>Send OTP</PrimaryButton>
        ) : (
          <>
            <PrimaryButton testId="apply-verify-otp-btn" onClick={verify} loading={loading} disabled={code.length !== 6}>Verify & Continue</PrimaryButton>
            <button className="text-sm text-primary disabled:text-muted-foreground" disabled={countdown > 0} onClick={send} data-testid="apply-resend-otp-btn">
              {countdown > 0 ? `Resend in ${countdown}s` : "Resend OTP"}
            </button>
            <button className="text-sm text-muted-foreground underline" onClick={() => { setSent(false); setCode(""); }} data-testid="apply-change-mobile-btn">Change number</button>
          </>
        )}
      </div>
      <DemoCredentials accounts={[{ owner: "Customer", login: "Any valid 10-digit mobile (starts 6-9)", note: "OTP 123456 (test mode)" }]} />
      <p className="text-xs text-muted-foreground">By continuing you agree to Credupe's Terms and Privacy Policy and to be contacted about your application.</p>
    </div>
  );
};

export default StepMobile;
