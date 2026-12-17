import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

const loanIllustration = "/assets/loan-illustration.png";
const points = ["One application for every personal need", "Compare indicative offers from multiple banks & NBFCs", "Free credit check with your consent — no impact on approval"];

const UnsecuredHero = () => (
  <section className="gradient-hero relative overflow-hidden rounded-3xl" data-testid="ul-hero">
    <div className="grid lg:grid-cols-2 gap-10 items-center px-6 md:px-12 py-12 md:py-16">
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
        <div className="mt-6 inline-flex items-baseline gap-2 bg-card border border-border rounded-2xl px-5 py-3 shadow-sm" data-testid="ul-hero-loan-range">
          <span className="text-xs text-muted-foreground uppercase tracking-wider">Loan range</span>
          <span className="text-2xl md:text-3xl font-bold text-foreground">₹50,000 – ₹15,00,000</span>
        </div>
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
  </section>
);

export default UnsecuredHero;
