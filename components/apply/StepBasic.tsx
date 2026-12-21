import { useState } from "react";
import { credupeApi } from "@/lib/credupe-api";
import { Field, inputCls, PrimaryButton, ErrorBox } from "./ApplyStepper";

const StepBasic = ({ app, onSaved }: { app: any; onSaved: (a: any) => void }) => {
  const [f, setF] = useState({ fullName: app.fullName ?? "", dob: app.dob ?? "", gender: app.gender ?? "", email: app.email ?? "", pan: "" });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    setErrors([]); setLoading(true);
    try { const r = await credupeApi.ul.saveBasic(app.id, f); onSaved(r.application); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-5" data-testid="step-basic">
      <div>
        <h2 className="text-xl font-bold text-foreground">Basic details</h2>
        <p className="text-sm text-muted-foreground mt-1">Enter your name exactly as it appears on your PAN.</p>
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Full name (as per PAN)"><input className={inputCls} value={f.fullName} onChange={set("fullName")} data-testid="basic-fullname-input" /></Field>
        <Field label="Date of birth"><input type="date" className={inputCls} value={f.dob} onChange={set("dob")} data-testid="basic-dob-input" /></Field>
        <Field label="Gender">
          <select className={inputCls} value={f.gender} onChange={set("gender")} data-testid="basic-gender-select">
            <option value="">Prefer not to say</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option>
          </select>
        </Field>
        <Field label="Email"><input type="email" className={inputCls} value={f.email} onChange={set("email")} data-testid="basic-email-input" /></Field>
        <Field label="PAN" hint={app.panMasked ? `Saved: ${app.panMasked} — re-enter to confirm` : "Stored encrypted. Format checked now; lender verifies with the issuing authority."}>
          <input className={`${inputCls} uppercase`} maxLength={10} value={f.pan} onChange={(e) => setF({ ...f, pan: e.target.value.toUpperCase() })} placeholder="ABCDE1234F" data-testid="basic-pan-input" />
        </Field>
      </div>
      <ErrorBox messages={errors} />
      <PrimaryButton testId="basic-continue-btn" onClick={save} loading={loading}>Save & Continue</PrimaryButton>
    </div>
  );
};

export default StepBasic;
