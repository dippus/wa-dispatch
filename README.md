# WhatsApp Dispatch (`wa-dispatch`)

A local-first WhatsApp campaign workspace with live message bubble preview, CSV / VCF contact import, `{recipient name}` template personalization, media attachments, scheduling, and anti-spam randomized pacing.

Built and maintained by **Dippu Sinha** (`https://github.com/dippus`).

> **Responsible Use Notice:** Automated messaging on personal WhatsApp accounts violates WhatsApp Terms of Service if used for unsolicited spam. Only message people who know you or consented to hear from you, keep pacing conservative, and treat daily limits carefully.

---

## Features

- **Direct Local Multi-Device Connection:** Uses `baileys` WebSocket authentication (QR code or 8-digit phone pairing code) with local session keys saved under `data/wa-session/` (gitignored).
- **Focused WhatsApp Campaign UI:** Clean WhatsApp light/dark workspace with account linking, scheduled queue, recipient manager, live WhatsApp chat bubble preview (with image thumbnail & `{recipient name}` substitution), and real-time delivery tracking.
- **Flexible Contact Import:** Supports **Google Contacts CSV**, standard `name,phone` CSV, Android/Google **`.vcf` (vCard)** exports, and manual phone entry (preserves imported names when switching views).
- **Media & Personal Files:** Attach up to 5 shared files (images, video, PDFs, Office docs, audio) or optional per-contact matched files.
- **Safety Guardrails:** 10–300s base delay + up to 50% randomized jitter, automatic batch cooldowns, rolling 24h daily cap (`DAILY_MESSAGE_LIMIT`), live progress, inline edits, and cancellation.

---

## Quick Start

```bash
npm install
cp .env.example .env   # Set APP_PASSWORD and 32+ char AUTH_SECRET
npm run build
npm run start
```

Open `http://127.0.0.1:3000` in your browser and sign in with `APP_PASSWORD`.

---

## License

MIT — Copyright (c) 2026 Dippu Sinha
