import { requirePageUser } from "@/lib/auth/authorization";
import { PageHeader } from "@/components/ui";
import { TemplateEditor } from "@/features/templates/template-editor";
import { createTemplateAction } from "@/features/templates/actions";

export const metadata = { title: "New template" };

export default async function NewTemplatePage() {
  await requirePageUser();
  return (
    <>
      <PageHeader title="New template" description="Upload a background, then position and style the text fields." />
      <TemplateEditor mode="create" action={createTemplateAction} />
    </>
  );
}
