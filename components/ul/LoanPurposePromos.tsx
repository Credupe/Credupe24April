import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const IMG = "https://static.prod-images.emergentagent.com/jobs/d68291fb-bd79-4460-bb90-73cb15a312c6/images/";
const PURPOSES = [
  { slug: "marriage", label: "Marriage Loan", img: "6e6592c7eba87e9b719c6b191664fec83f6b57f4efce48db9ad37f1b01604e68.jpeg", tint: "bg-rose-50" },
  { slug: "education", label: "Education Loan", img: "460da24d468e080fdb0ce02b9f9ad0833ab0512aa39dda80151b1283db17d43c.jpeg", tint: "bg-blue-50" },
  { slug: "home-renovation", label: "Home Renovation", img: "e0addcca6245324d8ec61d964e217d1a21662f432711c5734556400371190383.jpeg", tint: "bg-orange-50" },
  { slug: "medical", label: "Medical Loan", img: "4a1be3ab86caa1c738ac671906e4b8e773d9ac8703dc47a37bca3fa61aed2a10.jpeg", tint: "bg-red-50" },
  { slug: "travel", label: "Travel Loan", img: "1968fee34fa613094b211ea4467ad93d1350dad5033683454612bd4cf687fffd.jpeg", tint: "bg-teal-50" },
  { slug: "debt-consolidation", label: "Debt Consolidation", img: "3485affff28209d75bbc76c8858ca8d7d91aff9cd12f52cf5a434e29e1961c81.jpeg", tint: "bg-green-50" },
  { slug: "shopping", label: "Shopping Loan", img: "b7e07e3fac600b5c80118c0a4e6ae1356b39beb8d39080c71b8f36f461a2ed58.jpeg", tint: "bg-pink-50" },
  { slug: "business-personal-needs", label: "Business Needs", img: "6173cdae72ac29bc0ddb3d5ae559cb2738855daae481a94ea9d4e8072fca3a92.jpeg", tint: "bg-amber-50" },
];
const byslug = (s: string) => PURPOSES.find((p) => p.slug === s)!;

const BANNERS = [
  { slug: "marriage", bg: "from-[#7a0f1f] to-[#b3263a]", accent: "text-amber-300", kicker: "Make it memorable", title: "Marriage Loans for your big day", points: ["Cover venue, jewellery & travel", "Funds in as little as 48 hours*"] },
  { slug: "education", bg: "from-[#0b2a6b] to-[#1d4ed8]", accent: "text-sky-300", kicker: "Invest in learning", title: "Education Loans without collateral", points: ["Courses, certifications & fees", "Flexible tenure up to 60 months"] },
  { slug: "home-renovation", bg: "from-[#7c2d12] to-[#ea580c]", accent: "text-yellow-200", kicker: "Upgrade your space", title: "Home Renovation, done your way", points: ["Repairs, interiors & appliances", "Minimal documentation"] },
  { slug: "medical", bg: "from-[#0f3d3e] to-[#0f766e]", accent: "text-emerald-200", kicker: "When it matters most", title: "Medical Loans for emergencies", points: ["Quick approval for treatment", "No hospital tie-up needed"] },
];

const OFFERS = [
  { tag: "TRAVEL", slug: "travel", title: "Plan the trip you've been dreaming of", points: ["Flights, stays & experiences", "Repay in easy EMIs", "Instant online process"], cta: "Explore Travel Loan", bar: "border-l-teal-500" },
  { tag: "DEBT CONSOLIDATION", slug: "debt-consolidation", title: "Combine your dues into one simple EMI", points: ["Close high-interest card dues", "One lender, one date", "Can help improve your credit habits"], cta: "Consolidate Now", bar: "border-l-green-500" },
  { tag: "CALCULATOR", href: "/calculator/personal-loan-emi-calculator", title: "Know your EMI before you apply", points: ["Adjust amount, rate & tenure", "See interest vs principal", "Plan a comfortable budget"], cta: "Calculate EMI", bar: "border-l-blue-500" },
  { tag: "ELIGIBILITY", href: "/calculator/personal-loan-eligibility-calculator", title: "Check how much you could borrow", points: ["Based on income & existing EMIs", "No impact on credit score", "Takes under a minute"], cta: "Check Eligibility", bar: "border-l-violet-500" },
];

const Icon = ({ slug, size = "w-20 h-20" }: { slug: string; size?: string }) => (
  <img src={IMG + byslug(slug).img} alt={byslug(slug).label} loading="lazy" className={`${size} object-contain mix-blend-multiply`} />
);

