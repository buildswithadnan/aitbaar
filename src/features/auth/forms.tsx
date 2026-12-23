"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/auth-client";
import { Button, Field, Input, Notice } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";

/**
 * Only same-site dashboard paths are accepted as a return address. Anything else (other sites,
 * protocol-relative URLs) falls back to /dashboard, which sends each role to its own area.
 */
function safeNext(value: string | null): string {
  const ok = value && /^\/(admin|organizer)(\/|$)/.test(value) && !value.startsWith("//") && !value.includes("\\");
  return ok ? value : "/dashboard";
}

function useAuthForm() {
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return { error, setError, message, setMessage, pending, setPending };
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const resetDone = params.get("reset") === "1";
  const { error, setError, pending, setPending } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    // The form is noValidate, so say what is missing instead of sending an empty request.
    if (!email || !password) return setError("Enter your email and password.");
    setPending(true);
    const { error } = await authClient.signIn.email({ email, password });
    setPending(false);
    if (error) {
      setError("Incorrect email or password.");
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      {!error && resetDone && <Notice tone="ok">Your password has been changed. Sign in with your new password.</Notice>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="password">
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      <div className="space-y-2 text-center text-sm text-muted">
        <p>
          <Link href="/auth/forgot-password" className="font-medium text-brand underline">
            Forgot your password?
          </Link>
        </p>
        <p>
          New organizer?{" "}
          <Link href="/auth/register" className="font-medium text-brand underline">
            Create an account
          </Link>
        </p>
      </div>
    </form>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const { error, setError, pending, setPending } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    if (!name) return setError("Enter your full name.");
    if (!email) return setError("Enter your email address.");
    if (password.length < 10) return setError("Use a password of at least 10 characters.");
    setPending(true);
    const { error } = await authClient.signUp.email({ name, email, password });
    setPending(false);
    if (error) return setError(error.message ?? "Could not create the account.");
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="Full name" htmlFor="name">
        <Input id="name" name="name" autoComplete="name" required />
      </Field>
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="password" hint="At least 10 characters.">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const { error, setError, message, setMessage, pending, setPending } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    if (!email) return setError("Enter your email address.");
    setPending(true);
    await authClient.requestPasswordReset({ email, redirectTo: "/auth/reset-password" });
    setPending(false);
    // Same response whether or not the account exists.
    setMessage("If an account exists for that email, a reset link has been sent.");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      {message && <Notice tone="ok">{message}</Notice>}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token");
  const { error, setError, pending, setPending } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!token) return setError("This reset link is invalid or has expired.");
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    if (password.length < 10) return setError("Use a password of at least 10 characters.");
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setPending(false);
    if (error) return setError("This reset link is invalid or has expired.");
    // Tell the login page to confirm the change, otherwise the person is left wondering whether it worked.
    router.replace("/auth/login?reset=1");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Notice tone="bad">{error}</Notice>}
      <Field label="New password" htmlFor="password" hint="At least 10 characters.">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="ghost"
      className={className ?? "w-full justify-start"}
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await authClient.signOut();
        router.replace("/auth/login");
        router.refresh();
      }}
    >
      {pending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
