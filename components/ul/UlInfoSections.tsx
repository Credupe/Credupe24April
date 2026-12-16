import { ShieldOff, Zap, CalendarRange, FileCheck2, Scale, Layers, Lightbulb, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { UL_FEATURES, UL_TIPS } from "@/data/unsecuredLoanContent";

const ICONS: Record<string, LucideIcon> = { ShieldOff, Zap, CalendarRange, FileCheck2, Scale, Layers };

export const UlIntro = () => (
  <section data-testid="ul-what-is" className="grid lg:grid-cols-[1.2fr_1fr] gap-10 items-start">
    <div>
      <h2 className="text-3xl md:text-4xl font-bold text-foreground">What is an Individual Unsecured Loan?</h2>
      <div className="mt-4 space-y-4 text-muted-foreground leading-relaxed">
        <p>An individual unsecured loan — commonly called a <b className="text-foreground">personal loan</b> — is credit offered by banks and NBFCs to individuals without any collateral. Instead of an asset, lenders look at your income, existing obligations and credit history to decide how much to lend and at what rate.</p>
        <p>These loans come with a fixed interest rate and fixed monthly EMIs, so repayment is easy to plan. The money can be used for almost any legitimate personal need — a wedding, home renovation, education fees, a holiday, medical treatment, a big purchase or paying off expensive debt.</p>
        <p><b className="text-foreground">Credupe</b> brings all of these needs into a single application. Tell us what you need once, give consent for a credit check, and compare indicative offers from multiple RBI-regulated lenders before you choose.</p>
      </div>
    </div>
    <div className="bg-card border border-border rounded-2xl p-6 space-y-3" data-testid="ul-at-a-glance">
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">At a glance</p>
      {[["Loan amount", "₹50,000 – ₹15,00,000"], ["Tenure", "6 – 60 months"], ["Interest", "Fixed, from ~10.49% p.a.*"], ["Collateral", "Not required"], ["Credupe fee", "₹0 for customers"], ["Disbursal", "Directly by lender to your bank"]].map(([k, v]) => (
        <div key={k} className="flex justify-between border-b border-border last:border-0 pb-2 text-sm"><span className="text-muted-foreground">{k}</span><span className="font-semibold text-foreground">{v}</span></div>
      ))}
      <p className="text-[11px] text-muted-foreground">*Indicative market range. Actual rates are decided by the lender based on your profile.</p>
    </div>
  </section>
);

export const UlFeatures = () => (
  <section data-testid="ul-features">
    <h2 className="text-3xl md:text-4xl font-bold text-foreground">Features & benefits</h2>
    <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {UL_FEATURES.map((f) => {
        const Icon = ICONS[f.icon];
        return (
          <div key={f.title} className="bg-card border border-border rounded-2xl p-6 hover:border-primary/40 transition-colors">
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Icon className="w-5 h-5" /></div>
            <p className="font-semibold text-foreground mt-4">{f.title}</p>
            <p className="text-sm text-muted-foreground mt-1.5">{f.desc}</p>
          </div>
        );
      })}
    </div>
  </section>
);

export const UlTips = () => (
  <section data-testid="ul-tips">
    <h2 className="text-3xl md:text-4xl font-bold text-foreground">Tips to improve your approval chances</h2>
    <div className="mt-8 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
      {UL_TIPS.map((t) => (
        <div key={t.title} className="flex gap-3 bg-card border border-border rounded-2xl p-5">
          <Lightbulb className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div><p className="font-semibold text-foreground">{t.title}</p><p className="text-sm text-muted-foreground mt-1">{t.desc}</p></div>
        </div>
      ))}
    </div>
    <div className="mt-8 rounded-2xl bg-primary text-primary-foreground p-8 flex flex-col md:flex-row md:items-center justify-between gap-4" data-testid="ul-cta-banner">
      <div><p className="text-2xl font-bold">Ready to compare lenders?</p><p className="opacity-90 text-sm mt-1">One application · ₹50,000 to ₹15,00,000 · no fee to you</p></div>
      <Link to="/apply" className="inline-flex justify-center px-7 py-3 rounded-full bg-background text-foreground font-semibold hover:opacity-90" data-testid="ul-cta-apply">Apply Now</Link>
    </div>
  </section>
);
