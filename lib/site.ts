export const SITE_NAME = "WhatsApp Dispatch";
export const SITE_SLUG = "wa-dispatch";
export const AUTHOR_NAME = "Dippu Sinha";
export const AUTHOR_EMAIL = "sajankuma7000@gmail.com";
export const AUTHOR_URL = "https://github.com/dippus";
export const REPO_URL = "https://github.com/dippus/wa-dispatch";
export const SITE_DESCRIPTION =
  "Open-source local WhatsApp campaign tool by Dippu Sinha. Import CSV or VCF contacts, preview messages live, attach media, and pace sends safely.";

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return "http://127.0.0.1:3000";
  return configured.replace(/\/+$/, "");
}
