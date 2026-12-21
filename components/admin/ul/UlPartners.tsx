import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { useToast } from "@/hooks/use-toast";
import { formatINR, humanize } from "@/components/ul/ul-utils";
import { Table, selCls } from "./UlOverview";

const STATUSES = ["DRAFT", "SUBMITTED", "UNDER_REVIEW", "DOCUMENTS_PENDING", "RESUBMISSION_REQUIRED", "AGREEMENT_PENDING", "BANK_VERIFICATION_PENDING", "APPROVED", "REJECTED", "SUSPENDED", "DEACTIVATED"];
const TYPES = ["INDIVIDUAL", "SOLE_PROPRIETORSHIP", "PARTNERSHIP", "PRIVATE_LIMITED"];

const PartnerDetail = ({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) => {
  const [d, setD] = useState<any>(null);
  const [status, setStatus] = useState("UNDER_REVIEW");
  const [remarks, setRemarks] = useState("");
  const { toast } = useToast();
  const load = () => credupeApi.ulAdmin.partner(id).then(setD);
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);
  const run = async (fn: () => Promise<any>, msg: string) => { try { await fn(); toast({ title: msg }); load(); onChanged(); } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); } };
  if (!d) return null;
  const p = d.partner;
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={onClose}>
      <div className="w-full max-w-2xl h-full bg-card overflow-y-auto p-6 space-y-5" onClick={(e) => e.stopPropagation()} data-testid="admin-partner-detail">
        <div className="flex justify-between"><div><h3 className="font-bold">{p.partnerCode} · {p.businessName}</h3><p className="text-xs text-muted-foreground">{humanize(p.partnerType)} · {humanize(p.partnerStatus)} · {p.email} · PAN {p.panNumber ?? "—"}</p></div><button onClick={onClose}><X className="w-5 h-5" /></button></div>
        <div className="text-xs grid grid-cols-2 gap-1">{Object.entries(d.profile.business ?? {}).filter(([, v]) => typeof v !== "object").map(([k, v]) => <p key={k}><span className="text-muted-foreground">{humanize(k)}:</span> {String(v)}</p>)}</div>
        {["partners", "directors"].map((k) => d.profile.business?.[k]?.length ? <p key={k} className="text-xs"><b>{humanize(k)}:</b> {d.profile.business[k].map((x: any) => x.name).join(", ")}</p> : null)}
        <div><p className="text-sm font-semibold mb-2">KYC documents</p>
          {d.documents.map((doc: any) => (
            <div key={doc.id} className="flex items-center justify-between text-xs border-b border-border py-1.5" data-testid="admin-partner-doc">
              <a href={doc.url} target="_blank" rel="noreferrer" className="text-primary underline">{doc.docKey ?? doc.fileName}</a>
              <span>{humanize(doc.status)}{doc.rejectionReason ? ` — ${doc.rejectionReason}` : ""}</span>
              <span className="flex gap-2">
                <button className="text-green-600" onClick={() => run(() => credupeApi.documents.adminVerify(doc.id, "VERIFIED"), "Verified")} data-testid="admin-doc-verify">Verify</button>
                <button className="text-destructive" onClick={() => { const r = window.prompt("Rejection reason / re-upload instructions"); if (r) run(() => credupeApi.documents.adminVerify(doc.id, "REJECTED", r), "Re-upload requested"); }} data-testid="admin-doc-reject">Reject</button>
              </span>
            </div>
          ))}
          {!d.documents.length && <p className="text-xs text-muted-foreground">No documents uploaded</p>}
        </div>
        <div><p className="text-sm font-semibold mb-1">Agreements</p>{d.agreements.map((a: any) => <p key={a.id} className="text-xs">{a.agreementType} v{a.version} · signed by {a.signatoryName} on {a.acceptedAt} · IP {a.ip ?? "—"}</p>)}</div>
        <div><p className="text-sm font-semibold mb-1">Bank</p>{d.bank ? <p className="text-xs">{d.bank.accountHolder} · {d.bank.bankName} · {d.bank.accountNumber} · {d.bank.ifsc} · name match: {d.bank.nameMatch ? "Yes" : "No"}</p> : <p className="text-xs text-muted-foreground">Not provided</p>}</div>
        <div className="space-y-2 border-t border-border pt-4">
          <p className="text-sm font-semibold">Decision</p>
          <select className={`${selCls} w-full`} value={status} onChange={(e) => setStatus(e.target.value)} data-testid="admin-partner-status-select">{STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
          <input className={`${selCls} w-full`} placeholder="Remarks (required for reject / re-submission / suspend)" value={remarks} onChange={(e) => setRemarks(e.target.value)} data-testid="admin-partner-remarks" />
          <div className="flex gap-2">
            <button className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" onClick={() => run(() => credupeApi.ulAdmin.setPartnerStatus(id, status, remarks || undefined), "Partner status updated")} data-testid="admin-partner-status-save">Update status</button>
            <button className="h-9 px-4 rounded-lg border border-border text-sm" onClick={() => remarks && run(() => credupeApi.ulAdmin.addPartnerRemark(id, remarks), "Remark saved")}>Add internal remark</button>
          </div>
        </div>
        <div className="border-t border-border pt-4"><p className="text-sm font-semibold mb-1">Audit trail</p>{d.audit.map((a: any) => <p key={a.id} className="text-[11px] text-muted-foreground">{a.createdAt} · {a.action} {a.metadataJson ?? ""}</p>)}</div>
      </div>
    </div>
  );
};

