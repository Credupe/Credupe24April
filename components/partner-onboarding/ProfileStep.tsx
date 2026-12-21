import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { Field, inputCls, PrimaryButton, ErrorBox } from "@/components/apply/ApplyStepper";

type FieldDef = { k: string; label: string; type?: string; optional?: boolean };
const ADDR: FieldDef[] = [
  { k: "address", label: "Address" }, { k: "city", label: "City" }, { k: "state", label: "State" }, { k: "pincode", label: "PIN code" },
];
const FIELDS: Record<string, FieldDef[]> = {
  INDIVIDUAL: [{ k: "fullName", label: "Full name" }, { k: "pan", label: "PAN" }, { k: "dob", label: "Date of birth", type: "date" }, ...ADDR, { k: "occupation", label: "Occupation / business activity" }, { k: "experienceYears", label: "Years of experience", optional: true }],
  SOLE_PROPRIETORSHIP: [{ k: "businessName", label: "Business / trade name" }, { k: "proprietorName", label: "Proprietor full name" }, { k: "pan", label: "Proprietor PAN" }, { k: "gstin", label: "GSTIN", optional: true }, ...ADDR, { k: "businessCategory", label: "Business category" }, { k: "website", label: "Website", optional: true }],
  PARTNERSHIP: [{ k: "firmName", label: "Registered firm name" }, { k: "establishedOn", label: "Date of establishment", type: "date" }, { k: "pan", label: "Firm PAN" }, { k: "gstin", label: "GSTIN", optional: true }, ...ADDR, { k: "natureOfBusiness", label: "Nature of business" }, { k: "registrationDetails", label: "Partnership registration details", optional: true }],
  PRIVATE_LIMITED: [{ k: "companyName", label: "Registered company name" }, { k: "cin", label: "CIN" }, { k: "incorporatedOn", label: "Date of incorporation", type: "date" }, { k: "pan", label: "Company PAN" }, { k: "gstin", label: "GSTIN", optional: true }, ...ADDR, { k: "natureOfBusiness", label: "Nature of business" }, { k: "website", label: "Website", optional: true }],
};

const ListEditor = ({ title, items, cols, onChange }: { title: string; items: any[]; cols: string[]; onChange: (v: any[]) => void }) => (
  <div className="space-y-2" data-testid={`po-list-${title.toLowerCase()}`}>
    <p className="text-sm font-medium">{title}</p>
    {items.map((it, i) => (
      <div key={i} className="flex gap-2">
        {cols.map((c) => <input key={c} className={inputCls} placeholder={c} value={it[c] ?? ""} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [c]: e.target.value } : x)))} />)}
        <button onClick={() => onChange(items.filter((_, j) => j !== i))} className="px-2 text-destructive"><Trash2 className="w-4 h-4" /></button>
      </div>
    ))}
    <button onClick={() => onChange([...items, {}])} className="inline-flex items-center gap-1 text-sm text-primary" data-testid={`po-add-${title.toLowerCase()}`}><Plus className="w-4 h-4" /> Add</button>
  </div>
);

const ProfileStep = ({ state, onSaved, onBack }: { state: any; onSaved: (s: any) => void; onBack: () => void }) => {
  const type = state.partner.partnerType;
  const [d, setD] = useState<any>({ partners: [{}, {}], directors: [{}], signatory: {}, ...(state.profile.business ?? {}) });
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [savedAt, setSavedAt] = useState<string>();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (state?.isDemo) return;
    const t = setTimeout(() => credupeApi.partnerProgram.saveStep(4, { draft: true, data: d }).then(() => setSavedAt(new Date().toLocaleTimeString())).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [d, state?.isDemo]);
  const save = async () => {
    setErrors([]); setLoading(true);
    const payload = { ...d };
    if (type !== "PARTNERSHIP") delete payload.partners;
    if (type !== "PRIVATE_LIMITED") delete payload.directors;
    if (!["PARTNERSHIP", "PRIVATE_LIMITED"].includes(type)) delete payload.signatory;
    if (state?.isDemo) {
      const missing = FIELDS[type].filter((f) => !f.optional && !String(payload[f.k] ?? "").trim());
      if (missing.length) { setErrors([`Please fill: ${missing.map((m) => m.label).join(", ")}`]); setLoading(false); return; }
      onSaved({ ...state, profile: { ...state.profile, business: payload }, partner: { ...state.partner, onboardingStage: 5 } });
      setLoading(false);
      return;
    }
    try { onSaved(await credupeApi.partnerProgram.saveStep(4, { data: payload })); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };
  return (
    <div className="space-y-4" data-testid="po-profile-step">
      <div className="flex justify-between"><h2 className="text-xl font-bold">Business / partner profile</h2>{savedAt && <span className="text-xs text-muted-foreground" data-testid="po-autosaved">Auto-saved {savedAt}</span>}</div>
      <div className="grid md:grid-cols-2 gap-4">
        {FIELDS[type].map((f) => (
          <Field key={f.k} label={`${f.label}${f.optional ? " (optional)" : ""}`}>
            <input type={f.type ?? "text"} className={`${inputCls} ${f.k === "pan" ? "uppercase" : ""}`} value={d[f.k] ?? ""} onChange={(e) => setD({ ...d, [f.k]: e.target.value })} data-testid={`po-field-${f.k}`} />
          </Field>
        ))}
      </div>
      {type === "PARTNERSHIP" && <ListEditor title="Partners" cols={["name", "pan", "mobile"]} items={d.partners} onChange={(v) => setD({ ...d, partners: v })} />}
      {type === "PRIVATE_LIMITED" && <ListEditor title="Directors" cols={["name", "din", "pan"]} items={d.directors} onChange={(v) => setD({ ...d, directors: v })} />}
      {["PARTNERSHIP", "PRIVATE_LIMITED"].includes(type) && (
        <div className="grid md:grid-cols-3 gap-4">
          {["name", "designation", ...(type === "PARTNERSHIP" ? ["contact"] : [])].map((k) => (
            <Field key={k} label={`Authorised signatory ${k}`}><input className={inputCls} value={d.signatory?.[k] ?? ""} onChange={(e) => setD({ ...d, signatory: { ...d.signatory, [k]: e.target.value } })} data-testid={`po-signatory-${k}`} /></Field>
          ))}
        </div>
      )}
      <ErrorBox messages={errors} />
      <div className="flex gap-3"><button type="button" onClick={onBack} className="h-11 px-5 rounded-lg border border-border text-sm" data-testid="po-back-profile-btn">Back</button>
      <PrimaryButton testId="po-profile-continue-btn" onClick={save} loading={loading}>Save & Continue</PrimaryButton></div>
    </div>
  );
};

export default ProfileStep;
