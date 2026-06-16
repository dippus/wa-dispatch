export const SESSION_COOKIE = "wa_dispatch_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

const encoder = new TextEncoder();

export function isAuthConfigured(): boolean {
  return Boolean(process.env.APP_PASSWORD?.trim()) && (process.env.AUTH_SECRET?.length ?? 0) >= 32;
}

function timingSafeEqualString(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const maxLen = Math.max(a.length, b.length);
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function signPayload(payload: string): Promise<string> {
  const secret = `${process.env.AUTH_SECRET ?? ""}:${process.env.APP_PASSWORD ?? ""}`;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyPassword(candidate: string): Promise<boolean> {
  if (!isAuthConfigured()) return false;
  const [expected, actual] = await Promise.all([
    signPayload(`pw:${process.env.APP_PASSWORD}`),
    signPayload(`pw:${candidate}`),
  ]);
  return timingSafeEqualString(expected, actual);
}

export async function createSessionToken(): Promise<string> {
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const signature = await signPayload(`session:${expiresAt}`);
  return `${expiresAt}.${signature}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token || !isAuthConfigured()) return false;
  const [expiresAtStr, signature] = token.split(".");
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now() || !signature) return false;
  const expected = await signPayload(`session:${expiresAt}`);
  return timingSafeEqualString(signature, expected);
}
