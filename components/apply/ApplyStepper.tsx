import { Check } from "lucide-react";

export const APPLY_STEPS = ["Mobile OTP", "Basic Details", "Loan Requirement", "Credit Check", "Compare Offers", "Lender Journey"];

export const Field = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (
  <label className="block">
    <span className="text-sm font-medium text-foreground">{label}</span>
    <div className="mt-1.5">{children}</div>
    {hint && <span className="text-xs text-muted-foreground mt-1 block">{hint}</span>}
  </label>
);

export const inputCls = "w-full h-11 px-3.5 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-[box-shadow,border-color]";

export const PrimaryButton = ({ children, loading, testId, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; testId: string }) => (
  <button {...rest} data-testid={testId} disabled={rest.disabled || loading}
    className={`inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity ${rest.className ?? ""}`}>
    {loading ? "Please wait…" : children}
  </button>
);

export const ErrorBox = ({ messages }: { messages: string[] }) =>
  messages.length ? (
    <div className="rounded-lg border border-destructive/30 bg-destructive/5 text-destructive text-sm px-4 py-3 space-y-0.5" data-testid="apply-error">
      {messages.map((m) => <p key={m}>{m}</p>)}
    </div>
  ) : null;

const ApplyStepper = ({ current }: { current: number }) => (
  <div data-testid="apply-stepper">
    <div className="flex items-center justify-between mb-2 text-xs text-muted-foreground">
      <span>Step {current} of {APPLY_STEPS.length} · {APPLY_STEPS[current - 1]}</span>
      <span data-testid="apply-progress-pct">{Math.round(((current - 1) / (APPLY_STEPS.length - 1)) * 100)}% complete</span>
    </div>
    <div className="flex gap-1.5">
      {APPLY_STEPS.map((s, i) => (
        <div key={s} className="flex-1">
          <div className={`h-1.5 rounded-full transition-colors ${i + 1 <= current ? "bg-primary" : "bg-muted"}`} />
          <div className="hidden md:flex items-center gap-1 mt-2 text-[11px]">
            {i + 1 < current ? <Check className="w-3 h-3 text-primary" /> : <span className="w-3 h-3 rounded-full border border-border inline-block" />}
            <span className={i + 1 <= current ? "text-foreground font-medium" : "text-muted-foreground"}>{s}</span>
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default ApplyStepper;
