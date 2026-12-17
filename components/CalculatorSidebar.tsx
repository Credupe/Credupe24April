import { Link } from "react-router-dom";
import { Calculator, ChevronRight, CreditCard, BadgeCheck } from "lucide-react";

const calculators = [
  { name: "Personal Loan EMI Calculator", icon: CreditCard, href: "/calculator/personal-loan-emi-calculator", slug: "personal-loan-emi-calculator" },
  { name: "Personal Loan Eligibility Calculator", icon: BadgeCheck, href: "/calculator/personal-loan-eligibility-calculator", slug: "personal-loan-eligibility-calculator" },
];

interface CalculatorSidebarProps {
  activeSlug?: string;
}

const CalculatorSidebar = ({ activeSlug }: CalculatorSidebarProps) => (
  <aside className="bg-card border border-border rounded-2xl p-5 h-fit sticky top-24" data-testid="calculator-quick-nav">
    <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
      <Calculator className="w-4 h-4 text-primary" />
      Quick Navigation
    </h3>
    <div className="space-y-1">
      {calculators.map((c) => {
        const Icon = c.icon;
        const isActive = activeSlug === c.slug;
        return (
          <Link
            key={c.name}
            to={c.href}
            data-testid={`quick-nav-${c.slug}`}
            className={`flex items-center gap-2.5 px-3 py-3 rounded-xl text-sm transition-colors group ${
              isActive ? "bg-primary/10 text-primary font-medium" : "text-foreground hover:bg-accent/50 hover:text-primary"
            }`}
          >
            <Icon className={`w-4 h-4 flex-shrink-0 transition-colors ${isActive ? "text-primary" : "text-muted-foreground group-hover:text-primary"}`} />
            <span className="text-sm leading-tight">{c.name}</span>
            <ChevronRight className={`w-3.5 h-3.5 ml-auto flex-shrink-0 transition-opacity ${isActive ? "text-primary opacity-100" : "text-muted-foreground opacity-0 group-hover:opacity-100"}`} />
          </Link>
        );
      })}
    </div>
  </aside>
);

export default CalculatorSidebar;
