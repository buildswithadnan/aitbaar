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
    useSecureCookies: process.env.NODE_ENV === "production",
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
  },
  rateLimit: { enabled: true, storage: "database", window: 60, max: 30 },
  hooks: {
    // Public sign-up is closed unless explicitly enabled. It can only ever create HOST users.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-up/email" && process.env.ALLOW_REGISTRATION !== "true") {
        throw new APIError("FORBIDDEN", { message: "Registration is disabled." });
      }
    }),
  },
  plugins: [nextCookies()], // must be last
});

export type Session = typeof auth.$Infer.Session;
