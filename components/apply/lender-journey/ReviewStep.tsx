import { CheckCircle2, ScrollText, ArrowLeft } from "lucide-react";
import { fmt } from "./lj-utils";

const Row = ({ k, v, accent }: { k: string; v: React.ReactNode; accent?: boolean }) => (
  <div className="flex justify-between gap-4 text-sm py-1.5"><span className="text-muted-foreground">{k}</span><b className={accent ? "text-primary" : "text-foreground"}>{v}</b></div>
);

export const KfsView = ({ p, lender, name, onBack }: any) => (
  <div className="space-y-5" data-testid="lj-kfs">
    <div className="flex items-center justify-between border-b border-border pb-3">
      <p className="text-lg font-bold flex items-center gap-2"><ScrollText className="w-5 h-5 text-primary" />Key Facts Statement (KFS)</p>
      <button onClick={onBack} className="h-9 px-3 rounded-full border border-border text-sm flex items-center gap-1" data-testid="lj-kfs-back"><ArrowLeft className="w-4 h-4" />Back</button>
    </div>
    <p className="text-sm text-muted-foreground">This Key Facts Statement is provided as required under the RBI Digital Lending Guidelines and summarises the indicative terms of your personal loan. Final terms are confirmed in the sanction letter.</p>
    <p className="font-semibold">Loan Details</p>
    <div className="rounded-2xl bg-muted/40 border border-border p-5">
      <Row k="Applicant / Borrower" v={name} /><Row k="Lender" v={lender.name} /><Row k="Loan amount" v={fmt(p.amount)} />
      <Row k="Tenure" v={`${p.tenure} months`} /><Row k="Number of EMIs" v={p.tenure} /><Row k="Monthly EMI" v={fmt(p.emi)} accent />
      <Row k="Processing fee (incl. GST)" v={p.feeTotal ? fmt(p.feeTotal) : lender.processingFee ?? "As per lender"} /><Row k="Net disbursal amount" v={fmt(p.net)} />
      <Row k="Total interest payable" v={fmt(p.totalInterest)} /><Row k="Total amount payable" v={fmt(p.totalPayable)} />
      {lender.prepaymentCharges && <Row k="Prepayment / foreclosure" v={lender.prepaymentCharges} />}
    </div>
    <p className="font-semibold">Rate of Interest</p>
    <div className="rounded-2xl border border-border overflow-hidden">
      <div className="p-5 flex justify-between gap-4"><div><p className="font-semibold">Annual Percentage Rate (APR)</p><p className="text-xs text-muted-foreground">Regulatory disclosure — effective annual cost including fees.</p></div><b data-testid="lj-kfs-apr">≈ {p.apr.toFixed(2)}% p.a.</b></div>
      <div className="p-5 flex justify-between bg-emerald-50 dark:bg-emerald-950/30"><div><p className="font-semibold text-emerald-700 dark:text-emerald-400">Your interest rate</p><p className="text-xs text-emerald-700/80">Reducing balance, payable on this loan.</p></div><b className="text-xl text-emerald-600">{p.rate}% p.a.</b></div>
    </div>
  </div>
);

const ReviewStep = ({ p, lender }: any) => (
  <div className="space-y-5" data-testid="lj-review-step">
    <p className="text-xl font-bold flex items-center gap-2"><CheckCircle2 className="w-6 h-6 text-emerald-500" />Your loan offer is ready</p>
    <div className="rounded-2xl bg-primary/5 border border-primary/15 p-6 grid grid-cols-2 gap-y-5 gap-x-6">
      <div><p className="text-xs text-muted-foreground">Loan Amount</p><p className="text-xl font-bold">{fmt(p.amount)}</p></div>
      <div><p className="text-xs text-muted-foreground">Tenure</p><p className="text-xl font-bold">{p.tenure} months</p></div>
      <div><p className="text-xs text-muted-foreground">EMI</p><p className="text-2xl font-bold text-primary" data-testid="lj-review-emi">{fmt(p.emi)}/mo</p></div>
      <div><p className="text-xs text-muted-foreground">Interest Rate</p><p className="text-xl font-bold text-emerald-600">{p.rate}% p.a.</p></div>
      <div><p className="text-xs text-muted-foreground">Processing Fee</p><p className="text-xl font-bold">{p.feeTotal ? fmt(p.feeTotal) : lender.processingFee ?? "As per lender"}</p></div>
      <div><p className="text-xs text-muted-foreground">Amount you receive</p><p className="text-xl font-bold text-primary">{fmt(p.net)}</p></div>
    </div>
    <div className="rounded-2xl border border-border p-5">
      <Row k="Loan amount" v={fmt(p.amount)} /><Row k="Processing fee (incl. GST)" v={`− ${fmt(p.feeTotal)}`} /><Row k="Net disbursal" v={fmt(p.net)} accent />
    </div>
  </div>
);

export default ReviewStep;
