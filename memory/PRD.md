# Credupe – Preview Setup
## Original request
Load the preview from the shared repo; keep the language and code structure exactly as is.
## Stack (unchanged)
- Web: Next.js 16 (root, app/ + screens/), TypeScript, Tailwind, shadcn
- API: Hono on Cloudflare Workers (api/), Drizzle + D1, run locally with `wrangler dev --local`
- Mobile: Expo (mobile/) – not run in preview
## Preview wiring (2026-12-16)
- /app/frontend/package.json: launcher only; `yarn start` runs `next dev` from /app on :3000
- /app/backend/server.py: launcher only; starts wrangler dev on 127.0.0.1:8787 and proxies :8001 /api/* to it
- api/.dev.vars (gitignored): ENV=development + random JWT secrets
- Local D1 migrations 0001–0010 applied (empty DB, no seed data)
- next.config.js: preview hosts added to allowedDevOrigins
## Backlog
- Seed local D1 with admin/partner/test data if needed
- Add secrets (Resend, SMS providers, R2) for OTP/email/docs flows in preview
