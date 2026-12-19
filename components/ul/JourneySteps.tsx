import { Smartphone, UserRound, Wallet, ShieldCheck, Scale, Landmark } from "lucide-react";

const steps = [
  { icon: Smartphone, title: "Verify mobile", desc: "Quick OTP — resume anytime" },
  { icon: UserRound, title: "Basic details", desc: "Name, DOB, email & PAN" },
  { icon: Wallet, title: "Loan requirement", desc: "Amount, purpose & tenure" },
  { icon: ShieldCheck, title: "Credit check", desc: "With your explicit consent" },
  { icon: Scale, title: "Compare offers", desc: "Indicative offers side by side" },
  { icon: Landmark, title: "Continue with lender", desc: "Finish digitally on lender's platform" },
];

const JourneySteps = () => (
  <section data-testid="journey-steps">
    <h2 className="text-3xl md:text-4xl font-bold text-foreground">How it works</h2>
    <p className="text-muted-foreground mt-2 text-sm">A short Credupe journey — the lender completes verification, approval and disbursement.</p>
    <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-6 gap-4">
      {steps.map((s, i) => (
        <div key={s.title} className="bg-card border border-border rounded-2xl p-5">
          <span className="text-xs font-bold text-primary">STEP {i + 1}</span>
          <s.icon className="w-6 h-6 text-primary mt-3" />
          <p className="font-semibold text-foreground mt-3">{s.title}</p>
          <p className="text-xs text-muted-foreground mt-1">{s.desc}</p>
        </div>
      ))}
    </div>
  </section>
);

export default JourneySteps;
