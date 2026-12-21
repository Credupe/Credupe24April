import { useEffect, useState } from "react";
import { Copy, MessageCircle, Mail, Smartphone, Download, AlertTriangle } from "lucide-react";
import { Link } from "react-router-dom";
import { credupeApi } from "@/lib/credupe-api";
import { useToast } from "@/hooks/use-toast";
import { formatINR, humanize } from "@/components/ul/ul-utils";
import { Stat, Table, selCls } from "@/components/admin/ul/UlOverview";

const useLoad = <T,>(fn: () => Promise<T>) => {
  const [d, setD] = useState<T | null>(null);
  const reload = () => fn().then(setD).catch(() => setD(null));
  useEffect(() => { reload(); /* eslint-disable-next-line */ }, []);
  return [d, reload] as const;
};

export const PPOverview = () => {
  const [d] = useLoad(() => credupeApi.partnerProgram.dashboard());
  if (!d) return null;
  const o = d.overview;
  return (
    <div className="space-y-5 mb-8" data-testid="pp-overview">
      {d.partner.partnerStatus !== "APPROVED" && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 px-4 py-3 text-sm" data-testid="pp-status-banner">
          <AlertTriangle className="w-4 h-4 text-amber-600" /> Account status: <b>{humanize(d.partner.partnerStatus)}</b>.
          <Link to="/partner-gateway" className="text-primary font-semibold ml-auto">Continue onboarding →</Link>
        </div>
      )}
      <h3 className="font-semibold">Individual Unsecured Loans — your referrals</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Leads referred" value={o.totalLeadsReferred} testId="pp-stat-leads" />
        <Stat label="Applications initiated" value={o.applicationsInitiated} testId="pp-stat-initiated" />
        <Stat label="Applications submitted" value={o.applicationsSubmitted} testId="pp-stat-submitted" />
        <Stat label="Loans approved" value={o.loansApproved} testId="pp-stat-approved" />
        <Stat label="Loans disbursed" value={o.loansDisbursed} testId="pp-stat-disbursed" />
        <Stat label="Eligible business" value={formatINR(o.totalEligibleBusinessInr)} testId="pp-stat-business" />
        <Stat label="Pending commission" value={formatINR(o.pendingCommissionInr)} testId="pp-stat-pending" />
        <Stat label="Commission paid" value={formatINR(o.commissionPaidInr)} testId="pp-stat-paid" />
      </div>
      <div data-testid="pp-lead-funnel">
        <p className="text-sm font-semibold mb-2">Lead funnel</p>
        <div className="flex flex-wrap gap-2">
          {d.funnel.map((f: any) => <div key={f.stage} className="flex-1 min-w-[120px] bg-primary/10 text-primary rounded-xl px-3 py-2"><p className="text-[11px] uppercase">{humanize(f.stage)}</p><p className="text-lg font-bold">{f.count}</p></div>)}
          <div className="flex-1 min-w-[120px] bg-muted rounded-xl px-3 py-2"><p className="text-[11px] uppercase text-muted-foreground">Dropped</p><p className="text-lg font-bold">{d.droppedLeads}</p></div>
        </div>
      </div>
    </div>
  );
};

export const PPLeads = () => {
  const [rows, reload] = useLoad(() => credupeApi.partnerProgram.leads());
  const [f, setF] = useState<any>({ customerName: "", mobile: "", amountInr: "", purposeSlug: "", consent: false });
  const [purposes, setPurposes] = useState<any[]>([]);
  const { toast } = useToast();
  useEffect(() => {
    const fetchPurposes = (credupeApi as any).ul?.purposes;
    if (typeof fetchPurposes === "function") {
      fetchPurposes().then(setPurposes).catch(() => {});
    }
  }, []);
  const refer = async () => {
    try {
      const r = await credupeApi.partnerProgram.refer({ ...f, amountInr: f.amountInr || undefined, purposeSlug: f.purposeSlug || undefined });
      toast({ title: "Customer referred", description: `Share this link: ${window.location.origin}${r.applyPath}` });
      setF({ customerName: "", mobile: "", amountInr: "", purposeSlug: "", consent: false }); reload();
    } catch (e: any) { toast({ title: "Could not refer", description: e.message, variant: "destructive" }); }
  };
  return (
    <div className="space-y-4" data-testid="pp-leads">
      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <p className="text-sm font-semibold">Refer a customer</p>
        <div className="flex flex-wrap gap-2">
          <input className={selCls} placeholder="Customer name" value={f.customerName} onChange={(e) => setF({ ...f, customerName: e.target.value })} data-testid="pp-refer-name" />
          <input className={selCls} placeholder="Mobile" maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, "") })} data-testid="pp-refer-mobile" />
          <input className={selCls} placeholder="Amount ₹ (optional)" value={f.amountInr} onChange={(e) => setF({ ...f, amountInr: e.target.value })} />
          <select className={selCls} value={f.purposeSlug} onChange={(e) => setF({ ...f, purposeSlug: e.target.value })}><option value="">Purpose (optional)</option>{purposes.map((p) => <option key={p.id} value={p.slug}>{p.title}</option>)}</select>
        </div>
        <label className="flex gap-2 text-xs items-center"><input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} data-testid="pp-refer-consent" /> The customer has consented to share their details with Credupe.</label>
        <button onClick={refer} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="pp-refer-submit">Refer customer</button>
      </div>
      <Table testId="pp-leads-table" head={["Customer", "Mobile", "Lead / App ID", "Date", "Product", "Status", "Amount", "Disbursement", "Referral code", ""]}
        rows={(rows ?? []).map((r: any) => [r.customerName, r.mobile, r.leadId, String(r.applicationDate).slice(0, 10), r.product, r.status, formatINR(r.amountInr), r.disbursementStatus, r.referralCode,
          r.type === "LEAD" ? <select className={selCls} defaultValue="" onChange={async (e) => { if (e.target.value) { await credupeApi.partnerProgram.updateLead(r.id, e.target.value); reload(); } }}><option value="">Update stage</option>{["CONTACTED", "QUALIFIED", "DROPPED"].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</select> : null])} />
    </div>
  );
};

