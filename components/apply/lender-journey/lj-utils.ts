export const fmt = (n: number | null | undefined) => (n == null || isNaN(n) ? "—" : `₹${Math.round(n).toLocaleString("en-IN")}`);

export const emiOf = (p: number, ratePct: number, n: number) => {
  const r = ratePct / 1200;
  if (!p || !n) return 0;
  if (!r) return p / n;
  return (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
};

export const feePctOf = (text?: string | null) => {
  const m = String(text ?? "").match(/(\d+(?:\.\d+)?)\s*%/);
  return m ? Number(m[1]) : 0;
};

export const aprOf = (netDisbursed: number, emi: number, n: number) => {
  if (!netDisbursed || !emi || !n) return 0;
  let lo = 0, hi = 1;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const pv = mid === 0 ? emi * n : (emi * (1 - Math.pow(1 + mid, -n))) / mid;
    if (pv > netDisbursed) lo = mid; else hi = mid;
  }
  return lo * 1200;
};

export const firstEmiDate = (day = 5) => {
  const d = new Date();
  const next = new Date(d.getFullYear(), d.getMonth() + (d.getDate() > 20 ? 2 : 1), day);
  return next;
};

export const schedule = (p: number, ratePct: number, n: number, start: Date) => {
  const r = ratePct / 1200, emi = emiOf(p, ratePct, n);
  let bal = p;
  return Array.from({ length: n }, (_, i) => {
    const interest = bal * r, principal = Math.min(bal, emi - interest);
    bal = Math.max(0, bal - principal);
    const date = new Date(start.getFullYear(), start.getMonth() + i, start.getDate());
    return { no: i + 1, date, emi, principal, interest, balance: bal };
  });
};

export type Plan = { amountInr: number; ratePct: number; tenureMonths: number; minTenureMonths: number; maxTenureMonths: number };

export const computePlan = (plan: Plan, tenure: number, feeText?: string | null) => {
  const amount = plan.amountInr ?? 0, rate = plan.ratePct ?? 0;
  const emi = emiOf(amount, rate, tenure);
  const feePct = feePctOf(feeText);
  const fee = (amount * feePct) / 100, gst = fee * 0.18;
  const totalPayable = emi * tenure;
  return { amount, rate, tenure, emi, fee, gst, feeTotal: fee + gst, net: amount - fee - gst, totalInterest: totalPayable - amount, totalPayable, apr: aprOf(amount - fee - gst, emi, tenure) };
};

export const field = "w-full h-11 px-4 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-70";
export const cardBox = "bg-card border border-border rounded-2xl p-5";
