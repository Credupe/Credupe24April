import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

const loanIllustration = "/assets/loan-illustration.png";
const points = ["One application for every personal need", "Compare indicative offers from multiple banks & NBFCs", "Free credit check with your consent — no impact on approval"];

const LaunchingBanner = () => (
  <div className="flex justify-center pt-2 pb-10 md:pb-12 relative z-20">
    <motion.div
      initial={{ opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 100, damping: 12, delay: 0.05 }}
      className="relative flex flex-col items-center justify-center select-none py-6"
    >
      {/* Background thin circle ring */}
      <div className="absolute w-[220px] h-[220px] md:w-[260px] md:h-[260px] border-2 border-[hsl(var(--primary))]/25 rounded-full z-0 pointer-events-none" />

      {/* Top-Left purple rays */}
      <div className="absolute left-[18%] top-[12px] flex gap-1.5 -rotate-[30deg] z-0 pointer-events-none">
        <span className="w-1.5 h-3.5 bg-[hsl(var(--primary))]/70 rounded-full" />
        <span className="w-1.5 h-5 bg-[hsl(var(--primary))] rounded-full -translate-y-1" />
        <span className="w-1.5 h-3.5 bg-[hsl(var(--primary))]/70 rounded-full" />
      </div>

      {/* Top-Right purple rays */}
      <div className="absolute right-[18%] top-[12px] flex gap-1.5 rotate-[30deg] z-0 pointer-events-none">
        <span className="w-1.5 h-3.5 bg-[hsl(var(--primary))]/70 rounded-full" />
        <span className="w-1.5 h-5 bg-[hsl(var(--primary))] rounded-full -translate-y-1" />
        <span className="w-1.5 h-3.5 bg-[hsl(var(--primary))]/70 rounded-full" />
      </div>

      {/* Top Block: WE ARE */}
      <div className="relative z-10 -mb-2 transform -skew-x-[10deg] bg-background border border-[hsl(var(--primary))]/50 px-6 py-1.5 rounded-full shadow-sm">
        <span className="block text-[hsl(var(--primary))] text-xs md:text-sm font-black uppercase tracking-[0.25em] skew-x-[10deg] leading-none">
          WE ARE
        </span>
      </div>

      {/* Middle Block: LAUNCHING */}
      <div className="relative z-20 transform -skew-x-[10deg] bg-gradient-to-r from-[hsl(var(--primary))] via-[hsl(var(--purple-accent))] to-[hsl(var(--primary))] px-8 py-3.5 md:px-12 md:py-4 rounded-2xl shadow-[0_10px_25px_rgba(139,92,246,0.35)] border border-white/10 flex items-center justify-center">
        <span className="text-white text-3xl md:text-5xl font-black italic uppercase tracking-widest skew-x-[10deg] drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)] leading-none">
          LAUNCHING
        </span>
      </div>

      {/* Bottom Block: SOON! */}
      <div className="relative z-10 -mt-2.5 ml-16 transform -skew-x-[10deg] bg-amber-400 border border-amber-300 px-6 py-2 md:px-8 md:py-3 rounded-xl shadow-[0_6px_16px_rgba(245,158,11,0.3)] flex items-center justify-center">
        <span className="text-slate-950 text-xl md:text-3xl font-black italic uppercase tracking-widest skew-x-[10deg] leading-none">
          SOON!
        </span>

        {/* Right yellow rays */}
        <div className="absolute -right-6 top-1/2 -translate-y-1/2 flex gap-1 rotate-[45deg] scale-75 pointer-events-none">
          <span className="w-1.5 h-3.5 bg-amber-400 rounded-full" />
          <span className="w-1.5 h-4.5 bg-amber-400 rounded-full -translate-y-0.5" />
          <span className="w-1.5 h-3.5 bg-amber-400 rounded-full" />
        </div>
      </div>

      {/* Bottom-left yellow rays */}
      <div className="absolute left-[4%] bottom-[14px] flex gap-1 rotate-[35deg] scale-75 pointer-events-none">
        <span className="w-1.5 h-3.5 bg-amber-400 rounded-full" />
        <span className="w-1.5 h-4.5 bg-amber-400 rounded-full -translate-y-0.5" />
        <span className="w-1.5 h-3.5 bg-amber-400 rounded-full" />
      </div>
    </motion.div>
  </div>
);

const UnsecuredHero = () => (
  <section className="gradient-hero relative overflow-hidden w-full" data-testid="ul-hero">
    <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-20 pt-8 pb-12 md:pt-10 md:pb-16">
      <LaunchingBanner />
      <div className="grid lg:grid-cols-2 gap-10 items-center">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary bg-primary/10 px-3 py-1.5 rounded-full">
          <ShieldCheck className="w-3.5 h-3.5" /> Individual Unsecured Loans
        </span>
        <h1 className="mt-5 text-4xl md:text-5xl lg:text-6xl font-bold text-foreground leading-[1.05]" data-testid="ul-hero-title">
          India's Trusted Platform for{" "}
          <span className="bg-gradient-to-r from-[#5b2fd1] to-[#9b6ad6] bg-clip-text text-transparent">Consumer Loans</span>
        </h1>
        <p className="mt-4 text-xl md:text-2xl font-bold text-black dark:text-white" data-testid="ul-hero-subtitle">One Loan. Every Purpose.</p>
        <p className="mt-4 text-muted-foreground max-w-xl">
          Marriage, home renovation, education, travel, medical or any other personal need — apply once and compare lenders side by side.
        </p>
        <ul className="mt-6 space-y-2">
          {points.map((p) => (
            <li key={p} className="flex items-center gap-2 text-sm text-foreground"><CheckCircle2 className="w-4 h-4 text-primary shrink-0" />{p}</li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/apply" data-testid="ul-hero-apply-now" className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-opacity">
            Apply Now <ArrowRight className="w-4 h-4" />
          </Link>
          <a href="#loan-purposes" data-testid="ul-hero-explore" className="inline-flex items-center gap-2 px-7 py-3 rounded-full border border-border bg-background text-foreground font-semibold hover:bg-muted transition-colors">
            Explore Loan Options
          </a>
        </div>
      </motion.div>
      <motion.img initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.1 }}
        src={loanIllustration} alt="Individual unsecured loans" className="w-full max-w-lg mx-auto" />
      </div>
    </div>
  </section>
);

export default UnsecuredHero;
