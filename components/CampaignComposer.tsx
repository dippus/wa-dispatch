"use client";

import { useMemo, useRef, useState } from "react";
import { RecipientsCard } from "@/components/RecipientsCard";
import { WhatsAppPreview } from "@/components/WhatsAppPreview";
import {
  ACCEPTED_EXTENSIONS,
  ACCEPTED_SUMMARY,
  MAX_FILE_BYTES,
  MAX_IMAGE_BYTES,
  MAX_SHARED_FILES,
  formatBytes,
  getFileRule,
  matchPersonalFiles,
  maxBytesForKind,
  type FileMatchResult,
} from "@/lib/attachment-rules";
import { DEFAULT_DELAY_SECONDS, MAX_DELAY_SECONDS, MIN_DELAY_SECONDS } from "@/lib/constants";
import { RECIPIENT_NAME_TAG, mergeTypedContacts, normalizePhone } from "@/lib/contacts";
import { estimateCampaignMs, formatDuration } from "@/lib/estimate";
import type { CampaignRecord, DispatchUsage, Recipient, WaConnectionStatus } from "@/lib/types";

type ComposerProps = {
  connectionStatus: WaConnectionStatus;
  usage: DispatchUsage | null;
  onCampaign: (campaign: CampaignRecord) => void;
  onScheduled: () => void;
};

function validateFiles(files: File[]): { accepted: File[]; rejected: string[] } {
  const accepted: File[] = [];
  const rejected: string[] = [];
  for (const file of files) {
    if (file.name.startsWith(".") || /^(thumbs\.db|desktop\.ini)$/i.test(file.name)) continue;
    const rule = getFileRule(file.name);
    if (!rule) rejected.push(`${file.name}: unsupported file format.`);
    else if (file.size === 0) rejected.push(`${file.name}: empty file.`);
    else if (file.size > maxBytesForKind(rule.kind)) {
      rejected.push(`${file.name}: exceeds ${formatBytes(maxBytesForKind(rule.kind))} limit.`);
    } else accepted.push(file);
  }
  return { accepted, rejected };
}

