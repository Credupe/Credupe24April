import { Check } from "lucide-react";

const LABELS = ["Plan", "Eligibility", "Digital KYC", "Review", "Sign & AutoPay"];
export const stageOf = (step: number) => (step <= 2 ? step : step <= 4 ? 3 : step - 1);

const LJStepper = ({ step, done }: { step: number; done: boolean }) => {
  const stage = done ? 6 : stageOf(step);
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" data-testid="lj-stepper">
      {LABELS.map((l, i) => {
        const n = i + 1, complete = n < stage, active = n === stage;
        return (
          <div key={l} className="flex items-center gap-2 shrink-0">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${complete || active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {complete ? <Check className="w-3.5 h-3.5" /> : n}
            </span>
            <span className={`text-sm ${active ? "text-primary font-semibold" : "text-muted-foreground"}`}>{l}</span>
            {n < LABELS.length && <span className={`w-8 h-0.5 rounded ${complete ? "bg-primary" : "bg-border"}`} />}
          </div>
        );
      })}
    </div>
  );
};

export default LJStepper;
