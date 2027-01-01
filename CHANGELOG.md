# Changelog

All notable changes to `wa-dispatch` are documented in this file.

## [1.0.0] - 2027-01-01

### Added
- Local WhatsApp Multi-Device connection via `baileys` (QR code and 8-digit phone pairing code) with local session persistence in `data/wa-session/`.
- Contact importer supporting Google Contacts CSV exports, standard `name,phone` CSV, and `.vcf` vCard files, plus inline editing and name preservation when switching to paste mode.
- Message composer with `{recipient name}` / `{{name}}` placeholders, shared attachments (up to 5 files), optional per-contact file matching, and a live WhatsApp bubble preview.
- Randomized delay pacing (`10` to `300` seconds base gap + jitter), batch cooldown pauses, rolling 24-hour `DAILY_MESSAGE_LIMIT`, and campaign scheduling.
- Session-cookie authentication (`APP_PASSWORD` + `AUTH_SECRET`) protecting all workspace APIs while serving a public overview page at `/`.
- SEO metadata, `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, dynamic Open Graph image, and `SoftwareApplication` JSON-LD schema.
- Open-source documentation (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, MIT `LICENSE`, CI workflow, and issue/PR templates).
