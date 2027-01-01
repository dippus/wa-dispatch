# Security Policy

## Reporting a vulnerability

If you find a security issue in `wa-dispatch`, please avoid opening a public issue with exploit details. Email **Dippu Sinha** at `sajankuma7000@gmail.com` with steps to reproduce and expected vs actual behavior.

## Local safety notes

- Never expose your local instance to the public internet without HTTPS and a strong `APP_PASSWORD` plus a random 32+ character `AUTH_SECRET`.
- Do not commit `.env`, `data/wa-session/`, `data/send-history.json`, or contact CSV/VCF files.
- Keep `node_modules` and `baileys` up to date when installing on a new machine.
