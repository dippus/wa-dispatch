"use client";

import { useCallback, useEffect, useState } from "react";
import { CampaignComposer } from "@/components/CampaignComposer";
import { CampaignsCard } from "@/components/CampaignsCard";
import { ConnectionCard } from "@/components/ConnectionCard";
import { ScheduledCard } from "@/components/ScheduledCard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AUTHOR_NAME, AUTHOR_URL, REPO_URL, SITE_NAME } from "@/lib/site";
import type { DispatchUsage, WaConnectionStatus } from "@/lib/types";

const HEADER_STATUS: Record<WaConnectionStatus, { label: string; className: string }> = {
  DISCONNECTED: { label: "Not connected", className: "wa-pill wa-pill-neutral" },
  STARTING: { label: "Connecting…", className: "wa-pill wa-pill-warn" },
  QR_REQUIRED: { label: "Scan QR", className: "wa-pill wa-pill-warn" },
  CODE_REQUIRED: { label: "Enter code", className: "wa-pill wa-pill-warn" },
  CONNECTED: { label: "WhatsApp Connected", className: "wa-pill wa-pill-success" },
  ERROR: { label: "Connection error", className: "wa-pill wa-pill-error" },
};

export function DashboardWorkspace() {
  const [status, setStatus] = useState<WaConnectionStatus>("DISCONNECTED");
  const [usage, setUsage] = useState<DispatchUsage | null>(null);
  const [campaignRefresh, setCampaignRefresh] = useState(0);
  const [scheduleRefresh, setScheduleRefresh] = useState(0);

  const handleStatus = useCallback((next: WaConnectionStatus) => setStatus(next), []);

  useEffect(() => {
    const loadUsage = async () => {
      try {
        const res = await fetch("/api/usage", { cache: "no-store" });
        if (res.ok) setUsage((await res.json()) as DispatchUsage);
      } catch {
        // Retry on next interval.
      }
    };
    const initial = window.setTimeout(() => void loadUsage(), 0);
    const interval = window.setInterval(() => void loadUsage(), 5000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
    };
  }, [campaignRefresh]);

  const badge = HEADER_STATUS[status];
  const usedShare = usage ? Math.min(usage.sentToday / Math.max(usage.dailyLimit, 1), 1) : 0;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="wa-topbar">
        <div className="wa-shell">
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <div className="flex items-center gap-3 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt={SITE_NAME} width={36} height={36} className="rounded-lg shrink-0" />
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold leading-tight tracking-tight">{SITE_NAME}</h1>
                <p className="truncate text-xs" style={{ color: "var(--ink-secondary)" }}>
                  Bulk WhatsApp campaign sender with paced delivery
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {usage && (
                <div
                  className="wa-box flex items-center gap-2 px-3 py-1.5 text-xs font-semibold"
                  title="Messages sent in rolling 24 hours vs daily safety limit"
                >
                  <span className="h-1.5 w-14 overflow-hidden rounded-full" style={{ background: "var(--border-subtle)" }}>
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${usedShare * 100}%`,
                        background: usedShare >= 0.9 ? "var(--status-error)" : "var(--accent-primary)",
                      }}
                    />
                  </span>
                  <span className="font-mono">
                    {usage.sentToday} / {usage.dailyLimit} today
                  </span>
                </div>
              )}

              <span className={badge.className}>{badge.label}</span>
              <ThemeToggle />

              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/auth/logout", { method: "POST" });
                  window.location.replace("/login");
                }}
                className="wa-btn wa-btn-sm"
              >
                Sign out
              </button>
            </div>
          </div>
          <div className="wa-ruler" aria-hidden="true" />
        </div>
      </header>

      <main className="wa-shell flex-1 w-full py-6">
        <div className="wa-workspace-grid">
          <div className="grid gap-5">
            <ConnectionCard onStatus={handleStatus} />
            <ScheduledCard refreshToken={scheduleRefresh} />
          </div>

          <CampaignComposer
            connectionStatus={status}
            usage={usage}
            onCampaign={() => setCampaignRefresh((v) => v + 1)}
            onScheduled={() => setScheduleRefresh((v) => v + 1)}
          />
        </div>

        <CampaignsCard refreshToken={campaignRefresh} />
      </main>

      <footer className="wa-shell py-5 text-xs" style={{ color: "var(--ink-secondary)", borderTop: "1px solid var(--border-subtle)" }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {SITE_NAME} by{" "}
            <a href={AUTHOR_URL} target="_blank" rel="noopener noreferrer" className="underline">
              {AUTHOR_NAME}
            </a>{" "}
            (MIT License)
          </span>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="underline">
            github.com/dippus/wa-dispatch
          </a>
        </div>
      </footer>
    </div>
  );
}
