import { useEffect, useState } from "react";
import { Zap, FileCheck2, CalendarRange, ArrowRight, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { credupeApi } from "@/lib/credupe-api";

const ICONS = [Zap, FileCheck2, CalendarRange];

const PromoBanner = () => {
  const [p, setP] = useState<any>(null);
  useEffect(() => { credupeApi.ul.promo().then(setP).catch(() => setP(null)); }, []);
  if (!p?.enabled) return null;
  return (
    <div className="mt-6 relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-[hsl(258_60%_40%)] text-primary-foreground p-6 md:p-8" data-testid="promo-banner">
      <Sparkles className="absolute -right-6 -top-6 w-40 h-40 opacity-10" />
      <p className="text-xs uppercase tracking-widest opacity-80">Personal Loan offer</p>
      <h2 className="text-2xl md:text-3xl font-bold mt-1 max-w-2xl" data-testid="promo-banner-title">{p.title}</h2>
      <div className="flex flex-wrap gap-3 mt-4">
        {(p.benefits ?? []).map((b: string, i: number) => { const I = ICONS[i % 3]; return <span key={b} className="inline-flex items-center gap-2 text-sm bg-white/15 rounded-full px-3 py-1.5"><I className="w-4 h-4" />{b}</span>; })}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <Link to="/apply" className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-background text-foreground font-semibold hover:opacity-90" data-testid="promo-banner-apply">Apply Now <ArrowRight className="w-4 h-4" /></Link>
        <span className="text-xs opacity-80" data-testid="promo-banner-disclaimer">{p.disclaimer}</span>
      </div>
    </div>
  );
};

export default PromoBanner;