export const PPReferral = ({ home }: { home?: any }) => {
  const [d] = useLoad(() => credupeApi.partnerProgram.analytics());
  const { toast } = useToast();
  const partnerCode = d?.partner?.partnerCode ?? home?.partner?.partnerCode;
  if (!partnerCode) return null;
  const referralLink = d?.referralLink ?? `/apply?ref=${encodeURIComponent(partnerCode)}`;
  const partnerStatus = d?.partner?.partnerStatus ?? (home?.partner?.kycStatus === "VERIFIED" ? "APPROVED" : home?.partner?.kycStatus);
  const code = partnerCode;
  const url = `${window.location.origin}${referralLink}`;
  const msg = encodeURIComponent(`Apply for an Individual Unsecured Loan on Credupe: ${url}`);
  const copy = (t: string) => { navigator.clipboard.writeText(t); toast({ title: "Copied" }); };
  const approved = partnerStatus === "APPROVED";
  return (
    <div className="grid md:grid-cols-[1fr_auto] gap-6 bg-card border border-border rounded-xl p-6" data-testid="pp-referral">
      <div className="space-y-4">
        {!approved && <p className="text-sm text-amber-600">Your referral link becomes active once your partner account is approved.</p>}
        <div><p className="text-xs text-muted-foreground uppercase">Partner code</p><p className="text-2xl font-bold" data-testid="pp-partner-code">{code}</p></div>
        <div><p className="text-xs text-muted-foreground uppercase">Referral URL</p><p className="text-sm break-all" data-testid="pp-referral-url">{url}</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => copy(url)} className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm" data-testid="pp-copy-link"><Copy className="w-4 h-4" />Copy link</button>
          <button onClick={() => copy(code)} className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm" data-testid="pp-copy-code"><Copy className="w-4 h-4" />Copy code</button>
          <a href={`https://wa.me/?text=${msg}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm" data-testid="pp-share-whatsapp"><MessageCircle className="w-4 h-4" />WhatsApp</a>
          <a href={`sms:?body=${msg}`} className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm" data-testid="pp-share-sms"><Smartphone className="w-4 h-4" />SMS</a>
          <a href={`mailto:?subject=${encodeURIComponent("Individual Unsecured Loan via Credupe")}&body=${msg}`} className="inline-flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-sm" data-testid="pp-share-email"><Mail className="w-4 h-4" />Email</a>
        </div>
      </div>
      <div className="text-center">
        <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(url)}`} alt="Referral QR" className="w-44 h-44 rounded-lg border border-border bg-white" data-testid="pp-qr" />
        <a href={`https://api.qrserver.com/v1/create-qr-code/?size=600x600&format=png&data=${encodeURIComponent(url)}`} download={`${code}-qr.png`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary mt-2" data-testid="pp-download-qr"><Download className="w-3.5 h-3.5" />Download QR</a>
      </div>
    </div>
  );
};

