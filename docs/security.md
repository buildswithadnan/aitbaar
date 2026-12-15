# Security

| Area | Control |
| --- | --- |
| Eligibility | Decided only by `checkCertificateEligibility` on the server |
| Authorization | Checked in every service, action and route handler; hidden UI is never relied on. Hosts only reach their own events (others get 404) |
| Tokens | Attendance tokens use `crypto.randomBytes` with unbiased base62. OTP codes use `crypto.randomInt` |
| OTP and sessions | Codes and session tokens are stored hashed. Single use, expiry, attempt cap, timing-safe compare |
| Enumeration | OTP request, password reset and certificate download give the same answer for unknown and known inputs |
| Rate limiting | PostgreSQL fixed windows (`Throttle`): attendance, OTP request and verify, certificate generation, public verification. Better Auth limits its own endpoints (database storage) |
| Input | Zod and explicit validation at every boundary. Parameterised queries via Prisma (raw SQL uses tagged templates) |
| Uploads | Extension, declared MIME, magic bytes, size and dimensions checked. Images are only embedded, never executed. Template images are served with `nosniff` |
| Privacy | Public verification returns name, event, type, date and certificate ID only. Never email, phone or internal IDs |
| Audit | `AuditLog` is append-only; no UI or API edits or deletes it |
| Headers | CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy |
| CSRF | Server Actions enforce same-origin checks. JSON route handlers rely on `SameSite=Lax` cookies and are not callable cross-site with credentials |
| CSV | Size and row caps, formula-injection neutralised on export |

Known limits:

- The CSP allows inline scripts and styles because Next.js injects them. Move to nonce-based CSP if you need stricter.
- Rate limiting by IP uses `x-forwarded-for`, which Vercel sets. Behind other proxies, make sure the header is trusted.
- Anyone who has an attendance link can attempt check-in, but only with a registered email, and attempts are rate limited.
