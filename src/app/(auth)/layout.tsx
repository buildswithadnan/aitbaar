import { Brand } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-10">
      <div className="mb-6">
        <Brand />
      </div>
      <div className="w-full max-w-sm rounded-lg border border-line bg-white p-6">{children}</div>
      <p className="mt-6 text-xs text-muted">Participation you can trust.</p>
    </main>
  );
}
