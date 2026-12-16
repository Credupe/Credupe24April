import { Link } from "react-router-dom";
import { ArrowRight, Wallet, BarChart3, Link2, Headphones, ShieldCheck, Users2, UserPlus, FileCheck2, BadgeCheck, Share2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const BENEFITS = [
  { icon: Wallet, t: "Earn on every disbursal", d: "Transparent, versioned commission rate cards — earn on every loan disbursed through your referrals." },
  { icon: Users2, t: "Multiple lenders, one link", d: "Offer your customers loans from several banks and NBFCs from ₹50,000 to ₹15,00,000." },
  { icon: BarChart3, t: "Real-time tracking", d: "See every lead, application status, approval and disbursal live on your partner dashboard." },
  { icon: Link2, t: "Secure referral link & QR", d: "A tamper-proof link and QR code that credit every customer to you — even if they apply days later." },
  { icon: Headphones, t: "Dedicated support", d: "Our operations team follows up on your customers' applications and keeps you informed." },
  { icon: ShieldCheck, t: "Compliant & transparent", d: "RBI-aligned digital lending process, consent-based data sharing and clear payouts." },
];
const STEPS = [
  { icon: UserPlus, t: "Register", d: "Verify mobile and email, choose your partner type (individual or business)." },
  { icon: FileCheck2, t: "Complete KYC", d: "Upload documents, accept the NDA and referral agreement, add bank details." },
  { icon: BadgeCheck, t: "Get approved", d: "Our team verifies your profile and activates your Partner ID (e.g. CRP000001)." },
  { icon: Share2, t: "Refer & earn", d: "Share your link or refer customers from the dashboard. Earn when loans are disbursed." },
];
const FAQS = [
  { q: "Who can become a Credupe partner?", a: "Individuals (DSAs, financial advisors, chartered accountants, insurance agents) and businesses — sole proprietorships, partnership firms and private limited companies." },
  { q: "Is there any fee to join?", a: "No. Registration is free. Partners must never collect money from customers." },
  { q: "How is my commission calculated?", a: "Commission is earned on successful disbursement as per the active rate card (a percentage of the disbursed amount or a flat amount), visible in your dashboard's Earnings tab." },
  { q: "When are payouts made?", a: "Approved commissions are grouped into payout runs, verified by our finance team and paid to your registered bank account. Each payment carries a reference number." },
  { q: "How does the referral link credit me?", a: "Your link carries a secure partner token. When a customer opens it, registers and applies — even days later — the application is attributed to you. Attribution history is auditable." },
  { q: "Can I track my customers' applications?", a: "Yes. The partner dashboard shows each referred customer with a masked mobile number, application ID, amount, status and disbursal." },
];

const Cta = ({ testId }: { testId: string }) => (
  <Link to="/partner-gateway" className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-primary text-primary-foreground font-semibold hover:opacity-90" data-testid={testId}>Become a Credupe Partner <ArrowRight className="w-4 h-4" /></Link>
);

const BecomePartnerPage = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-20 [&>section]:py-10 [&>section]:md:py-14">
      <section className="gradient-hero rounded-3xl px-6 md:px-12 !py-14" data-testid="bp-hero">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Credupe Partner Programme</p>
        <h1 className="text-4xl md:text-5xl font-bold text-foreground mt-3 max-w-3xl leading-tight">Grow your business by helping customers find the right loan</h1>
        <p className="text-muted-foreground mt-4 max-w-2xl">Credupe is a digital Lending Service Provider connecting borrowers with RBI-regulated banks and NBFCs for individual unsecured loans. Partner with us to offer your network a simple, transparent loan journey — and earn on every disbursal.</p>
        <div className="mt-8 flex flex-wrap gap-3"><Cta testId="bp-hero-cta" /><Link to="/login" className="inline-flex items-center px-7 py-3.5 rounded-full border border-border bg-background font-semibold" data-testid="bp-login">Partner login</Link></div>
      </section>
      <section data-testid="bp-benefits"><h2 className="text-3xl md:text-4xl font-bold">Why partner with Credupe</h2>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{BENEFITS.map((b) => <div key={b.t} className="bg-card border border-border rounded-2xl p-6"><b.icon className="w-6 h-6 text-primary" /><p className="font-semibold mt-4">{b.t}</p><p className="text-sm text-muted-foreground mt-1.5">{b.d}</p></div>)}</div></section>
      <section data-testid="bp-process"><h2 className="text-3xl md:text-4xl font-bold">Partnership model & process</h2>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{STEPS.map((s, i) => <div key={s.t} className="bg-card border border-border rounded-2xl p-6"><span className="text-xs font-bold text-primary">STEP {i + 1}</span><s.icon className="w-6 h-6 text-primary mt-3" /><p className="font-semibold mt-3">{s.t}</p><p className="text-sm text-muted-foreground mt-1">{s.d}</p></div>)}</div></section>
      <section data-testid="bp-referral" className="grid lg:grid-cols-2 gap-8 items-center">
        <div><h2 className="text-3xl font-bold">How customer referral works</h2>
          <ol className="mt-5 space-y-3 text-sm text-muted-foreground list-decimal pl-5">
            <li>Share your secure referral link via WhatsApp, SMS, email or QR code — or add the customer from your dashboard.</li>
            <li>The customer lands on the Credupe application journey; your Partner ID is captured automatically.</li>
            <li>They verify their mobile, complete a short application and compare lender offers.</li>
            <li>The application is linked to you and visible in your dashboard through approval and disbursal.</li>
            <li>Commission accrues on disbursal and is paid through verified payout runs.</li>
          </ol></div>
        <div className="bg-card border border-border rounded-2xl p-6" data-testid="bp-tracking"><p className="font-semibold">Business tracking & partner support</p>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">{["Live funnel: leads → applications → approvals → disbursals", "Monthly trends, conversion ratio and business generated", "Earnings statement, rate cards and payout references", "Document & agreement status with renewal reminders", "Support from Credupe's operations team on every application"].map((x) => <li key={x} className="flex gap-2"><BadgeCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />{x}</li>)}</ul></div>
      </section>
      <section data-testid="bp-faqs"><h2 className="text-3xl md:text-4xl font-bold">Partner FAQs</h2>
        <Accordion type="single" collapsible className="mt-6 bg-card border border-border rounded-2xl px-5">{FAQS.map((f, i) => <AccordionItem key={f.q} value={`f${i}`} className="last:border-0"><AccordionTrigger className="text-left font-semibold" data-testid={`bp-faq-${i}`}>{f.q}</AccordionTrigger><AccordionContent className="text-sm text-muted-foreground">{f.a}</AccordionContent></AccordionItem>)}</Accordion></section>
      <section className="text-center" data-testid="bp-final-cta"><h2 className="text-3xl font-bold">Ready to start earning with Credupe?</h2><p className="text-muted-foreground mt-2 mb-6">Registration takes about 10 minutes.</p><Cta testId="bp-final-cta-btn" /></section>
      <Footer />
    </div>
  </div>
);

export default BecomePartnerPage;
