# Learnivo AI

**Learn Beyond Limits.** A free learning companion for engineering and IT students. It runs on Android, iPhone and the web from one codebase.

It includes an AI tutor (chat and guided hints), chat with your own PDFs with page citations, and notes, quizzes and flashcards from one upload. Flashcards use spaced repetition. There is also a planner with Exam Rescue, a code mentor, Knowledge DNA progress, XP and flexible streaks, and an opt-in "Learnivo Brain" memory.

> **No keys needed to try it.** Without AI keys the app runs in *offline mode*. Your library, flashcards, quizzes, planner and progress all work. The tutor answers from your own notes and documents, and study packs are built by simple on-device rules. Everything made that way is clearly labelled **"Not AI"**.

---

## Quick start (Windows, PowerShell)

You need **Node.js LTS** (v20 or newer) and **Git**. Full beginner steps are in [docs/SETUP.md](docs/SETUP.md).

Open PowerShell in this folder, then:

```powershell
npm run setup
```

```powershell
npm run dev
```

`npm run dev` starts two things:

| What | Address |
|---|---|
| Learnivo API (local) | http://localhost:8787 |
| Learnivo web app | http://localhost:8081 |

Open http://localhost:8081 in your browser. During onboarding, tap **"Continue without account"**. You can tick **"Include sample CSE material"** to get labelled demo content.

**On your phone:** install **Expo Go** from the Play Store or App Store, then run:

```powershell
npm run start
```

Scan the QR code. Your phone must be on the same Wi-Fi as the laptop.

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

1. Get a free key. **Groq** is recommended first: https://console.groq.com/keys
2. Open `backend/.dev.vars` in VS Code. `npm run setup` already created it.
3. Paste the key after `GROQ_API_KEY=` and save. **Never paste keys into chat, screenshots or Git.**
4. Restart `npm run dev`. The Home screen badge changes to **AI online**.

OpenRouter (free models only) and Google Gemini are optional extras. Read the notes in `backend/.dev.vars` first. Gemini's free tier needs a terms decision: see [docs/PRIVACY.md](docs/PRIVACY.md).

## Project layout

```
mobile/            Expo app (Android, iOS, Web). Screens live in mobile/src/app
backend/           Cloudflare Worker API (Hono): AI routing, quotas, PDF text extraction
packages/shared/   Learning logic shared by app and API (spaced repetition, mastery, XP, planner, retrieval, schemas)
supabase/          Database migration, row-level security, RLS tests
scripts/           Cross-platform helper scripts (setup, dev, web preview)
docs/              Build state, decisions, setup, deployment, privacy, test report, feature matrix
```

## Documentation

- [docs/BUILD_STATE.md](docs/BUILD_STATE.md): where the build is, what's next, known issues
- [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md): every module and its real status
- [docs/SETUP.md](docs/SETUP.md): beginner setup, phone testing, troubleshooting
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): putting it online (needs your approval; may involve accounts)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): diagram, API and data model
- [docs/DECISIONS.md](docs/DECISIONS.md): why things are built the way they are
- [docs/PRIVACY.md](docs/PRIVACY.md): privacy notes, plus terms and privacy policy drafts
- [docs/TEST_REPORT.md](docs/TEST_REPORT.md): what was tested and how
- [docs/MODERATION.md](docs/MODERATION.md): rules for study groups and how reports are handled
- [.maestro/README.md](.maestro/README.md): optional tests that drive the installed phone app

Every push to GitHub is checked automatically (types, lint, unit tests, website build and a short browser test) by `.github/workflows/ci.yml`. It uses GitHub's free allowance and never publishes anything.

## Honest limits

- Free AI quotas are shared and limited. Learnivo enforces daily fair-use caps and never switches to a paid service.
- AI can be wrong. Answers show which service produced them, and code from the mentor is marked **untested**.
- The Android APK is built and tested on an emulator; a real phone, iOS builds and app-store releases are not done yet. See the Feature Matrix.
- Code checks in DSA practice run JavaScript only, on your own device. Search by meaning is English only and needs to be switched on per document.