export function CampaignComposer({
  connectionStatus,
  usage,
  onCampaign,
  onScheduled,
}: ComposerProps) {
  const [recipients, setRecipients] = useState("");
  const [importedRecipients, setImportedRecipients] = useState<Recipient[]>([]);
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "info" | "error"; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [mode, setMode] = useState<"now" | "schedule">("now");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [delaySeconds, setDelaySeconds] = useState(DEFAULT_DELAY_SECONDS);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [sharedFiles, setSharedFiles] = useState<File[]>([]);
  const [personalOn, setPersonalOn] = useState(false);
  const [personalFiles, setPersonalFiles] = useState<File[]>([]);
  const [fileRefusals, setFileRefusals] = useState<string[]>([]);
  const [progress, setProgress] = useState<string | null>(null);

  const messageRef = useRef<HTMLTextAreaElement>(null);
  const sharedInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const personalFilesInputRef = useRef<HTMLInputElement>(null);

  const delayValid =
    Number.isInteger(delaySeconds) &&
    delaySeconds >= MIN_DELAY_SECONDS &&
    delaySeconds <= MAX_DELAY_SECONDS;

  const recipientCount =
    importedRecipients.length > 0
      ? importedRecipients.length
      : recipients.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).length;

  const estimate =
    recipientCount > 0 && delayValid && usage
      ? formatDuration(estimateCampaignMs(recipientCount, delaySeconds, usage.batchSize, usage.batchPauseSeconds))
      : null;

  const remainingToday = usage ? Math.max(usage.dailyLimit - usage.sentToday, 0) : null;

  const hasInvalidPhone = importedRecipients.some((r) => {
    try {
      normalizePhone(r.phone);
      return false;
    } catch {
      return true;
    }
  });

  const recipientList = useMemo<Recipient[]>(() => {
    const base: Recipient[] =
      importedRecipients.length > 0
        ? importedRecipients
        : recipients.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).map((phone) => ({ phone }));
    return base.map((item) => {
      try {
        return { ...item, phone: normalizePhone(item.phone) };
      } catch {
        return item;
      }
    });
  }, [importedRecipients, recipients]);

  const matching: FileMatchResult | null = useMemo(() => {
    if (!personalOn || personalFiles.length === 0) return null;
    return matchPersonalFiles(recipientList, personalFiles.map((f) => f.name));
  }, [personalOn, personalFiles, recipientList]);

  const problemMatches = matching ? matching.matches.filter((m) => "problem" in m) : [];
  const personalReady = !personalOn || (matching !== null && problemMatches.length === 0);
  const hasContent = Boolean(message.trim()) || sharedFiles.length > 0 || (personalOn && personalFiles.length > 0);
  const unitsPerRecipient = Math.max((personalOn ? 1 : 0) + sharedFiles.length, 1);
  const totalMessages = recipientCount * unitsPerRecipient;

  function addShared(list: FileList | null) {
    const { accepted, rejected } = validateFiles([...(list ?? [])]);
    const room = MAX_SHARED_FILES - sharedFiles.length;
    if (accepted.length > room) rejected.push(`Maximum ${MAX_SHARED_FILES} shared files allowed.`);
    setSharedFiles([...sharedFiles, ...accepted.slice(0, Math.max(room, 0))]);
    setFileRefusals(rejected);
    if (sharedInputRef.current) sharedInputRef.current.value = "";
  }

  function pickPersonal(list: FileList | null, input: HTMLInputElement | null) {
    const { accepted, rejected } = validateFiles([...(list ?? [])]);
    setPersonalFiles(accepted);
    setFileRefusals(rejected);
    if (input) input.value = "";
  }

  async function uploadAttachment(file: File): Promise<string> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error(`Unable to read "${file.name}".`));
      reader.readAsDataURL(file);
    });
    const res = await fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: file.name, data: dataUrl.slice(dataUrl.indexOf(",") + 1) }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    if (!res.ok || !data.id) throw new Error(data.error ?? `Failed uploading "${file.name}".`);
    return data.id;
  }

  async function launch() {
    setSending(true);
    setFeedback(null);
    const uploadedIds: string[] = [];
    let dispatched = false;
    try {
      if (mode === "schedule" && (!date || !time)) throw new Error("Choose a future date and time.");

      const personalMap = new Map<number, number>();
      for (const entry of matching?.matches ?? []) {
        if ("file" in entry) personalMap.set(entry.recipient, entry.file);
      }

      const toUpload = [...sharedFiles, ...[...personalMap.values()].map((idx) => personalFiles[idx])];
      const ids: string[] = [];
      for (const [idx, file] of toUpload.entries()) {
        setProgress(`Uploading attachment ${idx + 1} of ${toUpload.length}: ${file.name}`);
        const id = await uploadAttachment(file);
        uploadedIds.push(id);
        ids.push(id);
      }
      setProgress(null);

      const sharedIds = ids.slice(0, sharedFiles.length);
      const personalIds = new Map([...personalMap.keys()].map((recIdx, i) => [recIdx, ids[sharedFiles.length + i]]));

      const endpoint = mode === "now" ? "/api/send" : "/api/schedule";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipients: recipientList.map((r, idx) => ({
            phone: r.phone,
            ...(r.name ? { name: r.name } : {}),
            ...(personalIds.has(idx) ? { fileId: personalIds.get(idx) } : {}),
          })),
          message,
          delaySeconds,
          consentConfirmed,
          files: sharedIds,
          ...(mode === "schedule" ? { scheduledAt: new Date(`${date}T${time}`).toISOString() } : {}),
        }),
      });
      const data = await res.json().catch(() => ({ error: "Server failed to respond." }));
      if (!res.ok) throw new Error((data as { error?: string }).error ?? "Unable to start campaign.");

      dispatched = true;
      if (mode === "now") {
        const created = data as CampaignRecord;
        onCampaign(created);
        setFeedback({
          kind: "info",
          text:
            created.status === "QUEUED"
              ? "Campaign queued. It will start right after the running campaign finishes."
              : "Campaign started. Messages are going out one by one with randomized delays.",
        });
      } else {
        setFeedback({ kind: "info", text: "Campaign scheduled. Keep this local server running until it sends." });
        onScheduled();
      }
    } catch (error) {
      setFeedback({ kind: "error", text: error instanceof Error ? error.message : String(error) });
      if (!dispatched) {
        for (const id of uploadedIds) void fetch(`/api/files/${id}`, { method: "DELETE" }).catch(() => undefined);
      }
    } finally {
      setProgress(null);
      setSending(false);
    }
  }

  function insertNameTag() {
    const el = messageRef.current;
    const start = el?.selectionStart ?? message.length;
    const end = el?.selectionEnd ?? start;
    setMessage(`${message.slice(0, start)}${RECIPIENT_NAME_TAG}${message.slice(end)}`);
    window.requestAnimationFrame(() => {
      const pos = start + RECIPIENT_NAME_TAG.length;
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  }

  const canSend =
    !sending &&
    connectionStatus === "CONNECTED" &&
    recipientCount > 0 &&
    hasContent &&
    personalReady &&
    !hasInvalidPhone &&
    delayValid &&
    consentConfirmed;

  const blocker =
    connectionStatus !== "CONNECTED"
      ? "Connect your WhatsApp account on the left first."
      : recipientCount === 0
        ? "Add at least one recipient."
        : !hasContent
          ? "Write a message or attach an image/file."
          : personalOn && personalFiles.length === 0
            ? "Select personal files or folder."
            : !personalReady
              ? `${problemMatches.length} contact(s) need matching personal files.`
              : hasInvalidPhone
                ? "Fix invalid phone numbers marked in red."
                : !delayValid
                  ? `Set a delay between ${MIN_DELAY_SECONDS} and ${MAX_DELAY_SECONDS} seconds.`
                  : !consentConfirmed
                    ? "Tick the confirmation box below before sending."
                    : null;

  return (
    <section className="wa-card">
      <div className="wa-card-head">
        <div>
          <h2 className="wa-card-title">New WhatsApp Campaign</h2>
          <p className="wa-card-sub">
            Import contacts, compose your message with media, and send safely at human pace.
          </p>
        </div>
        <span className="wa-pill wa-pill-neutral">
          {recipientCount} recipient{recipientCount === 1 ? "" : "s"}
        </span>
      </div>

      {/* 1. Recipients */}
      <div className="pb-5" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <h3 className="mb-2.5 text-sm font-bold">1. Recipients</h3>
        <RecipientsCard
          value={recipients}
          onChange={(nextVal) => {
            setRecipients(nextVal);
            if (importedRecipients.length > 0) {
              setImportedRecipients(mergeTypedContacts(nextVal, importedRecipients));
            }
          }}
          importedRecipients={importedRecipients}
          onImport={(nextList) => {
            setImportedRecipients(nextList);
            setRecipients(nextList.map((r) => r.phone).join("\n"));
          }}
          disabled={sending}
        />
      </div>

      {/* 2. Message + Media + Live WhatsApp Preview */}
      <div className="py-5" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <h3 className="mb-3 text-sm font-bold">2. Message &amp; Media</h3>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.9fr)] items-start">
          <div className="grid gap-3 min-w-0">
            <div className="wa-box overflow-hidden">
              <textarea
                ref={messageRef}
                id="message"
                aria-label="WhatsApp message text"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={5}
                placeholder={`Happy New Year 2027 ${RECIPIENT_NAME_TAG}! Wishing you a great year ahead.`}
                className="block w-full resize-y bg-transparent px-3.5 py-3 outline-none"
                style={{ color: "var(--ink-primary)" }}
              />
              <div
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                style={{ background: "var(--bg-surface)", borderTop: "1px solid var(--border-subtle)" }}
              >
                <button type="button" disabled={sending} onClick={insertNameTag} className="wa-btn wa-btn-sm">
                  + Insert {RECIPIENT_NAME_TAG}
                </button>
                <span className="font-mono text-xs" style={{ color: "var(--ink-secondary)" }}>
                  {message.length} chars
                </span>
              </div>
            </div>

            {/* Shared Media / Images */}
            <div className="wa-box p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">Image, video, or document</p>
                  <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                    Up to {MAX_SHARED_FILES} files ({ACCEPTED_SUMMARY}). Images max {formatBytes(MAX_IMAGE_BYTES)}, others{" "}
                    {formatBytes(MAX_FILE_BYTES)}.
                  </p>
                </div>
                <label
                  className={`wa-btn wa-btn-primary wa-btn-sm${sending || sharedFiles.length >= MAX_SHARED_FILES ? " opacity-50" : ""}`}
                >
                  + Add image / file
                  <input
                    ref={sharedInputRef}
                    type="file"
                    multiple
                    accept={ACCEPTED_EXTENSIONS}
                    disabled={sending || sharedFiles.length >= MAX_SHARED_FILES}
                    onChange={(event) => addShared(event.target.files)}
                    className="sr-only"
                  />
                </label>
              </div>

              {sharedFiles.length > 0 && (
                <ul className="mt-3 grid gap-2">
                  {sharedFiles.map((file, idx) => {
                    const rule = getFileRule(file.name);
                    return (
                      <li
                        key={`${file.name}-${idx}`}
                        className="flex items-center gap-3 rounded-lg p-2"
                        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold"
                          style={{ background: "var(--accent-primary-soft)", color: "var(--accent-primary)" }}
                        >
                          {rule?.label ?? "FILE"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{file.name}</p>
                          <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                            {formatBytes(file.size)} · {rule?.kind ?? "document"}
                            {idx === 0 && !personalOn ? " · sent with message caption" : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => setSharedFiles(sharedFiles.filter((_, other) => other !== idx))}
                          className="wa-btn wa-btn-sm"
                        >
                          Remove
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Optional per-contact personal attachment */}
            <div className="wa-box p-3">
              <label className="flex items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={personalOn}
                  disabled={sending}
                  onChange={(event) => setPersonalOn(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ accentColor: "var(--accent-primary)" }}
                />
                <span>
                  <span className="block font-semibold">Different file per contact (optional)</span>
                  <span className="block text-xs" style={{ color: "var(--ink-secondary)" }}>
                    Match files named by phone number or contact name, or listed in a CSV &ldquo;file&rdquo; column.
                  </span>
                </span>
              </label>

              {personalOn && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="wa-btn wa-btn-primary wa-btn-sm">
                    Choose folder
                    <input
                      ref={folderInputRef}
                      type="file"
                      multiple
                      disabled={sending}
                      {...{ webkitdirectory: "" }}
                      onChange={(event) => pickPersonal(event.target.files, folderInputRef.current)}
                      className="sr-only"
                    />
                  </label>
                  <label className="wa-btn wa-btn-sm">
                    Choose files
                    <input
                      ref={personalFilesInputRef}
                      type="file"
                      multiple
                      accept={ACCEPTED_EXTENSIONS}
                      disabled={sending}
                      onChange={(event) => pickPersonal(event.target.files, personalFilesInputRef.current)}
                      className="sr-only"
                    />
                  </label>
                  {matching && recipientList.length > 0 && personalFiles.length > 0 && (
                    <span
                      className="text-xs font-semibold"
                      style={{ color: problemMatches.length > 0 ? "var(--status-warn)" : "var(--status-success)" }}
                    >
                      {matching.matches.filter((m) => "file" in m).length}/{recipientList.length} matched
                    </span>
                  )}
                </div>
              )}
            </div>

            {fileRefusals.length > 0 && (
              <ul className="wa-alert wa-alert-error text-xs">
                {fileRefusals.map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Right Live WhatsApp Phone Bubble Preview */}
          <WhatsAppPreview
            message={message}
            sampleRecipient={recipientList[0]}
            sharedFiles={sharedFiles}
            personalOn={personalOn}
          />
        </div>
      </div>

      {/* 3. Sending Speed & Launch */}
      <div className="pt-5">
        <h3 className="mb-3 text-sm font-bold">3. Sending Speed &amp; Launch</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-semibold" htmlFor="message-delay">
              Delay between messages
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="message-delay"
                type="number"
                min={MIN_DELAY_SECONDS}
                max={MAX_DELAY_SECONDS}
                step={1}
                value={delaySeconds}
                disabled={sending}
                onChange={(event) => setDelaySeconds(Number(event.target.value))}
                className="wa-input font-mono text-sm"
              />
              <span className="text-xs font-semibold" style={{ color: "var(--ink-secondary)" }}>
                seconds
              </span>
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
              {MIN_DELAY_SECONDS} to {MAX_DELAY_SECONDS}s plus random jitter and batch pauses.
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold">When to send</p>
            <div className="wa-segmented mt-1.5 flex w-full">
              {(["now", "schedule"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setMode(opt)}
                  className={`wa-segmented-btn${mode === opt ? " is-active" : ""}`}
                >
                  {opt === "now" ? "Send now" : "Schedule"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {mode === "schedule" && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold">
              Date
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="wa-input mt-1.5 font-normal text-sm"
              />
            </label>
            <label className="text-sm font-semibold">
              Time
              <input
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                className="wa-input mt-1.5 font-normal text-sm"
              />
            </label>
          </div>
        )}

        {remainingToday !== null && totalMessages > remainingToday && (
          <p className="wa-alert wa-alert-warn mt-4">
            This campaign needs {totalMessages} message(s), while {remainingToday} remain in today&apos;s {usage?.dailyLimit} limit.
          </p>
        )}

        <label className="wa-box mt-4 flex items-start gap-2.5 p-3 text-sm">
          <input
            type="checkbox"
            checked={consentConfirmed}
            disabled={sending}
            onChange={(event) => setConsentConfirmed(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ accentColor: "var(--accent-primary)" }}
          />
          <span>Every recipient knows me or agreed to receive WhatsApp messages from me.</span>
        </label>

        {progress && <p className="wa-alert wa-alert-success mt-4">{progress}</p>}
        {feedback && (
          <p className={`wa-alert ${feedback.kind === "error" ? "wa-alert-error" : "wa-alert-info"} mt-4`}>
            {feedback.text}
          </p>
        )}

        <button
          type="button"
          onClick={() => void launch()}
          disabled={!canSend}
          className="wa-btn wa-btn-primary mt-5 w-full"
        >
          {sending
            ? "Starting campaign…"
            : `${mode === "now" ? "Send WhatsApp Campaign" : "Schedule WhatsApp Campaign"}${recipientCount > 0 ? ` (${recipientCount} contact${recipientCount === 1 ? "" : "s"}${estimate ? `, ~${estimate}` : ""})` : ""}`}
        </button>

        {!canSend && !sending && blocker && (
          <p className="mt-2 text-center text-xs" style={{ color: "var(--ink-secondary)" }}>
            {blocker}
          </p>
        )}
      </div>
    </section>
  );
}