export const PPEarnings = () => {
  const [d] = useLoad(() => credupeApi.partnerProgram.earnings());
  if (!d) return null;
  const s = d.summary;
  const statement = () => {
    const csv = ["Application,Customer,Disbursed,Commission,Status,Rate card,Payout ref,Date", ...d.transactions.map((t: any) => [t.applicationNo, t.customerName, t.baseAmountInr, t.commissionInr, t.status, `v${t.rateCardVersion ?? "-"}`, t.payoutRef ?? "", t.createdAt].join(","))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "credupe-earnings-statement.csv"; a.click();
  };
  return (
    <div className="space-y-4 mb-8" data-testid="pp-earnings">
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <Stat label="Total" value={formatINR(s.totalInr)} testId="pp-earn-total" /><Stat label="Paid" value={formatINR(s.paidInr)} testId="pp-earn-paid" />
        <Stat label="Approved" value={formatINR(s.approvedInr)} testId="pp-earn-approved" /><Stat label="Pending" value={formatINR(s.pendingInr)} testId="pp-earn-pending" />
        <Stat label="Reversed" value={formatINR(s.reversedInr)} testId="pp-earn-reversed" /><Stat label="Eligible business" value={formatINR(s.eligibleBusinessInr)} testId="pp-earn-business" />
      </div>
      <p className="text-sm font-semibold">Commission structure</p>
      <Table testId="pp-ratecards-table" head={["Applies to", "Outcome", "Rate", "Version"]} rows={d.rateCards.map((r: any) => [r.scope, humanize(r.outcome), r.rate, `v${r.version}`])} />
      <div className="flex justify-between"><p className="text-sm font-semibold">Transaction history</p><button onClick={statement} className="text-sm text-primary inline-flex items-center gap-1" data-testid="pp-download-statement"><Download className="w-4 h-4" />Download statement</button></div>
      <Table testId="pp-transactions-table" head={["Application", "Customer", "Disbursed", "Commission", "Status", "Payout ref", "Date"]}
        rows={d.transactions.map((t: any) => [t.applicationNo, t.customerName, formatINR(t.baseAmountInr), formatINR(t.commissionInr), humanize(t.status), t.payoutRef ?? "—", String(t.createdAt).slice(0, 10)])} />
    </div>
  );
};

export const PPDocuments = () => {
  const [d] = useLoad(() => credupeApi.partnerProgram.documents());
  if (!d) return null;
  return (
    <div className="space-y-4 mb-8" data-testid="pp-documents">
      <Table testId="pp-kyc-table" head={["Document", "Required", "File", "Status"]} rows={d.documents.map((r: any) => [r.label, r.mandatory ? "Mandatory" : "Optional", r.document ? <a className="text-primary underline" href={r.document.url} target="_blank" rel="noreferrer">{r.document.fileName}</a> : "—", r.document ? humanize(r.document.status) : "Not uploaded"])} />
      <Table testId="pp-agreements-table" head={["Agreement", "Version", "Signed by", "Accepted at"]} rows={d.agreements.map((a: any) => [a.agreementType, `v${a.version}`, a.signatoryName, a.acceptedAt])} />
      <p className="text-sm">Bank: {d.bank ? `${d.bank.accountHolder} · ${d.bank.bankName} · ${d.bank.accountNumber} · ${d.bank.ifsc}` : "—"} ({humanize(d.bankStatus)})</p>
      {d.agreementRenewalDue && <p className="text-xs text-muted-foreground" data-testid="pp-renewal">Agreement renewal due: {String(d.agreementRenewalDue).slice(0, 10)}</p>}
    </div>
  );
};

export const PPProfile = () => {
  const [d, reload] = useLoad(() => credupeApi.partnerProgram.profile());
  const [c, setC] = useState<any>({});
  const { toast } = useToast();
  if (!d) return null;
  const submit = async () => {
    const changes: any = {};
    for (const k of ["businessName", "contactPerson", "address", "city", "state", "pincode", "gstNumber"]) if (c[k]) changes[k] = c[k];
    if (c.accountNumber || c.ifsc || c.bankName) changes.bank = { accountNumber: c.accountNumber, ifsc: c.ifsc, bankName: c.bankName, accountHolder: c.accountHolder };
    if (c.signatoryName) changes.signatory = { name: c.signatoryName, designation: c.signatoryDesignation };
    try { await credupeApi.partnerProgram.requestChange(changes); toast({ title: "Sent for admin approval" }); setC({}); reload(); } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
  };
  return (
    <div className="space-y-3 mb-8 bg-card border border-border rounded-xl p-5" data-testid="pp-profile">
      <p className="text-sm font-semibold">Request profile changes</p>
      <p className="text-xs text-muted-foreground">Material changes to business, signatory or bank details are applied after Credupe admin approval.</p>
      <div className="grid md:grid-cols-3 gap-2">
        {[["businessName", d.businessName], ["contactPerson", d.contactPerson], ["address", d.address], ["city", d.city], ["state", d.state], ["pincode", d.pincode], ["gstNumber", d.gstNumber], ["signatoryName", d.profile?.signatory?.name], ["signatoryDesignation", d.profile?.signatory?.designation], ["accountHolder", d.bank?.accountHolder], ["bankName", d.bank?.bankName], ["accountNumber", d.bank?.accountNumber], ["ifsc", d.bank?.ifsc]].map(([k, v]) => (
          <input key={k} className={selCls} placeholder={`${humanize(k)}${v ? ` (${v})` : ""}`} value={c[k] ?? ""} onChange={(e) => setC({ ...c, [k]: e.target.value })} data-testid={`pp-change-${k}`} />
        ))}
      </div>
      <button onClick={submit} className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="pp-change-submit">Submit for approval</button>
      {d.pendingChangeRequests.length > 0 && <p className="text-xs text-amber-600" data-testid="pp-pending-changes">{d.pendingChangeRequests.length} change request(s) pending approval</p>}
    </div>
  );
};
