import Link from "next/link";
import { Brand } from "@/components/ui";

export function PublicShell({ children, width = "max-w-md" }: { children: React.ReactNode; width?: string }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Brand />
          <Link href="/verify" className="text-sm font-medium text-brand underline">
            Verify a certificate
          </Link>
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-4 py-8 sm:py-12 ${width}`}>{children}</main>
      <footer className="border-t border-line bg-white py-4 text-center text-xs text-muted">
        Aitbaar · Participation you can trust · A Zeppelin Labs product
      </footer>
    </div>
  );
}
