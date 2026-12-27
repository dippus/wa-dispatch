"use client";

import { useCallback, useEffect, useState } from "react";
import { CampaignStatusCard } from "@/components/CampaignStatusCard";
import type { CampaignRecord } from "@/lib/types";

export function CampaignsCard({ refreshToken }: { refreshToken: number }) {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/send", { cache: "no-store" });
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error((data as { error?: string }).error ?? "Unable to load campaigns.");
      setCampaigns(data as CampaignRecord[]);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 1500);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [refresh, refreshToken]);

  if (campaigns.length === 0 && !error) return null;

  const activeCount = campaigns.filter((c) => c.status !== "COMPLETED").length;

  return (
    <section className="mt-6 grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Campaigns</h2>
          <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
            Live delivery progress and inline recipient management
          </p>
        </div>
        <span className="text-xs font-semibold" style={{ color: "var(--ink-secondary)" }}>
          {activeCount} active · {campaigns.length} total
        </span>
      </div>

      {error && <p className="wa-alert wa-alert-error">{error}</p>}

      <div className="grid gap-4">
        {campaigns.map((campaign) => (
          <CampaignStatusCard key={campaign.id} campaign={campaign} onChanged={() => void refresh()} />
        ))}
      </div>
    </section>
  );
}
