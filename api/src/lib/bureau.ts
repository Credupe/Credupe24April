/**
 * Credit bureau adapter. Real scores only — when no provider is configured the call fails
 * with BUREAU_NOT_CONNECTED (no simulated or random scores are ever produced).
 * Configure BUREAU_PROVIDER, BUREAU_API_URL and BUREAU_API_KEY as Worker secrets.
 */
export class BureauError extends Error {
  constructor(public code: "BUREAU_NOT_CONNECTED" | "BUREAU_TIMEOUT" | "BUREAU_FAILED", message: string) { super(message); }
}

export type BureauResult = { score: number | null; reference: string | null; report: Record<string, unknown>; provider: string };

export async function fetchBureau(env: any, input: { pan: string; fullName: string; mobile: string; dob?: string | null }): Promise<BureauResult> {
  if (!env.BUREAU_API_URL || !env.BUREAU_API_KEY) throw new BureauError("BUREAU_NOT_CONNECTED", "Credit bureau is not connected yet. Please try again later.");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(env.BUREAU_API_URL, {
      method: "POST", signal: ctrl.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${env.BUREAU_API_KEY}` },
      body: JSON.stringify({ pan: input.pan, name: input.fullName, mobile: input.mobile, dob: input.dob }),
    });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) throw new BureauError("BUREAU_FAILED", j?.message || `Bureau responded with ${r.status}`);
    const score = Number(j.score ?? j.data?.score ?? j.credit_score);
    return { score: Number.isFinite(score) && score > 0 ? score : null, reference: j.reference ?? j.data?.reference ?? null, report: j.report ?? j.data ?? {}, provider: env.BUREAU_PROVIDER || "CIBIL" };
  } catch (e: any) {
    if (e instanceof BureauError) throw e;
    if (e?.name === "AbortError") throw new BureauError("BUREAU_TIMEOUT", "The credit bureau is taking too long to respond. Please retry.");
    throw new BureauError("BUREAU_FAILED", "Could not reach the credit bureau. Please retry.");
  } finally { clearTimeout(t); }
}

export const scoreCategory = (s: number | null) =>
  s == null ? null : s >= 750 ? "Excellent" : s >= 700 ? "Good" : s >= 650 ? "Fair" : s >= 550 ? "Poor" : "Very Poor";
