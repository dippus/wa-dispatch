import type { AttachmentKind, Recipient } from "@/lib/types";

type FileRule = { mimetype: string; kind: AttachmentKind; label: string };

export const FILE_RULES: Record<string, FileRule> = {
  jpg: { mimetype: "image/jpeg", kind: "image", label: "JPG" },
  jpeg: { mimetype: "image/jpeg", kind: "image", label: "JPG" },
  png: { mimetype: "image/png", kind: "image", label: "PNG" },
  webp: { mimetype: "image/webp", kind: "image", label: "WebP" },
  mp4: { mimetype: "video/mp4", kind: "video", label: "MP4" },
  pdf: { mimetype: "application/pdf", kind: "document", label: "PDF" },
  doc: { mimetype: "application/msword", kind: "document", label: "Word" },
  docx: {
    mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    kind: "document",
    label: "Word",
  },
  xls: { mimetype: "application/vnd.ms-excel", kind: "document", label: "Excel" },
  xlsx: {
    mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    kind: "document",
    label: "Excel",
  },
  ppt: { mimetype: "application/vnd.ms-powerpoint", kind: "document", label: "PowerPoint" },
  pptx: {
    mimetype: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    kind: "document",
    label: "PowerPoint",
  },
  txt: { mimetype: "text/plain", kind: "document", label: "Text" },
  csv: { mimetype: "text/csv", kind: "document", label: "CSV" },
  zip: { mimetype: "application/zip", kind: "document", label: "ZIP" },
  mp3: { mimetype: "audio/mpeg", kind: "document", label: "MP3" },
  m4a: { mimetype: "audio/mp4", kind: "document", label: "M4A" },
  ogg: { mimetype: "audio/ogg", kind: "document", label: "OGG" },
};

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_FILE_BYTES = 16 * 1024 * 1024;
export const MAX_SHARED_FILES = 5;
export const ACCEPTED_EXTENSIONS = Object.keys(FILE_RULES).map((ext) => `.${ext}`).join(",");
export const ACCEPTED_SUMMARY = "images, PDF, Word, Excel, PowerPoint, text, CSV, ZIP, MP4 or audio";

export function maxBytesForKind(kind: AttachmentKind): number {
  return kind === "image" ? MAX_IMAGE_BYTES : MAX_FILE_BYTES;
}

export function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot === -1 ? "" : filename.slice(dot + 1).toLowerCase();
}

export function getFileRule(filename: string): FileRule | undefined {
  const ext = extensionOf(filename);
  return Object.hasOwn(FILE_RULES, ext) ? FILE_RULES[ext] : undefined;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
}

export type FileMatchProblem = "missing" | "ambiguous" | "duplicate";
export type FileMatchEntry =
  | { recipient: number; file: number }
  | { recipient: number; problem: FileMatchProblem; files: number[] };

export type FileMatchResult = {
  matches: FileMatchEntry[];
  unusedFiles: number[];
};

function fileBaseName(raw: string): string {
  const parts = raw.split(/[\\/]/);
  return parts[parts.length - 1] ?? raw;
}

function stripExt(name: string): string {
  const base = fileBaseName(name);
  const dot = base.lastIndexOf(".");
  return (dot === -1 ? base : base.slice(0, dot)).toLowerCase();
}

export function matchPersonalFiles(recipients: Recipient[], filenames: string[]): FileMatchResult {
  const used = new Set<number>();
  const claimCount = new Map<number, number>();
  const candidateLists: number[][] = recipients.map((recipient) => {
    if (recipient.file) {
      const target = recipient.file.trim().toLowerCase();
      const idx = filenames.findIndex((f) => fileBaseName(f).toLowerCase() === target);
      if (idx !== -1) return [idx];
    }
    const phoneDigits = recipient.phone.replace(/\D/g, "");
    const phoneHits = filenames
      .map((f, idx) => ({ idx, stem: stripExt(f).replace(/\D/g, "") }))
      .filter(({ stem }) => stem.length >= 7 && (stem === phoneDigits || phoneDigits.endsWith(stem) || stem.endsWith(phoneDigits)))
      .map(({ idx }) => idx);
    if (phoneHits.length > 0) return phoneHits;

    const cleanName = (recipient.name ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (!cleanName) return [];
    return filenames
      .map((f, idx) => ({ idx, stem: stripExt(f).replace(/[^a-z0-9]+/g, "") }))
      .filter(({ stem }) => stem === cleanName)
      .map(({ idx }) => idx);
  });

  for (const list of candidateLists) {
    if (list.length === 1) claimCount.set(list[0], (claimCount.get(list[0]) ?? 0) + 1);
  }

  const matches: FileMatchEntry[] = candidateLists.map((list, recipient) => {
    if (list.length === 0) return { recipient, problem: "missing", files: [] };
    if (list.length > 1) return { recipient, problem: "ambiguous", files: list };
    const file = list[0];
    if ((claimCount.get(file) ?? 0) > 1) return { recipient, problem: "duplicate", files: [file] };
    used.add(file);
    return { recipient, file };
  });

  const unusedFiles = filenames.map((_, idx) => idx).filter((idx) => !used.has(idx));
  return { matches, unusedFiles };
}
