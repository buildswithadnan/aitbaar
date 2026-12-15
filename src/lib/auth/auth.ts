import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db/client";
import { sendEmail } from "@/lib/email";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  user: {
    additionalFields: {
      // Never settable by clients. New sign-ups are always HOST; ADMIN is created by the setup script.
      role: { type: "string", required: false, defaultValue: "HOST", input: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your Aitbaar password",
        text: `Use this link to reset your password. It expires in one hour.\n\n${url}\n\nIf you did not request this, ignore this email.`,
      });
    },
  },
  emailVerification: {
    sendOnSignUp: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your Aitbaar email",
        text: `Confirm your email address:\n\n${url}`,
      });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    cookieCache: { enabled: false },
  },
  advanced: {
    // Explicit, so CSRF/origin protection never depends on NODE_ENV (Better Auth disables it by default under test).
    disableCSRFCheck: false,
    disableOriginCheck: false,
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
  },
  rateLimit: { enabled: true, storage: "database", window: 60, max: 30 },
  hooks: {
    // Organizer sign-up is open by default and can be switched off with ALLOW_REGISTRATION=false.
    // It can only ever create HOST users; the platform ADMIN is created with `npm run admin:create`.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-up/email" && process.env.ALLOW_REGISTRATION === "false") {
        throw new APIError("FORBIDDEN", { message: "Registration is disabled." });
      }
    }),
  },
  plugins: [nextCookies()], // must be last
});

export type Session = typeof auth.$Infer.Session;
