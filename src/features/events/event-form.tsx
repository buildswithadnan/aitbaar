"use client";

import { useActionState } from "react";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { FormMessage } from "@/components/client";
import type { FormState } from "@/features/form-state";

export interface EventFormValues {
  name: string;
  description: string;
  date: string; // yyyy-mm-dd
  startTime: string;
  endTime: string;
  location: string;
  certificateCode: string;
}

export function EventForm({
  action,
  initial,
  submitLabel,
}: {
  action: (prev: FormState | null, fd: FormData) => Promise<FormState>;
  initial?: Partial<EventFormValues>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="max-w-2xl space-y-5">
      <FormMessage state={state} />
      <Field label="Event name" htmlFor="name">
        <Input id="name" name="name" defaultValue={initial?.name} required maxLength={150} />
      </Field>
      <Field label="Description" htmlFor="description">
        <Textarea id="description" name="description" rows={4} defaultValue={initial?.description} maxLength={2000} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Date" htmlFor="date">
          <Input id="date" name="date" type="date" defaultValue={initial?.date} required />
        </Field>
        <Field label="Start time" htmlFor="startTime">
          <Input id="startTime" name="startTime" type="time" defaultValue={initial?.startTime} />
        </Field>
        <Field label="End time" htmlFor="endTime">
          <Input id="endTime" name="endTime" type="time" defaultValue={initial?.endTime} />
        </Field>
      </div>
      <Field label="Location" htmlFor="location">
        <Input id="location" name="location" defaultValue={initial?.location} maxLength={200} />
      </Field>
      <Field
        label="Certificate code"
        htmlFor="certificateCode"
        hint="2–6 letters or digits used in certificate IDs, for example HKD gives CERT-HKD-2026-000001. Leave blank to derive it from the name."
      >
        <Input
          id="certificateCode"
          name="certificateCode"
          defaultValue={initial?.certificateCode}
          maxLength={6}
          className="max-w-40 uppercase"
        />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
