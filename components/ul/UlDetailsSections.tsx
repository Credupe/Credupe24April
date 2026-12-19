import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { credupeApi } from "@/lib/credupe-api";
import { UL_ELIGIBILITY, UL_DOCUMENTS, UL_CHARGES, UL_RATE_EXAMPLES } from "@/data/unsecuredLoanContent";
import { formatINR } from "./ul-utils";

const emi = (p: number, rate: number, n: number) => { const r = rate / 1200; return Math.round((p * r * (1 + r) ** n) / ((1 + r) ** n - 1)); };

export const UlEligibilityDocs = () => (
  <section data-testid="ul-eligibility-docs" className="grid lg:grid-cols-2 gap-8">
    <div>
      <h2 className="text-3xl font-bold text-foreground">Eligibility criteria</h2>
      <div className="mt-6 bg-card border border-border rounded-2xl divide-y divide-border" data-testid="ul-eligibility">
        {UL_ELIGIBILITY.map((e) => (
          <div key={e.label} className="flex justify-between gap-4 px-5 py-3 text-sm"><span className="text-muted-foreground">{e.label}</span><span className="font-medium text-foreground text-right">{e.value}</span></div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mt-3">Each lender applies its own credit policy. <Link to="/calculator/personal-loan-eligibility-calculator" className="text-primary underline">Check your eligibility</Link></p>
    </div>
    <div>
      <h2 className="text-3xl font-bold text-foreground">Documents usually required</h2>
      <div className="mt-6 grid sm:grid-cols-2 gap-4" data-testid="ul-documents">
        {([["Salaried", UL_DOCUMENTS.salaried], ["Self-employed", UL_DOCUMENTS.selfEmployed]] as const).map(([title, docs]) => (
          <div key={title} className="bg-card border border-border rounded-2xl p-5">
            <p className="font-semibold text-foreground mb-3">{title}</p>
            <ul className="space-y-2">{docs.map((d) => <li key={d} className="flex gap-2 text-sm text-muted-foreground"><CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />{d}</li>)}</ul>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground mt-3">Credupe only needs your basic details and PAN to match lenders. Documents are collected and verified by the lender you choose.</p>
    </div>
  </section>
);

export const UlRatesCharges = () => {
  const [lenders, setLenders] = useState<any[]>([]);
  useEffect(() => {
    const fetchLenders = (credupeApi as any).ul?.lenders;
    if (typeof fetchLenders === "function") {
      fetchLenders().then(setLenders).catch(() => setLenders([]));
    }
  }, []);
  return (
    <section data-testid="ul-rates-charges" className="space-y-8">
      <div>
        <h2 className="text-3xl md:text-4xl font-bold text-foreground">Interest rates, fees & charges</h2>
        <p className="text-muted-foreground text-sm mt-2">Typical market ranges for unsecured loans. Your exact terms appear in the lender's Key Fact Statement before you sign.</p>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-2xl divide-y divide-border" data-testid="ul-charges-table">
          {UL_CHARGES.map((c) => <div key={c.label} className="flex justify-between gap-4 px-5 py-3 text-sm"><span className="text-muted-foreground">{c.label}</span><span className="font-medium text-foreground text-right max-w-[60%]">{c.value}</span></div>)}
        </div>
        <div className="bg-card border border-border rounded-2xl overflow-hidden" data-testid="ul-emi-examples">
          <p className="px-5 pt-4 font-semibold text-foreground">Sample EMIs</p>
          <table className="w-full text-sm mt-2">
            <thead className="text-xs text-muted-foreground text-left"><tr><th className="px-5 py-2">Amount</th><th className="px-5 py-2">Rate</th><th className="px-5 py-2">Tenure</th><th className="px-5 py-2">EMI</th></tr></thead>
            <tbody>{UL_RATE_EXAMPLES.map((r) => <tr key={r.amount} className="border-t border-border"><td className="px-5 py-2">{formatINR(r.amount)}</td><td className="px-5 py-2">{r.rate}%</td><td className="px-5 py-2">{r.months} m</td><td className="px-5 py-2 font-semibold">{formatINR(emi(r.amount, r.rate, r.months))}</td></tr>)}</tbody>
          </table>
          <p className="px-5 py-3 text-[11px] text-muted-foreground">Illustrative only. <Link to="/calculator/personal-loan-emi-calculator" className="text-primary underline">Use the EMI calculator</Link></p>
        </div>
      </div>
      {lenders.length > 0 && (
        <div>
          <p className="font-semibold text-foreground mb-3">Lending partners on Credupe</p>
          <div className="overflow-x-auto border border-border rounded-2xl" data-testid="ul-lender-terms-table">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground"><tr>{["Lender", "Type", "Amount", "Rate range", "Processing fee", "Prepayment"].map((h) => <th key={h} className="px-4 py-2 font-medium">{h}</th>)}</tr></thead>
              <tbody>{lenders.map((l) => (
                <tr key={l.id} className="border-t border-border">
                  <td className="px-4 py-2 font-medium">{l.name}</td><td className="px-4 py-2">{l.type}</td>
                  <td className="px-4 py-2">{l.minAmountInr ? `${formatINR(l.minAmountInr)} – ${formatINR(l.maxAmountInr)}` : "As per lender"}</td>
                  <td className="px-4 py-2">{l.minRatePct ? `${l.minRatePct}% – ${l.maxRatePct}% p.a.` : "Shared by lender"}</td>
                  <td className="px-4 py-2">{l.processingFee ?? "As per lender"}</td><td className="px-4 py-2">{l.prepaymentCharges ?? "As per lender"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted-foreground mt-2">Terms as configured by each lender. Final rate depends on your credit assessment.</p>
        </div>
      )}
    </section>
  );
};
