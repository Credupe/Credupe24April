import { useState } from "react";
import { Upload, FileCheck2, Download } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { Field, inputCls, PrimaryButton, ErrorBox } from "@/components/apply/ApplyStepper";
import { humanize } from "@/components/ul/ul-utils";

const MAX_MB = 5;
const ALLOWED = ["application/pdf", "image/jpeg", "image/png"];

export const KycStep = ({ state, onSaved, onNext, onBack }: { state: any; onSaved: (s: any) => void; onNext: (s: any) => void; onBack: () => void }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const upload = async (docKey: string, file?: File) => {
    if (!file) return;
    if (!ALLOWED.includes(file.type)) return setErrors(["Only PDF, JPG or PNG files are allowed"]);
    if (file.size > MAX_MB * 1024 * 1024) return setErrors([`File must be under ${MAX_MB} MB`]);
    setErrors([]); setBusy(docKey);
    if (state?.isDemo) {
      const url = URL.createObjectURL(file);
      const nextDocs = state.documents.map((r: any) => (r.docKey === docKey ? { ...r, document: { id: `demo-${docKey}`, fileName: file.name, url, status: "UPLOADED" } } : r));
      onSaved({ ...state, documents: nextDocs });
      setBusy(null);
      return;
    }
    try { const reg = await credupeApi.partnerProgram.uploadDocument(file, docKey); onSaved(await credupeApi.partnerProgram.saveStep(5, { draft: true, documents: { [docKey]: reg.id } })); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setBusy(null); }
  };
  const next = async () => {
    setErrors([]); setLoading(true);
    if (state?.isDemo) {
      const missing = state.documents.filter((d: any) => d.mandatory && !d.document);
      if (missing.length) { setErrors([`Please upload mandatory documents: ${missing.map((m: any) => m.label).join(", ")}`]); setLoading(false); return; }
      onNext({ ...state, partner: { ...state.partner, onboardingStage: 6 } });
      setLoading(false);
      return;
    }
    try { onNext(await credupeApi.partnerProgram.saveStep(5, {})); } catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };
  const done = state.documents.filter((d: any) => d.document).length;
  return (
    <div className="space-y-4" data-testid="po-kyc-step">
      <h2 className="text-xl font-bold">KYC & document upload</h2>
      <p className="text-sm text-muted-foreground">PDF, JPG or PNG up to {MAX_MB} MB · {done}/{state.documents.length} uploaded</p>
      <div className="space-y-2">
        {state.documents.map((r: any) => (
          <div key={r.docKey} className="flex flex-wrap items-center justify-between gap-3 border border-border rounded-xl px-4 py-3" data-testid={`po-doc-${r.docKey}`}>
            <div>
              <p className="text-sm font-medium">{r.label} {r.mandatory ? <span className="text-destructive">*</span> : <span className="text-xs text-muted-foreground">(optional)</span>}</p>
              {r.document && <p className="text-xs text-muted-foreground"><a href={r.document.url} target="_blank" rel="noreferrer" className="underline">{r.document.fileName}</a> · <b>{humanize(r.document.status)}</b>{r.document.rejectionReason ? ` — ${r.document.rejectionReason}` : ""}</p>}
            </div>
            <label className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm cursor-pointer hover:bg-muted">
              {r.document ? <FileCheck2 className="w-4 h-4 text-primary" /> : <Upload className="w-4 h-4" />}
              {busy === r.docKey ? "Uploading…" : r.document ? "Replace" : "Upload"}
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => upload(r.docKey, e.target.files?.[0])} data-testid={`po-doc-input-${r.docKey}`} />
            </label>
          </div>
        ))}
      </div>
      <ErrorBox messages={errors} />
      <div className="flex gap-3"><button type="button" onClick={onBack} className="h-11 px-5 rounded-lg border border-border text-sm" data-testid="po-back-btn">Back</button><PrimaryButton testId="po-kyc-continue-btn" onClick={next} loading={loading}>Save & Continue</PrimaryButton></div>
    </div>
  );
};

