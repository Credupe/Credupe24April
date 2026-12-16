# Test Credentials (local preview D1, seeded via `npx wrangler d1 execute credupe --local --file=./scripts/seed.sql --config wrangler.api.jsonc` in /app/api)

## Admin (email + password at /login)
- Super Admin: admin@credupe.local / Admin@12345
- Operations: ops@credupe.local / Admin@12345  (lands on /operations-dashboard, full access)
- Employee: employee@credupe.local / Admin@12345  (lands on /employee-dashboard, sees only applications/leads assigned to them)

## Customer (mobile OTP at /apply)
- Any valid Indian mobile (starts 6-9, 10 digits). Non-production OTP is always 123456 (also shown on screen as "Test mode OTP").
- Existing test customers: 9876543210 (has a DISBURSED loan -> top-up eligible), 9988776655 (referred by CRP000001)

## Partner (email + password at /login; onboarding at /partner-gateway)
- p1@example.com / Partner@123  (Partner ID CRP000001, APPROVED, type INDIVIDUAL)
- Partner onboarding mobile OTP: 123456; email OTP: shown on screen in test mode (devOtp)

## Lender webhook
- POST /api/v1/ul/lender-webhook/{slug} with header x-webhook-secret: demo-webhook-secret
