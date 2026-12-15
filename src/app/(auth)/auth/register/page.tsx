import Link from "next/link";
import { RegisterForm } from "@/features/auth/forms";
import { Notice } from "@/components/ui";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  // Public sign-up is closed by default; the server rejects it too (see lib/auth/auth.ts).
  const open = process.env.ALLOW_REGISTRATION === "true";
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Create account</h1>
      {open ? (
        <>
          <p className="mb-5 text-sm text-muted">New accounts are created as hosts.</p>
          <RegisterForm />
        </>
      ) : (
        <div className="mt-4 space-y-4">
          <Notice>Registration is by invitation. Ask an administrator to create your account.</Notice>
          <Link href="/auth/login" className="block text-center text-sm font-medium text-brand underline">
            Back to sign in
          </Link>
        </div>
      )}
    </>
  );
}