export const AgreementStep = ({ state, onSaved, onBack }: { state: any; onSaved: (s: any) => void; onBack: () => void }) => {
  const [accepted, setAccepted] = useState<string[]>(state.agreements.map((a: any) => a.templateId));
  const [sig, setSig] = useState({ signatoryName: state.agreements[0]?.signatoryName ?? state.partner.contactPerson ?? "", signatoryDesignation: state.agreements[0]?.signatoryDesignation ?? "" });
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const download = (t: any) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([`${t.title} (v${t.version})\n\n${t.body}`], { type: "text/plain" })); a.download = `${t.agreementType}-v${t.version}.txt`; a.click(); };
  const save = async () => {
    setErrors([]); setLoading(true);
    if (state?.isDemo) {
      if (accepted.length < state.templates.length) { setErrors(["Please accept all agreements to continue"]); setLoading(false); return; }
      if (!sig.signatoryName.trim()) { setErrors(["Signatory name is required"]); setLoading(false); return; }
      const nextAgreements = state.templates.map((t: any) => ({ templateId: t.id, agreementType: t.agreementType, version: t.version, ...sig }));
      onSaved({ ...state, agreements: nextAgreements, partner: { ...state.partner, onboardingStage: 7 } });
      setLoading(false);
      return;
    }
    try { onSaved(await credupeApi.partnerProgram.saveStep(6, { ...sig, acceptedTemplateIds: accepted })); } catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };
  return (
    <div className="space-y-4" data-testid="po-agreement-step">
      <h2 className="text-xl font-bold">Digital agreements</h2>
      {state.templates.map((t: any) => (
        <div key={t.id} className="border border-border rounded-xl" data-testid={`po-agreement-${t.agreementType}`}>
          <div className="flex justify-between items-center px-4 py-2 border-b border-border"><p className="text-sm font-semibold">{t.title} · v{t.version}</p><button onClick={() => download(t)} className="text-xs text-primary inline-flex items-center gap-1"><Download className="w-3.5 h-3.5" />Download</button></div>
          <pre className="whitespace-pre-wrap text-xs text-muted-foreground p-4 max-h-48 overflow-y-auto font-sans">{t.body}</pre>
          <label className="flex gap-2 items-center px-4 py-2 border-t border-border text-sm"><input type="checkbox" checked={accepted.includes(t.id)} onChange={(e) => setAccepted(e.target.checked ? [...accepted, t.id] : accepted.filter((x) => x !== t.id))} data-testid={`po-accept-${t.agreementType}`} /> I have read and accept this agreement</label>
        </div>
      ))}
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Signatory name"><input className={inputCls} value={sig.signatoryName} onChange={(e) => setSig({ ...sig, signatoryName: e.target.value })} data-testid="po-signatory-name-input" /></Field>
        <Field label="Designation"><input className={inputCls} value={sig.signatoryDesignation} onChange={(e) => setSig({ ...sig, signatoryDesignation: e.target.value })} /></Field>
      </div>
      <p className="text-xs text-muted-foreground">Acceptance is recorded with timestamp, IP address and device for audit. Aadhaar e-sign integration can replace click-to-accept once a provider is connected.</p>
      <ErrorBox messages={errors} />
      <div className="flex gap-3"><button type="button" onClick={onBack} className="h-11 px-5 rounded-lg border border-border text-sm" data-testid="po-back-btn">Back</button><PrimaryButton testId="po-agreement-continue-btn" onClick={save} loading={loading}>Accept & Continue</PrimaryButton></div>
    </div>
  );
};

export const BankStep = ({ state, onSaved, onSubmitted, onBack }: { state: any; onSaved: (s: any) => void; onSubmitted: () => void; onBack: () => void }) => {
  const [b, setB] = useState<any>({ accountHolder: "", bankName: "", accountNumber: "", confirmAccountNumber: "", ifsc: "", branch: "", accountType: "SAVINGS" });
  const [errors, setErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const set = (k: string) => (e: any) => setB({ ...b, [k]: e.target.value });
  const submit = async () => {
    setErrors([]); setLoading(true);
    if (state?.isDemo) {
      if (!b.accountHolder.trim() || !b.bankName.trim() || !b.accountNumber.trim() || !b.ifsc.trim()) {
        setErrors(["Please fill account holder, bank name, account number and IFSC"]); setLoading(false); return;
      }
      if (b.accountNumber !== b.confirmAccountNumber) {
        setErrors(["Account numbers do not match"]); setLoading(false); return;
      }
      onSaved({ ...state, bank: b });
      onSubmitted();
      setLoading(false);
      return;
    }
    try {
      if (!state.bank || b.accountNumber) onSaved(await credupeApi.partnerProgram.saveStep(7, b));
      await credupeApi.partnerProgram.submit(); onSubmitted();
    } catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setLoading(false); }
  };
  return (
    <div className="space-y-4" data-testid="po-bank-step">
      <h2 className="text-xl font-bold">Bank details, review & submit</h2>
      {state.bank && <p className="text-sm text-muted-foreground">Saved: {state.bank.accountHolder} · {state.bank.bankName} · {state.bank.accountNumber} · {state.bank.ifsc}. Fill below only to replace.</p>}
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Account holder name"><input className={inputCls} value={b.accountHolder} onChange={set("accountHolder")} data-testid="po-bank-holder" /></Field>
        <Field label="Bank name"><input className={inputCls} value={b.bankName} onChange={set("bankName")} data-testid="po-bank-name" /></Field>
        <Field label="Account number"><input className={inputCls} value={b.accountNumber} onChange={set("accountNumber")} data-testid="po-bank-account" /></Field>
        <Field label="Confirm account number"><input className={inputCls} value={b.confirmAccountNumber} onChange={set("confirmAccountNumber")} data-testid="po-bank-account-confirm" /></Field>
        <Field label="IFSC"><input className={`${inputCls} uppercase`} value={b.ifsc} onChange={set("ifsc")} data-testid="po-bank-ifsc" /></Field>
        <Field label="Branch"><input className={inputCls} value={b.branch} onChange={set("branch")} /></Field>
        <Field label="Account type"><select className={inputCls} value={b.accountType} onChange={set("accountType")}><option value="SAVINGS">Savings</option><option value="CURRENT">Current</option></select></Field>
      </div>
      <div className="rounded-xl bg-muted/50 border border-border p-4 text-sm space-y-1" data-testid="po-summary">
        <p className="font-semibold">Summary</p>
        <p>Partner type: {humanize(state.partner.partnerType)} · Contact: {state.partner.contactPerson} · {state.partner.mobile} · {state.partner.email}</p>
        <p>Documents: {state.documents.filter((d: any) => d.document).length}/{state.documents.length} uploaded · Agreements accepted: {state.agreements.length}</p>
        <p className="text-xs text-muted-foreground">Bank verification: IFSC & name-match checks are format-based in test mode; penny-drop verification is done by our team.</p>
      </div>
      <ErrorBox messages={errors} />
      <div className="flex gap-3"><button type="button" onClick={onBack} className="h-11 px-5 rounded-lg border border-border text-sm" data-testid="po-back-btn">Back</button><PrimaryButton testId="po-submit-btn" onClick={submit} loading={loading}>Submit for Verification</PrimaryButton></div>
    </div>
  );
};
