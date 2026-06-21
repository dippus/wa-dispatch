import type { Recipient } from "@/lib/types";

const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

export const RECIPIENT_NAME_TAG = "{recipient name}";

function unwrapSpreadsheetCell(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('="') && trimmed.endsWith('"')) return trimmed.slice(2, -1).trim();
  if (trimmed.startsWith("'")) return trimmed.slice(1).trim();
  return trimmed;
}

function expandScientific(raw: string): string {
  const match = raw.match(/^(\+|-)?(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (!match) return raw;
  if (match[1] === "-") throw new Error(`Invalid phone number: ${raw}`);

  const intPart = match[2];
  const fracPart = match[3] ?? "";
  const exponent = Number(match[4]);
  const digits = `${intPart}${fracPart}`;
  const splitIndex = intPart.length + exponent;

  if (splitIndex <= 0) throw new Error(`Invalid phone number: ${raw}`);
  if (splitIndex < digits.length) {
    if (/[^0]/.test(digits.slice(splitIndex))) {
      throw new Error(`Invalid phone number: ${raw}`);
    }
    return digits.slice(0, splitIndex);
  }
  if (splitIndex > digits.length) {
    throw new Error(`Scientific notation truncated digits: ${raw}. Re-export phone column as text.`);
  }
  return digits;
}

export function normalizePhone(raw: string): string {
  const unwrapped = unwrapSpreadsheetCell(raw);
  const withoutTrailingZero = unwrapped.match(/^(\+?\d+)\.0+$/)?.[1] ?? unwrapped;
  const expanded = expandScientific(withoutTrailingZero);
  const withoutOptionalTrunk = /^(?:\+|00)/.test(expanded) ? expanded.replace("(0)", "") : expanded;
  const compact = withoutOptionalTrunk.replace(/[\s\-()./,]/g, "");
  const digits = compact.startsWith("+")
    ? compact.slice(1)
    : compact.startsWith("00")
      ? compact.slice(2)
      : compact;

  if (!/^\d+$/.test(digits) || digits.length < MIN_PHONE_DIGITS || digits.length > MAX_PHONE_DIGITS) {
    throw new Error(`Invalid phone number: ${unwrapped || "empty"}`);
  }
  return digits;
}

export function normalizePairingPhone(raw: string): string {
  const digits = normalizePhone(raw);
  if (digits.startsWith("0") || digits.length <= 10) {
    throw new Error("Include your country code without leading 0 (example: 919876543210).");
  }
  return digits;
}

export function phoneLookupCandidates(phone: string, accountCountryCode: string): string[] {
  const code = accountCountryCode.replace(/\D/g, "");
  if (!code) return [phone];

  const strippedZero = phone.replace(/^0+/, "");
  // 10-digit national numbers starting with the country digits (e.g. Indian 9123456789)
  // still need the country prefix prepended for WhatsApp JID resolution.
  const alreadyPrefixed = !phone.startsWith("0") && phone.startsWith(code) && phone.length > 10;
  const withCode = alreadyPrefixed ? phone : `${code}${strippedZero}`;
  const candidates = phone.startsWith("0") ? [withCode, phone] : [phone, withCode];
  return [...new Set(candidates)];
}

function parseCsvRows(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '"') {
      if (inQuotes && source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      row.push(field.trim());
      field = "";
    } else if ((ch === "\n" || ch === "\r") && !inQuotes) {
      if (ch === "\r" && source[i + 1] === "\n") i += 1;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function cleanHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const FULL_NAME_KEYS = new Set(["name", "fullname", "displayname", "recipientname", "contactname"]);
const FIRST_NAME_KEYS = new Set(["givenname", "firstname"]);
const MIDDLE_NAME_KEYS = new Set(["additionalname", "middlename"]);
const LAST_NAME_KEYS = new Set(["familyname", "lastname", "surname"]);
const PHONE_KEYS = new Set(["phone", "phonenumber", "number", "mobile", "mobilenumber", "whatsapp", "whatsappnumber"]);
const FILE_KEYS = new Set(["file", "filename", "attachment", "document", "pdf"]);

export function parseCsvContacts(content: string): { recipients: Recipient[]; errors: string[] } {
  const rows = parseCsvRows(content);
  if (rows.length === 0) throw new Error("The CSV file is empty.");

  const headers = rows[0].map(cleanHeader);
  const fullNameIdx = headers.findIndex((h) => FULL_NAME_KEYS.has(h));
  const firstIdx = headers.findIndex((h) => FIRST_NAME_KEYS.has(h));
  const middleIdx = headers.findIndex((h) => MIDDLE_NAME_KEYS.has(h));
  const lastIdx = headers.findIndex((h) => LAST_NAME_KEYS.has(h));
  const phoneIndexes = headers
    .map((h, index) => ({ h, index }))
    .filter(({ h }) => PHONE_KEYS.has(h) || /^phone\d+value$/.test(h))
    .map(({ index }) => index);
  const fileIdx = headers.findIndex((h) => FILE_KEYS.has(h));

  if ((fullNameIdx === -1 && firstIdx === -1 && lastIdx === -1) || phoneIndexes.length === 0) {
    throw new Error('CSV must include a name column and a phone column (e.g. "name,phone" or Google Contacts CSV).');
  }

  const deduped = new Map<string, Recipient>();
  const errors: string[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const fullName = fullNameIdx === -1 ? "" : rows[i][fullNameIdx]?.trim() ?? "";
    const parts = [firstIdx, middleIdx, lastIdx]
      .filter((idx) => idx !== -1)
      .map((idx) => rows[i][idx]?.trim() ?? "")
      .filter(Boolean);
    const name = fullName || parts.join(" ");
    const file = fileIdx === -1 ? "" : rows[i][fileIdx]?.trim() ?? "";
    const phones = phoneIndexes.flatMap((idx) =>
      (rows[i][idx]?.trim() ?? "")
        .split(/\s*:::\s*/)
        .map((val) => val.trim())
        .filter(Boolean),
    );

    if (phones.length === 0) {
      errors.push(`Row ${i + 1}: phone number missing.`);
      continue;
    }

    for (const rawPhone of phones) {
      try {
        const phone = normalizePhone(rawPhone);
        const prev = deduped.get(phone);
        if (!prev || (!prev.name && name)) {
          deduped.set(phone, { phone, ...(name ? { name } : {}), ...(file ? { file } : {}) });
        }
      } catch (err) {
        errors.push(`Row ${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  if (deduped.size === 0) {
    const sample = errors.slice(0, 3).join(" ");
    throw new Error(`No valid recipients found in CSV.${sample ? ` ${sample}` : ""}`);
  }
  return { recipients: [...deduped.values()], errors };
}

export function parseVcfContacts(content: string): { recipients: Recipient[]; errors: string[] } {
  const unfolded = content.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "");
  const blocks = unfolded.split(/BEGIN:VCARD/i).slice(1);
  if (blocks.length === 0) throw new Error("No contacts found in VCF file.");

  const deduped = new Map<string, Recipient>();
  const errors: string[] = [];

  blocks.forEach((block, idx) => {
    const lines = block.split(/\r?\n/);
    let fn = "";
    let n = "";
    const tels: string[] = [];

    for (const line of lines) {
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) continue;
      const key = line.slice(0, colonIdx).toUpperCase();
      const val = line.slice(colonIdx + 1).trim();
      if (!val) continue;

      if (key === "FN" || key.startsWith("FN;")) {
        fn = val;
      } else if (key === "N" || key.startsWith("N;")) {
        const [last, first, middle] = val.split(";").map((s) => s.trim());
        n = [first, middle, last].filter(Boolean).join(" ");
      } else if (key === "TEL" || key.startsWith("TEL;")) {
        tels.push(val);
      }
    }

    const name = (fn || n).trim();
    if (tels.length === 0) return;

    for (const rawTel of tels) {
      try {
        const phone = normalizePhone(rawTel);
        const prev = deduped.get(phone);
        if (!prev || (!prev.name && name)) {
          deduped.set(phone, { phone, ...(name ? { name } : {}) });
        }
      } catch (err) {
        errors.push(`Card ${idx + 1}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  });

  if (deduped.size === 0) {
    throw new Error("No valid phone numbers found in VCF file.");
  }
  return { recipients: [...deduped.values()], errors };
}

export function mergeTypedContacts(text: string, existing: Recipient[]): Recipient[] {
  if (existing.length === 0) return [];
  const byPhone = new Map<string, Recipient>();
  for (const item of existing) {
    try {
      byPhone.set(normalizePhone(item.phone), item);
    } catch {
      if (item.phone.trim()) byPhone.set(item.phone.trim(), item);
    }
  }

  return text
    .split(/[\n,]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        const normalized = normalizePhone(line);
        const match = byPhone.get(normalized);
        return match ? { ...match, phone: line } : { phone: line };
      } catch {
        const match = byPhone.get(line);
        return match ? { ...match } : { phone: line };
      }
    });
}

export function normalizeRecipientPayload(value: unknown, maximum: number): Recipient[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("At least one recipient is required.");
  }
  if (value.length > maximum) {
    throw new Error(`Maximum ${maximum} recipients allowed per campaign.`);
  }

  const unique = new Map<string, Recipient>();
  value.forEach((item, index) => {
    if (typeof item === "string") {
      const phone = normalizePhone(item);
      if (!unique.has(phone)) unique.set(phone, { phone });
      return;
    }
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`Recipient ${index + 1} is invalid.`);
    }
    const obj = item as { phone?: unknown; name?: unknown; fileId?: unknown };
    if (typeof obj.phone !== "string") throw new Error(`Recipient ${index + 1} phone must be text.`);
    if (obj.name !== undefined && typeof obj.name !== "string") throw new Error(`Recipient ${index + 1} name must be text.`);
    if (obj.fileId !== undefined && typeof obj.fileId !== "string") throw new Error(`Recipient ${index + 1} fileId is invalid.`);

    const phone = normalizePhone(obj.phone);
    const name = obj.name?.trim();
    const candidate: Recipient = {
      phone,
      ...(name ? { name } : {}),
      ...(obj.fileId ? { fileId: obj.fileId } : {}),
    };
    const prev = unique.get(phone);
    if (!prev || (!prev.name && candidate.name)) {
      unique.set(phone, candidate);
    }
  });

  return [...unique.values()];
}

export function renderMessageTemplate(template: string, name?: string): string {
  const cleanName = name?.trim() ?? "";
  return template
    .replace(/\{recipient\s+name\}|\{\{name\}\}/gi, cleanName)
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([,!.?])/g, "$1")
    .trim();
}
