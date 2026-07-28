"use client";

import { useCallback, useEffect, useState } from "react";
import { CampaignStatusCard } from "@/components/CampaignStatusCard";
import { StepCard } from "@/components/StepCard";
import type { CampaignRecord } from "@/lib/types";

export function CampaignsCard({
  refreshToken,
  highlighted = false,
  onCountChange,
}: {
  refreshToken: number;
  highlighted?: boolean;
  onCountChange?: (counts: { active: number; total: number }) => void;
}) {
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
      const list = data as CampaignRecord[];
      setCampaigns(list);
      onCountChange?.({
        active: list.filter((c) => c.status !== "COMPLETED").length,
        total: list.length,
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [onCountChange]);

  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 1500);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [refresh, refreshToken]);

  const activeCount = campaigns.filter((c) => c.status !== "COMPLETED").length;

  return (
    <StepCard
      id="step-06"
      domain="dispatch"
      stepNumber="06"
      category="LIVE RESULTS"
      title="Campaign Progress & Logs"
      subtitle="Track sent, waiting, failed, and removed recipients in real time."
      tag={`${activeCount} ACTIVE · ${campaigns.length} TOTAL`}
      icon="results"
      highlighted={highlighted}
    >
      {error && <p className="bp-alert bp-alert-error mb-3">{error}</p>}
      {campaigns.length === 0 ? (
        <p
          className="bp-surface-box p-4 text-center text-sm"
          style={{ borderStyle: "dashed", color: "var(--ink-secondary)" }}
        >
          No campaigns run yet in this session. Launch Step 04 to view live delivery progress here.
        </p>
      ) : (
        <div className="grid gap-4">
          {campaigns.map((campaign) => (
            <CampaignStatusCard key={campaign.id} campaign={campaign} onChanged={() => void refresh()} />
          ))}
        </div>
      )}
    </StepCard>
  );
}
