import { User, ShieldCheck, MapPin, CheckCircle2 } from "lucide-react";
import { field, cardBox } from "./lj-utils";
import { DobSelect, Label } from "./LJFields";

const Sel = ({ value, onChange, opts, testid }: any) => (
  <select className={field} value={value ?? ""} onChange={(e) => onChange(e.target.value)} data-testid={testid}>
    <option value="">Select</option>{opts.map(([v, l]: string[]) => <option key={v} value={v}>{l}</option>)}
  </select>
);

const KycDetailsStep = ({ kyc, setKyc, panVerified }: any) => (
  <div className="space-y-5" data-testid="lj-kyc-details-step">
    <div className={cardBox}>
      <p className="font-semibold text-foreground flex items-center gap-2"><User className="w-5 h-5 text-primary" />Applicant Basic Details</p>
      <p className="text-sm text-muted-foreground mb-4">As per PAN card records.</p>
      <div className="grid sm:grid-cols-2 gap-4">
        <div><Label>First Name</Label><input className={field} value={kyc.firstName} onChange={(e) => setKyc({ firstName: e.target.value })} data-testid="lj-kyc-first-name" /></div>
        <div><Label>Last Name</Label><input className={field} value={kyc.lastName} onChange={(e) => setKyc({ lastName: e.target.value })} data-testid="lj-kyc-last-name" /></div>
        <div><Label>Father's Full Name</Label><input className={field} value={kyc.fatherName ?? ""} onChange={(e) => setKyc({ fatherName: e.target.value })} data-testid="lj-kyc-father-name" /></div>
        <div><Label>Date of Birth</Label><DobSelect value={kyc.dob} onChange={(v) => setKyc({ dob: v })} testid="lj-kyc-dob" /></div>
        <div><Label>Gender</Label><Sel value={kyc.gender} onChange={(v: string) => setKyc({ gender: v })} opts={[["MALE", "Male"], ["FEMALE", "Female"], ["OTHER", "Other"]]} testid="lj-kyc-gender" /></div>
        <div><Label>Marital Status</Label><Sel value={kyc.marital} onChange={(v: string) => setKyc({ marital: v })} opts={[["SINGLE", "Single"], ["MARRIED", "Married"], ["DIVORCED", "Divorced"], ["WIDOWED", "Widowed"]]} testid="lj-kyc-marital" /></div>
        <div className="sm:col-span-2"><Label>Email Address</Label><input type="email" className={field} value={kyc.email ?? ""} onChange={(e) => setKyc({ email: e.target.value })} data-testid="lj-kyc-email" /></div>
        <div className="sm:col-span-2">
          <Label>PAN Card Number {panVerified && <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />VERIFIED VIA BUREAU</span>}</Label>
          <input className={`${field} ${panVerified ? "bg-emerald-50/60 dark:bg-emerald-950/20" : ""}`} value={kyc.pan} readOnly data-testid="lj-kyc-pan" />
        </div>
        <div className="sm:col-span-2"><Label>Employment Type</Label><Sel value={kyc.employment} onChange={(v: string) => setKyc({ employment: v })} opts={[["SALARIED", "Salaried"], ["SELF_EMPLOYED", "Self-employed"], ["PROFESSIONAL", "Self-employed professional"]]} testid="lj-kyc-employment" /></div>
      </div>
    </div>
    <div className="rounded-2xl bg-primary/5 border border-primary/15 p-5 flex gap-3">
      <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
      <div><p className="font-semibold text-foreground">Before we verify</p><p className="text-sm text-muted-foreground">Please ensure your Name and Date of Birth match your PAN and Aadhaar document details to avoid application rejection.</p></div>
    </div>
    <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-5 flex gap-3">
      <MapPin className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
      <p className="text-sm text-amber-800 dark:text-amber-300">Location sharing is required for this lender. Please complete verification from your home so your current location matches your <b>Aadhaar-registered pincode</b>.</p>
    </div>
  </div>
);

export default KycDetailsStep;