export const UlPartners = () => {
  const [rows, setRows] = useState<any[]>([]);
  const [q, setQ] = useState({ type: "", status: "", search: "" });
  const [open, setOpen] = useState<string | null>(null);
  const [changes, setChanges] = useState<any[]>([]);
  const [cfg, setCfg] = useState<any>(null);
  const { toast } = useToast();
  const load = () => {
    credupeApi.ulAdmin.partners(`?type=${q.type}&status=${q.status}&search=${encodeURIComponent(q.search)}`).then(setRows).catch(() => {});
    credupeApi.ulAdmin.changeRequests().then(setChanges).catch(() => {});
    credupeApi.ulAdmin.partnerConfig().then(setCfg).catch(() => {});
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [q]);
  return (
    <div className="space-y-4" data-testid="admin-ul-partners">
      <h2 className="text-lg font-bold">Partner Management</h2>
      <div className="flex flex-wrap gap-2">
        <input className={`${selCls} w-56`} placeholder="Search code, name, email" onChange={(e) => setQ({ ...q, search: e.target.value })} data-testid="admin-partner-search" />
        <select className={selCls} onChange={(e) => setQ({ ...q, type: e.target.value })} data-testid="admin-partner-type-filter"><option value="">All types</option>{TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}</select>
        <select className={selCls} onChange={(e) => setQ({ ...q, status: e.target.value })} data-testid="admin-partner-status-filter"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select>
      </div>
      <Table testId="admin-partners-table" head={["Partner ID", "Name", "Type", "Status", "Stage", "Referred", "Disbursed", ""]}
        rows={rows.map((p) => [p.partnerCode, p.businessName, humanize(p.partnerType), humanize(p.partnerStatus), `${p.onboardingStage}/7`, p.referredApplications, p.disbursed,
          <button className="text-primary text-xs font-semibold" onClick={() => setOpen(p.id)} data-testid={`admin-partner-view-${p.partnerCode}`}>Review</button>])} />
      <h3 className="font-semibold">Profile change requests</h3>
      <Table testId="admin-change-requests-table" head={["Partner", "Changes", ""]}
        rows={changes.map((r) => [`${r.partnerCode} · ${r.businessName}`, <code className="text-[11px]">{JSON.stringify(r.changes)}</code>,
          <span className="flex gap-2"><button className="text-green-600 text-xs" onClick={async () => { await credupeApi.ulAdmin.reviewChange(r.id, "approve"); toast({ title: "Approved" }); load(); }}>Approve</button><button className="text-destructive text-xs" onClick={async () => { await credupeApi.ulAdmin.reviewChange(r.id, "reject"); load(); }}>Reject</button></span>])} />
      <h3 className="font-semibold">KYC checklist configuration</h3>
      <Table testId="admin-doc-requirements-table" head={["Partner type", "Document", "Mandatory", "Active"]}
        rows={(cfg?.documentRequirements ?? []).map((r: any) => [humanize(r.partnerType), r.label,
          <input type="checkbox" checked={r.mandatory} onChange={async (e) => { await credupeApi.ulAdmin.updateDocRequirement(r.id, { mandatory: e.target.checked }); load(); }} />,
          <input type="checkbox" checked={r.active} onChange={async (e) => { await credupeApi.ulAdmin.updateDocRequirement(r.id, { active: e.target.checked }); load(); }} />])} />
      <h3 className="font-semibold">Agreement templates</h3>
      <Table testId="admin-agreement-templates-table" head={["Type", "Applies to", "Version", "Title", "Active", ""]}
        rows={(cfg?.agreementTemplates ?? []).map((t: any) => [t.agreementType, t.partnerType, `v${t.version}`, t.title, t.active ? "Yes" : "No",
          t.active ? <button className="text-primary text-xs" onClick={async () => { const body = window.prompt("New version text", t.body); if (body) { await credupeApi.ulAdmin.addAgreementVersion({ agreementType: t.agreementType, partnerType: t.partnerType, title: t.title, body }); load(); } }}>New version</button> : null])} />
      {open && <PartnerDetail id={open} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
};

export const UlCommissions = () => {
  const [cards, setCards] = useState<any[]>([]);
  const [ledger, setLedger] = useState<any[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [purposes, setPurposes] = useState<any[]>([]);
  const [lenders, setLenders] = useState<any[]>([]);
  const [n, setN] = useState({ ruleType: "PERCENT", payoutPct: "1", flatAmountInr: "", purposeId: "", lenderId: "", notes: "" });
  const { toast } = useToast();
  const load = () => { credupeApi.ulAdmin.rateCards().then(setCards).catch(() => {}); credupeApi.ulAdmin.commissions().then(setLedger).catch(() => {}); credupeApi.ulAdmin.payoutRuns().then(setRuns).catch(() => {}); };
  useEffect(() => { load(); credupeApi.ulAdmin.purposes().then(setPurposes).catch(() => {}); credupeApi.ulAdmin.lenders().then(setLenders).catch(() => {}); }, []);
  const run = async (fn: () => Promise<any>, msg: string) => { try { await fn(); toast({ title: msg }); load(); } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); } };
  const pName = (id: string) => purposes.find((p) => p.id === id)?.title ?? "All purposes";
  const lName = (id: string) => lenders.find((l) => l.id === id)?.name ?? "All lenders";
  return (
    <div className="space-y-4" data-testid="admin-ul-commissions">
      <h2 className="text-lg font-bold">Commissions & Payouts</h2>
      <h3 className="font-semibold">Rate cards (versioned)</h3>
      <div className="flex flex-wrap gap-2">
        <select className={selCls} value={n.ruleType} onChange={(e) => setN({ ...n, ruleType: e.target.value })} data-testid="ratecard-type"><option value="PERCENT">% of disbursed</option><option value="FLAT">Flat ₹</option></select>
        {n.ruleType === "PERCENT" ? <input className={`${selCls} w-24`} placeholder="%" value={n.payoutPct} onChange={(e) => setN({ ...n, payoutPct: e.target.value })} data-testid="ratecard-pct" /> : <input className={`${selCls} w-28`} placeholder="₹" value={n.flatAmountInr} onChange={(e) => setN({ ...n, flatAmountInr: e.target.value })} />}
        <select className={selCls} value={n.lenderId} onChange={(e) => setN({ ...n, lenderId: e.target.value })}><option value="">All lenders</option>{lenders.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
        <select className={selCls} value={n.purposeId} onChange={(e) => setN({ ...n, purposeId: e.target.value })}><option value="">All purposes</option>{purposes.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
        <button className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" onClick={() => run(() => credupeApi.ulAdmin.createRateCard(n), "Rate card published")} data-testid="ratecard-save-btn">Publish new version</button>
      </div>
      <Table testId="admin-ratecards-table" head={["Scope", "Rule", "Version", "Active", "Created"]}
        rows={cards.map((c) => [`${lName(c.lenderId)} · ${pName(c.purposeId)}`, c.ruleType === "PERCENT" ? `${(c.payoutBps ?? 0) / 100}%` : formatINR((c.flatAmountPaise ?? 0) / 100), `v${c.version}`, c.active ? "Yes" : "No", c.createdAt])} />
      <h3 className="font-semibold">Commission ledger</h3>
      <Table testId="admin-commission-ledger-table" head={["Partner", "Application", "Disbursed", "Commission", "Status", ""]}
        rows={ledger.map((l) => [`${l.partnerCode} · ${l.businessName}`, l.applicationNo, formatINR(l.baseAmountInr), formatINR(l.commissionInr), humanize(l.status),
          <span className="flex gap-2">{l.status === "PENDING" && <button className="text-green-600 text-xs" onClick={() => run(() => credupeApi.ulAdmin.setCommission(l.id, "APPROVED"), "Approved")} data-testid="commission-approve-btn">Approve</button>}
            {l.status !== "PAID" && l.status !== "REVERSED" && <button className="text-destructive text-xs" onClick={() => { const r = window.prompt("Reversal reason (cancellation / foreclosure clawback)"); if (r) run(() => credupeApi.ulAdmin.setCommission(l.id, "REVERSED", r), "Reversed"); }}>Reverse</button>}</span>])} />
      <div className="flex justify-between items-center"><h3 className="font-semibold">Payout runs</h3><button className="h-9 px-4 rounded-lg border border-border text-sm" onClick={() => run(() => credupeApi.ulAdmin.createPayoutRun(), "Payout run created")} data-testid="payout-run-create-btn">Create payout run from approved</button></div>
      <Table testId="admin-payout-runs-table" head={["Run", "Status", "Entries", "Total", "Payment ref", ""]}
        rows={runs.map((r) => [r.runNo, humanize(r.status), r.entryCount, formatINR(r.totalInr), r.paymentReference ?? "—",
          <span className="flex gap-2 text-xs">
            {r.status === "DRAFT" && <button className="text-green-600" onClick={() => run(() => credupeApi.ulAdmin.updatePayoutRun(r.id, "approve"), "Approved")}>Approve</button>}
            {r.status === "APPROVED" && <button className="text-primary" onClick={() => { const ref = window.prompt("Bank payment reference / UTR"); if (ref) run(() => credupeApi.ulAdmin.updatePayoutRun(r.id, "mark_paid", ref), "Marked paid"); }}>Mark paid</button>}
            <button className="underline" onClick={() => credupeApi.ulAdmin.download(`/payout-runs/${r.id}/export.csv`, `${r.runNo}.csv`)}>Export</button>
          </span>])} />
      <p className="text-xs text-muted-foreground">Maker-checker: a different admin must approve a payout run. Credupe does not move customer funds; partner payouts are made from Credupe's own account.</p>
    </div>
  );
};
