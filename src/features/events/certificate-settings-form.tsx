"use client";

import { useActionState } from "react";
import { Button, Field, Select } from "@/components/ui";
import { FormMessage } from "@/components/client";
import { certificateSettingsAction } from "./actions";

export function CertificateSettingsForm({
  eventId,
  enabled,
  templateId,
  templates,
}: {
  eventId: string;
  enabled: boolean;
  templateId: string | null;
  templates: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(certificateSettingsAction.bind(null, eventId), null);
  return (
    <form action={action} className="max-w-xl space-y-5">
      <FormMessage state={state} />
      <Field label="Certificate template" htmlFor="templateId">
        <Select id="templateId" name="templateId" defaultValue={templateId ?? ""}>
          <option value="">No template selected</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </Select>
      </Field>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="enabled" defaultChecked={enabled} className="mt-0.5 size-4 accent-brand" />
        <span>
          <span className="font-medium">Allow participants to generate certificates</span>
          <span className="block text-muted">Only participants who are registered and marked present are eligible.</span>
        </span>
      </label>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save certificate settings"}</Button>
    </form>
  );
}
