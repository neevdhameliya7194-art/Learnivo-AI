# Security policy

Learnivo AI is used by students, so we take security reports seriously.

## Reporting a vulnerability

**Please do not open a public issue for security problems.**

Report it privately through GitHub: open the repository's **Security** tab → **Report a vulnerability**. Include:

- what is affected (app, website, API or database rules) and the version (Profile → About in the app);
- steps to reproduce, and what an attacker could gain;
- any proof-of-concept requests, with tokens and personal data removed.

We aim to acknowledge a report within 3 working days and to share a fix plan within 10. Please give us a reasonable time to fix the issue before you disclose it.

## Scope

In scope:

- the Android app and the website at https://learnivo-ai.pages.dev;
- the API at https://learnivo-api.neevora.workers.dev;
- the database rules in [`supabase/migrations`](supabase/migrations).

Out of scope:

- denial-of-service or load testing;
- spam or social engineering;
- attacks that need a rooted or compromised device;
- findings in third-party services (Supabase, Cloudflare, AI providers). Report those to their owners.

Only test with accounts you own. Never access, change or delete other students' data.

## How Learnivo protects students

- **Data access:**
  - Every database table uses row-level security.
  - The app only ever holds a public publishable key.
  - Service keys and AI provider keys live only in server secrets.
- **API:** every API route except the health check needs a verified Supabase session. Requests are validated, size-limited and rate-limited per student per day.
- **Website:** a strict Content-Security-Policy (no inline or injected scripts), no HTML rendering of user or AI content, and safe link handling.
- **Privacy:** private documents are only sent to AI providers whose terms allow it, and never used to train models where we can choose.
- **Reviews:** each security review is recorded in [docs/TEST_REPORT.md](docs/TEST_REPORT.md) (§4) and [docs/DECISIONS.md](docs/DECISIONS.md).
