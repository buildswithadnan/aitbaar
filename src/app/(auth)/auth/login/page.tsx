import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/authorization";
import { LoginForm } from "@/features/auth/forms";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  // Already signed in: nothing to do here.
  if (await getCurrentUser()) redirect("/admin");
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Sign in</h1>
      <p className="mb-5 text-sm text-muted">Access your Aitbaar workspace.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
