import { Suspense } from "react";
import { ResetPasswordForm } from "@/features/auth/forms";

export const metadata = { title: "Set new password" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Set a new password</h1>
      <p className="mb-5 text-sm text-muted">Choose a password you have not used before.</p>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </>
  );
}
