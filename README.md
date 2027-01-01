# WhatsApp Dispatch (`wa-dispatch`)

[![CI](https://github.com/dippus/wa-dispatch/actions/workflows/ci.yml/badge.svg)](https://github.com/dippus/wa-dispatch/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-b43714.svg)](LICENSE)
![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-1b1a18.svg)

Local-first WhatsApp campaign sender built with Next.js and Baileys. Import contacts from CSV or `.vcf`, personalize copy with `{recipient name}`, preview how each message looks in a WhatsApp chat bubble, attach media, and pace sends with jitter and cooldowns.

Author: **Dippu Sinha** ([@dippus](https://github.com/dippus))
Repository: [github.com/dippus/wa-dispatch](https://github.com/dippus/wa-dispatch)

> **Note on WhatsApp rules:** Personal WhatsApp accounts do not officially allow automated bulk messaging. Send only to people who know you or agreed to hear from you, keep delays conservative, and avoid large cold blasts. Pacing lowers risk, it cannot remove it.

## Screenshots

![WhatsApp Dispatch workspace overview](docs/workspace-overview.png)

![WhatsApp Dispatch message composer and live bubble preview](docs/message-composer.png)

## What it does

- **Direct Multi-Device link:** Pairs via QR code or 8-digit phone pairing code through `baileys`. Credentials stay locally in `data/wa-session/` (gitignored).
- **Contact import and editing:** Reads Google Contacts CSV exports, standard `name,phone` CSV files, and Android/iOS `.vcf` vCard exports. Switching to paste mode preserves imported names when phone numbers match.
- **Message composer with live preview:** Supports `{recipient name}` / `{{name}}` placeholders, up to 5 shared files (images, video, PDF, Office docs, audio), and optional per-contact matched files. The preview shows your image and substituted text inside a WhatsApp bubble before you send.
- **Pacing and limits:** 10 to 300s base delay plus up to 50% random extra gap, automatic batch pauses, and a rolling 24-hour `DAILY_MESSAGE_LIMIT` persisted in `data/send-history.json`.
- **Scheduling and live tracking:** Queue campaigns for a future date and time (while the server is running), track sent/waiting/failed rows, edit pending messages or numbers, and cancel remaining sends.
- **Session-protected workspace:** All API routes and workspace controls require a signed `HttpOnly` cookie derived from `APP_PASSWORD` and `AUTH_SECRET`. Unauthenticated `/` serves a public overview page with SEO metadata and schema markup.

## Quick start

Requirements: Node.js 20 or newer.

```bash
git clone https://github.com/dippus/wa-dispatch.git
cd wa-dispatch
npm install
cp .env.example .env
```

Edit `.env` and set:

- `APP_PASSWORD`: password for signing into the workspace
- `AUTH_SECRET`: random string of 32+ characters (`openssl rand -hex 32`)
- `NEXT_PUBLIC_SITE_URL` *(optional)*: public origin used for canonical URLs, `sitemap.xml`, `robots.txt`, and Open Graph tags when hosted publicly

Then build and start:

```bash
npm run build
npm run start
```

Open `http://127.0.0.1:3000/login` and sign in with `APP_PASSWORD`.

## Checks

```bash
npm run typecheck
npm run lint
npm test
```

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_PASSWORD` | required | Password for `/login` workspace access |
| `AUTH_SECRET` | required | 32+ char secret for signing session cookies |
| `MESSAGE_DELAY_MS` | `15000` | Base delay between messages (`10000` to `300000` ms) |
| `BATCH_SIZE` | `10` | Messages sent before a batch cooldown pause |
| `BATCH_PAUSE_SECONDS` | `120` | Minimum cooldown pause in seconds (1x to 2x randomized) |
| `DAILY_MESSAGE_LIMIT` | `100` | Rolling 24-hour message cap across campaigns |
| `MAX_RECIPIENTS` | unlimited | Optional recipient cap per campaign |
| `NEXT_PUBLIC_SITE_URL` | `http://127.0.0.1:3000` | Public HTTPS origin for canonical tags and `sitemap.xml` |

## Project structure

```text
app/          Next.js App Router pages, SEO routes, and API endpoints
components/   Workspace UI, live WhatsApp bubble preview, and public landing
lib/          Baileys socket engine, CSV/VCF parser, pacer, auth, campaign manager
docs/         Screenshots used in documentation
```

## Making it discoverable on Google

A local server on `http://127.0.0.1:3000` cannot be indexed by Google. Once the repository is public and you deploy the app (or landing page) to a public HTTPS domain:

1. Set `NEXT_PUBLIC_SITE_URL=https://your-domain.com` in your hosting environment and rebuild.
2. Verify `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, and `/opengraph-image` load on your domain.
3. Add the domain in [Google Search Console](https://search.google.com/search-console), submit `https://your-domain.com/sitemap.xml`, and request indexing for `/`.
4. Add clear GitHub repository topics (`whatsapp`, `whatsapp-sender`, `whatsapp-campaign`, `baileys`, `nextjs`, `typescript`, `open-source`, `csv`, `vcard`, `self-hosted`) and a short repo description pointing to the live URL.

## Contributing and attribution

See [CONTRIBUTING.md](CONTRIBUTING.md) for local workflow and PR expectations, and [SECURITY.md](SECURITY.md) for reporting vulnerabilities.

## License and required credit

Released under the [MIT License](LICENSE).

Copyright (c) 2026-2027 **Dippu Sinha** (`https://github.com/dippus`). Any copy, fork, or redistribution of this code must keep the copyright notice and attribution to **Dippu Sinha** intact as required by the MIT License.
