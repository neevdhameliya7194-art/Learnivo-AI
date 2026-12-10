<div align="center">

<img src="mobile/assets/images/icon.png" alt="Learnivo AI logo" width="96" height="96" />

# Learnivo AI

**Learn Beyond Limits.** A free AI learning app for engineering and IT students.

[![Checks](https://github.com/neevdhameliya7194-art/Learnivo-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/neevdhameliya7194-art/Learnivo-AI/actions/workflows/ci.yml)
![Platforms](https://img.shields.io/badge/platforms-Android%20%7C%20iOS%20%7C%20Web-25E8C0)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Expo](https://img.shields.io/badge/Expo-React%20Native-0B1325)

[**Open the website**](https://learnivo-ai.pages.dev) · [**Download for Android**](https://github.com/neevdhameliya7194-art/Learnivo-AI/releases/latest) · [Feature status](docs/FEATURE_MATRIX.md) · [Architecture](docs/ARCHITECTURE.md) · [Security](SECURITY.md)

</div>

---

Learnivo is a free study companion for engineering and IT students, built India-first in English. One codebase runs on Android, iPhone and the web. It works through one learning loop: **Learn → Understand → Practise → Revise → Master**. It's free for students: no ads, no paid tiers, no trackers.

## Get the app

- **Android:** download `Learnivo-AI.apk` from the [latest release](https://github.com/neevdhameliya7194-art/Learnivo-AI/releases/latest) and open it on your phone. (You may need to allow installs from your browser.) After that, the app tells you when a new version is out and updates itself.
- **Web, iPhone and iPad:** open [learnivo-ai.pages.dev](https://learnivo-ai.pages.dev). On a phone, use **Add to Home Screen** to install it like an app. It works offline too.

## Features

| | |
|---|---|
| **AI tutor** | Chat, plus a guided mode that gives one hint at a time. Exam, Viva, Feynman and Revision modes. Code and math render properly. You can stop and retry, and history is kept. |
| **Chat with your PDFs** | Import a textbook chapter and ask questions. Answers cite the real page, and say when the document doesn't cover it. |
| **One upload, complete learning** | Turn one chapter into notes, a quiz, flashcards and a formula sheet. |
| **Flashcards** | Spaced repetition with Again / Hard / Good / Easy ratings, review forecasts and offline review. |
| **Planner & Exam Rescue** | Tasks, reminders, calendar export, and a realistic revision plan for your exam date. It flags a plan that can't fit instead of over-promising. |
| **Code mentor** | Explains and debugs code, with complexity analysis and graduated hints. Untested code is labelled as untested. |
| **Knowledge DNA** | Mastery per topic, based on evidence. "Not enough data" is shown separately from low mastery. |
| **Study groups** | Private, invite-only groups with shared notes and quizzes, plus reporting, blocking and moderation. |
| **Offline first** | Notes, cards, quizzes and tasks work without internet and sync later. |

Every module and its real status (live-tested, locally tested, planned) is listed in [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md).

> **No keys needed to try it.** Without AI keys the app runs in *offline mode*: the library, flashcards, quizzes, planner and progress all work. The tutor answers from your own notes and documents. Anything not made by AI is labelled **"Not AI"**.

## Tech stack

| Layer | Technology |
|---|---|
| App (Android, iOS, Web/PWA) | Expo, React Native, Expo Router, strict TypeScript, Zustand |
| API | Cloudflare Workers + Hono, Zod validation |
| Data & auth | Supabase (PostgreSQL with row-level security, Auth) |
| AI | Groq and OpenRouter free models through one router, with daily fair-use caps and no paid fallback |
| Shared logic | `packages/shared`: spaced repetition, mastery, XP, planner, retrieval, schemas |
| Testing | Vitest, Jest, Playwright, pgTAP, Maestro |

## Quick start

You need **Node.js 20+** and **Git**. Beginner-friendly steps are in [docs/SETUP.md](docs/SETUP.md).

```powershell
npm run setup
```

```powershell
npm run dev
```

| What | Address |
|---|---|
| Learnivo web app | http://localhost:8081 |
| Learnivo API (local) | http://localhost:8787 |

Open the web app, then choose **Continue without account**. You can tick **Include sample CSE material** to get labelled demo content.

**On your phone:** install **Expo Go**, run `npm run start`, and scan the QR code. The phone must be on the same Wi-Fi as the computer.


## Everyday commands

| Command | What it does |
|---|---|
| `npm run setup` | Install everything and create local config files (safe to re-run) |
| `npm run dev` | Start the API and the web app together |
| `npm run start` | Start the app for Expo Go (phone) |
| `npm run web` | Start only the web app |
| `npm run dev:backend` | Start only the API |
| `npm run check` | Type-check, lint and run all automated tests |
| `npm run export:web` | Build the production website into `mobile/dist` |
| `npm run preview:web` | Serve that build at http://localhost:4173 (tests the installable PWA) |
| `npm run test:e2e` | Build the website, then run the browser tests (offline/PWA and accessibility) in the Chrome installed on this PC |
| `npm run doctor` | Expo's health check for app dependencies |
| `npm run deploy:web` | Publish the website / installable PWA to Cloudflare (https://learnivo-ai.pages.dev, also https://learnivo.neevora.workers.dev; see docs/DEPLOYMENT.md §4) |
| `npm run build:apk` | Build an installable Android APK on this PC into `build` (free; see docs/DEPLOYMENT.md §5) |
| `npm run moderator -- list` | Show who can use the moderator console. `-- add <email> "note"` and `-- remove <email>` change it (see docs/MODERATION.md) |
| `npm run test:supabase`, `test:groups`, `test:moderation` | Live checks of the database rules with throwaway test accounts (need the keys in `backend/.dev.vars`; `test:supabase` also needs `npm run dev:backend` running) |
| `npm run test:native` | Drive the installed Android app on an emulator or phone with Maestro (5 flows; see `.maestro/README.md`) |
| `npm run test:feedback` | Live check of feedback, opt-in usage numbers and AI outcome counts in the database (throwaway accounts, all deleted) |
| `npm run test:modes -- <API url>` | Live check that the Exam, Viva, Feynman and Revision tutor modes behave as told (4 free AI requests) |
| `npm run test:embed`, `test:openrouter` | Live checks of search by meaning and of the OpenRouter free models (a few free requests each) |


## Turning on real AI (optional, free)

1. Get a free key. **Groq** is the recommended first one: https://console.groq.com/keys
2. Open `backend/.dev.vars` (`npm run setup` created it) and paste the key after `GROQ_API_KEY=`.
3. Restart `npm run dev`. The Home screen badge changes to **AI online**.

**Never paste keys into chat, screenshots or Git.** OpenRouter (free models only) is optional. Read [docs/PRIVACY.md](docs/PRIVACY.md) before enabling any provider.

## Project layout

```
mobile/            Expo app (Android, iOS, Web). Screens live in mobile/src/app
backend/           Cloudflare Worker API (Hono): AI routing, quotas, PDF text extraction
packages/shared/   Learning logic shared by app and API
supabase/          Database migrations, row-level security and pgTAP tests
scripts/           Cross-platform helper scripts (setup, dev, release, deploy)
tests/e2e/         Playwright browser tests
docs/              Build state, decisions, setup, deployment, privacy, test report
```

## Documentation

| Document | What's in it |
|---|---|
| [SETUP](docs/SETUP.md) | Beginner setup, phone testing, troubleshooting |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Diagram, API and data model |
| [FEATURE_MATRIX](docs/FEATURE_MATRIX.md) | Every module and its real status |
| [DEPLOYMENT](docs/DEPLOYMENT.md) | Website, API, database and Android releases |
| [DECISIONS](docs/DECISIONS.md) | Architecture decision records |
| [PRIVACY](docs/PRIVACY.md) | What data goes where; terms and privacy policy drafts |
| [TEST_REPORT](docs/TEST_REPORT.md) | What was tested, how, and the results |
| [MODERATION](docs/MODERATION.md) | Study-group rules and how reports are handled |
| [BUILD_STATE](docs/BUILD_STATE.md) | Current progress, next steps, known issues |

## Quality and security

- **Automatic checks:** every push runs type checks, lint, about 1,500 unit tests, a website build and browser tests on GitHub Actions.
- **Database rules:** every table uses row-level security, tested with pgTAP. Secrets stay in server-side secrets, never in the app.
- **Security reviews:** they are recorded in [docs/TEST_REPORT.md](docs/TEST_REPORT.md). Found a vulnerability? Please report it privately, as described in [SECURITY.md](SECURITY.md).

## Honest limits

- Free AI quotas are shared and limited. Learnivo enforces daily fair-use caps and never switches to a paid service. **Unlimited use is not promised.**
- AI can be wrong. Answers show which service produced them, and code from the mentor is marked **untested**.
- The Android app is released through the website and tested on an emulator. iOS store builds and app-store listings are not done yet.

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.
