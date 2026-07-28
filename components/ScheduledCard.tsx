"use client";

import { format } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import { StepCard } from "@/components/StepCard";
import type { ScheduledRecord } from "@/lib/types";

const badgeClass: Record<ScheduledRecord["status"], string> = {
  SCHEDULED: "bp-pill bp-pill-neutral",
  QUEUED: "bp-pill bp-pill-warn",
  PROCESSING: "bp-pill bp-pill-info",
  COMPLETED: "bp-pill bp-pill-success",
};

export function ScheduledCard({
  refreshToken,
  highlighted = false,
  onCountChange,
}: {
  refreshToken: number;
  highlighted?: boolean;
  onCountChange?: (count: number) => void;
}) {
  const [schedules, setSchedules] = useState<ScheduledRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; message: string; date: string; time: string } | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/schedule", { cache: "no-store" });
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error((data as { error?: string }).error ?? "Unable to load schedules.");
      const list = data as ScheduledRecord[];
      setSchedules(list);
      onCountChange?.(list.length);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [onCountChange]);

  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 2000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [refresh, refreshToken]);

  async function saveEdit() {
    if (!editing) return;
    const response = await fetch(`/api/schedule/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: editing.message,
        scheduledAt: new Date(`${editing.date}T${editing.time}`).toISOString(),
      }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error ?? "Unable to update schedule.");
      return;
    }
    setError(null);
    setEditing(null);
    await refresh();
  }

  async function cancelSchedule(id: string) {
    const response = await fetch(`/api/schedule/${id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error ?? "Unable to cancel schedule.");
      return;
    }
    await refresh();
  }

  return (
    <StepCard
      id="step-05"
      domain="connection"
      stepNumber="05"
      category="SCHEDULED QUEUE"
      title="Scheduled Campaigns"
      subtitle="Scheduled campaigns dispatch automatically while this local server runs."
      tag={`${schedules.length} SCHEDULED`}
      icon="clock"
      highlighted={highlighted}
    >
      {error && <p className="bp-alert bp-alert-error mb-3">{error}</p>}
      <div className="grid gap-3">
        {schedules.length === 0 && (
          <p
            className="bp-surface-box p-4 text-center text-sm"
            style={{ borderStyle: "dashed", color: "var(--ink-secondary)" }}
          >
            Nothing scheduled yet. Switch &ldquo;Dispatch timing&rdquo; to <strong>Schedule</strong> in Step 04.
          </p>
        )}

        {schedules.map((entry) => {
          const sent = entry.results?.filter((r) => r.status === "SENT").length ?? 0;
          if (editing?.id === entry.id) {
            return (
              <article
                key={entry.id}
                className="bp-surface-box grid gap-3 p-4"
                style={{ borderColor: "var(--accent-primary)" }}
              >
                <textarea
                  value={editing.message}
                  onChange={(event) => setEditing({ ...editing, message: event.target.value })}
                  rows={4}
                  className="bp-textarea text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    value={editing.date}
                    onChange={(event) => setEditing({ ...editing, date: event.target.value })}
                    className="bp-input w-auto text-sm"
                  />
                  <input
                    type="time"
                    value={editing.time}
                    onChange={(event) => setEditing({ ...editing, time: event.target.value })}
                    className="bp-input w-auto text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => void saveEdit()} className="bp-btn bp-btn-primary bp-btn-sm">
                    Save
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className="bp-btn bp-btn-sm">
                    Cancel
                  </button>
                </div>
              </article>
            );
          }

          return (
            <article key={entry.id} className="bp-surface-box flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold">{entry.message.split("\n")[0] || "(file only)"}</p>
                <p className="mt-1 text-sm" style={{ color: "var(--ink-secondary)" }}>
                  {format(new Date(entry.scheduledAt), "dd MMM yyyy — hh:mm a")} · {entry.recipients.length} recipient
                  {entry.recipients.length === 1 ? "" : "s"}
                </p>
                {entry.status !== "SCHEDULED" && (
                  <p className="mt-1 font-mono text-xs" style={{ color: "var(--ink-secondary)" }}>
                    {sent}/{entry.recipients.length} sent
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className={badgeClass[entry.status]}>
                  {entry.status === "PROCESSING" ? "SENDING" : entry.status}
                </span>
                {entry.status === "SCHEDULED" && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          id: entry.id,
                          message: entry.message,
                          date: format(new Date(entry.scheduledAt), "yyyy-MM-dd"),
                          time: format(new Date(entry.scheduledAt), "HH:mm"),
                        })
                      }
                      className="bp-btn bp-btn-sm"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void cancelSchedule(entry.id)}
                      className="bp-btn bp-btn-danger bp-btn-sm"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </StepCard>
  );
}
