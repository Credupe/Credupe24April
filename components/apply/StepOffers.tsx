import { useState } from "react";
import { Landmark, Info } from "lucide-react";
import { credupeApi } from "@/lib/credupe-api";
import { PrimaryButton, ErrorBox } from "./ApplyStepper";
import { formatINR } from "@/components/ul/ul-utils";

const GROUPS = [
  { key: "ELIGIBLE", title: "Eligible lenders", tone: "text-green-600" },
  { key: "NEEDS_INFO", title: "Lenders that may need more information", tone: "text-amber-600" },
  { key: "INELIGIBLE", title: "Not eligible right now", tone: "text-muted-foreground" },
];

const OfferCard = ({ o, onSelect, selecting }: { o: any; onSelect: () => void; selecting: boolean }) => {
  const [open, setOpen] = useState(false);
  const l = o.lender ?? {};
  const rate = o.rateMinPct != null ? `${o.rateMinPct}%${o.rateMaxPct && o.rateMaxPct !== o.rateMinPct ? ` – ${o.rateMaxPct}%` : ""} p.a.` : null;
  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col" data-testid={`offer-card-${l.slug}`}>
      <div className="flex items-center gap-3">
        {l.logoUrl ? <img src={l.logoUrl} alt={l.name} className="w-10 h-10 rounded-lg object-contain bg-white" /> : <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Landmark className="w-5 h-5" /></div>}
        <div><p className="font-semibold text-foreground">{l.name}</p><p className="text-xs text-muted-foreground">{l.type}</p></div>
      </div>
      {rate ? (
        <div className="grid grid-cols-2 gap-3 mt-4 text-sm">
          <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Indicative amount</p><p className="font-semibold">{formatINR(o.amountInr)}</p></div>
          <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Rate range</p><p className="font-semibold">{rate}</p></div>
          <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Tenure</p><p className="font-semibold">{o.tenureMonths} months</p></div>
          <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Est. EMI</p><p className="font-semibold">{formatINR(o.emiInr)}</p></div>
        </div>
      ) : <p className="mt-4 text-sm text-muted-foreground">This lender shares terms on its own platform.</p>}
      <p className="text-xs text-muted-foreground mt-3">Fees: {o.fees ?? l.processingFee ?? "As per lender"}</p>
      {o.reasons?.length > 0 && <ul className="mt-2 text-xs text-muted-foreground list-disc pl-4">{o.reasons.map((r: string) => <li key={r}>{r}</li>)}</ul>}
      <button className="text-xs text-primary mt-3 text-left" onClick={() => setOpen(!open)} data-testid={`offer-details-${l.slug}`}>{open ? "Hide details" : "View details"}</button>
      {open && <div className="text-xs text-muted-foreground mt-2 space-y-1"><p>Prepayment: {l.prepaymentCharges ?? "As per lender"}</p><p>Other charges: {l.otherCharges ?? "As per lender"}</p><p>{l.terms}</p></div>}
      {o.eligibility !== "INELIGIBLE" && (
        <PrimaryButton testId={`offer-select-${l.slug}`} className="mt-4 w-full" onClick={onSelect} loading={selecting}>
          {rate ? "Proceed with this lender" : "Proceed to Lender"}
        </PrimaryButton>
      )}
    </div>
  );
};

const StepOffers = ({ detail, onSelected }: { detail: any; onSelected: (d: any) => void }) => {
  const [selecting, setSelecting] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const select = async (offerId: string) => {
    if (!consent) { setErrors(["Please consent to share your details with the selected lender"]); return; }
    setErrors([]); setSelecting(offerId);
    try { onSelected(await credupeApi.ul.select(detail.application.id, offerId)); }
    catch (e: any) { setErrors(e.messages ?? [e.message]); } finally { setSelecting(null); }
  };
  return (
    <div className="space-y-6" data-testid="step-offers">
      <div>
        <h2 className="text-xl font-bold text-foreground">Compare your indicative offers</h2>
        <p className="text-sm text-muted-foreground mt-1">These are indicative only and not a sanction. Final terms, approval and disbursement are decided by the lender.</p>
      </div>
      {detail.bureau && (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm" data-testid="offers-bureau-summary">
          <Info className="w-4 h-4 text-primary" />
          <span>Credit score <b data-testid="offers-credit-score">{detail.bureau.score ?? "—"}</b> {detail.bureau.category && <span className="text-muted-foreground">· {detail.bureau.category}</span>}</span>
        </div>
      )}
      {GROUPS.map((g) => {
        const list = detail.offers.filter((o: any) => o.eligibility === g.key);
        if (!list.length) return null;
        return (
          <div key={g.key}>
            <h3 className={`text-sm font-semibold mb-3 ${g.tone}`}>{g.title} ({list.length})</h3>
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">{list.map((o: any) => <OfferCard key={o.id} o={o} selecting={selecting === o.id} onSelect={() => select(o.id)} />)}</div>
          </div>
        );
      })}
      {!detail.offers.length && <p className="text-sm text-muted-foreground" data-testid="offers-empty">No lenders are live right now. Our team will reach out to you.</p>}
      <label className="flex items-start gap-3 text-sm cursor-pointer">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 accent-[hsl(var(--primary))]" data-testid="offers-share-consent-checkbox" />
        <span>I consent to Credupe sharing my application details only with the lender I select, so it can process my application.</span>
      </label>
      <ErrorBox messages={errors} />
    </div>
  );
};

export default StepOffers;
