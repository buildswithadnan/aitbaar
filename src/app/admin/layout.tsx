import { requirePageAdmin } from "@/lib/auth/authorization";
import { AppShell } from "@/features/dashboard/app-shell";

export default async function PlatformAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageAdmin();
  return <AppShell user={user}>{children}</AppShell>;
}
