import { useEffect, useState } from "react";
import { Info, Landmark } from "lucide-react";
import { Link } from "react-router-dom";
import { credupeApi } from "@/lib/credupe-api";

const TrustStrip = () => {
  const [lenders, setLenders] = useState<any[]>([]);
  useEffect(() => {
    const fetchLenders = (credupeApi as any).ul?.lenders;
    if (typeof fetchLenders === "function") {
      fetchLenders().then(setLenders).catch(() => setLenders([]));
    }
  }, []);
  return (
    <section data-testid="trust-disclosure-strip" className="!py-0">
      <div className="bg-muted/60 border border-border rounded-2xl px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-3 text-xs text-muted-foreground">
        <div className="flex items-start gap-2 lg:max-w-xl">
          <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <p>
            <span className="font-semibold text-foreground">Credupe is a Lending Service Provider (LSP), not a lender.</span> Loans are sanctioned and disbursed solely by our partner
            banks and NBFCs. No money is collected by or routed through Credupe.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <Landmark className="w-4 h-4" />
          <span className="font-medium text-foreground">Live lending partners:</span>
          {lenders.length ? lenders.map((l) => <span key={l.id} className="px-2 py-0.5 rounded-full bg-background border border-border" data-testid="trust-lender-name">{l.name}</span>) : <span>Being onboarded</span>}
          <Link to="/terms-and-conditions" className="underline hover:text-primary ml-2" data-testid="fair-practices-link">Fair Practices Code</Link>
          <a href="mailto:grievance@credupe.com" className="underline hover:text-primary" data-testid="grievance-link">Grievance: grievance@credupe.com</a>
        </div>
      </div>
    </section>
  );
};

export default TrustStrip;
