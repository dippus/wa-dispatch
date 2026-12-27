"use client";

import { useCallback, useEffect, useState } from "react";
import type { ConnectionSnapshot, WaConnectionStatus } from "@/lib/types";

const STATUS_LABELS: Record<WaConnectionStatus, string> = {
  DISCONNECTED: "Not connected",
  STARTING: "Connecting…",
  QR_REQUIRED: "Scan QR code",
  CODE_REQUIRED: "Enter pairing code",
  CONNECTED: "Connected",
  ERROR: "Connection error",
};

const PILL_CLASS: Record<WaConnectionStatus, string> = {
  DISCONNECTED: "wa-pill wa-pill-neutral",
  STARTING: "wa-pill wa-pill-warn",
  QR_REQUIRED: "wa-pill wa-pill-warn",
  CODE_REQUIRED: "wa-pill wa-pill-warn",
  CONNECTED: "wa-pill wa-pill-success",
  ERROR: "wa-pill wa-pill-error",
};

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      style={{ color: "var(--wa-green)" }}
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
}: {
  onStatus: (status: WaConnectionStatus) => void;
}) {
  const [snapshot, setSnapshot] = useState<ConnectionSnapshot>({ status: "DISCONNECTED", hasQr: false });
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<"qr" | "code">("qr");
  const [phoneNumber, setPhoneNumber] = useState("");

  const canConnect = snapshot.status === "DISCONNECTED" || snapshot.status === "ERROR";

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
    <section className="wa-card">
      <div className="wa-card-head">
        <div>
          <h2 className="wa-card-title">WhatsApp Account</h2>
          <p className="wa-card-sub">
            {snapshot.phoneNumber
              ? `Linked as +${snapshot.phoneNumber}`
              : "Link your WhatsApp to start sending"}
          </p>
        </div>
        <span className={PILL_CLASS[snapshot.status]}>{STATUS_LABELS[snapshot.status]}</span>
      </div>

      {snapshot.status === "STARTING" && (
        <div className="wa-alert wa-alert-warn mb-4">
          <p className="flex items-center gap-2 font-semibold">
            <Spinner />
            Connecting to WhatsApp…
          </p>
          <p className="mt-1 text-xs">Preparing QR / pairing handshake locally.</p>
        </div>
      )}

      {snapshot.error && <p className="wa-alert wa-alert-error mb-4">{snapshot.error}</p>}

      {canConnect && (
        <div>
          <div className="wa-segmented w-full">
            {(["qr", "code"] as const).map((option) => (
              <button
                key={option}
                type="button"
                disabled={busy}
                onClick={() => setMethod(option)}
                className={`wa-segmented-btn${method === option ? " is-active" : ""}`}
              >
                {option === "qr" ? "QR code" : "Phone number"}
              </button>
            ))}
          </div>

          {method === "code" && (
            <div className="mt-3">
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
                className="wa-input mt-1.5 font-mono text-sm"
              />
              <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
                Include country code (e.g. +91). WhatsApp shows an 8-digit code below.
              </p>
            </div>
          )}
        </div>
      )}

      {snapshot.status === "CODE_REQUIRED" && snapshot.pairingCode && (
        <div className="wa-alert wa-alert-success mt-4">
          <p className="font-semibold text-sm">Enter this code in WhatsApp:</p>
          <p className="mt-1.5 select-all font-mono text-2xl font-bold tracking-[0.2em]" style={{ color: "var(--ink-primary)" }}>
            {snapshot.pairingCode.length === 8
              ? `${snapshot.pairingCode.slice(0, 4)}-${snapshot.pairingCode.slice(4)}`
              : snapshot.pairingCode}
          </p>
          <p className="mt-2 text-xs">
            Open WhatsApp, go to Linked devices, tap Link a device, then Link with phone number instead.
          </p>
        </div>
      )}

      {qrDataUrl && (
        <div className="wa-box mt-4 flex flex-col items-center p-4 text-center">
          {/* QR code image generated locally from WhatsApp socket */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrDataUrl}
            alt="WhatsApp login QR code"
            width={192}
            height={192}
            className="h-48 w-48 rounded-lg bg-white p-2"
            style={{ border: "1px solid var(--border-subtle)" }}
          />
          <p className="mt-3 text-xs" style={{ color: "var(--ink-secondary)" }}>
            Open WhatsApp on your phone, tap <strong>Linked devices</strong>, then scan this QR code.
          </p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {snapshot.status !== "CONNECTED" && (
          <button
            type="button"
            onClick={() => void runAction("connect")}
            disabled={busy || !canConnect || (method === "code" && !phoneNumber.trim())}
            className="wa-btn wa-btn-primary flex-1"
          >
            {busy && <Spinner />}
            {snapshot.status === "ERROR" ? "Retry connection" : "Connect WhatsApp"}
          </button>
        )}
        <button
          type="button"
          onClick={() => void runAction("disconnect")}
          disabled={busy || snapshot.status === "DISCONNECTED"}
          className={`wa-btn${snapshot.status === "CONNECTED" ? " flex-1" : ""}`}
        >
          {busy && snapshot.status === "CONNECTED" && <Spinner />}
          {snapshot.status === "CONNECTED" ? "Disconnect & Log out" : "Reset"}
        </button>
      </div>
    </section>
  );
}
