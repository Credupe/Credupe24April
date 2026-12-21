import { useState } from "react";
import { CheckCircle2, FileSignature, ScrollText, RefreshCw, Smartphone, Landmark, CreditCard } from "lucide-react";
import { field, fmt } from "./lj-utils";

const METHODS = [
  { k: "UPI", l: "UPI AutoPay (Google Pay, PhonePe, Paytm)", i: Smartphone, rec: true },
  { k: "ENACH", l: "Net Banking eNACH", i: Landmark },
  { k: "DEBIT_CARD", l: "Debit Card Mandate", i: CreditCard },
];
const BANKS = ["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra Bank", "Bank of Baroda"];

const agreementText = (name: string, lender: string, p: any) =>
  `This loan agreement is between ${name} ("Borrower") and ${lender} ("Lender"). The Lender agrees to lend ${fmt(p.amount)} at ${p.rate}% p.a. (reducing balance) for ${p.tenure} months, repayable in ${p.tenure} equated monthly instalments of ${fmt(p.emi)}. A processing fee of ${fmt(p.feeTotal)} (incl. GST) is deducted from the disbursal. Late payment, prepayment and foreclosure charges apply as per the Lender's schedule of charges. The Borrower confirms that all information provided is true and authorises the Lender to report repayment behaviour to credit bureaus.`;

