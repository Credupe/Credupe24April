import { Hono } from "hono";
import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import type { AppEnv } from "../env";
import { uiConfigs } from "../db/schema";
import { ok, fail } from "../lib/envelope";
import { requireAuth, requireRole } from "../middleware/auth";

const route = new Hono<AppEnv>();

// Default configuration fallback
const DEFAULT_CONFIG = {
  navbar: {
    hideMyPortfolio: false,
    hideAllTabs: false,
  },
  sections: {
    hidePartnerStats: false,
    hideWallOfWin: false,
    hideBankingEcosystem: false,
    hideStatsSection: false,
    hideAboutUsCompanyStats: false,
    hideAboutUsStats: false,
    hideAboutUsFounders: false,
    hideAboutUsAdvisors: false,
    hideAboutUsInvestors: false,
    hideAboutUsPress: false,
    hideCareersSalaryPerk: false,
    hideAllFooterLinks: false,
    hideCreduAi: false,
    hideHeroCtas: false,
    hideCreditScoreForm: false,
    hideFooterBottomLinks: false,
  },
};

// Only toggles that still exist in DEFAULT_CONFIG are applied (removed product toggles are ignored).
function buildConfig(rows: { config: string; value: boolean }[]) {
  const configObj: any = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  for (const row of rows) {
    const parts = row.config.split(".");
    let current: any = configObj;
    let valid = true;
    for (let i = 0; i < parts.length - 1 && valid; i++) {
      if (typeof current[parts[i]] !== "object") valid = false;
      else current = current[parts[i]];
    }
    if (valid && typeof current[parts[parts.length - 1]] === "boolean") current[parts[parts.length - 1]] = row.value;
  }
  return configObj;
}

// GET /api/v1/ui-config
route.get("/", async (c) => {
  const db = drizzle(c.env.DB);
  const rows = await db.select().from(uiConfigs);

  return ok(c, buildConfig(rows as any));
});

// PATCH /api/v1/ui-config (Admin only)
route.patch("/", requireAuth, requireRole("ADMIN"), async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body.key !== "string" || typeof body.value !== "boolean") {
    return fail(c, 400, "BAD_REQUEST", "Expected { key: string, value: boolean }");
  }

  const { key, value } = body;
  const probe = buildConfig([{ config: key, value: !value }]);
  const leaf = key.split(".").reduce((o: any, k: string) => (o == null ? undefined : o[k]), probe);
  if (leaf !== !value) return fail(c, 400, "BAD_REQUEST", "Unknown or removed toggle");
  const db = drizzle(c.env.DB);

  // Upsert the specific toggle row
  await db
    .insert(uiConfigs)
    .values({
      config: key, // name of toggle
      value: value,
      updatedAt: new Date().toISOString(),
    })
    .onConflictDoUpdate({
      target: uiConfigs.config,
      set: {
        value: value,
        updatedAt: new Date().toISOString()
      },
    });

  // Re-fetch all and return full object to keep frontend store in sync
  const rows = await db.select().from(uiConfigs);
  return ok(c, buildConfig(rows as any));
});

export default route;
