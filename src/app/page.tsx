import Link from "next/link";
import { Brand, ButtonLink } from "@/components/ui";

const STEPS = [
  ["Registered", "Participants are imported from your registration list."],
  ["Attended", "They check in with their registered email using a unique link or QR code."],
  ["Eligible", "The server confirms registration and recorded attendance."],
  ["Certificate", "Eligible participants generate their own certificate."],
  ["Verified", "Anyone can confirm a certificate on a public page."],
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Brand />
          <nav aria-label="Primary" className="flex items-center gap-4 text-sm font-medium">
            <Link href="/certificates" className="text-ink hover:underline">Get my certificate</Link>
            <ButtonLink href="/auth/login" variant="secondary">Organizer sign in</ButtonLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-16">
        <p className="text-sm font-semibold tracking-wide text-brand uppercase">Aitbaar by Zeppelin Labs</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight text-ink sm:text-5xl">Participation you can trust.</h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          Run an event, record who actually attended, and let attendees generate certificates that anyone can verify.
          Registration alone never earns a certificate.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/certificates">Get my certificate</ButtonLink>
          <ButtonLink href="/verify" variant="secondary">Verify a certificate</ButtonLink>
        </div>

        <ol className="mt-16 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="bg-white p-4">
              <span className="text-xs font-semibold text-muted">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-1 font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </main>
      <footer className="border-t border-line py-4 text-center text-xs text-muted">© Zeppelin Labs</footer>
    </div>
  );
}