const SignStep = ({ data, set, p, name, lender }: any) => {
  const [showDoc, setShowDoc] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [err, setErr] = useState("");
  const ap = data.autopay ?? {};
  const [method, setMethod] = useState(ap.method ?? "UPI");
  const [bank, setBank] = useState(ap.bank ?? "");
  const [upi, setUpi] = useState(ap.upiId ?? "");
  const canSetup = method === "UPI" ? /^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upi) : !!bank;
  const sign = () => (otp === "123456" ? set({ agreementSigned: true }) : setErr("Incorrect OTP. Please try again."));
  return (
    <div className="space-y-5" data-testid="lj-sign-step">
      <div className={`rounded-2xl border p-5 ${data.agreementSigned ? "border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20" : "border-border"}`}>
        <div className="flex gap-3">
          <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${data.agreementSigned ? "bg-emerald-500 text-white" : "bg-primary text-primary-foreground"}`}>{data.agreementSigned ? <CheckCircle2 className="w-4 h-4" /> : 1}</span>
          <div className="flex-1">
            <p className="font-semibold flex items-center gap-2"><FileSignature className="w-5 h-5 text-primary" />Review & Sign Agreement</p>
            <p className="text-sm text-muted-foreground">Read the loan agreement, then e-sign using an OTP.</p>
            <button onClick={() => setShowDoc(!showDoc)} className="mt-3 h-9 px-4 rounded-full border border-primary text-primary text-sm font-semibold flex items-center gap-1.5" data-testid="lj-read-agreement"><ScrollText className="w-4 h-4" />{showDoc ? "Hide Agreement" : "Read Agreement"}</button>
            {showDoc && <p className="mt-3 text-xs leading-relaxed text-muted-foreground bg-muted/50 rounded-xl p-4 max-h-40 overflow-y-auto" data-testid="lj-agreement-text">{agreementText(name, lender.name, p)}</p>}
            <label className="flex gap-2 mt-3 text-sm text-muted-foreground"><input type="checkbox" disabled={data.agreementSigned} checked={!!(data.termsAccepted || data.agreementSigned)} onChange={(e) => set({ termsAccepted: e.target.checked })} data-testid="lj-terms-checkbox" />I accept the <b className="text-foreground">Terms & Conditions</b> and confirm all information provided is correct.</label>
            {data.agreementSigned ? <p className="mt-2 text-sm text-emerald-600 font-semibold flex items-center gap-1.5" data-testid="lj-agreement-signed"><CheckCircle2 className="w-4 h-4" />Agreement signed</p>
              : !otpSent ? <button disabled={!data.termsAccepted} onClick={() => setOtpSent(true)} className="mt-3 h-10 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50" data-testid="lj-esign-send-otp">E-sign with OTP</button>
              : <div className="mt-3 flex flex-wrap gap-2 items-center"><input className={`${field} w-40`} maxLength={6} placeholder="Enter OTP" value={otp} onChange={(e) => { setOtp(e.target.value.replace(/\D/g, "")); setErr(""); }} data-testid="lj-esign-otp" />
                  <button onClick={sign} className="h-11 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold" data-testid="lj-esign-verify">Sign</button><span className="text-xs text-amber-600">Test mode OTP: 123456</span>
                  {err && <p className="w-full text-xs text-destructive" data-testid="lj-esign-error">{err}</p>}</div>}
          </div>
        </div>
      </div>
      <div className={`rounded-2xl border p-5 ${ap.method ? "border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20" : "border-primary/30"} ${data.agreementSigned ? "" : "opacity-50 pointer-events-none"}`} data-testid="lj-autopay">
        <div className="flex gap-3">
          <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${ap.method ? "bg-emerald-500 text-white" : "bg-primary text-primary-foreground"}`}>{ap.method ? <CheckCircle2 className="w-4 h-4" /> : 2}</span>
          <div className="flex-1 space-y-3">
            <div><p className="font-semibold flex items-center gap-2"><RefreshCw className="w-5 h-5 text-primary" />Set Up EMI AutoPay</p><p className="text-sm text-muted-foreground">Auto-debit for your monthly EMIs. Reminders sent 5 days prior.</p></div>
            {METHODS.map((m) => (
              <button key={m.k} onClick={() => setMethod(m.k)} disabled={!!ap.method} data-testid={`lj-autopay-${m.k.toLowerCase()}`}
                className={`w-full flex items-center gap-3 p-4 rounded-2xl border text-left transition-colors ${method === m.k ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}>
                <span className={`w-4 h-4 rounded-full border-2 ${method === m.k ? "border-primary bg-primary shadow-[inset_0_0_0_3px_white]" : "border-muted-foreground/40"}`} />
                <span className={`w-9 h-9 rounded-full flex items-center justify-center ${method === m.k ? "bg-primary text-primary-foreground" : "bg-muted"}`}><m.i className="w-4 h-4" /></span>
                <span className="text-sm font-semibold flex-1">{m.l}</span>{m.rec && <span className="text-[11px] px-2 py-0.5 rounded-md bg-primary text-primary-foreground">Recommended</span>}
              </button>
            ))}
            {method === "UPI" ? (
              <div><p className="text-sm text-muted-foreground mb-1.5">Enter your UPI ID for the AutoPay mandate.</p><input className={field} placeholder="name@bank" value={upi} disabled={!!ap.method} onChange={(e) => setUpi(e.target.value.trim())} data-testid="lj-autopay-upi-id" /></div>
            ) : (
              <div className="rounded-2xl border border-border p-4"><p className="text-sm text-muted-foreground mb-3">Select your bank for the {method === "ENACH" ? "eNACH" : "debit card"} mandate.</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{BANKS.map((b) => <button key={b} disabled={!!ap.method} onClick={() => setBank(b)} data-testid={`lj-bank-${b.toLowerCase().replace(/\s+/g, "-")}`} className={`p-3 rounded-xl border text-sm font-medium flex flex-col items-center gap-1.5 ${bank === b ? "border-primary bg-primary/5" : "border-border"}`}><Landmark className={`w-4 h-4 ${bank === b ? "text-primary" : "text-muted-foreground"}`} />{b}</button>)}</div></div>
            )}
            {ap.method ? <p className="text-sm text-emerald-600 font-semibold flex items-center gap-1.5" data-testid="lj-autopay-done"><CheckCircle2 className="w-4 h-4" />AutoPay set up</p>
              : <button disabled={!canSetup} onClick={() => set({ autopay: { method, bank: method === "UPI" ? null : bank, upiId: method === "UPI" ? upi : null } })} className="h-10 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50" data-testid="lj-autopay-setup">Set Up AutoPay</button>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignStep;