const LoanPurposePromos = ({ blocked }: { blocked: boolean }) => {
  const nav = useNavigate();
  const { toast } = useToast();
  const track = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const apply = (slug: string) => blocked
    ? toast({ title: "Application in progress", description: "You already have an application in progress. Please withdraw your current application to raise a fresh application." })
    : nav(`/apply?purpose=${slug}`);
  const scrollTo = (i: number) => {
    const el = track.current; if (!el) return;
    const n = (i + BANNERS.length) % BANNERS.length;
    el.scrollTo({ left: (el.children[n] as HTMLElement).offsetLeft - el.offsetLeft, behavior: "smooth" });
    setIdx(n);
  };
  const onScroll = () => {
    const el = track.current; if (!el) return;
    const w = (el.children[0] as HTMLElement).offsetWidth + 20;
    setIdx(Math.round(el.scrollLeft / w));
  };

  return (
    <div className="mt-12 space-y-12" data-testid="loan-purpose-promos">
      <section>
        <div className="flex items-end justify-between mb-5">
          <div><h2 className="text-lg font-bold tracking-wide uppercase text-foreground">Recommended for you</h2><p className="text-sm text-muted-foreground">Personal loans for every plan in life</p></div>
          <div className="hidden md:flex gap-2">
            <button onClick={() => scrollTo(idx - 1)} className="w-10 h-10 rounded-full border border-border bg-card flex items-center justify-center hover:border-primary transition-colors" data-testid="promo-carousel-prev"><ChevronLeft className="w-4 h-4" /></button>
            <button onClick={() => scrollTo(idx + 1)} className="w-10 h-10 rounded-full border border-border bg-card flex items-center justify-center hover:border-primary transition-colors" data-testid="promo-carousel-next"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
        <div ref={track} onScroll={onScroll} className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-testid="promo-carousel">
          {BANNERS.map((b) => (
            <div key={b.slug} className={`snap-start shrink-0 w-[88%] md:w-[48%] rounded-3xl bg-gradient-to-br ${b.bg} text-white p-7 relative overflow-hidden min-h-[240px]`} data-testid={`promo-banner-${b.slug}`}>
              <div className="relative z-10 max-w-[60%]">
                <p className={`text-sm italic font-semibold ${b.accent}`}>{b.kicker}</p>
                <h3 className="text-2xl font-bold leading-tight mt-1">{b.title}</h3>
                <ul className="mt-3 space-y-1 text-sm text-white/90">{b.points.map((p) => <li key={p}>• {p}</li>)}</ul>
                <button onClick={() => apply(b.slug)} className="mt-5 inline-flex items-center gap-1.5 bg-white text-gray-900 font-semibold text-sm px-5 py-2.5 rounded-full hover:gap-2.5 transition-[gap]" data-testid={`promo-banner-apply-${b.slug}`}>Apply Now <ArrowRight className="w-4 h-4" /></button>
              </div>
              <div className="absolute right-4 bottom-4 w-40 h-40 md:w-48 md:h-48 rounded-full bg-white/95 flex items-center justify-center shadow-2xl"><Icon slug={b.slug} size="w-32 h-32 md:w-40 md:h-40" /></div>
            </div>
          ))}
        </div>
        <div className="flex justify-center gap-2 mt-4">{BANNERS.map((b, i) => <button key={b.slug} onClick={() => scrollTo(i)} aria-label={`Slide ${i + 1}`} className={`h-2 rounded-full transition-[width,background-color] ${i === idx ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30"}`} data-testid={`promo-dot-${i}`} />)}</div>
      </section>

      <section className="bg-card border border-border rounded-3xl p-6 md:p-8" data-testid="explore-loans">
        <h2 className="text-lg font-bold tracking-wide uppercase text-foreground mb-6">Explore personal loans</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
          {PURPOSES.map((p) => (
            <button key={p.slug} onClick={() => apply(p.slug)} className="group flex flex-col items-center text-center gap-3" data-testid={`explore-${p.slug}`}>
              <span className={`w-24 h-24 rounded-2xl ${p.tint} dark:bg-slate-100 flex items-center justify-center transition-transform group-hover:-translate-y-1`}><Icon slug={p.slug} /></span>
              <span className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">{p.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section data-testid="handpicked-offers">
        <h2 className="text-2xl font-bold text-foreground">Personalised Offers</h2>
        <p className="text-sm text-muted-foreground mb-5">Handpicked for your credit needs</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {OFFERS.map((o) => (
            <div key={o.tag} className={`bg-card border border-border border-l-4 ${o.bar} rounded-2xl p-6 flex flex-col`} data-testid={`offer-${o.tag.toLowerCase().replace(/\s+/g, "-")}`}>
              <span className="self-start text-[11px] font-bold tracking-wide px-2.5 py-1 rounded-md bg-primary/10 text-primary">{o.tag}</span>
              {o.slug && <div className="mt-4"><Icon slug={o.slug} size="w-14 h-14" /></div>}
              <h3 className="text-lg font-bold text-foreground mt-4 leading-snug">{o.title}</h3>
              <ul className="mt-3 space-y-2 flex-1">{o.points.map((p) => <li key={p} className="flex gap-2 text-sm text-muted-foreground"><CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />{p}</li>)}</ul>
              <button onClick={() => (o.href ? nav(o.href) : apply(o.slug!))} className="mt-6 inline-flex items-center justify-between gap-2 bg-primary text-primary-foreground font-semibold text-sm px-5 py-3 rounded-xl hover:opacity-90 transition-opacity" data-testid={`offer-cta-${o.tag.toLowerCase().replace(/\s+/g, "-")}`}>{o.cta}<ArrowRight className="w-4 h-4" /></button>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-4">*Loan approval, amount, rate and disbursal time are subject to lender terms and eligibility.</p>
      </section>
    </div>
  );
};

export default LoanPurposePromos;
