import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, RefreshCw, AlertTriangle, Radio, Database, LineChart } from "lucide-react";

const STAGES = [
  { label: "Connecting to the credit bureau", icon: Radio },
  { label: "Fetching your credit information", icon: Database },
  { label: "Analysing your credit profile", icon: LineChart },
];
const BANDS = [
  { min: 300, max: 549, label: "Very Poor", color: "#ef4444" },
  { min: 550, max: 649, label: "Poor", color: "#f97316" },
  { min: 650, max: 699, label: "Fair", color: "#eab308" },
  { min: 700, max: 749, label: "Good", color: "#22c55e" },
  { min: 750, max: 900, label: "Excellent", color: "#16a34a" },
];
export const bandFor = (s: number) => BANDS.find((b) => s >= b.min && s <= b.max) ?? BANDS[0];

const polar = (deg: number, r = 80) => { const a = ((deg - 180) * Math.PI) / 180; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; };
const arc = (from: number, to: number) => { const [x1, y1] = polar(from); const [x2, y2] = polar(to); return `M ${x1} ${y1} A 80 80 0 0 1 ${x2} ${y2}`; };
const toDeg = (s: number) => ((Math.min(900, Math.max(300, s)) - 300) / 600) * 180;

export const ScoreGauge = ({ score }: { score: number }) => {
  const [shown, setShown] = useState(300);
  useEffect(() => {
    let raf = 0; const start = performance.now();
    const tick = (t: number) => { const p = Math.min(1, (t - start) / 1400); setShown(Math.round(300 + (score - 300) * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [score]);
  const band = bandFor(shown);
  const [nx, ny] = polar(toDeg(shown), 62);
  return (
    <div className="flex flex-col items-center" data-testid="credit-score-gauge">
      <svg viewBox="0 0 200 120" className="w-72 max-w-full">
        {BANDS.map((b) => <path key={b.label} d={arc(toDeg(b.min) + 1, toDeg(b.max + 1) - 1)} stroke={b.color} strokeWidth="14" fill="none" strokeLinecap="round" opacity={0.9} />)}
        <line x1="100" y1="100" x2={nx} y2={ny} stroke="hsl(var(--foreground))" strokeWidth="3" strokeLinecap="round" />
        <circle cx="100" cy="100" r="6" fill="hsl(var(--foreground))" />
        <text x="22" y="116" fontSize="8" fill="currentColor" opacity="0.6">300</text><text x="166" y="116" fontSize="8" fill="currentColor" opacity="0.6">900</text>
      </svg>
      <p className="text-5xl font-bold -mt-2" style={{ color: band.color }} data-testid="credit-score-value">{shown}</p>
      <p className="mt-1 text-sm font-semibold px-3 py-1 rounded-full" style={{ background: `${band.color}22`, color: band.color }} data-testid="credit-score-category">{band.label}</p>
    </div>
  );
};

/** Runs `fetcher` with an animated multi-stage progress screen; shows the gauge only with a real score. */
const CreditFetch = ({ fetcher, onDone, onSkip }: { fetcher: () => Promise<number | null>; onDone?: (score: number | null) => void; onSkip?: () => void }) => {
  const [stage, setStage] = useState(0);
  const [score, setScore] = useState<number | null | undefined>(undefined);
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setStage(0); setError(null); setScore(undefined); setSlow(false);
    const t1 = setTimeout(() => alive && setStage(1), 1200);
    const t2 = setTimeout(() => alive && setStage(2), 2600);
    const t3 = setTimeout(() => alive && setSlow(true), 9000);
    const minWait = new Promise((r) => setTimeout(r, 3600));
    Promise.all([fetcher(), minWait]).then(([s]) => { if (alive) { setStage(3); setScore(s); onDone?.(s); } })
      .catch((e: any) => { if (alive) setError({ code: e?.code, message: e?.messages?.[0] ?? e?.message ?? "Something went wrong" }); })
      .finally(() => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); });
    return () => { alive = false; clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  if (error) return (
    <div className="text-center py-6 space-y-3" data-testid="credit-fetch-error">
      <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
      <p className="font-semibold text-foreground">{error.code === "BUREAU_NOT_CONNECTED" ? "Credit bureau not connected yet" : "We couldn't fetch your credit report"}</p>
      <p className="text-sm text-muted-foreground max-w-md mx-auto">{error.message}</p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <button onClick={() => setAttempt(attempt + 1)} className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold" data-testid="credit-fetch-retry"><RefreshCw className="w-4 h-4" />Retry</button>
        {onSkip && <button onClick={onSkip} className="h-10 px-5 rounded-lg border border-border text-sm font-medium" data-testid="credit-fetch-skip">Continue without score</button>}
      </div>
    </div>
  );
  if (stage === 3) return (
    <div className="py-4 text-center" data-testid="credit-fetch-result">
      {score != null ? <ScoreGauge score={score} /> : <p className="text-sm text-muted-foreground" data-testid="credit-fetch-no-score">No score available — lenders will assess your profile directly.</p>}
    </div>
  );
  return (
    <div className="py-6 flex flex-col items-center" data-testid="credit-fetch-progress">
      <div className="relative w-28 h-28 mb-6">
        <motion.div className="absolute inset-0 rounded-full border-4 border-primary/20 border-t-primary" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.1, ease: "linear" }} />
        <motion.div className="absolute inset-4 rounded-full bg-primary/10" animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} />
        {(() => { const I = STAGES[Math.min(stage, 2)].icon; return <I className="absolute inset-0 m-auto w-8 h-8 text-primary" />; })()}
      </div>
      <div className="w-full max-w-sm space-y-3">
        {STAGES.map((s, i) => (
          <div key={s.label} className={`flex items-center gap-3 text-sm transition-opacity ${i <= stage ? "opacity-100" : "opacity-40"}`} data-testid={`credit-fetch-stage-${i}`}>
            {i < stage ? <CheckCircle2 className="w-4 h-4 text-green-500" /> : i === stage ? <Loader2 className="w-4 h-4 text-primary animate-spin" /> : <span className="w-4 h-4 rounded-full border border-border" />}
            <span className={i === stage ? "font-semibold text-foreground" : "text-muted-foreground"}>{s.label}</span>
          </div>
        ))}
        <div className="h-1.5 bg-muted rounded-full overflow-hidden"><motion.div className="h-full bg-primary" animate={{ width: `${((stage + 1) / 3) * 90}%` }} transition={{ duration: 0.8 }} /></div>
        {slow && <p className="text-xs text-muted-foreground text-center" data-testid="credit-fetch-slow">The bureau is taking a little longer than usual. Please keep this page open…</p>}
      </div>
    </div>
  );
};

export default CreditFetch;
