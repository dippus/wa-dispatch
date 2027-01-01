"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AUTHOR_NAME, AUTHOR_URL, REPO_URL, SITE_NAME } from "@/lib/site";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Sign-in failed.");
      window.location.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="wa-topbar">
        <div className="wa-shell">
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <Link href="/" className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt={SITE_NAME} width={36} height={36} className="rounded-lg" />
              <div>
                <h1 className="text-base font-bold leading-tight tracking-tight">{SITE_NAME}</h1>
                <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                  Local WhatsApp Campaign Workspace
                </p>
              </div>
            </Link>
            <ThemeToggle />
          </div>
          <div className="wa-ruler" aria-hidden="true" />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <form onSubmit={signIn} className="wa-card w-full max-w-md">
          <div className="flex items-center gap-3 mb-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={42} height={42} className="rounded-xl" />
            <div>
              <h2 className="text-lg font-bold leading-tight">Sign in to {SITE_NAME}</h2>
              <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                Runs locally on 127.0.0.1
              </p>
            </div>
          </div>

          <label className="block text-sm font-semibold" htmlFor="password">
            Workspace Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password from .env"
            className="wa-input mt-2 font-mono"
          />

          {error && <p className="wa-alert wa-alert-error mt-3">{error}</p>}

          <button type="submit" disabled={busy || !password} className="wa-btn wa-btn-primary mt-5 w-full">
            {busy ? "Signing in…" : "Sign in"}
          </button>

          <p className="mt-4 text-xs" style={{ color: "var(--ink-secondary)" }}>
            Your contacts, media files, and WhatsApp login keys remain strictly on this computer.
          </p>
        </form>
      </main>

      <footer className="wa-shell py-5 text-xs text-center" style={{ color: "var(--ink-secondary)" }}>
        Built by{" "}
        <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer" className="underline">
          {AUTHOR_NAME}
        </a>{" "}
        (MIT License) ·{" "}
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="underline">
          GitHub
        </a>
      </footer>
    </div>
  );
}
