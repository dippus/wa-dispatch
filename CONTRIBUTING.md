# Contributing to WhatsApp Dispatch

Thanks for checking out `wa-dispatch`. Keep pull requests small, focused, and verified locally.

## Local setup

```bash
npm install
cp .env.example .env   # Set APP_PASSWORD and 32+ char AUTH_SECRET
npm run dev
```

## Before opening a pull request

Run the full check suite:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Attribution

This project is maintained by **Dippu Sinha** (`https://github.com/dippus`). Under the [MIT License](LICENSE), forks and redistributed versions must keep the original `Copyright (c) 2026-2027 Dippu Sinha` notice intact.

## Hygiene

- Never commit `.env`, `data/`, session keys, or real phone numbers.
- Keep commit messages plain and specific to the change.
