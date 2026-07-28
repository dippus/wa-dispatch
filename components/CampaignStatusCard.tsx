"use client";

import { useState } from "react";
import type { CampaignEditPayload, CampaignRecord, DeliveryState } from "@/lib/types";

type Filter = "ALL" | "PENDING" | "SENT" | "FAILED" | "SKIPPED";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "PENDING", label: "Waiting" },
  { value: "SENT", label: "Sent" },
  { value: "FAILED", label: "Failed" },
  { value: "SKIPPED", label: "Removed" },
];

const campaignBadge: Record<CampaignRecord["status"], string> = {
  QUEUED: "bp-pill bp-pill-warn",
  PROCESSING: "bp-pill bp-pill-info",
  COMPLETED: "bp-pill bp-pill-success",
};

const statusBadge: Record<DeliveryState, string> = {
  PENDING: "bp-pill bp-pill-neutral",
  SENDING: "bp-pill bp-pill-warn",
  SENT: "bp-pill bp-pill-success",
  FAILED: "bp-pill bp-pill-error",
  SKIPPED: "bp-pill bp-pill-neutral line-through opacity-65",
};

export function CampaignStatusCard({
  campaign,
  onChanged,
}: {
  campaign: CampaignRecord;
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingMessage, setEditingMessage] = useState<string | null>(null);
  const [editingRecipient, setEditingRecipient] = useState<{ index: number; name: string; phone: string } | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [open, setOpen] = useState(campaign.status !== "COMPLETED");

  const active = campaign.status !== "COMPLETED";
  const count = (state: DeliveryState) => campaign.results.filter((r) => r.status === state).length;
  const pendingCount = count("PENDING");
  const sentCount = count("SENT");
  const failedCount = count("FAILED");
  const skippedCount = count("SKIPPED");
  const total = Math.max(campaign.results.length, 1);

  const counts: Record<Filter, number> = {
    ALL: campaign.results.length,
    PENDING: pendingCount + count("SENDING"),
    SENT: sentCount,
    FAILED: failedCount,
    SKIPPED: skippedCount,
  };
  const canEdit = active && pendingCount > 0;

  async function applyEdit(payload: CampaignEditPayload): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/send/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to edit campaign.");
      onChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setBusy(false);
    }
  }

  const summary =
    campaign.status === "COMPLETED"
      ? "Complete"
      : campaign.status === "QUEUED"
        ? "Queued: starts after current campaign finishes"
        : campaign.nextSendAt
          ? `Next message at ${new Date(campaign.nextSendAt).toLocaleTimeString()}`
          : "Dispatching sequentially…";

  return (
    <article className="bp-surface-box p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={campaignBadge[campaign.status]}>
              {campaign.status === "PROCESSING" ? "SENDING" : campaign.status}
            </span>
            <span className="font-mono text-xs" style={{ color: "var(--ink-secondary)" }}>
              {new Date(campaign.createdAt).toLocaleString()}
            </span>
          </div>
          <p className="mt-2 text-base font-semibold">
            {sentCount} of {campaign.results.length} sent
            {failedCount > 0 && <span style={{ color: "var(--status-error)" }}> · {failedCount} failed</span>}
            {pendingCount > 0 && <span style={{ color: "var(--ink-secondary)" }}> · {pendingCount} waiting</span>}
          </p>
          <p className="mt-0.5 text-xs" style={{ color: "var(--ink-secondary)" }}>
            {summary}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Cancel ${pendingCount} remaining message(s)?`)) void applyEdit({ action: "cancel" });
              }}
              className="bp-btn bp-btn-danger bp-btn-sm"
            >
              Cancel remaining
            </button>
          )}
          <button type="button" onClick={() => setOpen(!open)} className="bp-btn bp-btn-sm">
            {open ? "Hide details" : "Show details"}
          </button>
        </div>
      </div>

      <div className="mt-3 flex h-2 overflow-hidden rounded-full" style={{ background: "var(--bg-muted)" }} aria-hidden="true">
        <div style={{ width: `${(sentCount / total) * 100}%`, background: "var(--status-success)" }} />
        <div style={{ width: `${(failedCount / total) * 100}%`, background: "var(--status-error)" }} />
        <div style={{ width: `${(skippedCount / total) * 100}%`, background: "var(--border-strong)" }} />
      </div>

      {open && (
        <>
          <div className="bp-muted-box mt-4 p-3">
            {editingMessage === null ? (
              <div className="flex items-start justify-between gap-3">
                <p className="whitespace-pre-wrap text-sm">{campaign.message || "(file only)"}</p>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setEditingMessage(campaign.message)}
                    className="bp-btn bp-btn-sm shrink-0"
                  >
                    Edit message
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-2">
                <textarea
                  value={editingMessage}
                  onChange={(event) => setEditingMessage(event.target.value)}
                  rows={4}
                  className="bp-textarea text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (await applyEdit({ action: "message", message: editingMessage })) setEditingMessage(null);
                    }}
                    className="bp-btn bp-btn-primary bp-btn-sm"
                  >
                    Save message
                  </button>
                  <button type="button" onClick={() => setEditingMessage(null)} className="bp-btn bp-btn-sm">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          {error && <p className="bp-alert bp-alert-error mt-3">{error}</p>}

          <div className="mt-4 flex flex-wrap gap-1.5">
            {FILTERS.map((opt) =>
              opt.value === "ALL" || counts[opt.value] > 0 ? (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFilter(opt.value)}
                  className="bp-btn bp-btn-sm"
                  style={
                    filter === opt.value
                      ? {
                          background: "var(--accent-primary)",
                          borderColor: "var(--accent-primary)",
                          color: "var(--on-accent)",
                        }
                      : undefined
                  }
                >
                  {opt.label} {counts[opt.value]}
                </button>
              ) : null,
            )}
          </div>

          <div
            className="mt-3 max-h-[26rem] overflow-auto rounded-lg"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
          >
            {campaign.results.map((result, index) => {
              const shown =
                filter === "ALL" ||
                result.status === filter ||
                (filter === "PENDING" && result.status === "SENDING");
              if (!shown) return null;
              const editable = active && result.status === "PENDING";
              const editing = editingRecipient?.index === index;

              return (
                <div
                  key={index}
                  className="grid grid-cols-[1fr_auto] gap-4 px-4 py-3"
                  style={{ borderTop: index === 0 ? "none" : "1px solid var(--border-subtle)" }}
                >
                  {editing ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        value={editingRecipient.name}
                        onChange={(event) => setEditingRecipient({ ...editingRecipient, name: event.target.value })}
                        placeholder="Name"
                        className="bp-input text-sm"
                      />
                      <input
                        value={editingRecipient.phone}
                        onChange={(event) => setEditingRecipient({ ...editingRecipient, phone: event.target.value })}
                        placeholder="Phone with country code"
                        className="bp-input font-mono text-sm"
                      />
                    </div>
                  ) : (
                    <div>
                      {result.name && <p className="text-sm font-semibold">{result.name}</p>}
                      <p className="font-mono text-sm">{result.phone}</p>
                      {result.fileName && (
                        <p className="truncate text-xs" style={{ color: "var(--ink-secondary)" }}>
                          File: {result.fileName}
                        </p>
                      )}
                      {result.error && (
                        <p className="mt-1 text-xs" style={{ color: "var(--status-error)" }}>
                          {result.error}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-start gap-2 self-start">
                    {editing ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            const ok = await applyEdit({
                              action: "recipient",
                              index,
                              phone: editingRecipient.phone,
                              name: editingRecipient.name,
                            });
                            if (ok) setEditingRecipient(null);
                          }}
                          className="bp-btn bp-btn-primary bp-btn-sm"
                        >
                          Save
                        </button>
                        <button type="button" onClick={() => setEditingRecipient(null)} className="bp-btn bp-btn-sm">
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        {editable && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingRecipient({ index, name: result.name ?? "", phone: result.phone })
                              }
                              className="bp-btn bp-btn-sm"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void applyEdit({ action: "remove", index })}
                              className="bp-btn bp-btn-danger bp-btn-sm"
                            >
                              Remove
                            </button>
                          </>
                        )}
                        <span className={statusBadge[result.status]}>
                          {result.status === "SKIPPED" ? "REMOVED" : result.status}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </article>
  );
}
