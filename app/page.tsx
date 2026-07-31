"use client";

import { useCallback, useEffect, useState } from "react";
import { CampaignComposer } from "@/components/CampaignComposer";
import { CampaignsCard } from "@/components/CampaignsCard";
import { ConnectionCard } from "@/components/ConnectionCard";
import { ScheduledCard } from "@/components/ScheduledCard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { DEFAULT_DELAY_SECONDS } from "@/lib/constants";
import type { DispatchUsage, WaConnectionStatus } from "@/lib/types";

type StageFilter = "all" | "setup" | "queues";

const STATUS_BADGES: Record<WaConnectionStatus, { label: string; className: string }> = {
  DISCONNECTED: { label: "OFFLINE", className: "save-badge" },
  STARTING: { label: "STARTING", className: "save-badge is-warn" },
  QR_REQUIRED: { label: "SCAN_QR", className: "save-badge is-warn" },
  CODE_REQUIRED: { label: "PAIR_CODE", className: "save-badge is-warn" },
  CONNECTED: { label: "WA_LINKED", className: "save-badge is-connected" },
  ERROR: { label: "CONN_ERROR", className: "save-badge is-error" },
};

export default function HomePage() {
  const [status, setStatus] = useState<WaConnectionStatus>("DISCONNECTED");
  const [usage, setUsage] = useState<DispatchUsage | null>(null);
  const [campaignRefresh, setCampaignRefresh] = useState(0);
  const [scheduleRefresh, setScheduleRefresh] = useState(0);
  const [stageFilter, setStageFilter] = useState<StageFilter>("all");
  const [highlightedStep, setHighlightedStep] = useState<string | null>("step-01");
  const [formStats, setFormStats] = useState({
    recipients: 0,
    files: 0,
    delaySeconds: DEFAULT_DELAY_SECONDS,
  });
  const [scheduleCount, setScheduleCount] = useState(0);
  const [campaignCounts, setCampaignCounts] = useState({ active: 0, total: 0 });

  const handleStatus = useCallback((next: WaConnectionStatus) => setStatus(next), []);
  const handleStatsChange = useCallback(
    (stats: { recipients: number; files: number; delaySeconds: number }) => setFormStats(stats),
    [],
  );
  const handleCampaignCounts = useCallback(
    (counts: { active: number; total: number }) => setCampaignCounts(counts),
    [],
  );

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

  function jumpToStep(stepId: string, requiredStage?: StageFilter) {
    if (requiredStage && stageFilter !== "all" && stageFilter !== requiredStage) {
      setStageFilter("all");
    }
    setHighlightedStep(stepId);
    window.requestAnimationFrame(() => {
      document.getElementById(stepId)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const badge = STATUS_BADGES[status];
  const usedShare = usage ? Math.min(usage.sentToday / Math.max(usage.dailyLimit, 1), 1) : 0;

  const branches = [
    {
      stepId: "step-01",
      folder: "01_WhatsApp_Link/",
      count: status === "CONNECTED" ? "LINKED" : "READY",
      stage: "setup" as const,
      items: ["QR / Pairing Code Auth", "Local Multi-Device Keys"],
    },
    {
      stepId: "step-02",
      folder: "02_Recipients/",
      count: String(formStats.recipients),
      stage: "setup" as const,
      items: ["Google CSV / Phone .vcf", "Manual Number Entry"],
    },
    {
      stepId: "step-03",
      folder: "03_Message_&_Media/",
      count: `${formStats.files}f`,
      stage: "setup" as const,
      items: ["Template ({recipient name})", "Images, Videos & Docs"],
    },
    {
      stepId: "step-04",
      folder: "04_Sending_&_Pacing/",
      count: `${formStats.delaySeconds}s`,
      stage: "setup" as const,
      items: ["Randomized Gap & Cooldowns", "Consent & Dispatch"],
    },
    {
      stepId: "step-05",
      folder: "05_Scheduled_Queue/",
      count: String(scheduleCount),
      stage: "queues" as const,
      items: ["Upcoming Timed Sends"],
    },
    {
      stepId: "step-06",
      folder: "06_Live_Results/",
      count: `${campaignCounts.active}/${campaignCounts.total}`,
      stage: "queues" as const,
      items: ["Delivery Status & Inline Edits"],
    },
  ];

  const showSetup = stageFilter === "all" || stageFilter === "setup";
  const showQueues = stageFilter === "all" || stageFilter === "queues";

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
                  <p className="brand-subtitle">
                    Local-first WhatsApp messaging pipeline with CSV/VCF personalization and anti-spam pacing.
                  </p>
                </div>
              </div>

              <div className="header-controls">
                {usage && (
                  <div
                    className="progress-readout"
                    title="Messages sent in the rolling 24-hour window vs daily safety limit"
                  >
                    <div className="progress-track" aria-hidden="true">
                      <div
                        className={`progress-fill${usedShare >= 0.9 ? " is-high" : ""}`}
                        style={{ width: `${usedShare * 100}%` }}
                      />
                    </div>
                    <span className="progress-text">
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
                  className="bp-btn bp-btn-sm"
                >
                  Sign out
                </button>
              </div>
            </div>
            <div className="ruler-scale" aria-hidden="true" />
          </div>
        </div>

        <div className="bp-shell">
          <nav className="main-nav" aria-label="Pipeline views">
            <div className="tab-list" role="tablist" aria-label="Pipeline sections">
              {(
                [
                  { id: "all", label: "Full Pipeline (01–06)" },
                  { id: "setup", label: "Link & Compose (01–04)" },
                  { id: "queues", label: "Queues & Results (05–06)" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={stageFilter === tab.id}
                  onClick={() => setStageFilter(tab.id)}
                  className="tab-btn"
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="nav-actions">
              <span className="save-badge is-connected">LOCAL_ONLY · 127.0.0.1</span>
              <button
                type="button"
                onClick={() => jumpToStep("step-06", "queues")}
                className="bp-btn bp-btn-sm"
              >
                Live Results ({campaignCounts.total})
              </button>
            </div>
          </nav>
        </div>
      </header>

      <main className="main-content bp-shell flex-1 w-full">
        <div className="overview-strip" aria-label="Workflow summary">
          <div>
            <h2>Workflow Architecture</h2>
            <p>
              Link WhatsApp via local Multi-Device socket, import contacts from CSV or `.vcf`, customize messages with{" "}
              <span className="font-mono">{`{recipient name}`}</span>, and dispatch safely with randomized delays.
            </p>
          </div>
          <div>
            <h3>Active Safety Guardrails</h3>
            <ul className="covers-list">
              <li>Minimum {formStats.delaySeconds}s gap + up to 50% randomized jitter</li>
              <li>
                {usage
                  ? `Batch cooldown every ${usage.batchSize} messages (${usage.batchPauseSeconds}–${usage.batchPauseSeconds * 2}s)`
                  : "Batch cooldown pauses configured in .env"}
              </li>
              <li>
                {usage
                  ? `Rolling 24h cap: ${usage.sentToday} of ${usage.dailyLimit} used`
                  : "Rolling 24h safety limit active"}
              </li>
            </ul>
          </div>
        </div>

        <div className="architecture-grid">
          <aside className="tree-panel" aria-label="Pipeline folder tree">
            <div className="tree-root-label">
              <span aria-hidden="true">[DIR]</span>
              <span>WA_DISPATCH/</span>
            </div>
            <ul className="tree-list">
              {branches.map((branch) => {
                const isActive = highlightedStep === branch.stepId;
                return (
                  <li key={branch.stepId} className="tree-branch">
                    <div className="tree-folder-row">
                      <button
                        type="button"
                        onClick={() => jumpToStep(branch.stepId, branch.stage)}
                        className={`tree-folder-btn${isActive ? " is-active" : ""}`}
                      >
                        <span className="truncate">{branch.folder}</span>
                        <span className="tree-count">{branch.count}</span>
                      </button>
                    </div>
                    <ul className="tree-sublist">
                      {branch.items.map((item) => (
                        <li key={item} className="tree-item">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </aside>

          <div className="cards-column">
            {showSetup && (
              <>
                <ConnectionCard onStatus={handleStatus} highlighted={highlightedStep === "step-01"} />
                <CampaignComposer
                  connectionStatus={status}
                  usage={usage}
                  highlightedStep={highlightedStep}
                  onStatsChange={handleStatsChange}
                  onCampaign={() => setCampaignRefresh((v) => v + 1)}
                  onScheduled={() => setScheduleRefresh((v) => v + 1)}
                />
              </>
            )}

            {showQueues && (
              <>
                <ScheduledCard
                  refreshToken={scheduleRefresh}
                  highlighted={highlightedStep === "step-05"}
                  onCountChange={setScheduleCount}
                />
                <CampaignsCard
                  refreshToken={campaignRefresh}
                  highlighted={highlightedStep === "step-06"}
                  onCountChange={handleCampaignCounts}
                />
              </>
            )}
          </div>
        </div>

        <div className="legend-bar" aria-label="Runtime configuration summary">
          <div className="legend-item">
            <div>
              <div className="legend-code">MESSAGE_DELAY_PACING</div>
              <div className="legend-desc">
                {formStats.delaySeconds}s base gap + up to 50% randomized extra per contact
              </div>
            </div>
            <button type="button" onClick={() => jumpToStep("step-04", "setup")} className="bp-btn bp-btn-sm bp-btn-primary">
              Adjust
            </button>
          </div>
          <div className="legend-item">
            <div>
              <div className="legend-code">BATCH_COOLDOWN</div>
              <div className="legend-desc">
                {usage
                  ? `Pause ${usage.batchPauseSeconds}–${usage.batchPauseSeconds * 2}s after every ${usage.batchSize} msgs`
                  : "Configured via BATCH_SIZE & BATCH_PAUSE_SECONDS"}
              </div>
            </div>
            <button type="button" onClick={() => jumpToStep("step-05", "queues")} className="bp-btn bp-btn-sm">
              Queue
            </button>
          </div>
          <div className="legend-item">
            <div>
              <div className="legend-code">DAILY_SAFETY_CAP</div>
              <div className="legend-desc">
                {usage
                  ? `${usage.sentToday} / ${usage.dailyLimit} sent in rolling 24h window`
                  : "Local .env rolling 24h limit"}
              </div>
            </div>
            <button type="button" onClick={() => jumpToStep("step-06", "queues")} className="bp-btn bp-btn-sm">
              Logs
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
