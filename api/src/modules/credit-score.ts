import { Hono } from "hono";
import { drizzle } from "drizzle-orm/d1";
import { creditScoreRequests } from "../db/schema";
import { newId } from "../lib/ids";
import { ok, fail } from "../lib/envelope";
import { optionalAuth } from "../middleware/auth";
import { fetchBureau, BureauError, scoreCategory } from "../lib/bureau";

const creditScore = new Hono<any>();

creditScore.post("/", optionalAuth, async (c) => {
  try {
    const body = await c.req.json();
    const { fullName, mobile, email } = body;
    const user = (c.var as any).user;

    if (!fullName || !mobile) {
      return fail(c, 400, "VALIDATION_ERROR", "Full Name and Mobile are required");
    }

    if (!body.pan || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(body.pan).toUpperCase())) return fail(c, 400, "VALIDATION_ERROR", "A valid PAN is required to fetch your credit score");
    if (body.consent !== true) return fail(c, 400, "CONSENT_REQUIRED", "Consent is required to fetch your credit report");
    let score: number | null;
    try {
      score = (await fetchBureau(c.env, { pan: String(body.pan).toUpperCase(), fullName, mobile, dob: body.dob })).score;
    } catch (e: any) {
      return fail(c, e instanceof BureauError && e.code === "BUREAU_NOT_CONNECTED" ? 503 : 502, e.code ?? "BUREAU_FAILED", e.message);
    }
    if (score == null) return fail(c, 404, "NO_CREDIT_HISTORY", "No credit history was found for these details.");
    const db = drizzle(c.env.DB);
    const id = newId("csr");

    await db.insert(creditScoreRequests).values({
      id,
      userId: user?.sub || null,
      fullName: fullName.trim(),
      mobile: mobile.trim(),
      email: email ? email.trim() : null,
      score,
      status: "COMPLETED",
    });

    return ok(c, {
      score,
      category: scoreCategory(score),
      status: "COMPLETED",
      id,
      createdAt: new Date().toISOString(),
    });
  } catch (err: any) {
    return fail(c, 500, "INTERNAL_SERVER_ERROR", err.message || "Failed to process credit check");
  }
});

export default creditScore;
