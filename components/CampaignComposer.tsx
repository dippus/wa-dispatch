"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RecipientsCard } from "@/components/RecipientsCard";
import { StepCard } from "@/components/StepCard";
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
  highlightedStep?: string | null;
  onStatsChange?: (stats: { recipients: number; files: number; delaySeconds: number }) => void;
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
  highlightedStep,
  onStatsChange,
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

  useEffect(() => {
    onStatsChange?.({
      recipients: recipientCount,
      files: sharedFiles.length + (personalOn ? personalFiles.length : 0),
      delaySeconds: delayValid ? delaySeconds : DEFAULT_DELAY_SECONDS,
    });
  }, [recipientCount, sharedFiles.length, personalOn, personalFiles.length, delaySeconds, delayValid, onStatsChange]);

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
        setProgress(`Uploading files: ${idx + 1} / ${toUpload.length} (${file.name})`);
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
              ? "Campaign queued — starts automatically after the current one finishes."
              : "Campaign started — messages are dispatching with randomized delays.",
        });
      } else {
        setFeedback({ kind: "info", text: "Campaign scheduled. Keep this local server open until completion." });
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
      ? "Link WhatsApp in Step 01 first."
      : recipientCount === 0
        ? "Add at least one recipient in Step 02."
        : !hasContent
          ? "Write a message or attach a file in Step 03."
          : personalOn && personalFiles.length === 0
            ? "Select personal files or folder."
            : !personalReady
              ? `${problemMatches.length} contact(s) need matching personal files.`
              : hasInvalidPhone
                ? "Fix invalid phone numbers marked in red."
                : !delayValid
                  ? `Set a delay between ${MIN_DELAY_SECONDS} and ${MAX_DELAY_SECONDS} seconds.`
                  : !consentConfirmed
                    ? "Confirm opt-in consent below before sending."
                    : null;

  return (
    <>
      <StepCard
        id="step-02"
        domain="compose"
        stepNumber="02"
        category="AUDIENCE & CONTACTS"
        title="Recipients & Import"
        subtitle="Import Google Contacts CSV, phone .vcf export, or paste numbers."
        tag={`${recipientCount} CONTACT${recipientCount === 1 ? "" : "S"}`}
        icon="users"
        highlighted={highlightedStep === "step-02"}
      >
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
      </StepCard>

      <StepCard
        id="step-03"
        domain="compose"
        stepNumber="03"
        category="CONTENT & MEDIA"
        title="Message & Attachments"
        subtitle="Personalize with {recipient name} and optionally attach images, videos, or PDFs."
        tag={`${sharedFiles.length} FILE${sharedFiles.length === 1 ? "" : "S"}`}
        icon="message"
        highlighted={highlightedStep === "step-03"}
      >
        <div
          className="overflow-hidden rounded-lg"
          style={{ border: "1px solid var(--border-subtle)", background: "var(--bg-page)" }}
        >
          <textarea
            ref={messageRef}
            id="message"
            aria-label="Message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={5}
            placeholder={`Happy New Year 2027 ${RECIPIENT_NAME_TAG}! Wishing you…`}
            className="block w-full resize-y bg-transparent px-4 py-3 outline-none"
            style={{ color: "var(--ink-primary)" }}
          />
          <div
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
            style={{ background: "var(--bg-muted)", borderTop: "1px solid var(--border-subtle)" }}
          >
            <button type="button" disabled={sending} onClick={insertNameTag} className="bp-btn bp-btn-sm">
              + Insert {RECIPIENT_NAME_TAG}
            </button>
            <span className="font-mono text-xs" style={{ color: "var(--ink-secondary)" }}>
              {message.length} chars
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3">
          <div className="bp-surface-box p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">Files for everyone (Images / Video / Docs)</p>
                <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                  Up to {MAX_SHARED_FILES} files · {ACCEPTED_SUMMARY} · images max {formatBytes(MAX_IMAGE_BYTES)}, others{" "}
                  {formatBytes(MAX_FILE_BYTES)}.
                </p>
              </div>
              <label
                className={`bp-btn bp-btn-primary bp-btn-sm${sending || sharedFiles.length >= MAX_SHARED_FILES ? " opacity-50" : ""}`}
              >
                + Add files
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
                      className="flex items-center gap-3 rounded-md p-2"
                      style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
                    >
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold"
                        style={{
                          background: "var(--accent-primary-soft)",
                          color: "var(--accent-primary)",
                          border: "1px solid var(--border-subtle)",
                        }}
                      >
                        {rule?.label ?? "FILE"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{file.name}</p>
                        <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
                          {formatBytes(file.size)} · {rule?.kind ?? "document"}
                          {idx === 0 && !personalOn ? " · sent with message as caption" : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => setSharedFiles(sharedFiles.filter((_, other) => other !== idx))}
                        className="bp-btn bp-btn-sm"
                      >
                        Remove
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="bp-surface-box p-3.5">
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={personalOn}
                disabled={sending}
                onChange={(event) => setPersonalOn(event.target.checked)}
                className="mt-0.5 h-4 w-4"
                style={{ accentColor: "var(--accent-primary)" }}
              />
              <span>
                <span className="block text-sm font-semibold">Optional: A personal file per contact</span>
                <span className="block text-xs" style={{ color: "var(--ink-secondary)" }}>
                  Name files by phone number (919876543210.pdf) or contact name (Aarav.pdf), or list them in a CSV &ldquo;file&rdquo; column.
                </span>
              </span>
            </label>

            {personalOn && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-2">
                  <label className="bp-btn bp-btn-primary bp-btn-sm">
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
                  <label className="bp-btn bp-btn-sm">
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
                  {personalFiles.length > 0 && (
                    <span className="self-center text-xs" style={{ color: "var(--ink-secondary)" }}>
                      {personalFiles.length} file(s) selected
                    </span>
                  )}
                </div>

                {matching && recipientList.length > 0 && personalFiles.length > 0 && (
                  <p
                    className="mt-2 text-xs font-semibold"
                    style={{ color: problemMatches.length > 0 ? "var(--status-warn)" : "var(--status-success)" }}
                  >
                    {matching.matches.filter((m) => "file" in m).length} of {recipientList.length} contacts matched
                    {problemMatches.length > 0 ? ` · ${problemMatches.length} unmatched/ambiguous` : " ✓"}
                  </p>
                )}
              </div>
            )}
          </div>

          {fileRefusals.length > 0 && (
            <ul className="bp-alert bp-alert-error text-xs">
              {fileRefusals.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          )}
        </div>
      </StepCard>

      <StepCard
        id="step-04"
        domain="dispatch"
        stepNumber="04"
        category="PACING & DISPATCH"
        title="Sending Rules & Launch"
        subtitle="Configure randomized anti-spam pacing and send immediately or schedule."
        tag={`${totalMessages} MSG${totalMessages === 1 ? "" : "S"}`}
        icon="send"
        highlighted={highlightedStep === "step-04"}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-semibold" htmlFor="message-delay">
              Gap between messages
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
                className="bp-input font-mono"
              />
              <span className="font-mono text-xs font-semibold" style={{ color: "var(--ink-secondary)" }}>
                sec
              </span>
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--ink-secondary)" }}>
              {MIN_DELAY_SECONDS}–{MAX_DELAY_SECONDS}s + up to 50% jitter and batch rests.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Dispatch timing</p>
            <div className="bp-segmented mt-1.5 flex w-full">
              {(["now", "schedule"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setMode(opt)}
                  className={`bp-segmented-btn${mode === opt ? " is-active" : ""}`}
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
                className="bp-input mt-1.5 font-normal"
              />
            </label>
            <label className="text-sm font-semibold">
              Time
              <input
                type="time"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                className="bp-input mt-1.5 font-normal"
              />
            </label>
          </div>
        )}

        {remainingToday !== null && totalMessages > remainingToday && (
          <p className="bp-alert bp-alert-warn mt-4">
            This campaign needs {totalMessages} message(s), while {remainingToday} remain in the 24h limit ({usage?.dailyLimit}).
          </p>
        )}

        <label className="bp-surface-box mt-4 flex items-start gap-2.5 p-3 text-sm">
          <input
            type="checkbox"
            checked={consentConfirmed}
            disabled={sending}
            onChange={(event) => setConsentConfirmed(event.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ accentColor: "var(--accent-primary)" }}
          />
          <span>Every recipient knows me or opted in to receive WhatsApp messages from me.</span>
        </label>

        {progress && <p className="bp-alert bp-alert-success mt-4">{progress}</p>}
        {feedback && (
          <p className={`bp-alert ${feedback.kind === "error" ? "bp-alert-error" : "bp-alert-info"} mt-4`}>
            {feedback.text}
          </p>
        )}

        <button
          type="button"
          onClick={() => void launch()}
          disabled={!canSend}
          className="bp-btn bp-btn-primary mt-5 w-full py-3"
        >
          {sending
            ? "Working…"
            : `${mode === "now" ? "Send" : "Schedule"}${recipientCount > 0 ? ` to ${recipientCount} contact${recipientCount === 1 ? "" : "s"}` : ""}${estimate ? ` · ~${estimate}` : ""}`}
        </button>

        {!canSend && !sending && blocker && (
          <p className="mt-2 text-center text-xs" style={{ color: "var(--ink-secondary)" }}>
            {blocker}
          </p>
        )}
      </StepCard>
    </>
  );
}
