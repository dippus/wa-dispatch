"use client";

import { useCallback, useEffect, useState } from "react";
import { StepCard } from "@/components/StepCard";
import type { ConnectionSnapshot, WaConnectionStatus } from "@/lib/types";

const STATUS_LABELS: Record<WaConnectionStatus, string> = {
  DISCONNECTED: "Disconnected",
  STARTING: "Starting socket…",
  QR_REQUIRED: "Waiting for QR scan",
  CODE_REQUIRED: "Enter pairing code",
  CONNECTED: "Connected",
  ERROR: "Connection error",
};

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      style={{ color: "var(--accent-primary)" }}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

export function ConnectionCard({
  onStatus,
  highlighted = false,
}: {
  onStatus: (status: WaConnectionStatus) => void;
  highlighted?: boolean;
}) {
  const [snapshot, setSnapshot] = useState<ConnectionSnapshot>({ status: "DISCONNECTED", hasQr: false });
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<"qr" | "code">("qr");
  const [phoneNumber, setPhoneNumber] = useState("");

  const canConnect = snapshot.status === "DISCONNECTED" || snapshot.status === "ERROR";
  const isBusy = snapshot.status === "STARTING" || busy;

  const refresh = useCallback(async () => {
    let response: Response;
    try {
      response = await fetch("/api/whatsapp/status", { cache: "no-store" });
    } catch {
      return;
    }
    if (response.status === 401) {
      window.location.replace("/login");
      return;
    }
    if (!response.ok) return;

    const next = (await response.json()) as ConnectionSnapshot;
    setSnapshot(next);
    onStatus(next.status);

    if (next.hasQr) {
      try {
        const qrRes = await fetch("/api/whatsapp/qr", { cache: "no-store" });
        if (!qrRes.ok) return;
        const qrPayload = (await qrRes.json()) as { qr: string | null };
        setQrDataUrl(qrPayload.qr);
      } catch {
        // Retry on next poll.
      }
    } else {
      setQrDataUrl(null);
    }
  }, [onStatus]);

  useEffect(() => {
    const first = window.setTimeout(() => void refresh().catch(() => undefined), 0);
    const timer = window.setInterval(() => void refresh().catch(() => undefined), 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function runAction(action: "connect" | "disconnect") {
    setBusy(true);
    try {
      const response = await fetch(`/api/whatsapp/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "connect" ? { method, phoneNumber } : {}),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? `Unable to ${action}.`);
      await refresh();
    } catch (error) {
      setSnapshot({
        status: "ERROR",
        hasQr: false,
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <StepCard
      id="step-01"
      domain="connection"
      stepNumber="01"
      category="AUTH & SESSION"
      title={snapshot.status === "CONNECTED" ? "WhatsApp Account Linked" : "Connect Your WhatsApp"}
      subtitle={
        snapshot.phoneNumber
          ? `Linked number: +${snapshot.phoneNumber} · keys stored locally`
          : "Direct Multi-Device socket · zero headless Chrome overhead"
      }
      tag={STATUS_LABELS[snapshot.status].toUpperCase()}
      icon="link"
      highlighted={highlighted}
    >
      <div className="flex items-center gap-2 text-sm" style={{ color: "var(--ink-secondary)" }}>
        {isBusy && <Spinner />}
        <span>
          Status: <strong style={{ color: "var(--ink-primary)" }}>{STATUS_LABELS[snapshot.status]}</strong>
        </span>
      </div>

      {snapshot.status === "STARTING" && (
        <div className="bp-alert bp-alert-warn mt-4">
          <p className="flex items-center gap-2 font-semibold">
            <Spinner />
            Connecting to WhatsApp Multi-Device…
          </p>
          <p className="mt-1 text-xs">Fetching protocol state and preparing QR / pairing handshake.</p>
        </div>
      )}

      {snapshot.error && <p className="bp-alert bp-alert-error mt-4">{snapshot.error}</p>}

      {canConnect && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--ink-secondary)" }}>
            Link method
          </p>
          <div className="bp-segmented mt-2">
            {(["qr", "code"] as const).map((option) => (
              <button
                key={option}
                type="button"
                disabled={busy}
                onClick={() => setMethod(option)}
                className={`bp-segmented-btn${method === option ? " is-active" : ""}`}
              >
                {option === "qr" ? "QR code" : "Phone pairing code"}
              </button>
            ))}
          </div>

          {method === "code" && (
            <div className="mt-3 max-w-xs">
              <label className="block text-sm font-semibold" htmlFor="pairing-phone">
                Your WhatsApp number
              </label>
              <input
                id="pairing-phone"
                type="tel"
                inputMode="tel"
                placeholder="+91 98765 43210"
                value={phoneNumber}
                disabled={busy}
                onChange={(event) => setPhoneNumber(event.target.value)}
                className="bp-input mt-1.5 font-mono"
              />
              <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
                Include country code (e.g. +91). WhatsApp shows an 8-character pairing code here.
              </p>
            </div>
          )}
        </div>
      )}

      {snapshot.status === "CODE_REQUIRED" && snapshot.pairingCode && (
        <div className="bp-alert bp-alert-success mt-5">
          <p className="font-semibold">Enter this code in WhatsApp on your phone</p>
          <p className="mt-2 select-all font-mono text-3xl font-bold tracking-[0.22em]" style={{ color: "var(--ink-primary)" }}>
            {snapshot.pairingCode.length === 8
              ? `${snapshot.pairingCode.slice(0, 4)}-${snapshot.pairingCode.slice(4)}`
              : snapshot.pairingCode}
          </p>
          <ol className="mt-3 list-inside list-decimal text-sm leading-6">
            <li>Open WhatsApp → <strong>Linked devices</strong> → <strong>Link a device</strong>.</li>
            <li>Tap <strong>Link with phone number instead</strong> and enter the code.</li>
          </ol>
        </div>
      )}

      {qrDataUrl && (
        <div className="bp-surface-box mt-5 grid gap-5 p-4 sm:grid-cols-[auto_1fr] sm:items-center">
          {/* QR data URL comes directly from local server */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt="WhatsApp login QR code"
            className="h-48 w-48 rounded-lg bg-white p-2"
            style={{ border: "1.5px solid var(--border-strong)" }}
          />
          <div className="text-sm leading-6" style={{ color: "var(--ink-secondary)" }}>
            <p className="font-semibold" style={{ color: "var(--ink-primary)" }}>Link this device</p>
            <ol className="mt-1 list-inside list-decimal">
              <li>Open WhatsApp on your phone.</li>
              <li>Go to <strong>Linked devices</strong> → <strong>Link a device</strong>.</li>
              <li>Scan this QR code before it expires.</li>
            </ol>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        {snapshot.status !== "CONNECTED" && (
          <button
            type="button"
            onClick={() => void runAction("connect")}
            disabled={busy || !canConnect || (method === "code" && !phoneNumber.trim())}
            className="bp-btn bp-btn-primary"
          >
            {busy && <Spinner />}
            {snapshot.status === "ERROR" ? "Retry connection" : "Connect WhatsApp"}
          </button>
        )}
        <button
          type="button"
          onClick={() => void runAction("disconnect")}
          disabled={busy || snapshot.status === "DISCONNECTED"}
          className="bp-btn"
        >
          {busy && snapshot.status === "CONNECTED" && <Spinner />}
          Disconnect &amp; Log out
        </button>
      </div>
    </StepCard>
  );
}
