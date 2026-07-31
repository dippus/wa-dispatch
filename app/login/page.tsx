"use client";

import { useState, type FormEvent } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";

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
      <header className="site-header">
        <div className="drafting-band">
          <div className="bp-shell">
            <div className="header-top">
              <div className="brand-wrap">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icon.svg" alt="WhatsApp Dispatch icon" className="brand-icon" />
                <div className="brand-block">
                  <h1>WhatsApp Dispatch</h1>
                  <p className="brand-subtitle">Local-first paced WhatsApp campaign workspace</p>
                </div>
              </div>
              <div className="header-controls">
                <ThemeToggle />
              </div>
            </div>
            <div className="ruler-scale" aria-hidden="true" />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <form onSubmit={signIn} className="module-card w-full max-w-md" data-domain="connection">
          <div className="module-header">
            <div className="module-title-group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt="" className="brand-icon" />
              <div>
                <span className="module-num">LOCAL AUTH | 127.0.0.1</span>
                <h2 className="module-title">Sign in to Workspace</h2>
              </div>
            </div>
            <span className="cefr-tag">ENV_GUARD</span>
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
            placeholder="Enter APP_PASSWORD from .env"
            className="bp-input mt-2 font-mono"
          />

          {error && <p className="bp-alert bp-alert-error mt-3">{error}</p>}

          <button type="submit" disabled={busy || !password} className="bp-btn bp-btn-primary mt-5 w-full">
            {busy ? "Signing in…" : "Sign in"}
          </button>

          <p className="mt-4 text-xs" style={{ color: "var(--ink-secondary)" }}>
            All contacts, media, and WhatsApp session keys stay locally on this computer.
          </p>
        </form>
      </main>
    </div>
  );
}
