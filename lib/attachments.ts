import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { formatBytes, getFileRule, maxBytesForKind } from "@/lib/attachment-rules";
import { getDataDir } from "@/lib/config";
import type { StoredAttachment } from "@/lib/types";

export * from "@/lib/attachment-rules";

function uploadsDir(): string {
  return path.join(getDataDir(), "uploads");
}

function metaPath(id: string): string {
  return path.join(uploadsDir(), `${id}.json`);
}

function blobPath(id: string): string {
  return path.join(uploadsDir(), `${id}.bin`);
}

const VALID_ID = /^[a-f0-9-]{36}$/;

export function isValidAttachmentId(id: string): boolean {
  return VALID_ID.test(id);
}

export function saveUploadedFile(filename: string, base64Data: string): StoredAttachment {
  const cleanName = path.basename(filename.trim() || "attachment");
  const rule = getFileRule(cleanName);
  if (!rule) throw new Error(`Unsupported file type: ${cleanName}`);

  const normalizedBase64 = base64Data.trim().replace(/^data:[^;,]+;base64,/i, "").replace(/\s+/g, "");
  const buffer = Buffer.from(normalizedBase64, "base64");
  if (buffer.length === 0) throw new Error(`File "${cleanName}" is empty.`);
  const maxBytes = maxBytesForKind(rule.kind);
  if (buffer.length > maxBytes) {
    throw new Error(`File "${cleanName}" exceeds ${formatBytes(maxBytes)} limit.`);
  }

  const id = crypto.randomUUID();
  mkdirSync(uploadsDir(), { recursive: true });
  const targetBlob = blobPath(id);
  const record: StoredAttachment = {
    id,
    filename: cleanName,
    mimetype: rule.mimetype,
    kind: rule.kind,
    path: targetBlob,
    size: buffer.length,
  };
  writeFileSync(targetBlob, buffer);
  writeFileSync(metaPath(id), JSON.stringify(record));
  return record;
}

export function getUploadedFile(id: string): StoredAttachment {
  if (!isValidAttachmentId(id)) throw new Error("Invalid attachment ID.");
  const mPath = metaPath(id);
  if (!existsSync(mPath)) throw new Error("Attachment was removed or expired.");
  return JSON.parse(readFileSync(mPath, "utf8")) as StoredAttachment;
}

export function readAttachmentBuffer(record: StoredAttachment): Buffer {
  return readFileSync(record.path);
}

export function deleteUploadedFiles(ids: string[]): void {
  for (const id of ids) {
    if (!isValidAttachmentId(id)) continue;
    rmSync(metaPath(id), { force: true });
    rmSync(blobPath(id), { force: true });
  }
}
