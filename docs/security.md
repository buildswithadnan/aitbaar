# Security

| Area | Control |
| --- | --- |
| Eligibility | Decided only by `checkCertificateEligibility` on the server |
| Authorization | Checked in every service, action and route handler; hidden UI is never relied on. Organizers only reach their own events (others get 404). Platform-admin services re-check the role on every call |
| Public pages | `/o/{slug}` and `/o/{slug}/{event}` read through explicit field lists, so the check-in token, emails, phone numbers and internal IDs cannot appear. Drafts and suspended organizers return 404. Website links accept only `http(s)` |
| Tokens | Attendance tokens (event-level and per-day) use `crypto.randomBytes` with unbiased base62. A token resolves only under the event's current check-in mode, so old links stop working after a mode switch. OTP codes use `crypto.randomInt` |
| OTP and sessions | Codes and session tokens are stored hashed. Single use, expiry, attempt cap, timing-safe compare |
| Enumeration | OTP request, password reset and certificate download give the same answer for unknown and known inputs |
| Registration form | Only `GOING` guests can check in or get certificates. Registration never signs anyone in, so the portal still needs the email code. A hidden honeypot field drops bot submissions. Stored participant details are never overwritten by a form. Public registration data is an explicit field list without counts, capacities or guest data. Seat-changing writes lock the event row. See [registration.md](registration.md) |
| Rate limiting | PostgreSQL fixed windows (`Throttle`): attendance, OTP request and verify, certificate generation, public verification, registration (per IP and per email per event) and guest cancelling. Better Auth limits its own endpoints (database storage) |
| Input | Zod and explicit validation at every boundary. Parameterised queries via Prisma (raw SQL uses tagged templates) |
| Uploads | Extension, declared MIME, magic bytes, size and dimensions checked. Images are only embedded, never executed. Template images are served with `nosniff` |
| Privacy | Public verification returns name, event, type, date and certificate ID only. Never email, phone or internal IDs |
| Audit | `AuditLog` is append-only; no UI or API edits or deletes it |
| Headers | CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy |
| CSRF | Three layers. Session cookies are `httpOnly` and `SameSite=Lax`. Server Actions enforce Next.js same-origin checks. Better Auth's origin and CSRF checks are enabled explicitly (`disableOriginCheck: false`, `disableCSRFCheck: false`) because its default turns them off when `NODE_ENV=test`. Every cookie-authenticated mutating route handler calls `assertSameOrigin` (`src/lib/security/csrf.ts`), which rejects a foreign `Origin` or `Sec-Fetch-Site: cross-site` with 403 |
| CSV | Size and row caps, formula-injection neutralised on export |

Known limits:

- The CSP allows inline scripts and styles because Next.js injects them. Move to nonce-based CSP if you need stricter.
- Rate limiting by IP uses `x-forwarded-for`, which Vercel sets. Behind other proxies, make sure the header is trusted.
- Anyone who has an attendance link can attempt check-in, but only with a registered email, and attempts are rate limited.
