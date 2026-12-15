import Link from "next/link";
import { RegisterForm } from "@/features/auth/forms";
import { Notice } from "@/components/ui";

export const metadata = { title: "Create organizer account" };

export default function RegisterPage() {
  // Enforced on the server too (see lib/auth/auth.ts).
  const open = process.env.ALLOW_REGISTRATION !== "false";
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Create your organizer account</h1>
      {open ? (
        <>
          <p className="mb-5 text-sm text-muted">
            Run events, record attendance and let attendees generate verifiable certificates.
          </p>
          <RegisterForm />
          <p className="mt-5 text-center text-sm text-muted">
            Already have an account?{" "}
            <Link href="/auth/login" className="font-medium text-brand underline">
              Sign in
            </Link>
          </p>
        </>
      ) : (
        <div className="mt-4 space-y-4">
          <Notice>New organizer accounts are currently closed. Contact the platform administrator.</Notice>
          <Link href="/auth/login" className="block text-center text-sm font-medium text-brand underline">
            Back to sign in
          </Link>
        </div>
      )}
    </>
  );
}
