# Test report

**Date:** 2026-12-05

**Environment:**

- Windows 11, Node 26, npm 11
- Expo SDK 58, React Native 0.88, React 19.3
- wrangler 4.x
- Run from the development assistant (desktop) with the built-in browser pane

## 1. Automated checks: `npm run check` (typecheck → lint → tests)

Command: `npm run check`. **Exit code 0.**

| Suite | Tool | Result | Covers |
|---|---|---|---|
| packages/shared | Vitest | **47 passed** (2 files) | SM-2 scheduling and time-zone day keys; mastery bounds, monotonicity, decay and insufficient evidence; XP idempotency, daily caps and level boundaries; flexible streaks; planner and Exam Rescue feasibility; BM25 retrieval and page citations; quiz/flashcard/mind-map schema validation (malformed or duplicate output rejected); JSON extraction from chatty model output; offline generators (articles and pronouns handled); outbox compaction and backoff |
| backend | Vitest | **29 passed** (1 file) | Health; auth (missing, invalid or expired JWT → 401; guest only when allowed); provider routing; fallback on 429/timeout/5xx; no fallback after streamed text; OpenRouter non-`:free` IDs rejected; private docs never sent to train-eligible providers; Gemini off without terms ack; per-user/global quota and refunds; request size limits (413/415); invalid AI JSON → 502 and next provider tried; PDF extraction and scanned flag; account deletion (own account; guest 403; anonymous 401) |
| mobile | Jest (jest-expo) + React Native Testing Library | **26 passed** (4 suites) | Persistence across restart; tombstones and versions; sample content never synced and removable; samples attach to the student's subjects; adopted sample subjects survive cleanup; sync push/pull to a second device; failed push retried; note conflict copy; XP not duplicated across devices; quiz → evidence + XP once; task XP once; flashcard due date advances; card import parser; offline study-pack fallback; topic-only without AI fails honestly; document citations; no-evidence answer; duplicate import detection; Markdown escaping; citation press; accessibility roles |
| TypeScript | `tsc --noEmit` (all workspaces, strict) | **0 errors** | |
| ESLint | `expo lint` (incl. React Compiler rules) | **0 problems** | |

Total: **102 automated tests passing.** All use fixtures or mocks. No test calls a real AI provider or a real Supabase project.

## 2. Build checks

| Check | Command | Result |
|---|---|---|
| Production web export | `npm run export:web` | **Success.** `mobile/dist` is 13 MB and includes `index.html`, `manifest.webmanifest`, `sw.js` and PWA icons |
| Local API | `npm run dev` | **Success.** Port 8787 was taken by another program, so the script chose 8788 automatically. `GET /api/health` → `{"ok":true,"aiConfigured":false}`. The web app called the API on 8788 (usage/health → 200) |
| API crash recovery (2026-12-06) | `npm run dev`, then forced failures | **Pass.** (1) Killing the Workers runtime reproduced "The Workers runtime crashed unexpectedly". The watchdog restarted the API and `/api/health` answered again; the web app stayed at HTTP 200 throughout. (2) Killing the whole API process tree: restarted on port 8788 within seconds. No orphan wrangler/workerd processes afterwards. Load test of 440 mixed valid/malformed requests: all answered with correct 2xx/4xx/5xx codes, no crash |
| Android APK | — | **Not run.** Needs an Expo account (EAS) or the Android SDK |
| iOS build | — | **Not run.** Needs a paid Apple membership and EAS/macOS |

## 3. Manual browser testing (built-in browser, web build at localhost:8081)

Tested at **375×812 (phone)** and **desktop** widths, in dark and light themes.

| Flow | Result |
|---|---|
| Onboarding → dashboard (local mode, sample content) | Pass |
| Desktop sidebar / phone bottom tabs, all 5 tabs | Pass, after fixing a router style crash and sidebar layout |
| Home cards on phone | Pass, after fixing clipped cards |
| Study tab lists, delete action | Pass, after fixing nested buttons |
| Flashcard review: flip, rate, summary | Pass |
| Quiz: select, check, explanation, 5 questions, results, +25 XP, review answers | Pass |
| Tutor offline answer with [p.N] citations | Pass, after removing raw Markdown from excerpts |
| Create study pack from pasted text (offline) → notes, 4-question quiz, 4 cards, all labelled "Not AI" | Pass, after fixing the cramped status badge and article handling in terms |
| Planner: today's plan within the budget, complete a task → +10 XP, mission progress | Pass |
| Profile: theme switch to Light, applied app-wide | Pass, after fixing the "1.5h 30m" label |
| Exam Rescue, Progress/Knowledge DNA, Memory, Privacy, Tools hub, Account (local mode), Code mentor, Import, About | Render without errors |

The console was clean after the fixes. The remaining 503 responses were the expected "AI not configured" replies.

## 4. Security checks

| Check | Result |
|---|---|
| Secret scan of `mobile/src`, `mobile/dist`, `backend/src` and `packages` for Groq, OpenRouter, Google and service-role key patterns | None found |
| `.gitignore` covers `.env`, `.dev.vars`, keystores, native build folders and `local editor settings` | Yes |
| `npm audit --omit=dev` | 20 moderate, 0 high/critical. All in `glob`/`minimatch`, used by Expo's CLI/build tooling, not by app runtime code. `npm audit fix --force` would downgrade Expo, so it was not applied. Recheck on the next Expo update |
| RLS pgTAP tests (`supabase/tests/rls_test.sql`, 10 tests: A/B isolation, no `user_id` change, no quota access) | **Written, not executed.** Needs Docker and the Supabase CLI |

## 5. Not yet verified (honest gaps)

- **Live AI:** no provider key is configured, so real Groq/OpenRouter/Gemini replies, streaming and fallback against real services are unverified.
- **Live auth and sync:** no Supabase project exists. Email/Google sign-in and real cross-device sync are untested; the sync engine is tested against a fake server.
- **Physical devices:** no Android or iPhone test (Expo Go or APK). This includes notifications, SecureStore, SQLite, camera and file pickers on device, and airplane mode.
- **PWA:** install prompt and offline reload of the production build not yet tested in a browser.
- **Accessibility:** roles and labels are present and tested in unit tests. A full screen-reader pass (TalkBack/VoiceOver) and a contrast audit are still to do.
- **Performance:** no measurements yet (bundle size, startup time, large libraries).
- **AI quality evaluation** (30–100 reference questions): not started. It needs a configured provider.
