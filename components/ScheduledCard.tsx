"use client";

import { format } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import type { ScheduledRecord } from "@/lib/types";

const BADGE_CLASS: Record<ScheduledRecord["status"], string> = {
  SCHEDULED: "wa-pill wa-pill-neutral",
  QUEUED: "wa-pill wa-pill-warn",
  PROCESSING: "wa-pill wa-pill-info",
  COMPLETED: "wa-pill wa-pill-success",
};

export function ScheduledCard({ refreshToken }: { refreshToken: number }) {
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
      setSchedules(data as ScheduledRecord[]);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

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
    <section className="wa-card">
      <div className="wa-card-head">
        <div>
          <h2 className="wa-card-title">Scheduled</h2>
          <p className="wa-card-sub">Keep this local app open until scheduled sends finish.</p>
        </div>
        <span className="wa-pill wa-pill-neutral">{schedules.length}</span>
      </div>

      {error && <p className="wa-alert wa-alert-error mb-3">{error}</p>}

      <div className="grid gap-3">
        {schedules.length === 0 && (
          <p
            className="wa-box p-4 text-center text-xs"
            style={{ borderStyle: "dashed", color: "var(--ink-secondary)" }}
          >
            No scheduled campaigns. Choose &ldquo;Schedule&rdquo; when sending to queue one.
          </p>
        )}

        {schedules.map((entry) => {
          const sent = entry.results?.filter((r) => r.status === "SENT").length ?? 0;
          if (editing?.id === entry.id) {
            return (
              <article key={entry.id} className="wa-box grid gap-3 p-3.5" style={{ borderColor: "var(--accent-primary)" }}>
                <textarea
                  value={editing.message}
                  onChange={(event) => setEditing({ ...editing, message: event.target.value })}
                  rows={3}
                  className="wa-textarea text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={editing.date}
                    onChange={(event) => setEditing({ ...editing, date: event.target.value })}
                    className="wa-input text-xs"
                  />
                  <input
                    type="time"
                    value={editing.time}
                    onChange={(event) => setEditing({ ...editing, time: event.target.value })}
                    className="wa-input text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => void saveEdit()} className="wa-btn wa-btn-primary wa-btn-sm">
                    Save
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className="wa-btn wa-btn-sm">
                    Cancel
                  </button>
                </div>
              </article>
            );
          }

          return (
            <article key={entry.id} className="wa-box flex flex-col gap-2 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-sm font-semibold">{entry.message.split("\n")[0] || "(file only)"}</p>
                <span className={BADGE_CLASS[entry.status]}>
                  {entry.status === "PROCESSING" ? "Sending" : entry.status}
                </span>
              </div>
              <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                {format(new Date(entry.scheduledAt), "dd MMM, hh:mm a")} · {entry.recipients.length} recipient
                {entry.recipients.length === 1 ? "" : "s"}
              </p>
              {entry.status !== "SCHEDULED" && (
                <p className="font-mono text-xs" style={{ color: "var(--ink-secondary)" }}>
                  {sent}/{entry.recipients.length} sent
                </p>
              )}
              {entry.status === "SCHEDULED" && (
                <div className="flex gap-2 pt-1">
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
                    className="wa-btn wa-btn-sm"
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => void cancelSchedule(entry.id)} className="wa-btn wa-btn-danger wa-btn-sm">
                    Cancel
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
