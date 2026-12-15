import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarPlus,
  Check,
  ClipboardCheck,
  FileBadge2,
  FileSpreadsheet,
  History,
  ImageIcon,
  KeyRound,
  Mail,
  QrCode,
  ScanSearch,
  ShieldCheck,
  Ban,
  Eye,
  EyeOff,
  UserCheck,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Brand, ButtonLink } from "@/components/ui";

export const metadata = {
  title: "Aitbaar | Participation you can trust",
  description:
    "Aitbaar is the platform for events that need proof of attendance: import registrations, record check-ins with a link or QR code, let attendees generate their own certificates, and verify any certificate publicly.",
};

const PIPELINE: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserPlus, title: "Registered", text: "Your registration list, imported from a CSV." },
  { icon: QrCode, title: "Attended", text: "Check-in with a unique link or QR code." },
  { icon: ClipboardCheck, title: "Eligible", text: "The server confirms registration and attendance." },
  { icon: FileBadge2, title: "Certificate", text: "Attendees generate their own PDF." },
  { icon: BadgeCheck, title: "Verified", text: "Anyone can confirm it on a public page." },
];

const ORGANIZER_STEPS = [
  "Create an event and import the registered participants from a CSV.",
  "Design a certificate: upload a background and place the participant name visually.",
  "Open attendance and share the check-in link or QR code. Close it when the event ends.",
  "Review who attended, correct exceptions by hand, and revoke a certificate if you must.",
];

const PARTICIPANT_STEPS = [
  "Open the event's check-in link and enter the email you registered with.",
  "After the event, confirm your email with a one-time code.",
  "Generate and download your certificate. It carries a QR code anyone can scan to verify it.",
];

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: FileSpreadsheet,
    title: "CSV import with a preview",
    text: "Missing columns, invalid and duplicate emails are flagged before anything is saved. Only validated rows are imported.",
  },
  {
    icon: QrCode,
    title: "Link and QR check-in",
    text: "Each event has its own random link. Only participants registered for that exact event can mark themselves present, once.",
  },
  {
    icon: ImageIcon,
    title: "Visual certificate editor",
    text: "Drag and resize the name field, choose font, size, colour and alignment. Long names shrink to fit within limits you set.",
  },
  {
    icon: FileBadge2,
    title: "Self-service certificates",
    text: "Eligible attendees generate their own certificate. Asking again returns the same one, so there are never duplicates.",
  },
  {
    icon: ScanSearch,
    title: "Public verification",
    text: "Every certificate has an ID and a verification page. Revoked certificates stay on record and show as revoked.",
  },
  {
    icon: History,
    title: "Audit trail",
    text: "Imports, attendance changes, template edits, certificate generation and revocation are logged and cannot be edited.",
  },
];

const SHOWN = ["Participant name", "Event", "Certificate type", "Issue date", "Certificate ID"];
const HIDDEN = ["Email address", "Phone number", "Registration details", "Internal IDs"];

const TRUST: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: ShieldCheck,
    title: "The server decides eligibility",
    text: "Registered, present, certificates enabled and a template set. Nothing the browser sends can change that.",
  },
  {
    icon: KeyRound,
    title: "Identity before certificates",
    text: "Attendees confirm their email with a short-lived one-time code. Email lookup alone never unlocks a certificate.",
  },
  {
    icon: Ban,
    title: "Revocation without erasure",
    text: "A revoked certificate is never deleted. Its verification page says it is no longer valid.",
  },
  {
    icon: Mail,
    title: "Limited exposure",
    text: "Attempts are rate limited, and public pages never reveal who is or is not registered.",
  },
];

function SectionHeading({ id, eyebrow, title, text }: { id: string; eyebrow: string; title: string; text?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold tracking-wide text-brand uppercase">{eyebrow}</p>
      <h2 id={id} className="mt-2 text-3xl font-semibold tracking-tight text-ink">
        {title}
      </h2>
      {text && <p className="mt-3 text-base text-muted">{text}</p>}
    </div>
  );
}

