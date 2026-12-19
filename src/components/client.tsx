"use client";

import { useRouter } from "next/navigation";
import { startTransition, useState, useTransition, type ComponentProps, type FormEvent } from "react";
import { Button, Notice } from "@/components/ui";
import type { FormState } from "@/features/form-state";

/** Runs a server action on click, shows its error, refreshes server data on success. */
export function ActionButton({
  action,
  children,
  confirm,
  onDone,
  ...props
}: Omit<ComponentProps<typeof Button>, "onClick" | "action"> & {
  action: () => Promise<FormState>;
  confirm?: string;
  onDone?: (state: FormState) => void;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        {...props}
        disabled={pending || props.disabled}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const result = await action();
            if (!result.ok) setError(result.error ?? "Something went wrong. Please try again.");
            else {
              router.refresh();
              onDone?.(result);
            }
          });
        }}
      >
        {pending ? "Working…" : children}
      </Button>
      {error && (
        <span role="alert" className="max-w-xs text-xs text-bad">
          {error}
        </span>
      )}
    </span>
  );
}

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}

/**
 * `onSubmit` handler that runs a `useActionState` action without React's automatic form reset, so a
 * validation error does not wipe what the person typed.
 */
export function submitKeepingValues(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
}

export function FormMessage({ state }: { state: FormState | null }) {
  if (!state) return null;
  if (state.error) return <Notice tone="bad">{state.error}</Notice>;
  if (state.message) return <Notice tone="ok">{state.message}</Notice>;
  return null;
}
