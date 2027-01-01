import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AUTHOR_NAME, AUTHOR_URL, REPO_URL, SITE_NAME } from "@/lib/site";

const FEATURES = [
  {
    title: "Local WhatsApp socket",
    detail:
      "Connects via Baileys Multi-Device using a QR code or 8-digit pairing code. Session credentials stay in data/wa-session/ on your own machine.",
  },
  {
    title: "CSV and VCF contact import",
    detail:
      "Load Google Contacts CSV exports, plain name,phone CSV files, or phone .vcf vCard files. Fix numbers inline and keep names when switching to paste mode.",
  },
  {
    title: "Personalized copy and live bubble preview",
    detail:
      "Insert {recipient name} placeholders and attach images, video, or documents (up to 5 shared files, or matched per contact). Preview how the outgoing bubble renders before sending.",
  },
  {
    title: "Pacing, cooldowns, and daily cap",
    detail:
      "Adds randomized jitter on top of a 10 to 300 second base delay, pauses automatically after each batch, and enforces a rolling 24-hour message limit from .env.",
  },
  {
    title: "Scheduling and inline campaign edits",
    detail:
      "Queue messages for a later date and time, track sent/waiting/failed counts, edit waiting messages or phone numbers, and cancel remaining recipients at any point.",
  },
  {
    title: "Password-guarded API",
    detail:
      "All workspace actions and API routes require a signed HttpOnly session cookie derived from APP_PASSWORD and AUTH_SECRET.",
  },
];

const QUICK_START_STEPS = `git clone ${REPO_URL}.git
cd wa-dispatch
npm install
cp .env.example .env   # Set APP_PASSWORD and a 32+ char AUTH_SECRET
npm run build
npm run start`;

const COMMON_QUESTIONS = [
  {
    question: "Where are my contacts and WhatsApp login stored?",
    answer:
      "Everything stays on the machine running the app: WhatsApp keys live in data/wa-session/, send history is saved in data/send-history.json, and uploaded files are stored temporarily in data/uploads/ until the campaign finishes.",
  },
  {
    question: "Can this guarantee zero risk of a WhatsApp ban?",
    answer:
      "No. Automated sending on personal WhatsApp accounts goes against WhatsApp terms if used for unsolicited messages. Keep lists small, message only people who know you or opted in, and stick to conservative delays and daily limits.",
  },
  {
    question: "What license does WhatsApp Dispatch use?",
    answer:
      "It is released under the MIT License with required attribution to Dippu Sinha. You can use, modify, and share it as long as the copyright and license notice remain intact.",
  },
];

export function PublicOverview() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="wa-topbar">
        <div className="wa-shell">
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <div className="flex items-center gap-3 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt={SITE_NAME} width={36} height={36} className="rounded-lg shrink-0" />
              <div className="min-w-0">
                <span className="block truncate text-base font-bold leading-tight tracking-tight">{SITE_NAME}</span>
                <span className="block truncate text-xs" style={{ color: "var(--ink-secondary)" }}>
                  Open-source tool by {AUTHOR_NAME}
                </span>
              </div>
            </div>

            <nav aria-label="Primary" className="flex flex-wrap items-center gap-2">
              <a href="#features" className="wa-btn wa-btn-sm">
                Features
              </a>
              <a href="#setup" className="wa-btn wa-btn-sm">
                Setup
              </a>
              <ThemeToggle />
              <Link href="/login" className="wa-btn wa-btn-primary wa-btn-sm">
                Sign in
              </Link>
            </nav>
          </div>
          <div className="wa-ruler" aria-hidden="true" />
        </div>
      </header>

      <main className="wa-shell flex-1 w-full py-10 grid gap-10">
        <section className="wa-card grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.85fr)] lg:items-center">
          <div>
            <p className="font-mono text-xs font-semibold" style={{ color: "var(--accent-primary)" }}>
              wa-dispatch | MIT License | Created by {AUTHOR_NAME}
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
              Send paced WhatsApp campaigns straight from your own machine.
            </h1>
            <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              {SITE_NAME} is a local-first Next.js and Baileys web workspace built by{" "}
              <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer" className="underline font-semibold" style={{ color: "var(--ink-primary)" }}>
                {AUTHOR_NAME}
              </a>
              . Import contacts from CSV or phone .vcf exports, preview each personalized message in a WhatsApp chat bubble,
              attach images or documents, and keep sending speeds conservative with jitter and batch pauses.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/login" className="wa-btn wa-btn-primary">
                Open workspace
              </Link>
              <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="wa-btn">
                Source on GitHub
              </a>
            </div>
          </div>

          <div className="wa-phone-frame" aria-label="Sample WhatsApp message preview">
            <div className="wa-phone-head">
              <div className="wa-phone-avatar" aria-hidden="true">
                A
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold leading-tight">Aarav Sharma</p>
                <p className="text-[11px] opacity-85">Sample preview</p>
              </div>
            </div>
            <div className="wa-phone-body">
              <div className="wa-bubble-out">
                <p className="text-sm leading-snug">
                  Happy New Year 2027 Aarav! Hope this year brings good health and great work.
                </p>
                <div className="wa-bubble-meta">
                  <span>12:01 AM</span>
                  <svg
                    width="15"
                    height="11"
                    viewBox="0 0 16 11"
                    fill="none"
                    aria-hidden="true"
                    style={{ color: "var(--wa-tick)" }}
                  >
                    <path
                      d="M1 5.5L4.5 9L11.5 1.5M6 9L9.5 9L15 2"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="grid gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">What it includes</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
              No cloud dashboard, no monthly API fee, and no third-party Chrome extension reading your chats.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((item) => (
              <article key={item.title} className="wa-card">
                <h3 className="text-base font-bold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  {item.detail}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section id="setup" className="wa-card grid gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight">Run it locally</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
              Requires Node.js 20 or newer. Session keys and uploaded files remain gitignored in the local data folder.
            </p>
          </div>
          <pre
            className="wa-box overflow-x-auto p-4 font-mono text-xs sm:text-sm leading-relaxed"
            style={{ color: "var(--ink-primary)" }}
          >
            <code>{QUICK_START_STEPS}</code>
          </pre>
          <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
            Then open <span className="font-mono">http://127.0.0.1:3000/login</span> and sign in with your{" "}
            <span className="font-mono">APP_PASSWORD</span>. If you host this publicly, set{" "}
            <span className="font-mono">NEXT_PUBLIC_SITE_URL</span> in <span className="font-mono">.env</span> so canonical URLs,{" "}
            <span className="font-mono">sitemap.xml</span>, and Open Graph tags point to your domain.
          </p>
        </section>

        <section className="grid gap-4">
          <h2 className="text-xl font-bold tracking-tight">Common questions</h2>
          <div className="grid gap-3">
            {COMMON_QUESTIONS.map((item) => (
              <article key={item.question} className="wa-card">
                <h3 className="text-sm font-bold">{item.question}</h3>
                <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  {item.answer}
                </p>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="wa-shell py-6 text-xs" style={{ color: "var(--ink-secondary)", borderTop: "1px solid var(--border-subtle)" }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Copyright (c) 2026-2027{" "}
            <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer" className="underline font-semibold" style={{ color: "var(--ink-primary)" }}>
              {AUTHOR_NAME}
            </a>
            . Released under the MIT License (attribution required in copies and forks).
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="underline">
              GitHub
            </a>
            <Link href="/login" className="underline">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