const pill =
  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-20 border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Brand />
          <nav aria-label="Primary" className="hidden items-center gap-6 text-sm font-medium md:flex">
            <a href="#how-it-works" className="text-muted hover:text-ink">How it works</a>
            <a href="#features" className="text-muted hover:text-ink">Features</a>
            <a href="#verification" className="text-muted hover:text-ink">Verification</a>
            <Link href="/certificates" className="text-muted hover:text-ink">Get my certificate</Link>
          </nav>
          <div className="flex items-center gap-2">
            <ButtonLink href="/auth/login" variant="ghost" className="hidden sm:inline-flex">Sign in</ButtonLink>
            <ButtonLink href="/auth/register">Create organizer account</ButtonLink>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section aria-labelledby="hero-heading" className="border-b border-line">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
            <div>
              <p className="text-sm font-semibold tracking-wide text-brand uppercase">Aitbaar by Zeppelin Labs</p>
              <h1 id="hero-heading" className="mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
                Participation you can trust.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-muted">
                Aitbaar is an event platform for proof of attendance. Organizers import their registrations, record who
                actually showed up, and attendees generate certificates that anyone can verify online.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/auth/register" className="min-h-12 px-6 text-base">
                  Create organizer account <ArrowRight className="size-4" aria-hidden />
                </ButtonLink>
                <ButtonLink href="/certificates" variant="secondary" className="min-h-12 px-6 text-base">
                  Get my certificate
                </ButtonLink>
              </div>
              <p className="mt-4 text-sm text-muted">
                Already organizing?{" "}
                <Link href="/auth/login" className="font-medium text-brand underline">Sign in</Link>
                {" · "}
                Have a certificate?{" "}
                <Link href="/verify" className="font-medium text-brand underline">Verify it</Link>
              </p>
            </div>

            <div className="rounded-lg border border-line bg-white p-5 sm:p-6" aria-label="How a certificate is earned">
              <p className="mb-4 text-sm font-semibold">From registration to a verified certificate</p>
              <ol className="relative space-y-1">
                {PIPELINE.map((step, i) => (
                  <li key={step.title} className="relative flex gap-4 py-3">
                    {i < PIPELINE.length - 1 && (
                      <span aria-hidden className="absolute top-12 bottom-[-0.25rem] left-[1.1rem] w-px bg-line" />
                    )}
                    <span className="relative grid size-9 shrink-0 place-items-center rounded-md border border-line bg-brand-soft text-brand">
                      <step.icon className="size-5" aria-hidden />
                    </span>
                    <div>
                      <p className="font-semibold">{step.title}</p>
                      <p className="text-sm text-muted">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Core rule */}
        <section aria-labelledby="rule-heading" className="border-b border-line">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-[1fr_1.3fr]">
            <div>
              <p className="text-sm font-semibold tracking-wide text-brand uppercase">The rule behind it</p>
              <h2 id="rule-heading" className="mt-2 text-3xl font-semibold tracking-tight">
                Registration is not attendance.
              </h2>
            </div>
            <div className="space-y-4 text-base text-muted">
              <p>
                Most certificates are issued from a registration list, so they prove nothing about who actually came.
                Aitbaar separates the two. A certificate is available only to someone who is registered for the event{" "}
                <span className="font-semibold text-ink">and</span> has a recorded check-in.
              </p>
              <p>
                Organizers never bulk-generate certificates. Each attendee generates their own, after the server has
                checked their eligibility, so every certificate on record corresponds to a real person who attended.
              </p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" aria-labelledby="how-heading" className="border-b border-line scroll-mt-16">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <SectionHeading
              id="how-heading"
              eyebrow="How it works"
              title="One flow, two sides"
              text="Organizers set the event up. Attendees do the rest themselves."
            />
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <div className="rounded-lg border border-line p-6">
                <div className="mb-4 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-md bg-brand-soft text-brand">
                    <CalendarPlus className="size-5" aria-hidden />
                  </span>
                  <h3 className="text-lg font-semibold">For organizers</h3>
                </div>
                <ol className="space-y-4">
                  {ORGANIZER_STEPS.map((text, i) => (
                    <li key={text} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-xs font-semibold text-muted">
                        {i + 1}
                      </span>
                      <p className="text-sm text-ink">{text}</p>
                    </li>
                  ))}
                </ol>
                <ButtonLink href="/auth/register" variant="secondary" className="mt-6">
                  Start organizing
                </ButtonLink>
              </div>

              <div className="rounded-lg border border-line p-6">
                <div className="mb-4 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-md bg-brand-soft text-brand">
                    <UserCheck className="size-5" aria-hidden />
                  </span>
                  <h3 className="text-lg font-semibold">For participants</h3>
                </div>
                <ol className="space-y-4">
                  {PARTICIPANT_STEPS.map((text, i) => (
                    <li key={text} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line text-xs font-semibold text-muted">
                        {i + 1}
                      </span>
                      <p className="text-sm text-ink">{text}</p>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 text-sm text-muted">No account is needed. Your registered email is your identity.</p>
                <ButtonLink href="/certificates" variant="secondary" className="mt-4">
                  Get my certificate
                </ButtonLink>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" aria-labelledby="features-heading" className="border-b border-line scroll-mt-16">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <SectionHeading
              id="features-heading"
              eyebrow="Features"
              title="Everything between the guest list and the certificate"
            />
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <li key={f.title} className="rounded-lg border border-line p-5">
                  <span className="grid size-10 place-items-center rounded-md bg-brand-soft text-brand">
                    <f.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-semibold">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-muted">{f.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Verification */}
        <section id="verification" aria-labelledby="verify-heading" className="border-b border-line scroll-mt-16">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 lg:grid-cols-2">
            <div>
              <SectionHeading
                id="verify-heading"
                eyebrow="Verification"
                title="Anyone can check a certificate"
                text="Every certificate has an ID such as CERT-HKD-2026-000921 and a QR code that opens its public verification page. Employers, universities and organizers can confirm it in seconds, with no account."
              />
              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink href="/verify">Verify a certificate</ButtonLink>
              </div>
            </div>
            <div className="space-y-6 rounded-lg border border-line p-6">
              <div>
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <Eye className="size-4 text-ok" aria-hidden /> The page shows
                </p>
                <ul className="flex flex-wrap gap-2">
                  {SHOWN.map((item) => (
                    <li key={item} className={`${pill} border-green-200 bg-ok-soft text-ok hover:border-ok`}>
                      <Check className="size-3.5" aria-hidden /> {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <EyeOff className="size-4 text-bad" aria-hidden /> It never shows
                </p>
                <ul className="flex flex-wrap gap-2">
                  {HIDDEN.map((item) => (
                    <li key={item} className={`${pill} border-line bg-surface text-muted hover:border-muted`}>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <p className="border-t border-line pt-4 text-sm text-muted">
                A revoked certificate stays on record and clearly reads “Certificate Revoked. This certificate is no
                longer valid.”
              </p>
            </div>
          </div>
        </section>

        {/* Trust */}
        <section aria-labelledby="trust-heading" className="border-b border-line">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <SectionHeading
              id="trust-heading"
              eyebrow="Built to be trusted"
              title="The checks happen on the server"
            />
            <ul className="mt-10 grid gap-4 sm:grid-cols-2">
              {TRUST.map((t) => (
                <li key={t.title} className="flex gap-4 rounded-lg border border-line p-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-brand-soft text-brand">
                    <t.icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <h3 className="font-semibold">{t.title}</h3>
                    <p className="mt-1 text-sm text-muted">{t.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Final call */}
        <section aria-labelledby="cta-heading">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <div className="flex flex-col items-start justify-between gap-6 rounded-lg border border-line p-8 md:flex-row md:items-center">
              <div className="max-w-xl">
                <h2 id="cta-heading" className="text-2xl font-semibold tracking-tight">
                  Run your next event with proof of attendance.
                </h2>
                <p className="mt-2 text-muted">Create an organizer account, import your registrations and open check-in.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/auth/register" className="min-h-12 px-6 text-base">Create organizer account</ButtonLink>
                <ButtonLink href="/auth/login" variant="secondary" className="min-h-12 px-6 text-base">Sign in</ButtonLink>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center">
          <div>
            <Brand />
            <p className="mt-2">Participation you can trust.</p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/auth/login" className="hover:text-ink">Organizer sign in</Link>
            <Link href="/auth/register" className="hover:text-ink">Create account</Link>
            <Link href="/certificates" className="hover:text-ink">Get my certificate</Link>
            <Link href="/verify" className="hover:text-ink">Verify a certificate</Link>
          </nav>
          <p>© Zeppelin Labs</p>
        </div>
      </footer>
    </div>
  );
}
