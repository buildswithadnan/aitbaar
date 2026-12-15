# Authentication

## Staff (ADMIN, HOST) — Better Auth

- Email and password (min 10 characters), database sessions, `httpOnly` `SameSite=Lax` cookies (`Secure` in production).
- Config: `src/lib/auth/auth.ts`. Handler: `/api/auth/*`. Client: `src/lib/auth/auth-client.ts`.
- The role is read from the database on every request (`getCurrentUser`). `role` cannot be set by clients
  (`input: false`).
- Public sign-up is **closed** unless `ALLOW_REGISTRATION=true`, and even then only creates `HOST` users. The
  server rejects the sign-up call, not just the UI.
- First admin: `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run admin:create` (idempotent).
- Password reset (`/auth/forgot-password`, `/auth/reset-password`) and email verification
  (`REQUIRE_EMAIL_VERIFICATION=true`) send mail through SMTP. The reset request response is identical for known
  and unknown emails.
- `src/proxy.ts` only redirects visitors without a session cookie away from `/admin`. Real authorization happens
  in every page, action and route handler.

## Authorization

`src/lib/auth/authorization.ts` (request-aware) and `access.ts` (pure):

| Function | Rule |
| --- | --- |
| `requireHost()` | Any signed-in staff user |
| `requireAdmin()` | `ADMIN` only |
| `requireEventAccess(eventId)` | `ADMIN`, or the `HOST` who created the event. Others get `NOT_FOUND` |
| `requireCertificateAccess(certificateId)` | Event access for the certificate's event |

## Participants — email one-time code

Participants have no accounts. `/certificates` asks for the registered email and sends a 6-digit code.

- Code: random, hashed with a server pepper, 10 minute expiry, 5 attempts, single use.
- The request step answers identically for registered and unregistered emails.
- A successful code creates a 1 hour session (random token, only its hash is stored) in an `httpOnly` cookie.
- Certificate generation and download use the participant from the session, never from the request body.
- Rate limits: OTP request and verify, per IP and per email.
