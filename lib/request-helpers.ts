import { getUploadedFile } from "@/lib/attachments";
import { getMaxRecipients, parseDelaySeconds } from "@/lib/config";
import { normalizeRecipientPayload } from "@/lib/contacts";
import type { Recipient, StoredAttachment } from "@/lib/types";

export type ParsedDispatchPayload = {
  recipients: Array<Recipient & { fileName?: string }>;
  message: string;
  delayMs: number;
  sharedFiles: StoredAttachment[];
  scheduledAt?: string;
};

export function parseDispatchPayload(
  rawBody: unknown,
  options: { requireSchedule?: boolean } = {},
): ParsedDispatchPayload {
  if (!rawBody || typeof rawBody !== "object") {
    throw new Error("Invalid request body.");
  }
  const body = rawBody as {
    recipients?: unknown;
    message?: unknown;
    delaySeconds?: unknown;
    consentConfirmed?: unknown;
    files?: unknown;
    scheduledAt?: unknown;
  };

  if (body.consentConfirmed !== true) {
    throw new Error("Confirm that recipients opted in or know you before sending.");
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  const normalized = normalizeRecipientPayload(body.recipients, getMaxRecipients());
  const sharedIds = Array.isArray(body.files)
    ? body.files.filter((v): v is string => typeof v === "string")
    : [];
  if (sharedIds.length > 5) throw new Error("At most 5 shared files allowed per campaign.");

  const sharedFiles = sharedIds.map((id) => getUploadedFile(id));
  const recipients = normalized.map((rec) => {
    if (!rec.fileId) return rec;
    const personal = getUploadedFile(rec.fileId);
    return { ...rec, fileName: personal.filename };
  });

  const hasFiles = sharedFiles.length > 0 || recipients.some((r) => Boolean(r.fileId));
  if (!message && !hasFiles) {
    throw new Error("Provide a message or attach at least one file.");
  }

  const delayMs = parseDelaySeconds(body.delaySeconds);
  let scheduledAt: string | undefined;
  if (options.requireSchedule) {
    if (typeof body.scheduledAt !== "string" || !body.scheduledAt.trim()) {
      throw new Error("Scheduled date and time are required.");
    }
    scheduledAt = body.scheduledAt;
  }

  return { recipients, message, delayMs, sharedFiles, scheduledAt };
}
