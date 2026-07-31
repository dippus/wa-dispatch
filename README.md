# WhatsApp Dispatch (`wa-dispatch`)

A local-first WhatsApp campaign workspace with an **Editorial Paper & Dark Blueprint** interface, CSV / VCF contact import, `{recipient name}` template personalization, media attachments, scheduling, and anti-spam randomized pacing.

Built and maintained by **Dippu Sinha** (`https://github.com/dippus`).

> **Responsible Use Notice:** Automated messaging on personal WhatsApp accounts violates WhatsApp Terms of Service if used for unsolicited spam. Only message people who know you or consented to hear from you, keep pacing conservative, and treat daily limits carefully.

---

## Features

- **Direct Local Multi-Device Connection:** Uses `baileys` WebSocket authentication (QR code or 8-digit phone pairing code) with local session keys saved under `data/wa-session/` (gitignored).
- **Editorial Paper & Dark Blueprint UI:** Drafting grid + precision ruler header, left sticky pipeline tree (`WA_DISPATCH/`), dashed connector arrows, numbered step cards (`01`–`06`), and persisted light/dark theme toggle.
- **Flexible Contact Import:** Supports **Google Contacts CSV**, standard `name,phone` CSV, Android/Google **`.vcf` (vCard)** exports, and manual phone entry (preserves imported names when switching views).
- **Personalized Copy & Media:** `{recipient name}` replacement plus up to 5 shared files (images, video, PDFs, Office docs, audio) or optional per-contact matched files.
- **Safety Guardrails:** 10–300s base delay + up to 50% randomized jitter, automatic batch cooldowns, rolling 24h daily cap (`DAILY_MESSAGE_LIMIT`), live progress, inline edits, and cancellation.

---

## Quick Start

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   Copy `.env.example` to `.env` and set `APP_PASSWORD` plus a 32+ character `AUTH_SECRET`:

   ```bash
   cp .env.example .env
   ```

3. **Run locally**

   ```bash
   npm run build
   npm run start
   ```

   Open `http://127.0.0.1:3000` in your browser and sign in with `APP_PASSWORD`.

---

## Verification

```bash
npm run typecheck
npm run lint
npm test
```

---

## License

MIT — Copyright (c) 2026 Dippu Sinha
