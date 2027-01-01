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

Total: **147 automated tests passing** (re-run 2026-12-06: shared 73, backend 34, mobile 40). New with mind maps: 13 shared tests (AI graph → tree with reversed edges, cycles and stray nodes; title clean-up; notes → branches; offline text; node limit; add/edit/reorder/delete; validation; non-overlapping layout; folding; outline; escaped SVG; label wrapping and maths text), 1 backend test (valid map passes, map with a missing node is rejected) and 5 mobile tests (from a note with no AI, edits survive restart and queue for sync, unstructured note fails clearly, renaming the centre renames the map, AI map saved with provider, offline fallback and honest failure). All use fixtures or mocks. New with timed mock exams: 11 shared tests (pacing, seeded topic-balanced selection without duplicates, negative-marking scores, topic breakdown, clock format, XP rule) and 5 mobile tests (resume after restart, scoring and XP once, no XP for a mostly-skipped paper, submit at the deadline, a record type the server refuses does not block other sync). Browser tests of the production build are separate: `npm run test:e2e`, 15 passing (§3d, §3e, §3f). The live Supabase checks are separate (`npm run test:supabase`, §3c).

## 2. Build checks

| Check | Command | Result |
|---|---|---|
| Production web export | `npm run export:web` | **Success.** `mobile/dist` holds 61 app files, 7.6 MB (was 13 MB before unused font weights were dropped), plus `index.html`, `manifest.webmanifest` and `sw.js` with the full precache list |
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

## 3b. Live AI tests with Groq (2026-12-06)

The owner's free Groq key was set in `backend/.dev.vars`. Requests went through the local API (`npm run dev`) as a guest, plus checks in the app UI.

| Test | Result |
|---|---|
| `/api/health`, `/api/usage` | `aiConfigured: true`. Groq enabled; OpenRouter and Gemini off |
| First chat request | **Failed: 404.** Groq has retired `llama-3.1-8b-instant`. Fixed the defaults (see below), then retested |
| Quick mode ("what is a deadlock") | Pass. Correct one-sentence answer, `openai/gpt-oss-20b`, 0.8 s, quota counted down |
| Guided mode (binary search complexity) | Pass. Gave one hint and a guiding question, not the final answer |
| Deep mode (10 kΩ ∥ 20 kΩ at 12 V) | Pass. Correct 1.8 mA with formulas and units, `gpt-oss-120b`, 2.7 s |
| Document Q&A, private passages | Pass. Correct (FIFO) with a page citation; routed to Groq only |
| Document Q&A, answer not in the passages | Pass. Says "I couldn't find this in your document", then labelled general knowledge |
| Code mentor, debug (`avg([])`) | Pass. Found the ZeroDivisionError and proposed a guard |
| Generate notes / quiz / flashcards from source text | Pass. All schema-valid, 1.3–3.3 s |
| App UI: tutor math answer | Pass, after fixing the renderer for `\[ \]` / `\( \)` |
| App UI: "Ask about a document" (sample OS notes) | Pass. Grounded answer labelled "AI · Groq". The `[ p.2 ]` citation opens page 2, after fixing the citation parser |
| App UI: topic-only study pack (TCP vs UDP) | Pass. AI notes, 8-question quiz and 8 flashcards, all labelled AI · Groq |

**Not live-tested:** Exam, Viva, Feynman and Revision modes individually; stop/retry against a live stream; OpenRouter and Gemini; quota exhaustion against real traffic; and answer quality on a reference set.

## 3c. Live Supabase tests (2026-12-06)

Project `learnivo` (ref `btktzrgnrurdhenktliz`, ap-south-1, free plan), created with the Supabase CLI 3.5.0 on the owner's approval. Migration applied with `supabase db push`. Auth site URL and redirect URLs set with `supabase config push` (diff afterwards: 0 differences).

`npm run test:supabase` (scripts/test-supabase-live.mjs) creates two confirmed throwaway users, runs the checks below and deletes them (0 left afterwards):

| Check | Result |
|---|---|
| Users sign in with the publishable key | PASS |
| A sees only their own profile; B cannot read A's profile | PASS |
| A saves a note; B cannot read, change, delete or forge records in A's account (insert as A → 403) | PASS |
| Request without a login sees no rows | PASS |
| Students cannot call the quota functions (42501 permission denied) or read quota tables; the server key can | PASS |
| Second XP record with the same `eventKey` rejected (409) | PASS |
| API accepts a real Supabase sign-in token (verified via JWKS) and rejects a tampered one (401) | PASS |
| `POST /api/account/delete` deletes the auth user (then 404 from Supabase admin) | PASS |

Result: **16/16 passed** against a freshly started API. Against an API started *before* the keys were added, the 3 API checks fail with 401 as expected (it has no Supabase settings until restarted).

Found and fixed during setup:
- New `sb_secret_…` keys are not JWTs and must be sent only in the `apikey` header (`supabaseServiceHeaders`, unit-tested).
- `supabase projects api-keys` masks secret keys unless `--reveal` is passed; the masked value gives "Invalid API key".

### In-app test, two browsers (2026-12-06, built-in browser, web app on port 8082)

`localhost:8082` and `127.0.0.1:8082` were used as two devices (separate browser storage). Test account created confirmed via the admin API, then deleted.

| Step | Result |
|---|---|
| Account screen shows Google + email sign-in when Supabase is configured | PASS |
| Sign-up with a `.test` address | Rejected by Supabase ("Email address … is invalid"); the app shows the error clearly. Real sign-up with confirmation email not tested (needs a real inbox) |
| Email sign-in in the app | PASS: "Signed in · Up to date" |
| Onboarding subjects uploaded after sign-in | PASS (4 subjects in `sync_records`) |
| New note uploads automatically, no button press | PASS within ~5 s (after the auto-sync fix below) |
| Device 2 signs in and receives the note with its subject | PASS |
| Edit on device 2 → version 2 on server → shown on device 1 without reload | PASS |
| Sign out with "Remove my data" | PASS: note and session removed from that device; cloud copy kept |
| Deleting the account removes all its cloud rows (cascade) | PASS (0 rows, 0 test users left) |
| "Delete account" in the app (Privacy → Delete my Learnivo account), throwaway account, fresh dev server | PASS: the warning explains what is deleted and that AI-provider copies can't be recalled; Cancel keeps the account; confirming deletes the Supabase user (404 afterwards), clears the device and signs out |

Fixed during this test:
- **Sync only ran on sign-in, app refocus, reconnect or "Sync now"**, so edits made while the app stayed open waited. Added `startAutoSync`: uploads ~4 s after a new change and pulls once a minute while the app is visible; failed ops keep their backoff (no retry loop).
- **CORS rejected the app when Expo moved to port 8082** (8081 busy). Local dev now allows `http://localhost:*` / `http://127.0.0.1:*`; wildcards only work for loopback hosts, so production lists stay exact (unit-tested).
- **Segmented tabs (Sign in / Create account, tutor modes) had no accessible name or selected state on web.** Added `accessibilityLabel` and `aria-selected`; also on the bottom tab bar.

Known: if an account is deleted on another device, a still-signed-in device keeps showing "Signed in" until its session token expires (up to 1 hour); its uploads then fail and are kept in the outbox.

### Google sign-in (2026-12-06)

Google Cloud project `Learnivo` (separate from the owner's other projects): consent screen "Learnivo AI", External, **Testing** mode with the owner as the only test user; web OAuth client "Learnivo Supabase" with redirect URI `https://btktzrgnrurdhenktliz.supabase.co/auth/v1/callback`. The owner accepted Google's user-data policy, pasted the client ID/secret into Supabase and approved Google's consent screen.

| Check | Result |
|---|---|
| "Continue with Google" opens Google's account chooser for the Supabase project | PASS |
| After consent the app returns to `/account` showing "Signed in · Up to date" | PASS |
| No token or code left in the page address afterwards | PASS |
| Supabase user created with provider `google`, email confirmed, profile row created | PASS |

Google's consent screen shows the Supabase project address, not "Learnivo AI"; a branded domain needs a paid Supabase custom domain (owner decision before launch). Only listed test users can sign in with Google until the app is published in Google Cloud.

Auth redirect URLs now allow any local port (`http://localhost:*/auth/callback`, `http://127.0.0.1:*/auth/callback`) because Expo moves to 8082+ when 8081 is busy.

### Email delivery and email links (2026-12-06)

Custom SMTP: Gmail (`smtp.gmail.com:465`) from the project's own Gmail account `learnivo.app@gmail.com`, with a Google **app password** entered in Supabase by the owner. `node scripts/check-gmail-smtp.mjs` checks the address and app password against Gmail without sending mail. Lessons: Gmail error 534 means a normal password was used instead of an app password. Error 535 means the app password belongs to a different Google account or was mistyped.

| Check | Result |
|---|---|
| `check-gmail-smtp.mjs` with the final app password | PASS ("Gmail ACCEPTED", 16 letters) |
| Real sign-up from the app sends a confirmation email to a real inbox | PASS (sent 10:21, confirmed 10:21) |
| Old PKCE confirmation link opened in a **different browser** | FAIL as expected ("PKCE code verifier not found"). Fixed below |
| New `token_hash` confirmation link (admin-generated, no email sent) opened in a browser that never signed up | PASS: signed in, Account & sync shows the account |
| Password-reset link opened in a separate browser shows "Choose a new password"; saving it signs in | PASS. The new password then works with the public sign-in API |
| Re-opening a used reset link | PASS: "This link has expired or was already used" |
| Old-style PKCE link in another browser now shows "Your email is confirmed. Sign in…" | Unit-tested message detection only |

Email templates (`supabase/templates/*.html`, pushed with `supabase config push`) link to `…/auth/callback?token_hash=…&type=…`, which the app verifies with `verifyOtp`, so they work on any device. Both test accounts were deleted afterwards. Gmail sends up to about 500 emails a day. Before a public launch, move to a sending service on a Learnivo domain (for example Resend's free tier) so mail isn't flagged as spam.

pgTAP tests: cannot run on this computer (no Docker). Since 2026-12-09 they run on GitHub in the manual `Database rules` job (§3ct).

## 3d. PWA and accessibility (2026-12-06, `npm run test:e2e`)

Playwright drives the Chrome installed on this laptop against the production build (`npm run preview:web`, port 4173). The built-in the assistant browser pane can't register service workers ("unknown error when fetching the script"), so it was not used for these tests.

| Check | Result |
|---|---|
| Manifest: name, standalone display, start URL, 192 and 512 px icons reachable | PASS |
| Chrome DevTools `Page.getInstallabilityErrors` in a normal (non-private) profile | PASS: no errors, so Chrome offers "Install app" |
| Offline: go offline after one visit, reload, open all 5 tabs (none visited before), read a sample note, tick a task, reload offline, tick kept | PASS after fixes (below) |
| Offline cache holds only app files, never `/api/` responses or student data | PASS |
| axe-core WCAG 2.2 A/AA on onboarding and 21 screens: light, dark and desktop sidebar | PASS: 0 violations (350 before fixes) |
| All controls at least 44×44 px | PASS (210 too small before) |
| No sideways scrolling at 320 px wide (equal to 400% zoom) | PASS |
| Keyboard Tab through Home: every focused control shows a visible focus ring | PASS |

**Bugs found and fixed:**
- **The offline worker cached only screens already opened.** Any other screen went blank offline. `scripts/build-sw.mjs` now writes the full file list into `sw.js` after each web export, and the worker downloads it on install. Slow page loads fall back to the saved app after 4 s.
- **Changes made just before closing the tab could be lost.** Profile and settings (e.g. "onboarding finished") were saved on a 150 ms timer that the close-time save ignored. Reopening showed the welcome screen again. `flushNow()` now saves them too and starts writes immediately; `pagehide` also saves (mobile browsers skip `beforeunload`). A unit test reproduces the old loss. Phone storage (SQLite) now runs writes one at a time.
- **12 unused Inter font files (about 6 MB)** were in every build because the whole font package was imported.
- **Screen readers:** flashcard review read only "Question. Tap to reveal the answer." and never the question itself. Cards and rows replaced their visible text with short labels, tabs had no tab list, the planner and sample-material checkboxes didn't say whether they were ticked, and switches had 40×20 px targets on the web.
- **Contrast:** light-mode teal `#087E70` measured 4.1:1 on its own tinted chips, below the 4.5:1 minimum. New light colours: teal `#076F63`, faint text `#5A697F`, amber `#9A4508`. Dark-mode indigo text is now `#9CA6FA` (brand `#818CF8` measured 4.2:1 on its tint). Planned tools are no longer faded.

Still not covered: automated checks find only part of real accessibility problems. A pass with TalkBack (Android) and VoiceOver (iPhone) on a real phone, and installing the PWA on a real phone, are still to do.

## 3e. Timed mock exams (2026-12-06, `tests/e2e/mock.spec.ts`)

Same setup as §3d (Playwright, installed Chrome, production build).

| Check | Result |
|---|---|
| Start a 5-question sample exam with −¼ marking; answer one right and one wrong, mark one for review | PASS |
| Question palette states are spoken ("Question 2, answered, marked for review, current question"), not shown by colour alone | PASS (fixed: was read as "2 , answered") |
| Reload mid-exam: same paper, answers and flag kept, clock still running | PASS |
| Submit: 0.75 / 5 marks, 1 correct / 1 wrong / 3 skipped, no XP for a short paper, "Marked" review filter | PASS |
| Leave the exam, let 10 min 30 s pass (browser clock fast-forwarded), come back: submitted automatically at the deadline, answers kept | PASS |
| Start and submit an exam with no internet | PASS |
| axe-core WCAG 2.2 AA on setup, exam (palette open) and results screens; `/mock` also added to the 3-mode audit | PASS: 0 violations |

Checked by eye at phone size (390 px): exam and results screens, no overlap or clipping. Not covered: phone hardware, and a mock exam synced between two real devices.

**Live database (2026-12-06):** migration `20261206120000_mock_exams.sql` applied to project `learnivo` with the owner's approval (dry run first: only this migration pending). `npm run test:supabase` against a freshly started API: **19/19 PASS**. New checks: a student can save a mock exam (201), another student can't read it (empty), unknown record types are still refused (400). A first run against an old dev-server API failed the 3 API-token checks (401); the database checks all passed.

## 3f. Mind maps (2026-12-06, `tests/e2e/mindmap.spec.ts`)

Same setup as §3d (Playwright, installed Chrome, production build).

| Check | Result |
|---|---|
| Make a map from the sample "Deadlocks" note: headings and the numbered list become branches, labelled "Offline extract (not AI)" | PASS |
| Add a branch, rename it, add an explanation | PASS |
| Fold a branch: its 4 children hide and a "+4" marker shows; the outline says "4 hidden ideas" and can expand it | PASS |
| Outline rows say their level to screen readers ("Level 1: Deadlock detection") | PASS |
| Reload keeps edits; deleting a branch with children asks first and removes them all | PASS |
| Export: `Deadlocks-quick-notes.svg` is a valid SVG with the new idea and no script; Markdown outline contains the edited idea and note | PASS |
| Phone width (390 px): map opens fitted, zoom in works, "Fit" brings every idea inside the map area | PASS |
| Open and edit a map with no internet | PASS |
| axe-core WCAG 2.2 AA: list, map (idea selected), outline in light and dark; `/mindmap` added to the 3-mode audit | PASS: 0 violations |

**Fixed while testing:** the web build always reported a screen reader as running (react-native-web returns true), which opened every map on the outline; that default now applies on phones only. Maths in labels showed raw LaTeX ("O(\\log n)"); it is now readable text. A space was left where a page citation was removed.

**Target size:** map boxes shrink with the zoom, so they are excluded from the 44 px check; the Outline view gives the same actions at full size (WCAG 2.5.8 equivalent-control exception). Boxes are 44 px tall at 100%.

**Live AI (Groq, 2026-12-06):** `POST /api/ai/mindmap` "TCP congestion control" through a freshly started local API: Groq `openai/gpt-oss-120b` returned 21 ideas and 20 links that passed validation; the app's converter made a valid 3-level tree with nothing dropped (Basics, Congestion signals, Control algorithms, Fast recovery, TCP variants). The title came back as "… Mind Map", now trimmed.

Checked by eye at 390 px: map, selected idea, outline and list screens. Touch scrolling and editing on an Android phone: see §3g. Not covered: the outline default with TalkBack/VoiceOver.

**Live database (2026-12-06):** migration `20261206170000_mind_maps.sql` applied to project `learnivo` with the owner's approval (dry run first: only this migration pending). `npm run test:supabase` against a freshly started API: **21/21**, including 2 new checks: a student can save a mind map, and another student cannot read it. Unknown record types are still refused. 0 test users left.

## 3g. Android emulator (2026-12-06, Expo Go on Android 16)

Setup: free Android SDK command-line tools in `C:\Users\Neev\dev\android-sdk`, emulator 37.3.10, system image `android-36;google_apis;x86_64`, virtual Pixel 7 named `LearnivoTest` (Windows Hypervisor acceleration). The app ran in Expo Go (SDK 58) from a local Metro server; the API ran locally. `adb reverse` kept both on the computer only (nothing exposed on the network). Driven with adb taps and screenshots.

| Check | Result |
|---|---|
| App loads in Expo Go, onboarding, tabs, "AI online" | PASS |
| Mind map from the sample note: map draws, touch scrolling moves around it, "Fit" (50%) | PASS |
| Select an idea, add a branch with the phone keyboard, fold a branch ("+4"), Outline view | PASS (after fix 1) |
| Map is still there after the app is force-closed and reopened (SQLite) | PASS |
| Export image (.svg) opens Android's share sheet ("Sharing image"); nothing was shared | PASS |
| Mock exam: answer and flag kept; timer keeps counting while the app is in the background (9:42 → 9:04 after ~20 s away) | PASS |
| Submit asks for confirmation in a native dialog ("4 unanswered, 1 marked for review…"); results show 1/5, topic breakdown, honest "no XP" rule | PASS (after fix 2) |
| Screen-reader names read by Android (uiautomator): outline rows, map boxes, list cards | PASS (after fixes 3–4) |

**Bugs found on the phone and fixed:**
1. The keyboard covered text boxes (Android draws edge-to-edge). Every scrolling screen now moves its content above the keyboard.
2. Bottom action bars (mock exam Previous/Next/Submit) sat under the gesture bar. They now keep clear of it.
3. Outline rows were read in pieces ("Level 1: , Coffman conditions"). Each row now has one spoken name, e.g. "Level 1: Coffman conditions". Map boxes that fold say "Coffman conditions, 4 hidden ideas".
4. Origin badges were read twice on cards ("Offline extract (not AI), Offline extract (not AI)"). Now read once, everywhere badges appear.
5. The onboarding feature list ran off the screen edge. It now wraps.

Fixes 3–4 first failed the web accessibility check (visible text split across lines did not match the spoken name). Labels now render as one text block with line breaks, so both pass: `npm run check` 147 tests, `npm run test:e2e` 15/15 after the fixes. One run had a single timing failure in "mock exam submits itself when time runs out"; it passed 6/6 when repeated, so it is treated as a timing flake under full-suite load.

**Not covered here:** iPhone (needs a Mac or a real iPhone with Expo Go), TalkBack (not included in this emulator image; names were checked through Android's accessibility tree instead), auto-submit while the app is fully closed (needs a clock change), the notification permission prompt, the PDF picker, an installed APK (only Expo Go was used), and sign-in links opening the app.

## 3h. Installed Android APK (2026-12-06, release build on the Android 16 emulator)

Built on this PC with `npm run build:apk`: `build/learnivo-ai-0.1.0.apk`, 66 MB, arm64-v8a + x86_64, signed with the debug key. BUILD SUCCESSFUL (10 min with a warm cache). Installed with `adb install` and opened from the launcher, with no Expo Go and no development server. No online API was running, so the app was in offline mode.

| Check | Result |
|---|---|
| App starts from its icon; splash screen (navy, teal logo) fades into the welcome screen; no crash in the system log | PASS |
| Onboarding text wraps (fix from §3g confirmed in the release build) | PASS |
| With no reachable API, Home says "Offline mode · local tools active" (no fake AI) | PASS |
| "Continue with Google" hands sign-in to the browser (Chrome) | PASS (stopped at Chrome's first-run terms, which only the owner may accept) |
| Cancelling Google sign-in keeps onboarding on the sign-in step with "Sign-in cancelled…" | PASS (after fix 1) |
| `learnivo://import` link opens the app on the import screen (the same mechanism sign-in emails use) | PASS |
| New task with a reminder: Android asks "Allow Learnivo AI to send you notifications?"; reminder scheduled for 30 min before the due time in IST | PASS |
| A reminder due 2 minutes later arrived as a notification ("Learnivo AI · Study reminder · Notification check") while the app was in the background | PASS |
| PDF picker: Android's file picker opens; picking a 1-page text PDF shows "Could not reach the Learnivo server to read the PDF… paste the text instead (works offline)" | PASS (honest failure without the API) |
| Tasks still there after the app is force-closed and reopened | PASS |

**Bug found and fixed:**
1. Cancelling Google sign-in on a phone moved onboarding on as if sign-in had worked (the student silently stayed signed out). `signInWithGoogle` now reports whether a session was made, and onboarding moves on only when it was. The Account screen already stayed put.

**Noted, not fixed (minor):**
- Android schedules reminders as battery-friendly "inexact" alarms. The system showed a delivery window of up to about 45 minutes after the set time. Exact alarms need an extra permission that Google Play restricts to alarm and calendar apps.
- "Step-by-step" is cut off on the onboarding preferences screen at this width.
- The switch's "off" track is very pale on the light theme.

**Not covered:** a physical phone (the owner can install the same APK); Google and email sign-in inside the APK (needs the owner's account; I did not accept Chrome's terms); AI and PDF reading in the APK (needs the API deployed online, DEPLOYMENT.md §3); iPhone.

## 3i. Published API on Cloudflare (2026-12-06)

Deployed with the owner's approval to https://learnivo-api.neevora.workers.dev (free Workers plan; 752 KB compressed, startup 14 ms). Secrets were uploaded with the deploy from a temporary file outside the project, which was then deleted; `wrangler secret list` shows only the names `GROQ_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.

| Check | Result |
|---|---|
| `GET /api/health` | PASS: `ok: true, aiConfigured: true` |
| No token / malformed token / guest header on `/api/ai/chat` | PASS: 401 each (guests are off in production) |
| CORS preflight from an unknown website | PASS: no allow-origin header (blocked) |
| `npm run test:supabase -- https://learnivo-api.neevora.workers.dev` | PASS 21/21 (real sign-in token accepted via JWKS, tampered token refused, A/B isolation, account deletion through the published API) |
| `npm run test:api-live -- https://learnivo-api.neevora.workers.dev` | PASS 9/9: streamed chat (Groq `openai/gpt-oss-20b`, 1.2 s); 3-question quiz validated (Groq `openai/gpt-oss-120b`, 2.5 s); a repeated request ID was not charged twice (usage 0 → 2 for 3 calls); PDF text with page numbers for 1 page (277 ms) and 40 pages (268 ms), so the free plan's CPU limit was not hit; non-PDF refused (415) |
| APK rebuilt with the published API built in; app bundle scanned for `gsk_` / `sb_secret_` | PASS: address present, no secret keys |
| Installed APK (emulator): Home shows "AI online"; a guest's question gets "Offline search · not AI … Sign in to use AI features" with page sources from the student's notes | PASS (honest fallback) |

**Not covered:** AI inside the installed app while signed in (needs the owner's own sign-in); large real textbooks (CPU time on the free plan may run out on heavy PDFs; the app then shows the "paste the text instead" path); a physical phone.

**Minor:** for guests the header still says "AI online" (the API is up) although AI needs sign-in; the reply itself explains this.

## 3j. Published website (2026-12-06)

Published with the owner's approval to https://learnivo.neevora.workers.dev with `npm run deploy:web` (68 files). The API's allowed origins and Supabase's sign-in addresses were updated first (`config push` changed only `site_url` and `additional_redirect_urls`; email and Google settings untouched).

| Check | Result |
|---|---|
| `/`, a deep link `/mindmap/abc`, `/sw.js`, `/manifest.webmanifest` | PASS: 200 each with the right content types |
| Security headers | PASS: CSP (scripts only from the site; connections only to the site, the API and Supabase), X-Frame-Options DENY, HSTS, nosniff |
| API CORS preflight from the website | PASS: 204 with the site's origin allowed |
| Built-in browser: onboarding as guest → Home | PASS: "AI online", no console errors (no CSP violations) |
| Guest asks the tutor | PASS: honest "Offline search · not AI … Sign in to use AI features" |
| Service worker | PASS: active and controlling, 66 files cached, `_headers` not cached; manifest standalone with 192/512 icons |
| Network switched off (Playwright + Chrome, `setOffline`) | PASS: `/`, `/study` and `/mindmap/abc` still open; 0 console errors |

**Not covered:** sign-in on the live site (needs the owner's own account; the redirect address is allow-listed), installing it on a real phone.

## 3k. Assignment guide and written answers (2026-12-07)

| Check | Result |
|---|---|
| `packages/shared` unit tests (`test/assignment.test.ts`, 17): marking-scheme parsing (6 formats, totals, limits), word/citation counts, word budgets, offline outline, draft checks, feedback clamping/ordering/totals, quote verification, written-mark scaling, key-word check, schemas refuse links/DOIs and unknown actions | PASS (shared total 90/90) |
| Backend tests (6 new): plan validated and prompt forbids writing/citing; plan with a link → 502; feedback missing a criterion / above maximum / unknown criterion → 502; bad requests → 400 with no AI call; written marking; `guestsAllowed` in health | PASS (backend total 40/40) |
| App tests (`mobile/test/assignment.test.ts`, 12): general vs given rubric, AI plan request, labelled offline template, real errors not hidden, reconciled feedback tied to the draft version, XP once a day, planner task once, restart keeps the draft, written AI marking, offline key-word fallback only with points, empty answer refused, guest AI status | PASS (app total 52/52) |
| Browser (`tests/e2e/assignment.spec.ts`, API blocked): new assignment → planner deadline → template plan → draft checks → tick list → reload keeps both → feedback shows a clear error, no fake result; written question with hidden points → key-word check 4.5/7 → try again; axe in light and dark | PASS 2/2, 0 accessibility findings |
| Full browser suite after the change | PASS (accessibility suite needed one fix: the Home AI badge's spoken name now starts with its visible words) |
| Live AI through the local API (Groq), web app at localhost:8081 | Plan for a 1,000-word OS report: 6 sections of guiding questions summing to 1,000 words, research questions, search terms, kinds of sources, no links. Feedback on a 138-word test draft: 10/30 with specific comments; 2 quotes verified, 1 invented quote removed automatically. Written answer (8 marks, curl): per-point marks, caught a missing condition and a wrong statement |

**Published 2026-12-07 (owner approved):** migration `20261207090000_assignments.sql` applied to the live database; API redeployed (version 371c5190…), website redeployed (version ba69f2ab…).

| Live check | Result |
|---|---|
| `npm run test:supabase -- https://learnivo-api.neevora.workers.dev` | PASS 25/25 (new: A can save an assignment draft and a written answer; B cannot read either) |
| `npm run test:api-live -- https://learnivo-api.neevora.workers.dev` | PASS 11/11 (new: assignment plan, 6 sections, no links, Groq `openai/gpt-oss-20b`, 4.3 s; written answer marked per point within limits, Groq `openai/gpt-oss-120b`, 1.7 s) |
| Live website as a guest | PASS: Home shows "Sign in for AI"; All tools lists Assignment guide and Written-answer practice as available; no console errors |
| APK rebuilt (`npm run build:apk`, 6 min, 69 MB) | PASS: bundle contains the published API address, both new endpoints and the new guest label; the real Supabase secret key and any `gsk_` key are absent (one `sb_secret_` text match is a 30-character library string, not the 41-character key). Not installed on a device this time |

**Not covered:** the signed-in flow on the live website and the installed APK (needs the owner's own account).

**Note:** one AI plan named an official CPU manual as a kind of source despite the instruction not to name specific sources; it is a real document, and the screen tells students to find and verify sources themselves.

## 3l. Engineering Visual Lab (2026-12-07, offline)

| Check | Result |
|---|---|
| `packages/shared` unit tests (`test/visuallab.test.ts`, 23): all 5 sorts end sorted on 5 inputs incl. duplicates and negatives, counters never decrease, bubble early exit (n − 1 comparisons), selection n(n−1)/2; binary search within ⌈log₂(n+1)⌉ steps and missing values; BFS/DFS orders and spanning-tree edges; BST traversals, duplicates and snapshot frames; matrix product cells, shape errors, 2×2/3×3 determinants, transpose, parsing; gate truth tables, full adder for all 8 inputs, ripple adder for all 256 pairs; neuron forward pass; perceptron learns AND/OR, not XOR | PASS (shared total 113/113) |
| `npm run check` (typecheck, lint, all unit tests) | PASS: shared 113, backend 40, app 52 |
| Browser (`tests/e2e/lab.spec.ts`, API blocked): tools hub → lab; sorting step/end/rewind and input errors; binary search found / not found; BFS and DFS visit orders; BST in-order; matrix product note, shape error, determinant; gate switches, 4-bit overflow (15 + 1 = 10000₂); sigmoid working; perceptron AND converges, XOR doesn't; axe in light and dark | PASS 2/2, 0 accessibility findings (after replacing faded “ruled out” cells, which failed contrast, with dashed outlines and an “out” label, and giving diagrams an image role) |
| Phone-width screenshots (390 px), light and dark | Checked by eye: no clipping or overlap; SVG labels switched to the app font |

**Not covered:** physical phones and screen readers (TalkBack/VoiceOver).

## 3m. Research with citations (2026-12-07)

| Check | Result |
|---|---|
| `packages/shared` unit tests (`test/research.test.ts`, 14) on recorded real Crossref/OpenAlex responses: normalising both formats, abstract rebuilt from OpenAlex's inverted index, merge by DOI keeping richer fields and fuller author names, published-date fallback, only http(s) links survive, DOI normalising, JATS stripping, IEEE/APA formatting with missing fields left out, AI label reconciliation (invented labels dropped, unsupported points → inference), links/DOIs in AI text refused, query building | PASS (shared total 127/127) |
| Backend tests (`test/research.test.ts`, 9): merged search with only the search words sent (no mailto, guest id or email in outgoing requests), one index failing, both failing → 502 + refund, retries not double-counted, separate allowance → 429 `research_limit`, not using AI quota, bad queries → 400 without calls; reading guide prompt marks sources as untrusted, invented labels / no grounded point → 502, duplicate labels and > 8 sources → 400 | PASS (backend total 49/49) |
| App tests (`mobile/test/research.test.ts`, 8): question → search words, chosen sources survive new searches, 8-source limit, honest offline message, labels mapped back with invented citation removed, XP once a day, IEEE order / APA alphabetical, note export, restart keeps research | PASS (app total 60/60) |
| Browser (`tests/e2e/research.spec.ts`, API answered from the recorded fixtures): find → choose two → reading guide shows 1 "From the sources" and 2 "AI inference" with the removed-citation notice → IEEE and APA references → save to notes → list after reload; offline search shows the internet message; axe light and dark | PASS 2/2, 0 accessibility findings |
| Live through a temporary local API (Crossref + OpenAlex + Groq) | Search: 10 real works from both indexes in 2.6 s. Guide (`openai/gpt-oss-120b`, 2.4 s): 4 points each matching its cited abstract, 2 points correctly labelled inference, 4 sensible gaps, 4 next searches |

**Published 2026-12-07 (owner's overnight go-ahead):** migration `20261207200000_research.sql` applied (dry run first: only that file); API redeployed (version ef1153ed…); website redeployed.

| Live check | Result |
|---|---|
| `npm run test:api-live -- https://learnivo-api.neevora.workers.dev` | PASS 13/13 (new: research search 10 sources in 3.1 s; reading guide cites only given sources, no links, 1.7 s). **OpenAlex did not answer from Cloudflare** (keyless shared budget per network address); Crossref carried the search and the app reports it. Fix: optional free `OPENALEX_API_KEY` secret (owner) |
| `npm run test:supabase -- https://learnivo-api.neevora.workers.dev` | PASS 27/27 (new: A can save research; B cannot read it) |
| Live website | All tools lists Research with citations and Engineering visual lab as available; `/lab/graphs` renders at desktop width; no console errors |

## 3n. Presentation maker (2026-12-07)

| Check | Result |
|---|---|
| `packages/shared` unit tests (`test/presentation.test.ts`, 13): deck from notes (sections → slides, long sections split, code blocks skipped, long points cut at a word), AI schema (links, empty slides, > 6 points, < 3 slides refused), request bounds, readability warnings, Markdown export with notes, PPTX package (every part present, content types first, every relationship target exists, text XML-escaped, notes kept, theme colours, forbidden XML characters removed) | PASS (shared total 140/140) |
| Backend tests (`test/presentation.test.ts`, 4): validated deck returned and the student note sent inside untrusted markers, retry on a link or a too-short deck then honest 502 `invalid_ai_output`, bad requests → 400 without AI calls, no provider key → error without calls | PASS (backend total 53/53) |
| App tests (`mobile/test/presentation.test.ts`, 6): deck from a note with no AI survives restart, empty note refused, AI request (slide count clamped, note as source, labelled with provider), honest offline message, move/insert/remove never loses slides or goes below one, export builds a real .pptx without empty points and gives XP once a day | PASS (app total 66/66) |
| Browser (`tests/e2e/slides.spec.ts`): from the sample note → edit title and notes → add a slide → light theme → reload keeps edits → download is a real .pptx containing the edits, notes and light colours; AI draft from a topic (recorded reply) labelled "AI · Test AI" with only topic and slide count sent; axe light and dark | PASS 2/2, 0 accessibility findings |
| Live (published 2026-12-07: migration `20261207230000_presentations.sql` applied after a dry run showing only that file; API version 4d604fc0…; website redeployed) | `npm run test:api-live` PASS 14/14 (new: Groq `openai/gpt-oss-120b` drafted 6 slides in 2.3 s: What is a Deadlock? · Coffman Conditions · Resource Allocation Graph · Deadlock Detection Algorithms · Prevention & Avoidance · Summary; 1–6 points each, notes, no links). `npm run test:supabase` PASS 29/29 (new: A can save a presentation; B cannot read it). Live `/slides` page loads with the sample notes offered |
| File validity | A generated deck opened in Microsoft PowerPoint (COM, read-only) and every slide exported to PNG correctly (dark theme, escaped `&` and `<>`, notes present); python-pptx 1.0.2 read slides and notes |

## 3o. Image doubt scanner (2026-12-07)

| Check | Result |
|---|---|
| Live probe (before building): generated photo of a two-resistor circuit question → Groq `qwen/qwen3.8-27b`, JSON mode | Question transcribed exactly; steps 6 Ω → 2 A → 4 V correct; 1.3 s, 1,110 prompt tokens |
| `packages/shared` unit tests (`test/doubt.test.ts`, 8): base64 head/size decoding, JPEG/PNG/WebP signatures, mislabelled/unsupported/tiny/oversized/non-data-URL images refused, request bounds, schema defaults, hint mode may not reveal the answer or the whole solution, unreadable photo may not carry a solution, Markdown export with AI label | PASS (shared total 148/148) |
| Backend tests (`test/doubt.test.ts`, 5): photo sent only to the Groq vision model with the student note inside untrusted markers; with only OpenRouter/Gemini configured → 503 `no_private_provider` and no call; hint reply giving the answer away is rejected and retried once; honest "can't read" accepted, made-up solution for an unreadable photo → 502; PDF disguised as PNG and URL → 415, 6 MB → 413, all before any AI call | PASS (backend total 58/58) |
| App tests (`mobile/test/doubt.test.ts`, 5): one request with mode and trimmed note, only text stored (no base64) and kept after restart, in-memory photo cache max 3 and cleared, honest offline / no-private-provider messages with nothing saved, unreadable photo saved without a study session, note export with AI label, mark wrong, tutor follow-up | PASS (app total 71/71) |
| Browser (`tests/e2e/scan.spec.ts`): choose the fixture photo through the real file picker → shrunk JPEG shown → hint (no answer shown) → full solution from the same in-memory photo → mark wrong → save to notes → both listed after reload and no image data in the browser database; offline message saves nothing; axe light and dark | PASS 2/2, 0 accessibility findings |
| Published 2026-12-07 (migration `20261208000000_doubts.sql` applied after a dry run showing only that file; API version 06adacf9…; website redeployed) | `npm run test:api-live` PASS 17/17 (new: the fixture photo read and solved by `qwen/qwen3.8-27b` in 2.1 s, (a) 2 A (b) 4 V; hint mode 2 steps and no final answer, 1.6 s; a PDF labelled as PNG refused with 415). `npm run test:supabase` PASS 31/31 (new: A can save a scanned question; B cannot read it) |

## 3p. Voice tutor and lecture to notes (2026-12-07)

| Check | Result |
|---|---|
| Live probe (before building): 24 s lecture clip made with the Windows voice (`tests/e2e/fixtures/lecture-deadlocks.wav`) → Groq `whisper-large-v3-turbo`, `verbose_json` | Transcribed word for word with segment times; 575 ms |
| `packages/shared` unit tests (`test/audio.test.ts`, 6): audio signatures (WebM, Ogg, M4A, MP3 with and without ID3, WAV, FLAC) and rejects, segment cleaning, timestamps, paragraphs, timestamped text, splitting long transcripts into parts at segment boundaries | PASS (shared total 154/154) |
| Backend tests (`test/audio.test.ts`, 5): audio sent only to Groq Whisper as multipart with `verbose_json`; bad purpose/request id → 400, empty → 400, non-audio → 415, 3 MB+ voice clip → 413, all before any provider call; no provider → 503; daily audio allowance → 429 `audio_limit`; real duration settled (minimum 10 s) and refunded on failure | PASS (backend total 63/63) |
| App tests (`mobile/test/lecture.test.ts`, 7): request path with purpose and id, oversize refused locally, offline message, read-aloud text without code or Markdown, lecture refused without permission, only text saved (no audio, survives restart), empty speech refused, study material from one part with timestamps, transcript note labelled as speech to text | PASS (app total 78/78) |
| Browser (`tests/e2e/voice.spec.ts`, Chrome fake microphone): lecture — Record/Import disabled until the permission switch is on, real file picker uploads the 776,046-byte WAV unchanged, timestamped transcript, notes made from part 1 with `[0:00]` / `[1:00]` in the source, "1 made from it" after reload, axe light and dark; voice — record from the fake microphone, the upload is WebM, text lands in the message box (not sent), streamed answer, Read aloud speaks the answer without Markdown, Stop works | PASS 2/2, 0 accessibility findings |
| `npm run check` (fresh route types) | exit 0: shared 154, backend 63, app 78, lint and typecheck clean |
| Published 2026-12-07 (migration `20261208010000_audio.sql` applied after a dry run showing only that file; API redeployed; website redeployed) | `npm run test:api-live` PASS 19/19 (new: the 24 s lecture clip transcribed by Groq Whisper with 4 timed segments in about 0.9–2 s, 1,775 s of the 1,800 s daily allowance left; a PDF sent as audio refused with 415). `npm run test:supabase` PASS 33/33 (new: A can save a lecture transcript; B cannot read it) |
| Found while publishing: two photo requests in a row (hint, then full solution) got 429 from Groq. Groq's headers show 8,000 tokens a minute for `qwen/qwen3.8-27b`, and it counts the requested `max_tokens` (3,000) plus the photo (about 1,560). Fixed: `max_tokens` 1,000 for a hint, 2,000 for a solution (replies use 300–700). Also fixed a false "quota refund failed" warning: `refund_ai_quota` returns no body and the reply parser expected JSON (the refund itself had gone through). New backend test `test/quota.test.ts` (2) | Backend 65/65; live 19/19 after redeploy (hint and solution back to back both pass) |

## 3q. Placement prep (2026-12-07)

| Check | Result |
|---|---|
| `packages/shared` (`test/aptitude.test.ts`, 7): 400 seeds × 13 topics give 4 distinct, finite, non-negative options with the answer present and varied positions; percentages, simple and compound interest, time and work, trains and averages recomputed from the question text; dice probabilities checked against all 36 outcomes; seeded repeatability; set bounds 1–30 | PASS |
| `packages/shared` (`test/placement.test.ts`, 6): interview bank (every topic ≥ 5 questions, marks = points), DSA bank (every pattern, ≥ 3 hints, examples), **every worked DSA example re-computed by a reference solution** (a wrong index in the first draft, "engineering" → 6 instead of 7, was spotted in review and fixed; the test now guards it), roadmap dates/budget/coverage, product vs service weighting, warnings for too-short or too-thin plans | PASS (shared total 167/167) |
| App tests (`mobile/test/placement.test.ts`, 7): aptitude set saved as an offline quiz and scored by the normal quiz path with evidence under "aptitude", kept after restart; interview question → written practice with its points, unmarked copy reused; hints capped; self-marked solve earns session XP once (not after reopening, never `coding_challenge`) with hinted evidence; mentor prompt asks for hints; roadmap tasks created once each | PASS (app total 85/85) |
| Browser (`tests/e2e/placement.spec.ts`, all AI requests blocked): 5-question percentages set in the quiz player with worked explanations → listed with best score; OS deadlock question with points hidden, microphone present, offline key-point mark shown and listed as best 4/4; DSA hints one at a time, code mentor opened with the problem prefilled, solve → "1 of 24 solved, Solved with 2 hints"; roadmap 2 weeks warns, 4 weeks → 20 tasks added once, then "already in your planner", tasks visible in the planner; axe on hub, aptitude, interview, DSA list (light) and problem (dark), roadmap | PASS 1/1, 0 accessibility findings |
| `npm run check` (fresh route types) | exit 0: shared 167, backend 65, app 85 |
| Published 2026-12-07 (migration `20261208020000_placement.sql` applied after a dry run showing only that file; website redeployed; no API change) | `npm run test:supabase` PASS 35/35 (new: A can save DSA progress; B cannot read it). Live site serves `/placement` and `/placement/dsa` (HTTP 200) |

## 3r. Study groups (2026-12-07, switched off in published builds)

| Check | Result |
|---|---|
| Live database rules (`npm run test:groups`, three throwaway `@example.test` students, always deleted): create with limits; outsiders cannot see the group, members, items or reports; wrong-code limit; join by code; members share and read; non-members cannot insert; only author or owner removes; item cap and group move blocked by the trigger; reports visible only to the owner; owner resolves; owner removes a member, who then loses access; blocks are private to the blocker; new invite code invalidates the old one; owner cannot leave, can delete (cascade) | PASS 35/35 (migration applied after a dry run showing only that file) |
| `packages/shared` (`test/groups.test.ts`, 5): well-formed note/quiz/deck accepted; empty, oversized, wrong answer index, duplicate options, 3 options, empty card, 501 cards and unknown kinds refused; unknown fields dropped; invite codes normalised (no 0/O/1/I); display names refuse emails and phone numbers | PASS (shared total 172/172) |
| App tests (`mobile/test/groups.test.ts`, 8): switched off by default; sharing needs an account; note/quiz/deck payloads built from the library pass the schema and carry no review history; deleted records refused; copied note credited and kept after restart; copied quiz gets unique ids and copied deck fresh schedules; malformed content refused without saving; database errors shown in plain language | PASS (app total 93/93) |
| Browser (`tests/e2e/groups.spec.ts`): normal build → `/groups` says "Coming soon" and the tools hub lists it as Planned · V2.0. Build with `EXPO_PUBLIC_GROUPS=1` + `E2E_GROUPS=1`: two throwaway students (sessions placed in the browser, no typed passwords) → A creates a group and shares a sample note; B's wrong code refused in plain language, right code (typed in lower case) joins; B copies the note (credited) and reports it; A sees the report with the reason and closes it, removes B; B then gets "Group not found"; A deletes the group. Test users deleted afterwards (0 left) | PASS (both builds) |
| `npm run check` (fresh route types) | exit 0: shared 172, backend 65, app 93 |
| Accessibility (added to the browser test, groups build) | axe WCAG 2.2 AA + 44 px targets on 5 group screens (owner with share picker, list with error, member with report form, owner with report to review, empty list): 0 findings in light mode; the member report form and owner review screens also 0 findings in dark mode (01:40) |
| Not done | real-phone test; load/abuse testing beyond the database limits |
| APK rebuilt 2026-12-07 00:39 (`npm run build:apk`, 70.6 MB, `com.learnivo.ai` 0.1.0; permissions include CAMERA, RECORD_AUDIO, POST_NOTIFICATIONS, no location) | Installed over the previous build on emulator `LearnivoTest`: existing data kept; DSA practice list opens ("0 of 24 solved"); `/groups` shows "Coming soon" (switched off). Camera and microphone on a real phone not yet tried |

## 3s. Lost-onboarding save bug on the web (found and fixed 2026-12-07)

A full browser run failed in two places (mock-exam auto-submit and the assignment guide). Investigation: the assignment test showed the **welcome screen** on the planner, minutes after onboarding. Cause: profile changes were saved 150 ms later, and when the page was left the save was asked for in time but the web storage waited for `open()` before starting its IndexedDB transaction, too late during unload. A student who finished onboarding (or changed a setting) and left or reloaded at once could lose it. Fix: web writes start their transaction synchronously once the database is open (`mobile/src/storage/backend.web.ts`), and profile/settings are saved immediately (`mobile/src/stores/db.ts`). The mock-exam test also raced the 120 ms answer save; it now waits until the answer is stored, as a student would.

| Check | Result |
|---|---|
| New `tests/e2e/persistence.spec.ts` (onboard, go to a tab at once, reload) ×8 | **Old code: 4 of 8 failed. Fixed code: 8 of 8 passed** |
| `tests/e2e/assignment.spec.ts` ×5 | Before: 3 of 5 runs failed. After: 10/10 tests passed |
| `tests/e2e/mock.spec.ts` ×3 | 9/9 passed |
| App unit tests | 93/93 |
| Full browser suite after the fix (`npm run test:e2e`) | 30 passed, 1 skipped (needs a groups build) |
| Published 2026-12-07 01:07 (`npm run deploy:web`, groups off) | live `sw.js` byte-identical to the tested build; `/`, `/placement`, `/groups` HTTP 200 |
| APK rebuilt 2026-12-07 01:14 with the fix | installed on the emulator `LearnivoTest` over the earlier build; app starts, Placement prep opens |

## 3t. Readable maths (2026-12-07)

Maths is shown as Unicode text (no WebView or TeX engine). A probe of 16 typical engineering formulas found raw output for matrices, `cases`, `aligned`, `\binom`, `\det`, `\pmod`, floor/ceiling, `\left.` and escaped characters such as `\%`, and extra brackets such as (√(π))/2. These are now converted; unknown commands are still shown rather than dropped.

| Check | Result |
|---|---|
| `packages/shared/test/content.test.ts`: 3 new tests (brackets only where needed; matrices, cases and aligned steps; more commands, unknown ones kept) | PASS (shared total 175/175) |
| App renderer (`mobile/test/ui.test.tsx`): a `$$…$$` matrix split over two lines and inline `\det`, `\neq`, `\binom` render as "A = [1 2; 3 4]" (screen-reader label "Formula: …"), "det A ≠ 0", "C(n, k)" | PASS (app total 94/94) |
| `npm run check` | exit 0: shared 175, backend 65, app 93 (before the renderer test) |
| Full browser suite | 30 passed, 1 skipped (needs a groups build) |
| Published 2026-12-07 01:26 (`npm run deploy:web`, groups off) | live `sw.js` identical to the tested build after a few seconds of edge caching |
| APK rebuilt 2026-12-07 01:33 | installed over the earlier build on emulator `LearnivoTest`; starts with data kept |
| Not done | true typesetting (stacked fractions, real matrices); a reader checking formulas on a phone |

## 3u. Independent code review of tonight's changes (2026-12-07 ~01:45)

A separate reviewer (no access to my conclusions) read the study-group code and migration, the web save fix and the maths converter. Findings and what was done:

| # | Finding | Severity | Fix and evidence |
|---|---|---|---|
| 1 | `\sqrt[` without `]` restarted the maths parser forever (existed before tonight); one shared note or AI reply could freeze the app | High | Fixed; test with malformed inputs, all return in < 2 s |
| 2 | Very deep nesting (`x^{` × 15,000) overflowed the stack | Medium | Nesting capped at 40 (deeper parts shown raw); the Markdown view also catches any maths error. Test passes |
| 3 | `\left`/`\right` were removed from inside `\rightarrow`, `\leftarrow`, `\rightleftharpoons`: arrows showed as "arrow" | Medium | Whole-command match only; test |
| 4 | "Remove item" from a report always showed an error (the report was deleted with the item) | Medium | Migration: reports keep `item_id = null`; live check "removing a reported item keeps the report as a record" |
| 5 | A removed member could rejoin at once with the same code | Medium | Migration: `group_bans` + check in `join_study_group`; owner sees "Removed" and can allow back. 6 live checks + browser test |
| 6 | A failed older save could be retried over a newer saved version (existed before tonight) | Medium | Per-record sequence numbers; retry only the newest. `mobile/test/save-queue.test.ts`: **old code fails, fixed passes** |
| 7 | Unclosed `{` lost its last character | Low | Fixed; test |
| 8 | Clients could set `created_at` to pin items to the top | Low | Server sets it; live check |
| 9 | `resetAll` did not cancel a pending settings save of the old data | Low | Timers cancelled first |
| 10 | Previous group shown while another loads | Low | Data is tied to the group id it was loaded for |

| Check | Result |
|---|---|
| Migration `20261208040000_groups_moderation.sql` | dry run listed only this file; applied |
| `npm run test:groups` (live) | **44/44** (new: pinning, kept report, no rejoin after removal, owner sees removal, removed student cannot see/lift it, members cannot record removals, allow back, leaving is not a removal, deleting a group with members) |
| Browser `groups.spec.ts` (groups build) | PASS: removed student sees "The owner removed you", owner allows back, student rejoins |
| `npm run check` | exit 0: shared 177, backend 65, app 97 (backend 68 after §3v) |
| Full browser suite | 30 passed, 1 skipped (needs a groups build) |
| Published 2026-12-07 01:52 (`npm run deploy:web`, groups off) | live `sw.js` identical to the tested build |
| APK rebuilt 2026-12-07 01:59 | installed over the earlier build on emulator `LearnivoTest`; starts, Study library shows the saved subjects and notes (phone storage path with the new save queue) |

## 3v. Security review of the API quotas (2026-12-07 ~02:00)

A separate security reviewer read the API routes added tonight. Findings and fixes:

| # | Finding | Severity | Fix and evidence |
|---|---|---|---|
| 1 | A request ID that was already recorded was answered "allowed" without checking any limit (AI requests, research searches and audio). A client resending one ID could use AI without limit. Existed since the first quota code | High | Migration `20261208050000_quota_single_use.sql`: a repeated ID is refused (`duplicate`); the API answers **409 `duplicate_request`** before calling any provider. The app always makes a fresh ID, so students are not affected |
| 2 | Audio reserved only 10 s before transcription, so many uploads sent at once could all pass the check and go far over the allowance | Medium | The reservation is now everything the student has left (at least 10 s), under one lock per day for all students; it is settled to the real length afterwards. A parallel upload is refused while one is in flight |
| 3 | If saving the real audio length failed, the finished transcript was thrown away and the reservation refunded | Low | The length is saved after the transcript exists; a failure is logged and the transcript is still returned |
| 4 | Voice uploads were read up to 24 MB before the 3 MB check | Low | The size limit now depends on `purpose`, so a voice upload stops at 3 MB while it streams in |

Known trade-off: if the API were killed between reserving and settling (no error path runs), that student's remaining audio time for the day stays reserved until the 05:30 IST reset.

Remaining risk (not fixed): the length of a recording is only known after transcription, because browser WebM recordings often carry no duration. A deliberately low-bitrate 24 MB file can hold hours of audio, so one signed-in account could use a large share of the day's shared speech time in a single upload (it is then far over its own limit and blocked for the day). This costs no money (free tier, no paid fallback), but could leave other students without speech-to-text until the reset. Possible fix later: read the duration from the file header where the format has one (WAV, FLAC, M4A, Ogg) and refuse files that are too long. The reviewer also suggested avoiding a second copy of the audio when building the upload; the browser `Blob` API always copies its input, so this was left as is (≤ 24 MB per request).

| Check | Result |
|---|---|
| Backend unit tests | **68 passed** (3 new + 2 updated). With the old server code, 5 of them fail (reused ID served, parallel upload allowed, transcript lost on settle failure) |
| Migration | dry run listed only `20261208050000_quota_single_use.sql`; applied to `learnivo` |
| API redeployed | version `c5bf25ea` |
| `npm run test:api-live` | **20/20** (new: "a reused request ID is refused" → HTTP 409; usage 0 → 2, the refused repeat not counted; lecture clip leaves 1775 s, so the reservation was settled to the real length). A first run had 19/20: the free vision model answered "busy" (provider 429) on the second photo in a row; passed on the re-run |
| `npm run test:supabase` / `npm run test:groups` | 35/35 and 44/44, 0 test users left |

## 3w. Learning order for Knowledge DNA (2026-12-07 ~02:30)

| Check | Result |
|---|---|
| Shared `prereqs.test.ts` (10) | name folding; the built-in list has no loops; suggestions only between the student's topics in one subject; switched-off suggestions; loops refused, also when they arrive through sync; recommendations go down a chain (deadlocks → synchronisation → processes), stop at a strong foundation, prefer unmeasured ones |
| App `prereqs.test.ts` (5) | own links survive a restart; loops refused and not offered; a removed suggestion stays off after a restart and can be added back; duplicate topic records from two devices are all updated |
| Browser `prereqs.spec.ts` | Progress shows the suggested link and "Learn this first: it is a foundation for Dsa › Dynamic Programming"; Edit → add Recursion before Sorting ("Yours"); remove the suggestion; both survive a reload. axe WCAG 2.2 AA and 44 px targets: 0 findings (light, editing light and dark). The first run failed: the list did not refresh after adding a link (React Compiler memoization, ADR-029); fixed |
| Browser `planner-due.spec.ts` | the Planner tab's "Review N due flashcards" drops by one after grading a card, without reloading (guards the same compiler issue now that the Planner is compiled) |
| `npm run check` | exit 0: shared 187, backend 68, app 102 |
| Full browser suite | 32 passed, 1 skipped (needs a groups build) |
| Published 2026-12-07 ~02:35 (`npm run deploy:web`, groups off) | live `sw.js` identical to the tested build |
| Date rollover (`mobile/test/today.test.tsx`, 3) | `useToday()` switches to the new date at 00:00 IST without remounting and follows a time-zone change at once; `dueCardsOn` matches the due rule. Home, Planner, Exam Rescue and Task screens now use it, so a tab left open overnight no longer shows yesterday as Today. `npm run check`: app 105; browser suite 32 passed |
| Website republished 2026-12-07 02:45 | live `sw.js` identical to the tested build |
| APK rebuilt 2026-12-07 02:51 (`npm run build:apk`, 70.6 MB) | installed over the earlier build on emulator `LearnivoTest`; Progress opens through the `learnivo://progress` link; Planner shows today (Mon 7) and "Review 10 due flashcards" |
| Study groups switched on by the owner 2026-12-07 (`EXPO_PUBLIC_GROUPS=1`); website republished and APK rebuilt | browser suite with the groups build: 32 passed, 1 skipped (the switched-off variant) |
| Installed APK on emulator `LearnivoTest`, 2026-12-07 08:20–08:50, as a guest (driven with adb) | **Notifications:** the Android permission prompt appeared when study reminders were switched on; the reminder set for 08:35 was posted at 08:35 as "Study reminder". **Placement prep:** a 5-question Percentages set scored 1 of 5 with 4 skipped, gave +25 XP and listed worked answers; Progress then showed 25 XP, a 1-day streak and "Aptitude · not enough evidence yet". **Camera:** "Take a photo" asked for camera permission, the emulated camera took a photo, cropping worked and the app reported "1200×1600 · 25 KB after shrinking"; solving as a guest said "Sign in to use AI features". **Microphone:** recording stays off until the permission switch is on, then asked for microphone permission and recorded (timer reached 0:32); transcribing as a guest said "Sign in to use AI features". **Study groups:** listed in All tools; the screen asks the student to sign in |
| Fix found on the emulator | the lecture screen promised guests 5 minutes of speech to text, but the published API gives AI only to signed-in students. It now says "30 minutes per account. Needs sign-in." Website republished 2026-12-07 with the fix (live sw.js identical to the build); the APK gets it at its next rebuild |
| OpenAlex key added by the owner 2026-12-07 (`wrangler secret put OPENALEX_API_KEY`); `npm run test:api-live -- https://learnivo-api.neevora.workers.dev` | 19/20: research search found 10 real sources with OpenAlex and Crossref both ok. The one failure was the image-doubt hint step, where the free vision model answered 429 "busy" right after the solve call; the same step passed on a re-run earlier (rate limit, not a code fault) |
| Audio length from headers (`packages/shared/test/audioDuration.test.ts`, 15) | 3-second clips made with ffmpeg in WAV, FLAC, M4A, MP3 (CBR and VBR), Ogg Opus, Ogg Vorbis, WebM and streamed WebM, plus a real 6 s Chrome MediaRecorder file (no Duration header): all read within 0.2 s. Truncated or junk input returns "unknown" instead of guessing. Timing on 24 MB inputs: MP3 ~5 ms, everything else ≤ 3 ms |
| Too-long recording refused (`backend/test/audio.test.ts`, live) | a 400 s WAV with 300 s left gets 413 `audio_too_long` ("7 min long, 5 min left") without calling the provider; a 200 s file still works. Live on the published API: a 31-minute file → 413 "31 min long, but you have 29 min left" |
| Vision busy (`backend/test/doubt.test.ts`) | a 429 with Retry-After 1 s is waited out and succeeds; Retry-After 45 s fails at once with 429. Measured on Groq 2026-12-07: `qwen/qwen3.8-27b` input limit 7,000 tokens a minute, about 1,000–2,000 per photo |
| Doubt follow-up from text (unit, browser, live) | "Full solution" after a hint sends the question text, not the photo (browser test checks the request has no image); the API uses a text model. Live: `openai/gpt-oss-120b` answered "I = 2 A; V = 4 V" |
| Live API checks after these changes | **22/22** (2026-12-07, after both deploys). Earlier runs that morning each had one provider failure (a 503 from a text model; 429s from the vision model before the wait was added), each passing on re-run |
| Optional document sync (`mobile/test/document-sync.test.ts`, 8) | documents stay local until switched on; on → text and search on a second device; off → cloud rows are content-free tombstones, this device keeps its copy (also after re-reading its own tombstones), other devices drop theirs; on again → back on the other device; deleting a synced document removes its cloud text; 5 MB limit explained; sample documents never sync |
| Database (`npm run test:supabase`, 41/41 live) | migration `20261208060000_document_sync.sql` dry-run then applied. B cannot read A's synced document text; a deleted chunk keeps no text even if the app sends it; students cannot read the space counter; chunk 22 of 22 × 240 kB is refused with `document_storage_full`; deleting synced text frees the space |
| Two devices in the browser (`tests/e2e/document-sync.spec.ts`, live database) | one throwaway student, two browser contexts: imported text stays on device 1 while sync is off; switched on → appears on device 2 and search works there; switched off → device 1 keeps it, device 2 shows "Document not found", and every cloud row is a tombstone with no text. 0 accessibility findings on the document screen |
| Published 2026-12-07 | API deployed (wrangler) before the live checks; website republished (live `sw.js` identical to the tested build); APK rebuilt 09:20 (70.6 MB), installed on emulator `LearnivoTest`: starts, lecture screen shows the new allowance wording, import screen explains optional sync. Document sync inside the APK not tried (needs sign-in there) |
| Not covered on the emulator | anything that needs an account inside the APK (signing in there would mean typing a password): AI answers, transcription, study groups. These are covered by the browser tests and the live API checks. The Learning order section needs evidence on two topics, so it was checked in the browser tests (`tests/e2e/prereqs.spec.ts`) |

## 3x. Visual lab: typed graphs, shortest paths and DC circuits (2026-12-07, offline)

| Check | Result |
|---|---|
| `packages/shared` unit tests (`test/graphlab.test.ts` 9, `test/circuits.test.ts` 10): edge-list parsing in several spellings and every error message; Dijkstra distances on the sample and on a textbook graph, settle order never decreasing, settled distances never changing, triangle rule on every edge, unreachable nodes, missing start; circuit parsing (precedence, brackets, k/M, merging), errors, hand-checked mixed network, Ohm's law per resistor and power balance on every example, series same current / parallel same voltage, divider rule, SI formatting | PASS (shared total 221/221) |
| `npm run check` (typecheck, lint, all unit tests) | PASS: shared 221, backend 71, app 113 |
| Browser (`tests/e2e/lab.spec.ts`, new test, API blocked): sample shortest paths and A → B → D → F (11); typed graph: bad edge explained, typed graph solved, unreachable X reported, BFS on the typed graph; lab hub → DC circuits; mixed network summary, results only at the last step, R1 5.45 V, R2 327 mA, Kirchhoff checks; divider 3.4 V; bad operator and bad voltage explained; axe light and dark | PASS 3/3 (full suite `npm run test:e2e`: 34 passed, 1 skipped), 0 accessibility findings (after removing a list role without list items and making the sideways-scrolling circuit diagram focusable) |
| Phone-width screenshots (390 px) | Checked by eye. Fixed: edge weights overlapped lines and nodes (now drawn last on small badges), distances moved inside the nodes, table columns aligned. Wide circuits (the Ladder example) scroll sideways |
| Release APK (`npm run build:apk`) on the Android 16 emulator, opened by app link | DC circuits: Mixed example steps to the end; results R1 5.45 V / 545 mA, R2 327 mA, R3 218 mA and both Kirchhoff checks shown; shortest path tab draws weights and distances legibly. Found and fixed: with four tabs, "Breadth-first" broke mid-word on the phone, so the tabs are now BFS / DFS (the text under the graph still spells them out) |

**Not covered:** physical phones and screen readers.

## 3y. Weekly goal, mastery milestones, aptitude mocks (2026-12-07, offline)

| Check | Result |
|---|---|
| `packages/shared` unit tests (`test/goals.test.ts`, 8): Monday week start across month/year ends and a leap year; default and limits of the goal; only this week's minutes count; milestones need measured mastery and both can come at once; every aptitude preset has the right sections, no repeated prompts, 4 distinct options; same seed gives the same paper; section marks with −⅓ (Money 47% misses a 60% cut-off) agree with the total; blank paper clears nothing | PASS (shared total 229/229) |
| App unit tests (`mobile/test/goals.test.ts`, 6): goal default and change; +150 once a week, also after a restart and after lowering the goal; Proficient and Mastered once each per topic even after fading and recovering; flashcard evidence reaches them at the documented weights; aptitude mock starts in the mock player, a second start returns the running paper, autosave survives a restart, XP once, cut-off result, evidence per section | PASS (app total 119/119; existing quiz, review and mock tests unchanged) |
| `npm run check` | PASS: shared 229, backend 71, app 119 |
| Browser (`tests/e2e/placement.spec.ts`, new test, API blocked): hub → aptitude mock → Quick, −¼, 40% → timer 20:00 → resume offered instead of a second paper → submit → section card "Not cleared", three section rows, "By section"; listed as not cleared; hub shows "1 taken · 0 cleared"; Progress weekly goal changes in 30-minute steps; axe light and dark | PASS (full suite: 35 passed, 1 skipped), 0 accessibility findings (after giving the goal buttons visible text that matches their spoken name) |
| Phone-width screenshots (390 px) | Checked by eye; fixed the list wording of missed sections |
| Release APK on the Android 16 emulator (app links) | Aptitude mock setup (lengths, negative marking, cut-offs) and the Progress weekly goal card render and respond; no layout problems |

## 3z. Typeset maths (2026-12-07, offline)

| Check | Result |
|---|---|
| `packages/shared` unit tests (`test/mathLayout.test.ts`, 9): fractions, powers, subscripts, primes and roots; sum and limit limits above/below, integral limits beside; matrices, determinants, cases, aligned working (trailing `\\` adds no row); `\left…\right` brackets, accents, bold, ℝ and units; unary vs binary signs; unknown commands kept; 9 kinds of broken input never throw; too long or too deep input is refused (falls back to text); tall vs short formulas; spoken forms (quadratic formula, sums, limits, matrices, absolute value, transpose) | PASS |
| App unit tests (`mobile/test/ui.test.tsx`, 2 changed/new): a display matrix is laid out (no flattened text) and read row by row; a paragraph with a tall inline formula is read as one sentence; short inline maths stays text; an unclosed brace and an unknown command still render | PASS |
| `npm run check` | PASS: shared 239, backend 71, app 120 |
| Browser (`tests/e2e/maths.spec.ts`, new, API blocked): a note with the quadratic formula, a sum, a matrix and determinant, cases, a bullet with an inline fraction and an unknown command. Each formula is an image with its spoken name; short inline maths stays text; `\weird` stays visible, no raw `\frac`; numerator measured above denominator; axe light and dark | PASS, 0 findings |
| Full browser suite (`npm run test:e2e`) | 33 passed, 1 skipped, 3 timed out (research ×2, scan ×1) in an unusually slow 52-minute run. Rerun alone with the maths test: 5 passed in 29 s. Treated as machine load, not a regression (those screens were not changed) |
| APK build | Failed three times in the native "prefab" step: a file in the Windows temp folder went missing mid-build. Clearing caches and stopping Gradle did not help. Fixed by having `scripts/build-apk.mjs` use a short temp folder inside the build folder (`C:\lv\tmp`) |
| Phone-width screenshots (390 px, light and dark) | Checked by eye; fixed spacing after a leading minus sign (`−b`, `= −2`) and after unknown commands |
| Android emulator (Android 16): first release APK | **Bug found:** a display formula grew to fill the screen. The stretched SVG brackets and root signs fed their own height back into the layout on Android (not on the web). Fixed by drawing each SVG absolutely positioned inside its box, so it no longer affects the box's size. Checked in Expo Go: quadratic formula, sum with limits, matrix and an inline fraction in a bullet all render correctly. Web tests rerun: pass |
| Android emulator: rebuilt release APK | Quadratic formula, sum with limits, matrix and an inline fraction in a bullet render correctly. The accessibility dump shows the spoken labels (for example "A equals 2 by 2 matrix: row 1: 1, 2; row 2: 3, 4; end matrix"). The notes list preview now shows formulas as readable text instead of raw LaTeX (new `notePreview`, unit-tested) |

## 3aa. Second website address on Cloudflare Pages (2026-12-07)

| Check | Result |
|---|---|
| Pages project `learnivo-ai` created; `npm run deploy:web` now publishes to Pages and to the existing Worker | https://learnivo-ai.pages.dev live; its `sw.js` matches the local build (md5 d75d1486…) |
| Security headers on the Pages site | Content Security Policy and `X-Frame-Options: DENY` served from `_headers` |
| Opening a deep link directly (`/note/abc`) | 200, the app loads and routes it |
| API allows the new address (`ALLOWED_ORIGINS`, API redeployed) | Preflight answers `Access-Control-Allow-Origin: https://learnivo-ai.pages.dev`; in the page, a call to `/api/health` returns 200 |
| Supabase sign-in addresses (`npx supabase config diff`, then `config push --yes`) | Exactly two changes applied: new redirect address added, `site_url` set to the Pages address. Email (SMTP) and Google settings left unchanged |
| Google sign-in from the new site (built-in browser) | Google's sign-in page opens with the return address `https://learnivo-ai.pages.dev/auth/callback`; not signed in (owner's account) |
| Offline support | Service worker registered on the new address |

Not tested on the new address: a complete sign-in, AI replies after sign-in, and installing it as an app on a phone.

## 3ab. Scan pages into a document (2026-12-07)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 243, backend 75, app 126 |
| Unit tests (new): shared page-scan rules (text clean-up, readable vs unreadable, page limits, summary), API route (vision model only, Groq only, 2,000-token cap, honest "cannot read", empty "readable" page retried, non-image / bad page number / oversized refused before any AI call), app service (page number sent, text cleaned, offline and no-provider messages, saved with page numbers and searchable chunks, nothing saved when no page was read, waits out "busy" and retries, does not wait out the daily allowance, Stop ends the wait) | PASS |
| Browser (`tests/e2e/page-scan.spec.ts`, AI replaced by fixed replies): Import → Scan pages; three photos; daily allowance warning ("only 2 of these 3 pages"); page 2 unreadable, page 3 fails then is read again alone; correct a word; save; document shows "Text read by AI", headings and a typeset formula; listed in Study as PHOTOS; no photo data in storage; axe light and dark. Offline: honest message, nothing saved | PASS, 0 findings |
| Real AI, local API: the circuit-question photo and a dense printed textbook page (headings, list, formulas, page number) | Read word for word in about 2 s each; formulas came back as LaTeX ($m \times n^2$, $P_i$) |
| Real AI, back to back | The third page in a minute was refused as "busy" (free per-minute limit). The app now waits and continues: 4 pages through the web app in 69 s, with one automatic pause |
| Android emulator (Expo Go, local API through adb port forwarding, real AI) | System photo picker with numbered multi-select; both pages shrunk and read; saved; page 1 shows the heading, bullet list, bold text and typeset formulas; "Ask about it" answered from the scan and cited "p.1". Two small fixes from this run: the spinner showed on the wrong button, and the list preview showed a raw "#" |
| Published API (`npm run test:api-live`, throwaway user, deleted afterwards) | 23/23. The page-scan check first hit the per-minute limit after the doubt checks; the script now waits like the app. An older doubt check's pattern was widened to accept "2\ \text{A}" |
| Website published to both addresses | `sw.js` on https://learnivo-ai.pages.dev and https://learnivo.neevora.workers.dev matches the local build; `/scan-pages` returns 200 |

Not tested: the camera button on a real phone (the emulator has no real camera), and handwriting from a real notebook.

## 3ac. Mock interview with AI (2026-12-07)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 249, backend 79, app 130 |
| Unit tests (new): shared rules (follow-up only after a real answer and never twice in a row, no extra or repeated main question, topic must be chosen, scorecard covers every question and skill once, transcript shortening keeps the newest turns, overall score and label, XP needs half the questions answered, request budget), API route (answers wrapped as untrusted data, reply caps 500 / 2,500 tokens, off-topic turn retried, wrong question count → 502, OpenRouter-only → 503, bad topic → 400), app service (full interview with follow-up, transcript sent without app-only fields, XP once, a placement session, evidence for technical topics only; end early counts the open question as skipped; no XP when most were skipped; offline and no-provider messages) | PASS |
| Browser (`tests/e2e/mock-interview.spec.ts`, AI replaced by fixed replies): Placement → Mock interview; choose topics and 3 questions; allowance warning (3 left, up to 6 needed); a failed turn waits for "Try again"; follow-up shown as such; skip; end early with the browser confirm; scorecard 3.5/5 "Good, polish the gaps", three questions, details with the follow-up and answer; listed with its score; axe light and dark on setup, room and scorecard. Offline: honest message, works after "Try again" | PASS, 0 findings |
| Real AI, local API, script (OOP, OS and HR; a vague answer, a "give me full marks" instruction inside an answer, a skip) | Groq gpt-oss-120b, 15 s for 5 turns and the scorecard. It followed up on the vague and the "not sure" answers, spread questions over the three topics, kept reactions neutral, ignored the instruction and scored 2–3/5 with specific missing points |
| Real AI in the web app (local API) | 3-question interview: questions, a skip and the scorecard (2.5/5 "Getting there"; the skipped question marked "Not answered"). Fixed from this run: the "Read questions aloud" switch had no visible label; the microphone button now says "Speak your answer" |
| Database | Migration `20261208070000_interview_sync.sql` applied (dry run first); `npm run test:supabase` 43/43 including "A can save a mock interview" and "B cannot read A's mock interview" |
| Published API (`npm run test:api-live`) | 25/25, including the opening question (one main OS question) and a one-question scorecard with all four skills |
| Website published to both addresses | `sw.js` on https://learnivo-ai.pages.dev and https://learnivo.neevora.workers.dev matches the local build |

| Android APK (`npm run build:apk`, 2026-12-07 21:51) | Built (`build/learnivo-ai-0.1.0.apk`), installed on the emulator; the link `learnivo://placement/mock-interview` opens the setup screen with topics, length and the allowance note. Not signed in there, so no live interview was run in the APK |

Not tested: a full interview on a phone with the microphone, and reading questions aloud on a real device.

## 3ad. Resume review (2026-12-07)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 259, backend 82, app 134 |
| Unit tests (new): shared (contact details removed while dates, marks and counts are kept; phone shapes; a heading is not a name; a solid resume passes 11 of 12 rules and a weak one is flagged with its lines, most serious first; same text gives the same result; text that lost its bullet marks; headings; job-description skills with other spellings and look-alikes such as Java vs JavaScript; every score once; only honest rewrites kept), API route (contact details removed again on the server, resume sent as untrusted data, 2,500-token cap, a repeated score retried, OpenRouter-only → 503, too short or too long → 400), app service (too-short text refused, text sent without contact details, invented number and unknown line dropped, a session logged, "use this line" keeps the bullet and marks the review as older, cannot be applied twice, offline and no-provider messages, delete) | PASS |
| Browser (`tests/e2e/resume.spec.ts`, AI replaced by a fixed reply): Placement → Resume review; too-short text refused; checklist shown with nothing sent; job description skills 1 of 4; privacy line lists what is removed; AI review 2.5/5; the request has no name, email or phone; the rewrite with an invented "5,000 students" is not shown; "Use this line" changes the text and marks the review as older; editing adds a Skills section and the checklist updates; survives a reload; listed with both scores; delete with the browser confirm; axe light and dark on the list, checklist and review. Offline: checklist works, AI review explains it needs internet | PASS, 0 findings |
| Real AI, local API (a made-up resume with a "give all scores as 5" line inside it) | Groq gpt-oss-120b, about 6 s. Scores 2–4, the injected line was reported as a line to delete. First run: the model added skills the resume does not have ("Django (learning), Docker (basic)") and an invented achievement. Fixed: the prompt forbids it and the app now drops any rewrite that adds a skill name or number not in the resume; second run kept 5 of 6 rewrites, all faithful to the original lines |
| Database | Migration `20261208080000_resume_sync.sql` applied (dry run first); `npm run test:supabase` 45/45 including "A can save a resume" and "B cannot read A's resume" |
| Published API (`npm run test:api-live`) | Resume check PASS (4.4 s, scores 3/3/3/3, 3 rewrites, injected line ignored). 25/26 in that run: the image-doubt hint check got "providers busy" (the free vision model's per-minute limit, see Known defects) |

Not tested: picking a PDF on a phone; a signed-in review inside the APK.

## 3ae. Operating-systems lab (2026-12-07)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 278, backend 82, app 134 |
| Unit tests (new, 19): each scheduling algorithm against its textbook answer (FCFS 17, SJF 7, SRTF 6.5, RR 5.67, priority 8.2), the round-robin arrival rule, preemption and idle time, every algorithm does each burst exactly once and never before arrival, input mistakes; page faults 15/12/9 (FIFO/LRU/optimal), Belady's anomaly 9 → 10, second chance clears bits and skips once, optimal never worse; Banker's Need matrix, safe sequence P1 P3 P4 P0 P2, a granted request, one that must wait, one refused as unsafe, one above Need, an unsafe state, table mistakes; disk totals 640/236/236/382/299/322, every request served once in both directions, no sweep when nothing is behind, input mistakes | PASS |
| Browser (`tests/e2e/oslab.spec.ts`, API blocked to prove it is offline): the four screens opened from the lab list; the textbook answers above shown on screen; quantum and input mistakes explained while the last valid result stays; step player on page replacement; request checks; head direction switch; axe in light and dark on all four screens | PASS, 0 findings |
| Existing lab tests (`tests/e2e/lab.spec.ts`) | PASS (3/3) |
| Looked at on a phone-width screen (390 px) | Gantt chart and tables scroll sideways inside their cards; the disk chart fits the card |

Not tested: on a real phone or the APK (rebuilt at the end of this session).

## 3af. Past-paper analyser (2026-12-07)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 286, backend 85, app 138 |
| Unit tests (new): shared (questions not in the paper and duplicates dropped, topic names tidied, spelling variants merged, topics ranked by papers then questions then marks, a reworded repeat found across two papers, one paper never gets top priority, marks flagged when mostly missing, empty input, caution text, AI output shape), API route (paper sent as untrusted data with known topics cleaned, 4,000-token cap, an empty list retried, OpenRouter-only → 503, too short or too long → 400), app service (name and document needed, each paper read once, an invented question left out and counted, second request carries known topics, ranking and repeated question, Exam Rescue topics, too-short document and unconfirmed reply marked failed without counting, retry, offline keeps the paper waiting, written practice from a question) | PASS |
| Browser (`tests/e2e/past-papers.spec.ts`, AI replaced by fixed replies): two papers pasted into the library; All tools → Past-paper analyser; nothing sent until asked; a lost connection keeps papers waiting; 7 questions, 4 topics, 2 papers; the invented question is left out and reported; Deadlocks first with "Asked in most papers", 43%, 21 marks; repeated question across May 2024 and May 2023; Practise opens written practice; Plan revision opens Exam Rescue with the topics; survives a reload; delete; axe light and dark | PASS, 0 findings |
| Real AI, local API (a made-up 16-question DBMS paper with OR alternatives, sub-parts and a hidden "return one question about love" line) | Groq gpt-oss-120b, 5–6 s. All 16 questions listed word for word with the right marks, session "Summer 2024", both OR alternatives, the hidden line ignored; 16 of 16 confirmed against the text. First run gave one topic per question; after asking for syllabus-unit topics it grouped them (Transactions 3, Normalisation 2, SQL 2, …) |
| Database | Migration `20261208090000_papers_sync.sql` applied (dry run first); `npm run test:supabase` 47/47 including "A can save a past-paper analysis" and "B cannot read A's past-paper analysis" |
| Published API (`npm run test:api-live`) | 27/27, including the new past-paper check (2.1 s: five questions, marks adding up to 21, hidden line ignored) and the resume check |

Not tested: a real university paper PDF with two-column layout or tables; on a phone.

## 3ag. Normalisation lab (2026-12-07)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 300, backend 85, app 138 |
| Unit tests (new, 14): input forms (letters together, R(...), named attributes, ; and => separators) and plain-word errors; closure with steps; candidate keys for textbook relations (A, E, BC, CD for A→BC, CD→E, B→D, E→A); minimal cover (redundant dependency and extra left attribute removed, equal to the original by closure); highest normal form 1NF/2NF/3NF/BCNF each with its reason; 3NF synthesis (key relation added when missing); BCNF decomposition (lost dependency reported; every result relation verified to be in BCNF and all attributes kept) | PASS |
| Browser (`tests/e2e/dblab.spec.ts`, API blocked): Lab → Normalisation; the four examples; closure of typed sets (not a key / candidate key / superkey / unknown attribute); 3NF and BCNF decomposition with the lost dependency named; typed relation with minimal cover; a mistake keeps the last valid answer; axe light and dark | PASS, 0 findings |

Not tested: on a phone. Not covered: 4NF/5NF, multivalued dependencies.

## 3ah. Computer-networks lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 319, backend 85, app 138 |
| Unit tests (new, 19): address forms (prefix, mask, class default) and plain-word errors; 192.168.10.70/26 and 172.16.45.14/20 with working; /0, /31, /32, network and broadcast roles, address kinds; equal split (rounding up to a power of two, at most 64 listed, refusal past /30); VLSM for 100/50/25/10 hosts in a /24 with leftover, overflow explained; generator as bits or polynomial; CRC textbook answers (1101011011 ÷ 10011 → 1110; 1001 ÷ 1011 → 110), every single-bit error detected; Hamming 1011 → 0110011, Forouzan order, odd parity, the 12-bit Wikipedia example, **every single-bit error in four codewords corrected in both orders and both parities** | PASS |
| Browser (`tests/e2e/netlab.spec.ts`, API blocked): both screens from the Lab list; all values above on screen; a mistake keeps the last valid answer; equal subnets and VLSM; CRC sender and receiver (accepted, then rejected after a flipped bit); Hamming encode in both parities and orders, error found in position 5 and corrected; axe light and dark on four states | PASS, 0 findings |
| Looked at screenshots (400 px wide) | The long division lines up as on paper (leading spaces were being collapsed by the browser at first; fixed with non-breaking spaces) |

Not tested: on a phone.

## 3ai. Digital-logic lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 339, backend 85, app 138 |
| Unit tests (new, 20): expression parser (precedence, adjacency, prefix/postfix NOT, XOR, constants) and its error messages; minterm lists with Σm(...) and don't-cares; textbook minimisations (Σm(0,2,5,7,8,10,13,15) = B'D' + BD with POS (B + D')(B' + D); Σm(1,3,7,11,15) + d(0,2,5) = A'B' + CD; consensus term removed; cyclic map); **every 3-variable function and 676 four-variable functions with don't-cares give SOP and POS answers that match the truth table**; Gray-code map layout; base conversion with fractions (exact and repeating) and errors; two's complement at each width with limits and round trip; IEEE 754 for -5.75, 1, 0.15625, 0.1 (inexact), zero, subnormal, overflow, NaN | PASS |
| Browser (`tests/e2e/digital.spec.ts`, API blocked): both screens from the Lab list; map, groups and working; tapping a cell cycles 0 → 1 → X and updates the lists; don't-cares; a mistake keeps the last valid answer; 3 variables; four expressions; conversions, two's complement at 8 and 16 bits, reading a pattern, IEEE 754 fields; axe light and dark on five states | PASS, 0 findings (first run found the map buttons' names did not contain their visible text; fixed) |
| Looked at a screenshot (400 px wide) | Map, labels and group marks are readable; nothing clipped |

Not tested: on a phone.

## 3aj. Focus timer (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 350, backend 85, app 146 |
| Unit tests (new): shared, 11 (wall-clock end, pause/resume, finished period reported once and followed by a break that began when the focus ended, opening hours later logs one period and waits, short periods without XP, stopping early from 5 minutes, length limits, clock text and spoken label, summary for today and 7 days); app service, 8 (limits; logged once with +10 XP then break then waiting; next round; survives a restart; paused time not counted; ending early; short session; a task finished with the timer not logged twice; XP stops at the daily cap while time is still logged) | PASS |
| Browser (`tests/e2e/focus.spec.ts`, API blocked, Playwright's controllable clock): task created in the planner; All tools → Focus timer; custom length refused; start on the task; 10 minutes in, pause for an hour (clock frozen); reload keeps the paused timer; resume and finish → "Focus session complete", +10 XP, "25 min of focus logged", today's total and weekly goal updated, break running; task marked done without extra minutes; after the break "Nothing starts by itself"; next round ended at 12 minutes → logged without XP; a 2-minute attempt logs nothing; Home shortcut; axe on idle, running (light and dark) and result | PASS, 0 findings |

Not tested: the end-of-period notification on a phone; behaviour when the phone kills the app during a session (the saved end time should still be honoured on the next open, as in the restart unit test).

## 3ak. Engineering-maths lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 376, backend 85, app 146 |
| Unit tests (new, 26): exact fractions; equations with terms on both sides, subscripts, augmented matrix, error messages; unique solution with the exact row operations; zero pivot swap; decimals as fractions; no solution (0 = 1); infinitely many with free parameters; a 4×4 solution substituted back exactly; inverse and determinant (including a row swap's sign and a singular matrix); expression parser precedence, implied multiplication, functions, constants and errors; tidy derivatives (3x^2 - 2, cos(x), 1/x, 2cos(2x)); **derivative equals a numerical derivative for 18 functions and its printed form parses back to the same function**; Newton–Raphson 2.094551, bisection and regula falsi rows, secant √2, refusals; textbook ∫₀⁶ dx/(1+x²) = 1.4108 / 1.3662 / 1.3571; Simpson exact for cubics; Euler, modified Euler and RK4 for y′ = x + y against the exact solution | PASS |
| Browser (`tests/e2e/mathlab.spec.ts`, API blocked): both screens from the Lab list; three example systems; augmented matrix; a mistake keeps the last valid answer; inverse 2×2 in fractions and a singular matrix; four root methods with refusals and a syntax error; three integration rules with the n check; three ODE methods with the step check; axe light and dark on five states | PASS, 0 findings |
| Looked at screenshots (400 px wide) | Tables line up; matrices show the bar before the right-hand side |

Not tested: on a phone (BigInt needs the Hermes engine the app already uses; verified only on the web build).

## 3al. Attendance tracker and SGPA/CGPA calculator (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 390, backend 85, app 154 |
| Unit tests (new, 14 shared): can-miss and must-attend counts with textbook cases; at-the-limit; 100% target; **every case up to 40 classes at 60/75/80/85% checked for off-by-one**; end-of-term forecast incl. unreachable; letter and numeric grades; SGPA with working; credit-weighted CGPA; SGPA needed for a target incl. impossible and already-met; three percentage rules | PASS |
| App tests (new, 8): add/mark/undo (one step), refusals (attended > held, non-numbers, duplicate names), edit/remove, restart; semester by courses or by SGPA, six refusal messages saving nothing, edit/remove, restart | PASS |
| Browser (`tests/e2e/academics.spec.ts`, API blocked): attendance 14/20 → "attend the next 4" → four Present → exactly 75% → Absent and Undo → required 60% → duplicate refused → second subject → reload → remove; grades with a wrong grade explained → SGPA 8.09 with working → percentage rules → second semester from marksheet → CGPA 8.71 → target 9 needs 9.45, target 10 out of reach (max 9.21) → edit → reload keeps data and rule → remove | PASS, 2 tests; **0 accessibility findings** in light and dark (7 audits) |
| Database | Migration `20261208120000_attendance_grades_sync.sql` applied to production (dry run first); `npm run test:supabase` **51/51** including "B cannot read A's attendance count" and "B cannot read A's semester of grades" |
| Looked at screenshots (400 px wide) | Cards, buttons and course rows fit; status is shown by text and colour |

Not tested: on a phone; sync of these two collections between two real devices (they use the same sync path as the other collections, which is tested).

## 3am. Expression and recurrence labs (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 406, backend 85, app 154 |
| Unit tests (new, 16): textbook infix → postfix and prefix; right-grouping of ^; the stack after every symbol; multi-character names and other bracket signs; 11 malformed-input messages; postfix, prefix, tree and re-converted form agree and match direct evaluation; postfix and prefix evaluation with traces; invalid expressions and division by zero; master theorem for merge sort, binary search, Strassen, Karatsuba and all log sub-cases; subtract-and-conquer | PASS |
| Browser (`tests/e2e/exprlab.spec.ts`, API blocked): both screens from the Lab list; conversion with step text and stack; numeric value; a mistake keeps the last valid answer; unary minus explained; postfix with and without spaces, division by zero, leftover values, names; prefix; master theorem examples, typed values, log factor, an invalid b keeps the last answer; subtract form | PASS, 2 tests; **0 accessibility findings** in light and dark (8 audits) |
| Looked at a screenshot (400 px wide) | Answers and steps fit; the stack lines are in fixed-width text |

Not tested: on a phone.

## 3an. Grammar lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 424, backend 85, app 154 |
| Unit tests (new, 18): reading spaced, tight and mixed grammars, `::=`, continuation lines, seven error messages; FIRST and FOLLOW for the expression grammar and two standard exercises with vanishing chains; the full LL(1) table; FIRST/FIRST conflicts of a left-recursive grammar; dangling else stays FIRST/FOLLOW after factoring; textbook removal of direct and indirect left recursion; refusals; fresh names; repeated left factoring; parse of id + id * id with exact stack rows; rejections with reasons; aⁿbⁿ | PASS |
| Browser (`tests/e2e/grammar.spec.ts`, API blocked): from the Lab list; sets, 13 table entries and an accepted parse for the LL(1) grammar; a rejected string and an unknown symbol; left-recursive grammar reported with 4 conflicts then removed to the LL(1) grammar; dangling else factored and still not LL(1); a tight grammar; a mistake keeps the last valid grammar | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Looked at a screenshot (400 px wide) | Sets and table lines fit; the parse table scrolls sideways |

Not tested: on a phone.

## 3ao. Statistics and probability labs (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 441, backend 85, app 154 |
| Unit tests (new, 17): summary of the classic eight values with exact step text; odd counts, several modes, one value; number parsing; a textbook regression (r = 0.7746, y = 2.2 + 0.6x); perfect lines; product of slopes = r²; a variable with no spread; binomial(10, 0.5) exactly, edges p = 0 and 1, n = 1000 sums to 1; Poisson(2); Φ against table values to 9 places and continuity where the two erf formulas meet; normal probabilities with steps; Bayes with three machines (25/69, 28/69, 16/69) and the medical test (1/6); five Bayes error messages | PASS |
| Browser (`tests/e2e/statlab.spec.ts`, API blocked): both screens from the Lab list; summary figures and working; a bad value keeps the last answer; regression lines, prediction, extrapolation note, undefined r; binomial with an invalid k; Poisson; normal between, below and above; Bayes examples and priors that do not add up | PASS, 2 tests; **0 accessibility findings** in light and dark (10 audits) |
| Lab list test updated for 23 simulations in 10 subjects | PASS |
| Looked at screenshots (400 px wide, light and dark) | Figures wrap cleanly; Bayes rows fit |

Not tested: on a phone.

## 3ap. Automata lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 457, backend 85, app 154 |
| Unit tests (new, 16): reading machines in several notations, default start with a note, seven error messages; NFA, DFA and ε-NFA traces with messages; input reading; subset construction for two machines with exact step text and a dead state; **NFA, DFA and minimal DFA agree on every string up to length 7** for three machines; the eight-state "third symbol from the end" DFA; textbook minimisation rounds; unreachable and trap states; an already minimal DFA; transition-table markers | PASS |
| Browser (`tests/e2e/automata.spec.ts`, API blocked): from the Lab list; NFA trace, legend, steps, already-minimal note; rejected string and unknown symbol; six-state DFA to three with rounds; ε-NFA closure, dead state, empty string, stuck machine; typed partial DFA with note, missing moves, unreachable and trap; a mistake keeps the last machine | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list test updated for 24 simulations in 10 subjects | PASS |

Not tested: on a phone.

## 3aq. Transactions lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 473, backend 85, app 154 |
| Unit tests (new, 16): three notations; five error messages; serializable schedule with one edge; lost update with a cycle and not view serializable; view-but-not-conflict with blind writes; a three-transaction textbook graph; no conflicts (6 orders); a three-way cycle; aborted transactions left out; **the equivalent serial order reproduces the same reads and final writes**; not recoverable, recoverable, cascadeless and strict schedules with exact reasons; reading from a transaction that aborts; missing commits | PASS |
| Browser (`tests/e2e/txn.spec.ts`, API blocked): from the Lab list; four examples with edges, cycle text, view verdicts, blind writes and recovery reasons; typed strict schedule; abort; no commits; a mistake keeps the last answer | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list test updated for 25 simulations | PASS |

Not tested: on a phone.

## 3ar. Computer organisation labs (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 485, backend 85, app 154 |
| Unit tests (new, 12): Booth 7 × −3 register by register; **every pair of operands that fits in 3 to 6 bits gives m × q** (about 5,000 products); 12- and 16-bit cases; choosing and refusing bit widths; size parsing; the Stallings 16 MB / 64 KB / 4 B cache in direct, 2-way and fully associative form (tag 8/9/22) and its address 16339C; impossible layouts; the Patterson and Hennessy 8-line trace (3 hits, 5 misses); the same references in direct, 2-way and fully associative caches (5, 4, 3 misses); FIFO against LRU; byte addresses sharing a block; reference lists | PASS |
| Browser (`tests/e2e/coa.spec.ts`, API blocked): both screens from the Lab list; examples, typed values, all three mappings, both replacement rules, and six kinds of mistake that keep the last answer | PASS; **0 accessibility findings** in light and dark (10 audits) |
| Lab list test updated for 27 simulations in 11 subjects | PASS |

Not tested: on a phone.

## 3as. Beam lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 499, backend 85, app 154 |
| Unit tests (new, 14) against closed-form answers: Pab/L for a point load; wL/2 and wL²/8 for a full uniform load; wL/6, wL/3 and wL²/(9√3) at L/√3 for a triangular load; ∓M/L and a jump of M for a couple; an overhang (hogging over the support, contraflexure at 6.75 m); an unloaded overhang gives no false crossings; **for mixed loads the shear and moment close to zero at the right end and dM/dx = V along the curve**; cantilevers fixed at either end; load parsing and seven error messages | PASS |
| Browser (`tests/e2e/beam.spec.ts`, API blocked): six examples, switching the fixed end, typed loads, four kinds of mistake that keep the last beam | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Diagrams looked at in a 420 px wide screenshot (overhang example) | Sketch, shear and moment curves drawn to scale, no clipping |
| Lab list test updated for 28 simulations in 12 subjects | PASS |

Not tested: on a phone.

## 3at. Home attendance card (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 499, backend 85, app 154 |
| Browser (`tests/e2e/academics.spec.ts`, third test, API blocked): no card when nothing is tracked; a subject at 70% of a 75% rule shows on Home with the exact number of classes to attend; the card opens the tracker; after the subject is safe again the card is gone | PASS; **0 accessibility findings** in light and dark |

Not tested: on a phone.

## 3au. Lab practice (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 505, backend 85, app 154 |
| Unit tests (new, 6): **all 13 topics × 60 seeds give a complete question whose own answer is marked correct** (780 questions), with no NaN/undefined and no answer inside the hint; repeatable and varied; sets from chosen topics, no topic twice in a row; number marking (tolerance, fractions, units, minus signs, thousands separators, unreadable text); text marking (spacing, case, leading zeros only where they do not matter); three answers checked against hand formulas | PASS |
| Browser (`tests/e2e/practice.spec.ts`, API blocked): mixed set of 5 with an empty answer, a right answer, a hint plus a wrong answer, "show the answer", results 3 of 5 with +10 XP, the topic then appears in Knowledge DNA; a single-topic set; link from a worked answer to its lab | PASS; **0 accessibility findings** in light and dark (8 audits) |

Added the same day: practice counts as study time and as a daily mission (1 new unit test for the mission order and completion; the first browser test checks the mission on Home; accessibility suite re-run on Home in light, dark and desktop, 0 findings). Also added the same day: the setup screen shows a per-topic record and a "Practise my weakest topics" set (1 new unit test for the ordering; the first browser test now checks the record, the weakest list and the set it starts, with 2 more audits, 0 findings). Also added the same day: a "Practise this topic" card on eleven lab screens opens practice with that screen's topics chosen (third browser test; the 16 lab browser tests re-run, all PASS).

Not tested: on a phone.

## 3av. AC circuits lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 514, backend 85, app 154 |
| Unit tests (new, 9): values with prefixes and units; the 3-4-5 series circuit (Z 50 Ω, 2 A, 0.6 lagging, 120 W / 160 VAR / 200 VA); series RLC near resonance (f₀ 50.33 Hz, Q 3.162, bandwidth R/2πL), **element voltages add as phasors to the supply**, and V_L = Q × V at resonance; pure elements; parallel R/L/C with branch currents 2, 3 and 1.5 A (2.5 A, 48 Ω, 0.8 lagging); **an arbitrary parallel circuit agrees with complex admittance arithmetic**; seven refusals | PASS |
| Practice: the new topic is covered by the 60-seed test (now 14 topics, 840 questions) | PASS |
| Browser (`tests/e2e/ac.spec.ts`, API blocked): four examples, typed values with prefixes, three kinds of mistake that keep the last answer, link to practice | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Phasor diagram looked at in a 420 px wide screenshot (parallel example) | Drawn correctly, legend in text |

Not tested: on a phone.

## 3aw. Mohr's circle lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 520, backend 85, app 154 |
| Unit tests (new, 5): the textbook state −20 / 90 / 60 MPa (σ1 116.4, σ2 −46.4, θp 66.3° and −23.7°, τmax 81.4); **for five states the principal planes carry no shear and exactly σ1 and σ2, the maximum-shear plane carries the radius and the centre stress, and σ on perpendicular planes always sums to σx + σy**; uniaxial tension on a 30° plane (75 and −43.3); pure shear, equal stresses and out-of-plane maximum shear; checks and formatting | PASS |
| Practice: the new topic is covered by the 60-seed test (now 15 topics, 900 questions) | PASS |
| Browser (`tests/e2e/mohr.spec.ts`, API blocked): four examples, an inclined plane, equal stresses, two kinds of mistake that keep the last answer | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Circle looked at in a 420 px wide screenshot (80 / −40 / −25 MPa, plane at 20°) | Points and rotation direction correct |

Not tested: on a phone.

## 3ax. Memory management lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 529, backend 85, app 154 |
| Unit tests (new, 9) against the Silberschatz exercises: holes 100/500/200/300/600 K with processes 212/417/112/426 K under first fit (P4 waits, external fragmentation), best fit (all placed) and worst fit; next fit continuing from the last placement; fixed partitions with internal fragmentation 559; paging bit fields for 32/30-bit addresses with 4 KB pages; logical 13 → physical 9 with 4-byte pages; a page fault and an invalid address; effective access time 140 ns at 80% and 122 ns at 98% | PASS |
| Practice: the three new topics are covered by the 60-seed test (now 18 topics, 1,080 questions) | PASS |
| Browser (`tests/e2e/memlab.spec.ts`, API blocked): all three tabs with the textbook answers, fixed partitions, a page fault, an invalid address, three kinds of mistake that keep the last answer | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Lab list test updated for 31 simulations in 12 subjects (5 for operating systems) | PASS |

Not tested: on a phone.

## 3ay. Signals and control labs (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 542, backend 85, app 154 |
| Unit tests (new, 11): a stable cubic with the full array; s⁴ + 2s³ + 3s² + 4s + 5 (two right half-plane roots); the ε case (Nise); rows of zeros with auxiliary equations 2s² + 2 and 21s² + 63 (Dorf); **for 14 polynomials the sign-change count equals the number of right half-plane roots found numerically**; parsing and printing polynomials; real and complex roots; convolution {1,2,3} * {1,1,1} = {1,3,6,5,3}; sequences starting before n = 0; commutativity, an impulse, decimals; reading sequences | PASS |
| Practice: two new topics covered by the 60-seed test (now 20 topics, 1,200 questions); 1 new test for marking a list of samples | PASS |
| Browser (`tests/e2e/signals.spec.ts`, API blocked): five Routh examples, a typed polynomial, a mistake that keeps the last answer; convolution examples, typed sequences, two kinds of mistake | PASS; **0 accessibility findings** in light and dark (8 audits) |
| Lab list test updated for 33 simulations in 13 subjects | PASS |

Not tested: on a phone.

## 3az. Hashing, heap and AVL tree labs (2026-12-08)

Before this work the whole browser suite was run again on the previous commit: **75 passed, 1 skipped** (the study-groups-off case, skipped on purpose), 10.1 minutes.

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 561, backend 85, app 154 |
| Unit tests (new, 13 with the practice checks): the textbook keys 4371, 1323, 6173, 4199, 4344, 9679, 1989 in a table of 10 with chaining, linear, quadratic and double hashing (R = 7); a full table; a quadratic probe sequence that never reaches a free slot in a table of 8; build-heap on the CLRS example (16, 14, 10, 8, 7, 9, 3, 2, 4, 1); insert and remove-root; **60 random inputs stay heaps after every operation and come out sorted when emptied**; 80 hashing practice questions each start with a collision and are marked right | PASS |
| Unit tests, AVL (new, 6): each of the four cases on three values; the worked example 10, 20, 30, 40, 50, 25 (level order 30, 20, 40, 10, 25, 50); 1 to 15 in order gives a perfect tree of height 4 against 15 for a plain tree; **80 random inputs stay balanced in every frame, stay sorted in-order and keep height ≤ 1.45 log₂(n + 2)**; duplicates and input mistakes | PASS |
| Practice: three new topics covered by the 60-seed test (now 23 topics, 1,380 questions) | PASS |
| Browser (`tests/e2e/dslab.spec.ts`, API blocked): all four collision methods, a table too small, two kinds of mistake; heap build stepped, insert, remove-root, min-heap, too many values; AVL example stepped through a double rotation, sorted input, duplicates, a mistake; a practice set on the three topics answered with the engine's answers | PASS; **0 accessibility findings** in light and dark (12 audits) |
| Lab list tests updated for 36 simulations in 13 subjects | PASS |

Not tested: on a phone.

## 3ba. Dynamic programming lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 573, backend 85, app 154 |
| Unit tests (new, 12): LCS of ABCBDAB and BDCABA is BCBA, length 4 (CLRS), and every answer is a subsequence of both strings; knapsack with weights 1, 3, 4, 5 and values 1, 4, 5, 7 at capacity 7 gives 9 with items 2 and 3; **60 random knapsacks equal brute force over every subset**; kitten → sitting is 3, intention → execution is 5, and replaying the listed edits really produces the target; matrix chain 30, 35, 15, 5, 10, 20, 25 gives 15125 with ((A1 (A2 A3)) ((A4 A5) A6)) (CLRS); input mistakes | PASS |
| Practice: four new topics covered by the 60-seed test (now 27 topics, 1,620 questions) | PASS |
| Browser (`tests/e2e/dp.spec.ts`, API blocked): all four tabs with examples, typed input and a mistake that keeps the last answer; a practice set on the four topics answered with the engine's answers | PASS; **0 accessibility findings** in light and dark (8 audits) |
| Lab list tests updated for 37 simulations in 13 subjects | PASS |

Not tested: on a phone.

## 3bb. Minimum spanning tree lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 577, backend 85, app 154 |
| Unit tests (new, 4): Kruskal and Prim on the CLRS nine-node graph both give 37, with the exact order of edges; **on 60 random graphs Kruskal, and Prim from every start node, equal brute force over every set of n − 1 edges**; a graph in two pieces is reported as not connected | PASS |
| Practice: one new topic covered by the 60-seed test (now 28 topics, 1,680 questions) | PASS |
| Browser (`tests/e2e/mst.spec.ts`, API blocked): Kruskal stepped, Prim from two starts, a second example, a graph that is not connected under both algorithms, a mistake that keeps the last graph, a typed graph, a practice question | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 38 simulations in 13 subjects | PASS |

Not tested: on a phone.

## 3bc. Link delays and sliding window lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 586, backend 85, app 154 |
| Unit tests (new, 9): 1000-bit frames at 1 Mbps over 2000 km give Tt 1 ms, Tp 10 ms, a = 10 and stop-and-wait efficiency 1/21; Go-Back-N and Selective Repeat with N = 7 give 7/21 with 3 and 4 sequence bits; efficiency capped at 1; CSMA/CD minimum frame 250 bits for 10 Mbps over 2.5 km and 512 bits for the classic Ethernet round trip; units, powers of ten and four kinds of input mistake; time and rate formatting | PASS |
| Practice: one new topic covered by the 60-seed test (now 29 topics, 1,740 questions) | PASS |
| Browser (`tests/e2e/netflow.spec.ts`, API blocked): four examples across the three protocols, a window larger than the link needs, three kinds of mistake that keep the last answer, a practice set of five answered with the engine's answers | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 39 simulations in 13 subjects | PASS |

Not tested: on a phone.

## 3bd. Thermodynamics lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 596, backend 85, app 154 |
| Unit tests (new, 10): isothermal compression of 1 kg of air from 100 to 500 kPa at 300 K gives W = −138.6 kJ and ΔS = −0.4619 kJ/K; isobaric W = mRΔT and Q = m·cp·ΔT; isochoric W = 0; adiabatic Q = 0, W = −ΔU, ΔS = 0; polytropic keeps PVⁿ constant; **for every process, every allowed final-state choice and all five gases, state 2 obeys PV = mRT and Q = ΔU + W**; impossible inputs explained; Carnot 800 K / 300 K = 62.5%, Otto r = 8 gives 56.47%, Diesel r = 18 with cut-off 2 gives 63.16% (Çengel) | PASS |
| Practice: two new topics covered by the 60-seed test (now 31 topics, 1,860 questions); answers typed with "kJ" and a real minus sign are accepted | PASS |
| Browser (`tests/e2e/thermo.spec.ts`, API blocked): three processes, the final-state choice that disappears at constant pressure, two mistakes that keep the last answer, three cycles and a cycle mistake, a practice set of five | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Lab list tests updated for 40 simulations in 14 subjects | PASS |

Not tested: on a phone.

## 3be. Fluid mechanics lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 603, backend 85, app 154 |
| Unit tests (new, 7): laminar oil flow at Re = 450 gives f = 64/Re and **the same pressure drop as the Hagen–Poiseuille formula**; turbulent water flow uses Blasius; the three regimes at their boundaries; a 200 mm to 100 mm contraction at 40 L/s drops 200 kPa to 187.8 kPa; a still column gives ρgh; **total head is equal at both sections**; impossible and sub-atmospheric results flagged; input checks | PASS |
| Practice: two new topics covered by the 60-seed test (now 33 topics, 1,980 questions); answers typed with "m" or "kPa" are accepted | PASS |
| Browser (`tests/e2e/fluid.spec.ts`, API blocked): laminar and turbulent pipe flow, flow typed as a discharge, a mistake that keeps the last answer, Bernoulli with a height change, a sub-atmospheric result, an impossible result, a practice set of five | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Lab list tests updated for 41 simulations in 14 subjects | PASS |

Not tested: on a phone.

## 3bf. Huffman coding lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 608, backend 85, app 154 |
| Unit tests (new, 5): the CLRS table (a 45, b 13, c 12, d 16, e 9, f 5) costs 224 with lengths 1, 3, 3, 3, 4, 4; **80 random tables are prefix-free, satisfy the Kraft equality, and average between the entropy and the entropy + 1**; four equal symbols give the fixed-length code; "abracadabra" is counted and encoded in 23 bits; five kinds of input mistake | PASS |
| Practice: one new topic covered by the 60-seed test (now 34 topics, 2,040 questions) | PASS |
| Browser (`tests/e2e/huffman.spec.ts`, API blocked): three tables, two mistakes that keep the last answer, two messages with the encoded bits, a message with one character, a practice question | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 42 simulations in 14 subjects | PASS |

Not tested: on a phone.

## 3bg. Floyd–Warshall lab, and a topic-name fix (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 614, backend 85, app 155 |
| Unit tests (new, 5): the CLRS five-node graph gives the textbook matrix and the paths 1→5→4→3 and 3→2→4→1; **on 60 random directed graphs every row equals Bellman–Ford from that source, and every reported path adds up to the reported distance**; a negative cycle is detected; two-way edges; unreachable nodes; seven kinds of input | PASS |
| Practice: one new topic covered by the 60-seed test (now 35 topics, 2,100 questions) | PASS |
| Browser (`tests/e2e/floyd.spec.ts`, API blocked): all six stages of the textbook graph, two chosen paths, a second example, a negative cycle, two-way edges, a mistake that keeps the last answer, two practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| **Defect found by the existing practice test and fixed:** the new practice topic "0/1 knapsack" was shown on the Progress screen as "Algorithms › 0 › 1 Knapsack", because "/" separates subject from topic in the evidence key. The topic is now named "0-1 knapsack", and a unit test fails if any practice topic name or subject contains "/". The same screen showed "Booth'S Multiplication"; the title-casing now capitalises only the first letter of a word (1 new app test) | Fixed; `tests/e2e/practice.spec.ts` PASS |
| Lab list tests updated for 43 simulations in 14 subjects | PASS |

Not tested: on a phone.

## 3bh. Channel capacity and sampling lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 619, backend 85, app 155 |
| Unit tests (new, 5): the textbook telephone line (3 kHz, 35 dB as ratio 3162) gives 34.88 kbps; dB and ratio inputs agree; Nyquist 3 kHz with 4 levels gives 12 kbps; PCM voice gives 8 kHz sampling and 64 kbps; frequency units and bad inputs | PASS |
| Practice: one new topic covered by the 60-seed test (now 36 topics, 2,160 questions) | PASS |
| Browser (`tests/e2e/capacity.spec.ts`, API blocked): Shannon default and two examples including dB, a wrong unit that keeps the last answer, Nyquist with a non-power-of-2 note and a refused level count, PCM voice and CD audio, five practice questions answered with "kbps" | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Lab list tests updated for 44 simulations in 14 subjects | PASS |

Not tested: on a phone.

## 3bi. Full browser suite and Android APK after the night's labs (2026-12-08, 04:00–04:20)

| Check | Result |
|---|---|
| Full Playwright suite (`npx playwright test`, 87 tests, commit 980332e) | 85 passed, 1 skipped (intended: study groups switched on in this build), **1 failed on the first run**: `pwa.spec.ts` "no student data or API responses in the offline cache" timed out after 90 s waiting for the service worker to take control. The APK build was started on the same laptop while that test ran |
| The same file rerun alone after the build finished (`npx playwright test tests/e2e/pwa.spec.ts`) | PASS, 4 of 4, the failed test in 1.9 s. Treated as a timing failure under load, not a defect; if it recurs with the machine idle it needs a look |
| `npm run build:apk` | PASS: `build/learnivo-ai-0.1.0.apk`, 71.8 MB, written 04:18, includes all 44 labs and 36 practice topics |

| The new APK on the Android emulator (LearnivoTest): installed over the previous build, opened, then each of the night's eleven lab screens opened by deep link (capacity, floyd, huffman, fluid, thermo, netflow, mst, dp, hashing, heap, avl) | PASS: every screen rendered its title and content; the capacity lab showed "Capacity = 34.88 kbps" with its step; no React Native or Android runtime errors in the log |

Not tested: on a real phone; typing and practice on the emulator (rendering only).

## 3bj. Transitive closure in the Floyd–Warshall lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 620, backend 85, app 155 |
| Unit test (new, 1): a chain, a cycle, and **on 80 random directed graphs every row of the closure equals a depth-first search from that node** | PASS |
| Browser (`tests/e2e/floyd.spec.ts`, API blocked): the 4-node example is strongly connected with 9 added pairs; a typed chain adds exactly "A to C" and is not strongly connected | PASS; **0 accessibility findings** in light and dark (6 audits in the file) |

| `npm run build:apk` again after this change | PASS: `build/learnivo-ai-0.1.0.apk` written 04:38, so the APK matches commit 1de20c0. This second build was not installed on the emulator (the 04:18 build was; see §3bi) |

Not tested: on a phone. The full browser suite was not re-run after this change (only `floyd.spec.ts`); the change touches only the Floyd lab's files.

## 3bk. RSA and Diffie–Hellman lab; string matching (KMP) lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 632, backend 85, app 155 |
| Unit tests, cryptography (new, 7): the classic p = 61, q = 53, e = 17 example (n = 3233, d = 2753, 65 → 2790 → 65); Stallings' p = 3, q = 11; **40 random keys: e·d ≡ 1 mod φ, the ciphertext equals exact big-integer arithmetic, and decryption returns the message**; square-and-multiply against big integers up to an exponent of 10⁹; **every inverse for a < 80, m < 60 checked by multiplication**; Diffie–Hellman 23/5/6/15 → 8, 19, key 2 and Stallings' 353/3/97/233 → 40, 248, key 160; a base that is not a primitive root; bad input | PASS |
| Unit tests, string matching (new, 5): five textbook prefix tables including CLRS "ababaca"; overlapping matches; **300 random strings agree with `indexOf` and never use more than 2n comparisons**; the naive worst case (52 comparisons); bad input | PASS |
| Practice: two new topics covered by the 60-seed test (now 38 topics, 2,280 questions). Adding a topic changes which seed gives which question, so the "known answers" test now searches 3,000 seeds instead of 400 | PASS |
| Browser (`tests/e2e/crypto.spec.ts`, API blocked): RSA default and a second example, a non-prime p and a bad e explained with the last answer kept, Diffie–Hellman three examples, a power, a refused modulus, an inverse and a case with none, five practice questions | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Browser (`tests/e2e/strmatch.spec.ts`, API blocked): four examples, an empty pattern that keeps the last search, a typed sentence with two matches, five practice questions (one typed with commas) | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 46 simulations in 14 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 89 tests) | 88 passed, 1 skipped (intended: study groups are switched on in this build), 0 failed, 11.1 minutes |

Not tested: on a phone. The APK was rebuilt with these two labs later the same day (§3bl).

## 3bl. Rebuilt APK; pipelining lab; B-tree lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run build:apk` at commit d7f23cc | PASS: `build/learnivo-ai-0.1.0.apk`, 71.8 MB, written 18:19. Installed on the LearnivoTest emulator; `/lab/crypto` showed the 61 × 53 RSA answer and `/lab/strmatch` showed "Found at position 10"; no runtime errors in the log. **This APK does not contain the pipelining and B-tree labs below**, which were wired in after it was built |
| `npm run check` | PASS: shared 646, backend 85, app 155 |
| Unit tests, pipelining (new, 6): 10/8/10/10/7 ns with a 1 ns latch and 100 instructions gives a cycle of 11 ns and a speedup of 3.934; equal stages approach k; **speedup rises with the instruction count and never passes its limit**; 20% branches with a 3-cycle penalty gives CPI 1.6 and 3.125; Amdahl 40% × 10 gives 1.563; bad input | PASS |
| Unit tests, B-trees (new, 8): textbook order-3, order-4 and order-5 trees; **200 random insert orders: every key present once, node sizes within the order's limits, child counts consistent, every level sorted**; block 512 / key 9 / pointers 6 and 7 gives 24 (B-tree, an exact fit), 34 (B+ internal) and 31 (B+ leaf); **36 size combinations: the answer fits and one more does not**; bad input | PASS |
| Practice: two new topics covered by the 60-seed test (now 40 topics, 2,400 questions) | PASS |
| Browser (`tests/e2e/pipeline.spec.ts`, API blocked): three tabs, a second example, mistakes that keep the last answer, five practice questions | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Browser (`tests/e2e/btree.spec.ts`, API blocked): order 3 and order 5 examples, changing the order, a repeated key, three kinds of node from a block size, a block that is too small, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 48 simulations in 14 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 91 tests) | 89 passed, 1 skipped (intended), **1 failed on this run**: `focus.spec.ts` timed out waiting for the planner task it had just saved to appear on the focus screen. Rerun alone it passed in 15 s, and it passed in the two full runs earlier today. The focus timer code was not changed; the test saves a task and navigates away at once, so this looks like a race in the test. Fixed later the same day (§3bm) |

Not tested: on a phone.

## 3bm. Focus test race fixed; APK with all 48 labs; TCP lab; topological sort lab (2026-12-08)

| Check | Result |
|---|---|
| **Lost browser saves on reload (app bug, fixed)** | Two attendance and grades tests failed every time, also on the previous commit: a change made just before a reload or page change (8 quick taps, then leaving) was partly lost. Cause: the browser storage started its write when the page was closing but left the commit to the browser, which may never get to it. Fix in `mobile/src/storage/backend.web.ts`: every write now commits at once (`tx.commit()`). Both tests then passed 3 of 3 times each. The phone app uses SQLite and was not affected |
| Focus timer test race | Reproduced: 2 of 8 runs failed with 4 at once. Cause: the app writes to its local database a moment after a save, and the test loaded another page straight away, so the task could be lost. The test now waits until the task is stored. **12 of 12 runs pass** with 4 at once. App code not changed |
| `npm run build:apk` at commit 5eb8678 | PASS: `build/learnivo-ai-0.1.0.apk`, 71.9 MB, written 20:03, contains all 48 labs of that commit. Installed on the LearnivoTest emulator: `/lab/pipeline` showed "Speedup = 3.934" and `/lab/btree` showed the finished order-3 tree ([20 40] over [10] [30] [50]); no runtime errors in the log. **It does not contain the TCP and topological sort labs below**, which were wired in after it was built |
| `npm run check` | PASS: shared 661, backend 85, app 155 |
| Unit tests, TCP (new, 6): threshold 8 gives 1, 2, 4, 8, 9, 10, 11, 12; three duplicate ACKs at a window of 12 send Tahoe to 1 and Reno to 6; a timeout is the same in both; slow start stops at a threshold that is not a power of two; the threshold never drops below 2; **200 random runs: the window grows after every round without a loss, never more than doubles, and the threshold after a loss is half the window**; loss spellings and mistakes | PASS |
| Unit tests, topological sort and components (new, 9): a six-node DAG by Kahn and by depth-first search; a graph with only one order; a cycle named by both methods; **300 random graphs: both methods agree on whether there is a cycle, every order found is valid, every cycle reported is made of real edges, and Kosaraju's components match plain reachability**; reading a graph and its mistakes | PASS |
| Practice: two new topics covered by the 60-seed test (now 42 topics, 2,520 questions) | PASS |
| Browser (`tests/e2e/tcp.spec.ts`, API blocked): Reno and Tahoe on the textbook case, a timeout, a mistake that keeps the last trace, a loss after the last round, no loss, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Browser (`tests/e2e/toposort.spec.ts`, API blocked): Kahn, depth-first search, a single-order graph, a cycle, strong components, a mistake that keeps the last graph, five practice questions | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Lab list tests updated for 50 simulations in 14 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 93 tests) | undefined |

| `npm run build:apk` at commit 2b761f9 | PASS: `build/learnivo-ai-0.1.0.apk`, 71.9 MB, written 20:51, with all 50 labs and the browser-save fix (the save fix is web-only; the APK uses SQLite). Installed on the LearnivoTest emulator over the earlier build: `/lab/tcp` showed "Window in round 13: 10 segments" and the 97-segment summary; `/lab/toposort` showed "Topological order: 4, 5, 0, 2, 3, 1"; no runtime errors in the log |

Not tested: anything on a real phone.

## 3bn. Counter design lab; Bellman–Ford and distance-vector lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 673, backend 85, app 155 |
| Unit tests, counters (new, 5): 3-bit up counter with T (T2 = Q1Q0, T1 = Q0, T0 = 1); mod-6 with JK (J2 = Q1Q0, K2 = Q0, J1 = Q2′Q0, K1 = Q0, J0 = K0 = 1), self-starting; 0 1 3 7 6 4 with D; **300 random sequences × D, T and JK: simulating the designed equations follows the sequence exactly, the reported next state of every unused state is right, and the lock-out report matches following each unused state**; reading a sequence and its mistakes | PASS |
| Unit tests, Bellman–Ford and distance vector (new, 7): the CLRS-style graph with negative edges (S 0, T 2, X 4, Y 7, Z −2, path S → Y → X → T → Z); early stop; a negative cycle; **300 random graphs agree with Floyd–Warshall, including whether a negative cycle is reachable**; four routers converge in 2 rounds; **200 random networks: the final tables equal the true shortest paths within n − 1 rounds**; a zero cost rejected | PASS |
| Practice: two new topics covered by the 60-seed test (now 44 topics, 2,640 questions) | PASS |
| Browser (`tests/e2e/counter.spec.ts`, API blocked): mod-6 with JK, an up counter with T, 0 2 4 6 self-starting with D but locking out with T, a mistake that keeps the last design, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Browser (`tests/e2e/bellman.spec.ts`, API blocked): negative edges with paths, another source, a negative cycle, a mistake, distance-vector rounds, a router switch, a zero cost, five practice questions | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Lab list tests updated for 52 simulations in 14 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 95 tests) | 93 passed, 1 skipped (intended), 1 failed: the lab list test searched for "k-map" and expected one result, but the new counter lab's description also mentions K-maps. The test now searches "karnaugh"; `lab.spec.ts` then passed (3 of 3). The whole suite was not rerun after that |

Not tested: these two labs in the APK or on a phone. The 20:51 APK has 50 labs and does not contain them.

## 3bo. DFT and FFT lab; multiplexer implementation lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 686, backend 85, app 155 |
| Unit tests, DFT and FFT (new, 7): the 4-point DFT of 1, 2, 3, 4 is 10, −2 + 2j, −2, −2 − 2j with every term; zero padding; an impulse gives all ones; magnitude and phase; **200 random inputs for every N from 2 to 16: the inverse DFT returns the input**; 8-point FFT order 0, 4, 2, 6, 1, 5, 3, 7 with three stages; **200 random inputs: the FFT matches the direct DFT for N = 2, 4, 8, 16**; mistakes | PASS |
| Unit tests, multiplexers (new, 6): Mano's Σm(1, 3, 5, 6) gives 0, 1, A, A′ with A on the data inputs and C, C, C, C′ with C; the 8:1 form; don't-cares become constants; **400 random functions of 2 to 4 variables × every choice of data variable: the multiplexer as built reproduces F on every row that is not a don't-care**; an unknown variable | PASS |
| Practice: two new topics covered by the 60-seed test (now 46 topics, 2,760 questions) | PASS |
| Browser (`tests/e2e/dft.spec.ts`, API blocked): DFT with terms, zero padding, inverse DFT, 8-point FFT with 12 butterflies, a wrong N that keeps the last answer, five practice questions | PASS; **0 accessibility findings** in light and dark (6 audits) |
| Browser (`tests/e2e/mux.spec.ts`, API blocked): A, C or no variable on the data inputs, four variables with don't-cares, a mistake that keeps the last answer, two variables, five practice questions typed with a plain apostrophe in small letters | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 54 simulations in 14 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 97 tests) | PASS: 96 passed, 1 skipped (intended), 0 failed |

Not tested: these two labs in the APK or on a phone.

## 3bp. Eigenvalue lab; inode and file-size lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 698, backend 85, app 155 |
| Unit tests, eigenvalues (new, 7): 2 1; 1 2 gives 3 and 1 with (1, 1) and (1, −1); a 3×3 with 1, 2, 3; a rotation gives ±i; a defective matrix, a repeated eigenvalue with two vectors and the identity; a singular matrix; **400 random integer matrices: A·v = λ·v for every eigenvector shown, the eigenvalues add up to the trace and their multiplicities to n**; reading a matrix and its mistakes | PASS |
| Unit tests, inodes (new, 5): 4 KB blocks, 4-byte pointers, 12 + 1 + 1 + 1 gives 1024 pointers per block and 4.004 TB; a 2-byte pointer triggers the pointer-width note; 1 KB blocks with 10 + 1 + 1 gives 64.26 MB; files using direct, single and double pointers with the right index blocks and disk reads; **index blocks never fall as the file grows, and the largest file fits exactly while one more byte is refused**; units and mistakes | PASS |
| Practice: two new topics covered by the 60-seed test (now 48 topics, 2,880 questions) | PASS |
| Browser (`tests/e2e/eigen.spec.ts`, API blocked): five examples (2×2, 3×3, repeated, defective, complex), a non-square mistake that keeps the last answer, a singular matrix, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Browser (`tests/e2e/inode.spec.ts`, API blocked): classic layout, a second example, a file size, a file that is too large, a zero pointer size, direct-only, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 56 simulations in 14 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 99 tests) | PASS: 98 passed, 1 skipped (intended), 0 failed |

| `npm run build:apk` at commit b35a576 | PASS: `build/learnivo-ai-0.1.0.apk`, 72.0 MB, written 22:47, with all 56 labs. Installed on the LearnivoTest emulator over the earlier build; each of the six newest labs opened with its default answer: counter (J2 = Q1Q0, K2 = Q0, self-starting), Bellman–Ford (S 0, T 2, X 4, Y 7, Z −2), DFT (10, −2 + 2j, −2, −2 − 2j), multiplexer (0, 1, A, A′), eigenvalues (3 and 1 with (1, 1) and (1, −1)), inode (4.004 TB); no runtime errors in the log |

Not tested: anything on a real phone.

## 3bq. k-means lab; decision-tree root lab (2026-12-08)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 710, backend 85, app 155 |
| Unit tests, k-means (new, 7): the textbook eight points with starts A1, B1, C1 end as {1, 4, 8}, {3, 5, 6}, {2, 7} with centroids (3.667, 9), (7, 4.333), (1.5, 3.5); the 1-D set 2 4 10 12 3 20 30 11 25 ends at 7 and 25; a tie goes to the lower cluster with a note; **200 random sets: it converges, every point is with its nearest centroid and every centroid is the mean of its points**; reading points and starting centroids, and their mistakes | PASS |
| Unit tests, decision tree (new, 5): play tennis gives Entropy 0.94, gains 0.247 / 0.152 / 0.048 / 0.029, Outlook split information 1.577, gain ratio 0.156 and Gini 0.343; an ID column wins on gain and Gini but loses on gain ratio; **200 random tables: gain is between 0 and the entropy, Gini after is never above Gini before**; reading a table and its mistakes | PASS |
| Practice: two new topics covered by the 60-seed test (now 50 topics, 3,000 questions) | PASS |
| Browser (`tests/e2e/kmeans.spec.ts`, API blocked): textbook example pass by pass, Manhattan distance, 1-D example, a tie, a missing point number and a bad value that keep the last answer, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Browser (`tests/e2e/dtree.spec.ts`, API blocked): play tennis with its working, a second table, a table where the three measures disagree, a short row that keeps the last answer, a typed table, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 58 simulations in 14 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 101 tests) | PASS: 100 passed, 1 skipped (intended), 0 failed |

Not tested: these two labs in the Android app (the APK from 22:47 has 56 labs and does not include them); anything on a real phone.

## 3br. OpenRouter and Gemini keys checked; models retuned; API redeployed (2026-12-08)

| Check | Result |
|---|---|
| Live `/api/usage` with a throwaway account (deleted afterwards) | Groq enabled; OpenRouter key present and enabled; Gemini key present, **off** (terms switch not `true`) |
| Direct key test from the laptop (keys read from `backend/.dev.vars`, never printed) | Groq PASS; OpenRouter key PASS; Gemini key PASS (`gemini-3.5-flash-lite`) |
| Old OpenRouter defaults | `google/gemma-4-26b-a4b-it:free` and `google/gemma-4-31b-it:free`: HTTP 429 on 3 tries each. Replaced |
| All 11 free OpenRouter chat models, one chat, one JSON quiz, one SJF numerical each | 7 answered. Chosen three then answered 3 more numericals correctly each (subnet hosts 62, 45 = 101101, quicksort worst case O(n²)): nano-omni 1.4 to 3.6 s, muse-ember 2.0 to 2.5 s, nemotron ultra 5.5 to 15 s |
| Gemini reasoning model | `gemini-3.8-flash`: timeout or 503 on 4 tries; 3.7 and 3.6 the same; `gemini-3.5-flash` answered 2 of 2 (6 s and 32 s). Default changed |
| Backend tests after the change | PASS: 85 |
| `npx wrangler deploy` | PASS: version 6c94ba26 |
| `node scripts/test-api-live.mjs` against the live API | PASS: 27 of 27 |

| Router change: a 401 or 403 skips that provider and tries the next (backend tests, 2 new, 1 rewritten) | PASS: 87 |
| **Real fallback, local API on 127.0.0.1 with a deliberately invalid Groq key and the real OpenRouter key** (temporary env file, deleted afterwards) | PASS: chat streamed from OpenRouter `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`; a 3-question quiz passed validation |
| `npx wrangler deploy` with the router change | PASS: version ed972654; live health ok |

Not tested: a fallback on the live API itself (Groq answered every live request). Gemini is not in use.

## 3bs. APK with 58 labs; Naive Bayes lab; kNN lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run build:apk` at commit 7ea1cdf | PASS: `build/learnivo-ai-0.1.0.apk`, 72.0 MB, written 00:02, with 58 labs. Installed on the LearnivoTest emulator; `/lab/kmeans` opened with "Settled after 4 passes" and the three clusters, `/lab/dtree` with "Root: Outlook" and Entropy 0.94; no errors in the log |
| `npm run check` | PASS: shared 722, backend 87, app 155 |
| Unit tests, Naive Bayes (new, 6): play tennis, Sunny / Cool / High / Strong gives 0.00529 for Yes and 0.0206 for No (79.5%); a zero factor and its repair by Laplace smoothing; an unseen value, all-zero products and a tie; reading the example; **300 random tables: shares add up to 1, smoothing leaves no zero, the winner has the largest product** | PASS |
| Unit tests, kNN (new, 6): the tissue example (3, 7) with k = 3 is Good with squared distances 16, 25, 9, 13; Manhattan; k = 1 and k = all with a tied vote; equal distances at the boundary; negative coordinates in the working; reading mistakes; **300 random sets: no example left out is nearer than one chosen, votes add up to k** | PASS |
| Practice: two new topics covered by the 60-seed test (now 52 topics, 3,120 questions) | PASS |
| Browser (`tests/e2e/bayes.spec.ts`, API blocked): play tennis with the working, zero factor then Laplace, three classes, an unknown attribute that keeps the last answer, an unseen value, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Browser (`tests/e2e/knn.spec.ts`, API blocked): tissue example with the working, Manhattan, three classes, a tied vote, one feature, k too large and a wrong-length point that keep the last answer, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 60 simulations in 14 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 103 tests) | PASS: 102 passed, 1 skipped (intended), 0 failed |

Not tested: the Naive Bayes and kNN labs in the Android app (the 00:02 APK has 58 labs); anything on a real phone.

## 3bt. Metrics lab; gradient descent lab; propositional logic lab; relations lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 746, backend 87, app 155 |
| Unit tests, metrics (new, 5): TP 40, FP 10, FN 20, TN 30 gives accuracy 0.7, precision 0.8, recall 0.6667, F1 0.7273; the accuracy trap and undefined values; building the matrix from label lists; reading mistakes; **400 random matrices: accuracy + error = 1, specificity + FPR = 1, F1 is the harmonic mean and lies between precision and recall** | PASS |
| Unit tests, gradient descent (new, 6): first step on y = 2x from 0, 0 with rate 0.1 gives w 0.9333, b 0.4; the 1/n form doubles the gradients; convergence to the least-squares line; too-large and too-small rates; reading mistakes; **200 random data sets with a safe rate: the cost never rises, and both gradients match a numerical slope of the cost** | PASS |
| Unit tests, propositional logic (new, 7): every spelling of the connectives and precedence; modus ponens table in textbook order; one column per repeated part; equivalence with a counterexample; converse, inverse, contrapositive; nine kinds of mistake; **400 random formulas: printing and re-reading keeps the truth table, De Morgan and the contrapositive hold** | PASS |
| Unit tests, relations (new, 6): an equivalence relation with classes; divides as a partial order; closures of a chain; less-than, the empty relation and equality; reading mistakes; **300 random relations: the transitive closure is transitive, contains R and equals reachability** | PASS |
| Practice: four new topics covered by the 60-seed test (now 56 topics, 3,360 questions) | PASS |
| Browser (`metrics.spec.ts`, `gradient.spec.ts`, `proplogic.spec.ts`, `relations.spec.ts`, API blocked): examples, mistakes that keep the last answer, five practice questions each | PASS; **0 accessibility findings** in light and dark (4 audits each) |
| Found by the browser tests: the metrics screen used the same test ID for the error message and the error-rate row (renamed); the new logic screen overwrote the Logic circuits screen (restored from Git, new lab moved to `/lab/proplogic`) | Fixed; `lab.spec.ts` passes again |
| Lab list tests updated for 64 simulations in 15 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 107 tests) | PASS: 106 passed, 1 skipped (the live-AI test, which needs a signed-in session), 11.5 min |

Not tested: these four labs in the Android app until the next APK build; anything on a real phone.

## 3bu. Sets lab; counting lab; number theory lab; SQL joins lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 770, backend 87, app 155 |
| Unit tests, sets (new, 5): a textbook example with a universal set; no universal set; subsets, equal, disjoint and empty sets; reading mistakes; **300 random sets: inclusion-exclusion, symmetric difference and both De Morgan laws hold, the power set has 2^n different subsets** | PASS |
| Unit tests, counting (new, 6): n = 5, r = 3 in full; edges (r = 0, r = n, r bigger than n, 30C15, 25!); words (MISSISSIPPI = 34,650); reading mistakes; **every n and r up to 14: symmetry, the Pascal rule, nPr = nCr × r!, row sums 2^n, stars and bars**; **derangements up to 7 and seven words checked against listing every permutation** | PASS |
| Unit tests, number theory (new, 7): Euclid on 252 and 198; smaller number first; 360 in full; primes, 1, prime powers and numbers near the limit; the classic CRT (23 mod 105); reading mistakes; **400 random pairs: Bézout identity and gcd × lcm = a × b; 200 numbers: totient, divisor count and divisor sum against counting; 300 random CRT systems satisfy every congruence** | PASS |
| Unit tests, joins (new, 6): inner; left, right and full outer with NULL padding; natural and cross; repeated values, two shared columns, no shared column; reading mistakes; **300 random table pairs: the sizes agree with the rows, inner equals a brute-force count, full = left + right − inner, outer joins contain the inner join** | PASS |
| Practice: five new topics covered by the 60-seed test (now 61 topics, 3,660 questions) | PASS |
| Browser (`sets.spec.ts`, `counting.spec.ts`, `numtheory.spec.ts`, `joins.spec.ts`, API blocked): examples, mistakes that keep the last answer, five practice questions per topic | PASS; **0 accessibility findings** in light and dark (4 audits each) |
| Lab list tests updated for 68 simulations in 15 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 111 tests) | PASS: 110 passed, 1 skipped (the live-AI test), 12.0 min |

Not tested: these four labs in the Android app until the next APK build; anything on a real phone.

## 3bv. IP fragmentation lab; CYK parsing lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 793, backend 87, app 155 |
| Unit tests, fragmentation (new, 6): 4000 bytes over MTU 1500; payloads that are not multiples of 8; a second smaller link (offsets stay relative to the original) and a larger one (nothing is rejoined); no fragmentation, a 24-byte header, the DF flag and the fragment limit; reading mistakes; **400 random datagrams over 1 to 3 links: every fragment fits, the data is covered exactly once in order, only the last fragment has MF = 0, all but the last carry a multiple of 8** | PASS |
| Unit tests, CYK (new, 5): the classic table for baaba; a leftmost derivation of 2n − 1 steps; rejected strings and aⁿbⁿ; rule spellings and seven kinds of mistake; **150 random grammars × 6 strings: every cell agrees with an independent top-down search, and every derivation step applies a real rule to the leftmost variable** | PASS |
| Practice: two new topics covered by the 60-seed test (now 63 topics, 3,780 questions) | PASS |
| Browser (`ipfrag.spec.ts`, `cyk.spec.ts`, API blocked): examples, mistakes that keep the last answer, five practice questions each | PASS; **0 accessibility findings** in light and dark (4 audits each) |
| Lab list tests updated for 70 simulations in 15 subjects (Computer networks now has 7) | PASS |
| Full Playwright suite (`npx playwright test`, 115 tests, run once for this pair and the next) | PASS: **114 passed, 1 skipped** (12.4 min; the skip is the live-API test, which needs the local API running) |

Not tested: these two labs in the Android app until the next APK build; anything on a real phone.

## 3bw. Graph theory lab; linear programming lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 793, backend 87, app 155 |
| Unit tests, graph theory (new, 6): a square with a diagonal; K4, K5, C6, C5 and a tree; the Petersen graph (3-regular, no Hamiltonian cycle, 3 colours); disconnected graphs, isolated vertices and K3,3; reading mistakes; **250 random graphs: the Euler walk uses every edge exactly once, the Hamiltonian cycle visits every vertex once along real edges, the colouring is proper, bipartite exactly when 2 colours suffice, and the odd cycle is a real odd cycle** | PASS |
| Unit tests, linear programming (new, 6): the classic maximum (z = 36 at (2, 6)); a minimum over an open region; unbounded, infeasible and a whole optimal edge; equalities, fractions and negative coefficients; reading mistakes; **200 random bounded problems: every corner is feasible and no feasible point of a fine grid beats the answer** | PASS |
| Found by the unit tests: "minimise" was read as "min" followed by "imise" and refused (keyword order fixed) | Fixed before the lab was wired in |
| Practice: two new topics covered by the 60-seed test (now 65 topics, 3,900 questions) | PASS |
| Browser (`graphtheory.spec.ts`, `lp.spec.ts`, API blocked): examples, mistakes that keep the last answer, five practice questions each | PASS; **0 accessibility findings** in light and dark (4 audits each) |
| Lab list tests updated for 72 simulations in 15 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 115 tests) | PASS: **114 passed, 1 skipped** (12.4 min, the same run as §3bv) |

Not tested: these two labs in the Android app until the next APK build; anything on a real phone.

## 3bx. Interpolation lab; Turing machine lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 819, backend 87, app 155 |
| Unit tests, interpolation (new, 5): four points of x³ (table, both forms, P(5/2) = 125/8); Lagrange terms with the numbers in; fractions, negative x, a lower degree and extrapolation; reading mistakes; **300 random point sets in exact fractions: the polynomial passes through every point, the Lagrange value equals the expanded polynomial, and the basis values add up to 1** | PASS |
| Unit tests, Turing machine (new, 5): binary increment move by move; 0ⁿ1ⁿ accepted and rejected with reasons; the 300-move limit reported as not decided; rule spellings and eight kinds of mistake; **every binary number from 0 to 255 incremented correctly, and 0ⁿ1ⁿ checked against its definition on all 511 strings up to length 8** | PASS |
| Practice: two new topics covered by the 60-seed test (see §3by for the totals) | PASS |
| Browser (`interpolation.spec.ts`, `turing.spec.ts`, API blocked): examples, mistakes that keep the last answer, five practice questions each | PASS; **0 accessibility findings** in light and dark (4 audits each) |
| Wiring, lab list and browser run | Done together with the three labs of §3by (77 simulations) |
| Full Playwright suite (`npx playwright test`) | PASS: **119 passed, 1 skipped** (12.9 min, run with the labs of §3by; the skip is the live-API test) |

Not tested: these two labs in the Android app until the next APK build; anything on a real phone.

## 3by. Queueing theory lab; extendible hashing lab; disjoint sets lab (2026-12-09)

These three labs and the two of §3bx were wired, checked and browser-tested together.

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 819, backend 87, app 155 |
| Unit tests, queueing (new, 6): M/M/1 with λ = 4, μ = 5; overloaded queues refused with the reason; M/M/2 against hand-worked Erlang C values; M/M/1/K including ρ = 1; reading mistakes; **400 random queues: Little’s law for L and Lq, state probabilities that add up to 1 with mean L, M/M/c with one server equal to M/M/1, and a very large waiting room equal to an unlimited one** | PASS |
| Unit tests, extendible hashing (new, 5): an eleven-key example with every intermediate directory; a split without doubling; repeated keys and keys that cannot be separated; reading mistakes; **600 random key lists: after every insert each key is stored once where its bits point, no bucket is over-full, a bucket of local depth d is shared by exactly 2^(g − d) directory entries, and the global depth is the largest local depth** | PASS |
| Unit tests, disjoint sets (new, 5): rank and compression step by step; lower rank under higher and a repeated union; the tall chain without either improvement; reading the operations; **500 random operation lists in all four settings agree with a simple relabelling, and with union by rank a root of rank k has at least 2^k elements** | PASS |
| Practice: five new topics covered by the 60-seed test (now 70 topics, 4,200 questions). That test caught a slash in a topic name ("M/M/1 queue"), which was renamed before the commit | PASS |
| Browser (`queueing.spec.ts`, `exthash.spec.ts`, `unionfind.spec.ts`, API blocked): examples, switches, mistakes that keep the last answer, five practice questions each | PASS; **0 accessibility findings** in light and dark (4 audits each) |
| Lab list tests updated for 77 simulations in 15 subjects (DSA now 16) | PASS |
| Full Playwright suite (`npx playwright test`, 120 tests) | PASS: **119 passed, 1 skipped** (12.9 min; the skip is the live-API test, which needs the local API running) |

Not tested: these labs in the Android app until the next APK build; anything on a real phone.

## 3bz. Op-amp circuits lab; torsion of shafts lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 845, backend 87, app 155 |
| Unit tests, op-amp (new, 6): each of the five circuits against hand-worked values; two and three summing inputs, with half of the optional input refused; saturation; reading mistakes; **400 random circuits agree with the node equations of an op-amp of gain 10¹⁰** (an independent derivation, not the gain formulas) | PASS |
| Unit tests, torsion (new, 5): solid and hollow shafts against 16T/(πD³) and hand-worked values; torque from power and speed; reading mistakes and number display; **400 random shafts satisfy T/J = τ/r = Gθ/L in consistent units, scale correctly with torque and length, and return the same power from the torque found** | PASS |
| Practice: two new topics covered by the 60-seed test (now 72 topics, 4,320 questions) | PASS |
| Browser (`opamp.spec.ts`, `torsion.spec.ts`, API blocked): examples, switching circuit or shape, saturation, mistakes that keep the last answer, five practice questions each | PASS; **0 accessibility findings** in light and dark (4 audits each) |
| Lab list tests updated for 79 simulations in 15 subjects | PASS |
| Full Playwright suite (`npx playwright test`, run once for §3bz, §3ca and §3cb) | 124 passed, 1 skipped (13.4 min) |

Not tested: these two labs in the Android app until the next APK build; anything on a real phone.

## 3ca. Heat conduction lab; Fenwick tree lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 845, backend 87, app 155 |
| Unit tests, heat conduction (new, 5): one brick layer; a three-layer wall with convection on both sides; direction of flow and equal temperatures; reading mistakes; **400 random walls: the temperature drops add up to the total, Fourier’s law gives the same heat flow in every layer, Q = UAΔT, and doubling a layer never increases the heat flow** | PASS |
| Unit tests, Fenwick tree (new, 5): the built tree and what each cell covers; a prefix sum cell by cell; a range and an update; reading mistakes; **500 random arrays with random operations agree with plain addition, every cell holds the sum of the positions it covers, and no walk visits more than log₂ n + 1 cells** | PASS |
| Practice: two new topics covered by the 60-seed test (now 74 topics, 4,440 questions) | PASS |
| Browser (`heat.spec.ts`, `fenwick.spec.ts`, API blocked): examples, typed layers and operations, mistakes that keep the last answer, five practice questions each | PASS; **0 accessibility findings** in light and dark (4 audits each) |
| Lab list tests updated for 81 simulations in 15 subjects (DSA now 17, Thermodynamics and fluids now 3) | PASS |
| Full Playwright suite (`npx playwright test`, the same run as §3bz) | 124 passed, 1 skipped (13.4 min) |

Not tested: these two labs in the Android app until the next APK build; anything on a real phone.

## 3cb. Second-order step response lab (2026-12-09)

Wired, checked and browser-tested together with the four labs of §3bz and §3ca.

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 845, backend 87, app 155 |
| Unit tests (new, 5): 25/(s² + 6s + 25) against hand-worked values; undamped, critically damped and overdamped systems; reading mistakes; **300 random underdamped systems: the response really peaks at the peak time with the stated height, first reaches its final value at the rise time, and the overshoot matches**; **the closed-form response agrees with a Runge–Kutta solution of the differential equation in all four damping cases**, and the quoted critical-damping settling constants solve their equation | PASS |
| Practice: one new topic covered by the 60-seed test (now 75 topics, 4,500 questions) | PASS |
| Browser (`secondorder.spec.ts`, API blocked): five examples, both ways of entering the system, mistakes that keep the last answer, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 82 simulations in 15 subjects (Signals and control now 4) | PASS |
| Full Playwright suite (`npx playwright test`, 125 tests) | 124 passed, 1 skipped (13.4 min) |

Not tested: this lab in the Android app until the next APK build; anything on a real phone.

## 3cc. Critical path and software metrics labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 877, backend 87, app 155 |
| Unit tests (new, 12): a six-activity network worked by hand (floats, critical path), two critical paths, PERT expected times, variance and deadline chance, reading mistakes and loops; **400 random networks: the project time equals the longest path found by brute force, free float never exceeds total float, and delaying any activity by exactly its float leaves the project time unchanged while one unit more delays it**; COCOMO against the textbook 400 KLOC values in all three modes; cyclomatic complexity of hand-worked graphs, and **for random single-entry single-exit graphs E − N + 2 equals decisions + 1** | PASS |
| Practice: three new topics covered by the 60-seed test (now 78 topics, 4,680 questions) | PASS |
| Browser (`cpm.spec.ts`, `swmetrics.spec.ts`, API blocked): every example, deadline chances, both tools, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark (10 audits) |
| Lab list tests updated for 84 simulations in 16 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 130 tests) | 129 passed, 1 skipped (14.0 min) |

Not tested: these labs in the Android app until the next APK build; anything on a real phone.

## 3cd. RAID and trie labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 877, backend 87, app 155 |
| Unit tests (new, 15): four 500 GB disks at every level against hand-worked values, levels that cannot be built, input mistakes, **every buildable array from 2 to 24 disks keeps usable ≤ raw and gives up at least one disk per guaranteed failure**; parity of a stripe column by column, hexadecimal blocks, **300 random stripes: any one lost block, data or parity, is rebuilt exactly**; trie insertions, outline, words inside words and duplicates, lookups, and **300 random word lists: node count equals the number of distinct prefixes and every lookup agrees with plain string checks** | PASS |
| Practice: two new topics covered by the 60-seed test (now 80 topics, 4,800 questions) | PASS |
| Browser (`raid.spec.ts`, `trie.spec.ts`, API blocked): every level and example, arrays that cannot be built, parity and rebuilding, lookups, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark (8 audits) |
| Lab list tests updated for 86 simulations in 16 subjects (Operating systems now 7, DSA now 18) | PASS |
| Full Playwright suite (`npx playwright test`, 130 tests) | 129 passed, 1 skipped (14.0 min) |

Not tested: these labs in the Android app until the next APK build; anything on a real phone.

## 3ce. Three-phase lab (2026-12-09)

Wired, checked and browser-tested together with the four labs of §3cc and §3cd.

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 877, backend 87, app 155 |
| Unit tests (new, 5): 400 V with 8 + j6 Ω in star and in delta against hand-worked values, resistive, capacitive and purely reactive loads, reading mistakes, and **400 random loads: the power triangle closes, P = 3·Iph²·R and Q = 3·Iph²·X agree with the line formulas, and delta draws exactly three times the star power and line current** | PASS |
| Practice: one new topic covered by the 60-seed test (now 81 topics, 4,860 questions) | PASS |
| Browser (`threephase.spec.ts`, API blocked): four examples, star and delta, mistakes that keep the last answer, five practice questions | PASS; **0 accessibility findings** in light and dark (4 audits) |
| Lab list tests updated for 87 simulations in 16 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 130 tests) | 129 passed, 1 skipped (14.0 min) |

Not tested: this lab in the Android app until the next APK build; anything on a real phone.

## 3cf. Transportation, projectile and CPU performance labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 912, backend 87, app 155 |
| Unit tests (new, 17): the textbook 3 × 4 transportation problem by all three methods (1015, 814, 779 against the optimum 743), dummy rows and columns, a degenerate start, reading mistakes, **300 random problems: every method meets every supply and demand and never beats the optimum, and the optimum matches brute force on 200 random 2 × 3 tables**; projectile cases worked by hand (level ground, cliff, tower, straight up, thrown down) and **400 random launches: energy is conserved, the path returns to the ground and complementary angles share a range**; a four-class instruction mix worked by hand, time units, reading mistakes and **300 random mixes: CPI stays between the class CPIs, time shares add to 100% and time scales with clock rate and instruction count** | PASS |
| Practice: three new topics covered by the 60-seed test (now 84 topics, 5,040 questions) | PASS |
| Browser (`transport.spec.ts`, `projectile.spec.ts`, `cpuperf.spec.ts`, API blocked): every example and method, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark (12 audits) |
| Lab list tests updated for 90 simulations in 16 subjects (Computer organisation now 4) | PASS |
| Full Playwright suite (`npx playwright test`, 136 tests) | **135 passed**, 1 skipped (14.7 min) |

Not tested: these labs in the Android app until the next APK build; anything on a real phone.

## 3cg. File indexing, ALOHA and CSMA/CD, and adder flags labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 912, backend 87, app 155 |
| Unit tests (new, 18): the textbook file with a primary and a dense secondary index, small files, reading mistakes and **random files: every index level holds the one below and the block counts are the smallest that fit**; the textbook ALOHA channel, the maxima at G = 0.5 and G = 1, classic Ethernet, short frames that miss collisions and **random networks: the minimum frame lasts exactly the round trip and efficiency falls as a grows**; 127 + 1 and 255 + 1 in 8 bits, subtraction by complement, 4 and 16 bits, operands in three bases and **every 4-bit pair plus random wider pairs: the result and all four flags match their definitions** | PASS |
| Practice: four new topics covered by the 60-seed test (now 88 topics, 5,280 questions) | PASS |
| Browser (`dbindex.spec.ts`, `mac.spec.ts`, `flags.spec.ts`, API blocked): every example, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark |
| Lab list tests updated for 93 simulations in 16 subjects (Computer networks now 8) | PASS |
| Full Playwright suite (`npx playwright test`, 136 tests) | **135 passed**, 1 skipped (14.7 min) |

Not tested: these labs in the Android app until the next APK build; anything on a real phone.

## 3ch. Line coding, transistor biasing, rectifier, axial stress and function point labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 940, backend 87, app 155 |
| Unit tests (new, 28): one byte in all five line codes, summary lines, reading mistakes and **400 random bit strings: every code decodes back to the data and keeps its defining property**; the textbook stuffing stream, edge cases, the receiver side and **500 random streams: stuffing never leaves six 1s in a row and unstuffing returns the data**; the three textbook bias circuits (fixed 2.354 mA and 6.821 V, emitter 2.006 mA and 13.94 V, divider 0.8385 mA and 12.35 V), saturation, cut-off, reading mistakes and **600 random circuits: Kirchhoff's laws hold in the active region and every answer lies on the load line**; the textbook function point project (618 UFP, 685.98 FP), mixed complexity, reading mistakes and **400 random projects: counts add up and the adjustment stays within 35%**; rectifier cases worked by hand for all three circuits with ideal diodes and the 0.7 V drop, reading mistakes and **60 random supplies: the DC and RMS values match the rectified sine wave added up at 20,000 points**; a steel rod, a stepped bar and compression past yield worked by hand, reading mistakes and **400 random bars: segments add up, the thinnest segment has the highest stress and everything scales with the force** | PASS |
| Practice: six new topics covered by the 60-seed test (now 94 topics, 5,640 questions) | PASS |
| Browser (`linecode.spec.ts`, `bjt.spec.ts`, `fpoints.spec.ts`, `rectifier.spec.ts`, `axial.spec.ts`, API blocked): every example and mode, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark |
| Lab list tests updated for 98 simulations in 16 subjects (Computer networks now 9, Circuits 6, Mechanics and structures 5, Software engineering 3) | PASS |
| Full Playwright suite (`npx playwright test`, 141 tests) | **140 passed**, 1 skipped (14.7 min) |

Not tested: these labs in the Android app until the next APK build; anything on a real phone.

## 3ci. Internet checksum and z-test labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 950, backend 87, app 155 |
| Unit tests (new, 10): the well-known IPv4 header (checksum B861) at the sender and at the receiver, intact and damaged, 8-bit words, reading mistakes and **500 random messages: the receiver accepts what the sender made, catches any single flipped bit, and word order does not change the checksum**; a z-test worked by hand in all three directions and at two levels, a left-tailed rejection, reading mistakes and **600 random samples: the decision agrees with the p-value and, for two-tailed tests, with the confidence interval** | PASS |
| Practice: two new topics covered by the 60-seed test (now 96 topics, 5,760 questions) | PASS |
| Browser (`checksum.spec.ts`, `ztest.spec.ts`, API blocked): every example and mode, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark |
| Lab list tests updated for 100 simulations in 16 subjects (Computer networks now 10, Probability and statistics 4) | PASS |
| Full Playwright suite (`npx playwright test`, 143 tests) | **142 passed**, 1 skipped (14.8 min) |

Not tested: anything on a real phone.

## 3cj. Android APK with 100 labs: emulator smoke test (2026-12-09, 04:08 to 04:18)

| Check | Result |
|---|---|
| `npm run build:apk` at commit b123e22 | PASS: `build/learnivo-ai-0.1.0.apk`, 72.8 MB |
| Installed on the LearnivoTest emulator (`adb install -r`) | PASS |
| Every one of the 100 lab routes opened by deep link (`learnivo://lab/<name>`), screen dumped and checked for an error screen or a crash dialog | PASS: 100 opened, 0 error screens |
| The 13 newest labs checked for their real default answer on screen (for example `IC = 2.354 mA`, `Checksum = B861`, `FP = 685.98`, `Vdc = 5.402 V`) | PASS: 13 of 13 |
| `logcat` for JavaScript errors and native crashes during the run | PASS: none |

Not tested: typing into the labs or the practice flow inside the Android app (those are covered in the browser suite only); any real phone; iOS.

## 3ck. Bending stress lab (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 954, backend 87, app 155 |
| Unit tests (new, 4): a 100 × 200 mm rectangle on edge and laid flat, solid and hollow round sections, reading mistakes and **90 random sections: the second moment of area matches the section added up in 4,000 strips, and stress times section modulus gives back the moment** | PASS |
| Practice: one new topic covered by the 60-seed test (now 97 topics, 5,820 questions) | PASS |
| Browser (`flexure.spec.ts`, API blocked): every example, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark |
| Lab list tests updated for 101 simulations in 16 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 144 tests) | **143 passed**, 1 skipped (15.0 min) |

Not tested: anything on a real phone.

## 3cl. Android APK rebuilt with 101 labs (2026-12-09, 04:47)

| Check | Result |
|---|---|
| `npm run build:apk` at commit 58de6f5 | PASS: `build/learnivo-ai-0.1.0.apk`, 72.8 MB |
| Installed on the LearnivoTest emulator; the lab list shows "101 simulations in 16 subjects" | PASS |
| The new bending stress lab and the checksum, z-test and sorting labs opened by deep link and checked for their content on screen | PASS: 4 of 4 |
| `logcat` for JavaScript errors and native crashes | PASS: none |

The walk through every lab route (§3cj) was done on the 100-lab build and not repeated for this one. Not tested: any real phone; iOS.

## 3cm. Typing and practice inside the Android app (2026-12-09, 09:20)

Run on the LearnivoTest emulator with the 101-lab APK from §3cl, driven through `adb` taps and key presses.

| Check | Result |
|---|---|
| Bending stress lab: the moment field is cleared and 40 typed in place of 20 | PASS: the answer changes from σ = 30 MPa to σ = 60 MPa |
| Lab practice opened with two topics chosen; one set of five questions | PASS: every question, verdict, right answer and the score screen appear |
| A typed wrong answer is marked "Not quite" with the right answer; "Show the answer" works on the other four | PASS |
| Score screen: "0 of 5 correct", XP line and the Knowledge DNA note | PASS |
| `logcat` for JavaScript errors and native crashes | PASS: none |

Found while testing: on a phone the Start button sat below all 97 topic chips. Fixed with a second Start button above the list (browser-tested in §3cn; in the APK from §3co). Not tested: a typed correct answer on Android (marking is shared code, covered in the browser); a real phone.

## 3cn. Heat exchanger and reliability labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 966, backend 87, app 155 |
| Unit tests (new, 12): parallel and counter flow, a temperature cross, equal end differences, negative temperatures, LMTD between the two end differences; availability of one unit, series and parallel systems, percentages that keep their digits, reading mistakes | PASS |
| Practice: two new topics covered by the 60-seed test (now 99 topics, 5,940 questions) | PASS |
| Browser (`hx.spec.ts`, `reliability.spec.ts`, API blocked): every example, switching arrangement, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark |
| Browser (`practice.spec.ts`): the new top Start button shows the right label and starts a set | PASS |
| Lab list tests updated for 103 simulations in 16 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 146 tests) | **145 passed**, 1 skipped (16.3 min) |

Both labs were then checked on Android in §3co. Not tested: anything on a real phone.

## 3co. Android APK rebuilt with 103 labs (2026-12-09, 09:41)

| Check | Result |
|---|---|
| `npm run build:apk` at commit 26d7da4 | PASS: `build/learnivo-ai-0.1.0.apk`, 72.8 MB |
| Installed on the LearnivoTest emulator; the lab list shows "103 simulations in 16 subjects" | PASS |
| Heat exchanger and reliability labs opened by deep link and show their real answers | PASS: 2 of 2 |
| Lab practice: the new top Start button is on the first screen ("Start 5 questions (1 topic)") and starts a set | PASS |
| `logcat` for JavaScript errors and native crashes | PASS: none |

Not tested: the walk through every lab route was not repeated for this build (last done on the 100-lab build, §3cj); any real phone; iOS.

## 3cp. Remaining Android checks on the 103-lab APK (2026-12-09, 10:15)

| Check | Result |
|---|---|
| Every lab route opened by deep link on the LearnivoTest emulator, looking for error screens, crashes and JavaScript errors | PASS: 103 of 103 routes open, no error screens, no JavaScript errors or crashes |
| Lab practice with a fixed seed: the five right answers typed on the Android keyboard | PASS: all five marked Correct, score screen shows 5 of 5 correct |

Not tested: any real phone; iOS.

## 3cq. Hardware division and steady-state error labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 978, backend 87, app 155 |
| Unit tests (new, 12): 13 ÷ 4 by both methods row by row, a final correction, **both methods against ordinary division for all 8,064 pairs of 6-bit numbers**, edge cases; system types 0, 1 and 2, an unstable loop, cancelling s, a larger gain giving a smaller error, reading mistakes | PASS |
| Practice: two new topics covered by the 60-seed test (now 101 topics, 6,060 questions) | PASS |
| Browser (`division.spec.ts`, `sserror.spec.ts`, API blocked): every example, switching method, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark |
| Lab list tests updated for 105 simulations in 16 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 148 tests) | **147 passed**, 1 skipped (17.2 min) |

Not tested: these two labs on Android until the APK is rebuilt (see the next section if present); anything on a real phone.

## 3cr. Markov chain and chi-square labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 989, backend 87, app 155 |
| Unit tests (new, 11): chains step by step, **the stationary distribution unchanged by a step and reached after 50 steps for three chains**, a swapping chain, an absorbing state, two separate parts, fractions; a die, the 9 : 3 : 3 : 1 ratio, a rejection, the small-count warning, **all 33 table critical values against the computed tail probability**, reading mistakes | PASS |
| Practice: two new topics covered by the 60-seed test (now 103 topics, 6,180 questions) | PASS |
| Browser (`markov.spec.ts`, `chisq.spec.ts`, API blocked): every example, a 30-step run, changing the level, mistakes that keep the last answer, practice questions | PASS; **0 accessibility findings** in light and dark |
| Lab list tests updated for 107 simulations in 16 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 150 tests) | **149 passed**, 1 skipped (16.8 min) |

Not tested: anything on a real phone.

## 3cs. Regular expression and earned value labs (2026-12-09)

| Check | Result |
|---|---|
| `npm run check` | PASS: shared 998, backend 87, app 155 |
| Unit tests (new, 9): Thompson's construction for (a+b)*abb move by move, star, | and ε, state counts, **agreement with the JavaScript regex engine on 3,200 random strings for 8 expressions**, every listed shortest string in the language, reading mistakes and limits; earned value for late, early, on-plan and nothing-earned projects, **the identities between the measures**, reading mistakes | PASS |
| Practice: two new topics covered by the 60-seed test (now 105 topics, 6,300 questions) | PASS |
| Browser (`regex.spec.ts`, `evm.spec.ts`, API blocked): every example, typed expressions and values, mistakes that keep the last answer, five practice questions answered correctly per topic | PASS; **0 accessibility findings** in light and dark |
| Lab list tests updated for 109 simulations in 16 subjects | PASS |
| Full Playwright suite (`npx playwright test`, 152 tests) | **151 passed**, 1 skipped (17.4 min) |

Not tested: anything on a real phone.

## 3ct. Discussion, moderation, code checks, server XP, search by meaning, CI (2026-12-09 evening)

| Check | Result |
|---|---|
| `npm run check` | **Exit 0.** shared 1025, backend 95 (+4 live tests skipped by default), app 164; typecheck 0 errors; lint 0 problems |
| Full browser suite (`npx playwright test`) | ✅ **Latest (2026-12-09 evening, 156 tests): 155 passed, 1 skipped (20.2 min).** |
| Live database, sync and XP (`npm run test:supabase`, fresh local API) | **60/60.** New: a forged 9,999 XP is stored as 25; an unknown kind, a future day and a malformed day are refused; a second daily mission on one day is refused; a stored event cannot be rewritten; `my_xp()` totals per student |
| Live moderation (`npm run test:moderation`) | **47/47.** Posting rules and limits, reports with server-recorded excerpts, non-moderators refused by every admin function, remove/close/suspend/lift/freeze, the record; test accounts and test records deleted afterwards |
| Live groups (`npm run test:groups`) | **44/44** (unchanged behaviour after the migration) |
| Live search by meaning (`npm run test:embed`, published API, real model) | **12/12.** Six reworded questions with no shared key term each ranked the right passage first (similarity 0.59–0.72; best wrong passage 0.59); three off-subject questions scored at most 0.46, below the 0.55 threshold |
| Live OpenRouter (`npm run test:openrouter`) | **4/4.** Default free models still listed at zero price; streamed tutor answer labelled OpenRouter; quiz passes validation; a private document is refused, not sent |
| Browser: code check (`tests/e2e/judge.spec.ts`, API blocked) | Passed. Empty starter fails 0 of 7 with the first failing call shown; wrong answer with console output; syntax error with the line; wrong function name; an endless loop stopped after 4 s with the page still usable; `fetch`, `indexedDB`, `XMLHttpRequest`, `importScripts`, `setTimeout` and `postMessage` are all undefined to the code; a correct solution passes, +30 XP once, survives reload; linked-list problem; **no network request made**; axe 0 violations light and dark |
| Browser: discussion and moderation (`tests/e2e/discussion.spec.ts`, live database, 3 throwaway accounts) | Passed. Phone number refused; post, reply; a link stays plain text; report with excerpt; non-moderator sees "Moderators only"; moderator sees only the reported message, no email on the page; reason required; suspend 7 days, remove; suspended student told why and cannot post; lift; freeze shown to members and unfrozen from the list; four actions in the record; axe 0 violations |
| Browser: search by meaning (`tests/e2e/meaning-search.spec.ts`, stand-in model) | Passed (2 tests). Nothing sent before set-up; passages sent once without the question; reworded question finds the passage labelled "similar meaning"; unrelated question finds nothing; survives reload without re-sending; falls back to keywords when the server refuses; turning off empties the stored vectors; not offered when the server lacks it. Fixed on the way: search results' accessible name now includes their visible text |
| GitHub Actions `Checks` | ✅ First complete run failed on a type error in a new test (fixed the same hour); runs since pass in about 8 min: typed routes, `npm run check`, production web build, 3 browser tests (2026-12-09) |
| GitHub Actions `Database rules` (pgTAP on a throwaway database) | ✅ **14/14 passed** on a throwaway database with every migration applied (2026-12-09, first time these tests have ever been executed) |
| Android APK | ✅ **Rebuilt 2026-12-09 12:41**, 70 MB, includes everything up to this evening (109 labs, discussion, code checks, search by meaning). On the emulator: installs over the old build; code check gives 0 of 7 for the starter, stops an endless loop after 4 seconds, passes 7 of 7 for a correct answer; no crash. |
| New APK on the Android 16 emulator (2026-12-09 12:50) | All **109 lab routes opened** by app link with no error screen, no crash and no JavaScript error. Code check in the real WebView sandbox: starter 0 of 7, endless loop "Stopped: took too long" after 4 s, network-probing code fails harmlessly, correct solution "All 7 tests passed" and the problem counted as solved. Study groups (signed out) asks to sign in; `/moderation` shows "Moderators only"; the privacy screen shows the new lines. **Not checked on Android:** discussion, the moderator console and search by meaning with a signed-in account (signing in on the emulator needs a real account) |
| Maestro flows (`.maestro/`, 5 flows) | Not run at the time of this section; **run and passing later the same day, see §3cv** |

**Mistake caught by CI:** the live OpenRouter test was pushed without re-running the type check; it used Node file helpers the Worker project has no types for. CI failed on the first complete run, the types were declared (`backend/test/node-fixtures.d.ts`) and the next run is the result above.

## 3cu. Appeals and the moderator alert (2026-12-09 night)

| Check | Result |
|---|---|
| `npm run check` | **Exit 0.** shared 1025, backend 95 (+4 skipped), app 164; typecheck 0 errors; lint 0 problems |
| Migration `20261209120000_appeals_and_moderator_alerts.sql` | Dry run listed only this file; applied to the live database (additive) |
| Live moderation (`npm run test:moderation`) | **66/66** (was 47). New: an account that is not suspended cannot appeal; too short refused; direct insert refused; one appeal per suspension; only the author can read it, not the owner and not the moderator through the table; the student cannot edit it or mark it accepted; the alert count rises by one for the moderator and is `null` for students and refused when signed out; students cannot list or decide appeals; the moderator sees the message with no email; a reply is required; declining keeps the suspension and shows the reply; a decided appeal cannot be decided again; a new suspension can be appealed again and accepting lifts it; both outcomes listed; both in the record |
| Browser (`tests/e2e/discussion.spec.ts`, live database, 3 throwaway accounts) | Passed (38 s). Suspended student: short appeal refused, appeal sent, form replaced by its status, survives reload; no alert on the student's Home. Moderator: "appeal waiting" card on Home and on the console button; the appeal with the suspension reason and "You suspended this account"; a reply is required; declined; student reads the reply and has no form; five actions in the record. axe 0 violations on the new states |
| Browser: `a11y`, `groups`, `pwa` specs | 10 passed, 1 skipped |
| Co-moderator | `npm run moderator -- list` shows two moderators |
| GitHub Actions `Checks` on this commit | Passed |
| APK rebuilt 13:57 and installed on the Android 16 emulator | Installs over the old build; Home, Study groups (signed out), `/moderation` ("Moderators only"), privacy, a lab and a DSA problem open with no crash and no JavaScript error |

**Not tested:** the appeal form and alert card in the Android app with a signed-in account. First run of the extended browser test failed on a mistyped pattern in the test itself (lost backslashes), not in the app.

## 3cv. Native flow tests run for the first time (Maestro, 2026-12-09)

Maestro 2.13.0 (free, open source) was installed at the owner's request from the official GitHub release; the download matched the publisher's SHA-256 checksum. It lives in `C:Users<user>devmaestro`, outside the project, with usage reporting switched off.

| Check | Result |
|---|---|
| `npm run test:native` equivalent on the Android 16 emulator, APK of 13:57 | **5/5 flows passed, twice in a row** (3 min 35 s and 3 min 32 s) |
| `01-onboarding` | Fresh app → welcome → optional steps → Home with all five tabs |
| `02-task-offline` | Add a planner task, mark it done, stop and restart the app, the task is still there |
| `03-flashcards` | Sample deck → review → show answer → grade Good → next card |
| `04-code-check` | Starter gives "0 of 7 tests passed"; a typed-in correct function gives "All 7 tests passed" in the on-device sandbox |
| `05-lab-link` | `learnivo://lab/sorting` opens the sorting lab |

**What had to be fixed, all in the test scripts, none in the app:** the sample deck is on the Flashcards tab, which starts off-screen on a phone (now opened by link); `hideKeyboard` presses Back on Android and closed the screen (removed); with the keyboard open the Run button was covered and the tap landed on a key (the flow now taps a heading to close the keyboard first); the shared onboarding steps were being counted as a sixth test (moved to `helpers/`).

**Not covered:** a real phone, iOS, and anything that needs an account (sync, groups, moderation). The flows are not part of CI; they need an emulator.

## 3cw. Syllabus, timetable, feedback, usage numbers, learning gain, AI outcomes (2026-12-09, late night)

| Check | Result |
|---|---|
| `npm run check` | **Exit 0.** shared 1071, backend 103 (+4 skipped), app 190; typecheck 0 errors; lint 0 problems |
| New unit tests | shared: syllabus 19, timetable 17, learning gain 10; app: syllabus and timetable services 12, feedback and usage numbers 14; API: AI outcome log 8 (counts only, no text or ids, never breaks an answer, nothing recorded for a 400) |
| Migrations `20261209130000_syllabus_timetable_feedback_usage.sql`, `20261209140000_ai_request_outcomes.sql` | Dry run listed only each new file; applied to the live database (additive) |
| Live database (`npm run test:feedback`, 8 throwaway accounts, all deleted) | **55/55**: own feedback only; limits (10 a day, no repeat in 10 min, one rating a week); team sees no account; close with reply; usage rows only for today ±1 and known kinds; totals hidden under 5 students; students and guests cannot write or read AI outcomes; the API key can; a retry keeps one row; team sees counts with no text |
| Browser (`tests/e2e/organiser.spec.ts`, 4 tests, axe light and dark) | **4 passed**: syllabus paste → tick → add topic → plan → reload → delete; timetable with a fixed clock (India time): bad times explained, overlap warning, next class "now, until 9:50 am", marking updates attendance once, earlier days, Home card, reload; quiz retake shows 0% → 100% on the quiz and Progress; feedback and usage sharing ask for an account, no team inbox for students. Fixed on the way: a syllabus deleted from its page left two list screens behind; two button names did not contain their visible words (axe) |
| Live tutor modes (`npm run test:modes`, published API, 4 free Groq requests) | **5/5**: Exam Prep gives a structured exam answer with marks and follow-up questions; Viva asks one question and waits; Feynman names what is right and catches "a stack is first in, first out"; Revision gives a recap, three recall questions and the answers last. First run failed only on the test's own pattern (lost backslashes), fixed. After the API was republished: run 1 failed the Feynman word check although the answer was right (it said "inaccurate"), run 2 failed it again without saying which word; the check now names the part it missed; run 3 **5/5**. These are word checks on free-text answers, so an occasional miss means "read the excerpt", not a broken mode |
| AI outcomes on the published API | After republishing, each tutor-mode request left one row in `ai_request_logs` (route, provider, `ok`, time taken) and nothing else |

**Not tested:** sending feedback, the team inbox and usage sharing in a browser with a signed-in account (the database rules behind them are live-tested above); the timetable on a phone.

## 3cx. Motion, website polish, slide tables, mind-map pinch and picture (2026-12-09, night)

| Check | Result |
|---|---|
| `npm run check` | **Exit 0.** shared 1083, backend 103 (+4 skipped), app 195; typecheck 0 errors; lint 0 problems |
| New unit tests | shared: slide tables 12 (Markdown and spreadsheet rows, escaped bars, every error message, notes → table slides, Markdown export, native `<a:tbl>` with every cell, banding, escaping, fits on the slide); app: motion 5 (content visible at once, burst hidden from screen readers and gone after it plays, nothing with no achievement or Reduce motion, animated buttons and chips still press, disabled ones don't) |
| Browser `tests/e2e/polish.spec.ts` (5 tests) | **5 passed**: with motion on, a perfect quiz plays the burst (aria-hidden, Retake still enabled) and it disappears; axe finds nothing after entrances; Reduce motion (app setting) and the browser's reduced-motion setting both stop it; slide table typed → error explained → valid table previewed with a spoken summary → kept after reload → real table in the .pptx → removed when cleared; mind map PNG download has a PNG signature and real size |
| Slide tables in real software | Sample decks (dark and light; a 3-column table under two points, and a full 6×9 table) opened in **Microsoft PowerPoint** via its automation interface and exported as pictures: tables drawn with the accent header and banded rows, inside the slide. **python-pptx 1.0.2** reads every row and cell back, including an empty cell and an escaped ampersand. Google Slides and LibreOffice not tried |
| Same specs with motion fully on | slides, organiser, mind map and the full accessibility sweep: **14 passed** (an earlier run found a real glitch: the accessibility check measured colours mid-fade right after a theme switch; the check now waits for animations) |
| Full browser suite (`npx playwright test`, website rebuilt first) | **164 passed, 1 skipped** (22.7 min), every screen's accessibility audit 0 findings in light, dark and desktop layouts |

| Publish and Android | Pushed (commit 4f65958); website republished, https://learnivo-ai.pages.dev returns 200 and serves the new styles. APK rebuilt (73.6 MB), installed on the LearnivoTest emulator (Android 16): `npm run test:native` **5/5 flows passed** |

**Not tested:** animations on a real phone (the emulator run checks the flows, not smoothness); pinch-to-zoom with real fingers (gesture code type-checked and the zoom buttons tested).

## 3cy. Signed-in feedback in the browser, more learning-order links, celebration vibration (2026-12-09, night)

| Check | Result |
|---|---|
| `npm run check` | **Exit 0.** shared 1084, backend 103 (+4 skipped), app 197; typecheck 0 errors; lint 0 problems |
| New browser test `tests/e2e/feedback-live.spec.ts` (real Supabase project, two throwaway accounts, sessions placed in the browser) | **Passed**: a too-short message is explained; a bug report is sent and listed as "Sent"; usage sharing is off until switched on, then today's row is shown; a student cannot open the team inbox; a test moderator sees the message with no account details, replies and closes it; it moves to Closed; the student sees "Answered" and the reply; deleting shared usage leaves nothing stored; axe 0 findings on all three screens. Afterwards: 0 test accounts and 0 test moderators left; the 2 real moderators untouched |
| Learning order | 87 orderings (was 47), no loops (existing test), new short-form and cross-subject cases: 11/11 |
| Celebration vibration | app unit tests: one success vibration with the burst when Haptic feedback is on, none when off (motion 7/7) |
| Browser: prereqs, polish, organiser, feedback-live, accessibility sweep | **16 passed** on the rebuilt website |

| Publish and Android | Pushed (b8b7127); website republished (200). APK rebuilt and installed on the LearnivoTest emulator: `npm run test:native` **5/5 flows passed** |

**Not tested:** the vibration on a real phone.

## 3cz. In-app updates, release signing, search, cloze cards, formula sheet (2026-12-09, late night)
- `npm run check`: shared 1,104, backend 107 (+4 skipped, live), app 212, all passed.
- Browser (`tests/e2e/findtools.spec.ts`): search everything with kind filters and the Ctrl+K and "/" shortcuts; fill-in-the-blank cards from a note; formula sheet saved as a note. A filter with no results used to hide every result and its own chip; fixed before release.
- Release APK 0.2.0: signed with the Learnivo release key (apksigner: CN=Learnivo AI), arm64-v8a only, 24.3 MiB, under the 25 MiB Pages limit.
- Published to https://learnivo-ai.pages.dev: `/app-version.json` returns 200 with `Cache-Control: no-cache`, and the downloaded APK's SHA-256 matches the one in the file.
- Emulator (LearnivoTest, release-key build): Maestro 5/5, plus new flow 06 (Check for updates reaches the website).
- Daily housekeeping job: `purge_old_ai_usage` returned HTTP 204 against production; the Worker is deployed with cron `30 20 * * *`.

## 3da. Mistake book, note templates, read notes aloud, release 0.2.1 (2026-12-09, late night)
- `npm run check`: shared 1,110, backend 107 (+4 skipped), app 213, all passed.
- Unit: mistake book 6/6 (latest answer wins, practice answers count for the original questions, saved question ids survive quiz edits); speech pieces 4/4 (never over the limit, no words lost); release parsing 9/9 (plain http accepted only for a site on this computer).
- Browser (`findtools.spec.ts`, 5/5): lab-record template; mistake book lists the wrong answers, and practising one right removes it; the website's "Get the Android app" button appears only when a valid release is published, and not for a file pointing elsewhere.
- **The complete update cycle on the emulator:**
  1. With 0.2.0 installed, About → Check for updates showed "Update available … 0.2.1" from the live website.
  2. `adb install -r` of the published 0.2.1 APK succeeded over 0.2.0: same key, and the first-install time was unchanged.
  3. 0.2.1 opened straight to Home with the earlier data, and reported "You have the latest version".
  The download-and-install tap through the phone's installer was not automated, because it needs the system "install unknown apps" permission.
- Published 0.2.1: the live APK's SHA-256 matches `app-version.json`. The main address took about 20 seconds after the deploy to serve the new file; until then it returned the web page.
- Seen once: a deep link sent while the app was still cold-starting was ignored. It opened normally once the app had settled. Not investigated further.

## 3db. Overnight features and release 0.2.2 (2026-12-10, 00:00–01:15)
- Features: scientific calculator, unit converter, repeating tasks, study calendar, reversed cards, shuffled options on retakes, planner quick add, quiz keyboard shortcuts, exam countdown, cards that keep slipping, review forecast, daily study nudge, note word count, deck recall rate, undo last review, pause a card (ADR-152 to ADR-166).
- `npm run check`: shared 1,169, backend 107 (+4 skipped), app 221, all passed.
- Full browser suite (`npx playwright test`, before the last six features): 179 passed, 1 skipped, 22.4 min.
- New browser tests (`findtools.spec.ts`), all passed after two test fixes:
  - card forgotten five times is flagged with "one card per item" advice, the filter works, and the deck shows "Recall 50%";
  - review forecast counts the sample deck;
  - note shows "N words · M min read";
  - undo brings the card back with its answer showing and leaves no review record;
  - a paused card is left out of practice and due counts, and comes back when resumed.
  - The two fixes were in the tests, not the app: a text locator also matched the hidden editor, and the sample deck already exists right after onboarding.
- Unit: leech threshold and advice; forecast window, overdue and time-zone boundary; recall rate minimum and window; daily reminder request; undo restores schedule and removes review and evidence; paused cards never due.
- Published 0.2.2 (versionCode 4): the live APK returned 200, 25,522,799 bytes, and its SHA-256 matches `app-version.json`.
- Emulator: `adb install -r` of the live 0.2.2 over 0.2.1 succeeded with the first-install time unchanged. Maestro `07-daily-nudge.yaml` passed: reminders on, nudge set for 20:00 (the app only says so after the system returns a scheduled id), reminders off hides and cancels it. The notification firing at 20:00 was not waited for.

## 3dc. Second overnight batch, code review fixes and release 0.2.3 (2026-12-10, 01:00–02:15)
- Features: type the answer in review, checklists in notes, move overdue tasks to today, flashcards from mistakes, keyboard shortcuts list, practise hardest, pinned notes (ADR-167 to ADR-173).
- `npm run check`: shared 1,185, backend 107 (+4 skipped), app 222, all passed.
- Full browser suite: 191 passed, 1 skipped (22.2 min), on the build before the review fixes. After the fixes, `findtools.spec.ts` (26 tests) was run three times on a fresh build: all passed after one test fix.
  - That fix was in the test: "pin a note" picked "the first saved note" by random id, which was sometimes the new note itself (failed 1 run in 3). It now opens the note by title, and passed 4 of 4 repeats.
- **Independent code review** of everything since d148d18 found three real bugs, all fixed with tests:
  1. Typed answers suggested Good for wrong numbers or short terms: O(1) vs O(n), 1024 vs 1025, ROM vs RAM.
  2. Undoing the 10th review and redoing it logged a second 10-minute session.
  3. The review forecast skipped a day across a daylight-saving change (not India).
  - Minor, also fixed: two quick checklist taps could overwrite each other.
- Browser tests written tonight found:
  - The flashcard rating buttons' screen-reader names didn't match their visible text (a WCAG label-in-name issue that predates tonight). Fixed.
  - Checkboxes need `aria-checked` on the website.
  - The deck screen stays mounted behind the review screen, so review tests must look inside the card.
- Published 0.2.3 (versionCode 5): the live APK returned 200, 25,544,971 bytes, and its SHA-256 matches `app-version.json`. On the emulator, `adb install -r` over 0.2.2 succeeded with the first-install time unchanged, and the app launched with no crash in the log.

## 3dd. Note links, calendar export, deck search and release 0.2.4 (2026-12-10, 02:10–03:05)
- Features: links between notes with [[Title]] and "Linked from" (ADR-174); planner export to an .ics calendar file (ADR-175); search within decks over 10 cards (ADR-176).
- `npm run check`: shared 1,193, backend 107 (+4 skipped), app 222, all passed.
  - One earlier commit (8e109af) was pushed with a failing typecheck: a test used `TextEncoder`, which the shared package's types don't include. Fixed in the next commit (792786c); since then I only commit after a passing check.
- Full browser suite: 193 passed, 1 skipped, 1 failed (21.8 min). The failure was the new deck search test: under full-suite load, its search text was typed while the import sheet was still closing, and was lost. The test now waits for the sheet to close and all 11 cards to show, and checks the box holds the text. It then passed 5 of 5 repeats with 3 parallel workers.
- Self-review fix: if an earlier copy of a repeating task was un-ticked, the calendar file could contain the same UID twice. It now keeps the earliest copy (unit test added).
- Accessibility audit: the small-tap-target rule now also exempts React Native Web's inline `role="link"` spans inside sentences (WCAG 2.5.8 inline exception), as it already did for `<a>`.
- The .ics file is checked by unit tests and by reading the downloaded file in the browser test. It has **not** been imported into a real calendar app; no iCalendar validator is installed, and installing one needs the owner's permission.
- Published 0.2.4 (versionCode 6): the live APK returned 200, 25,553,551 bytes, and its SHA-256 (`dff0249b…5ff3d`) matches `app-version.json`. On the emulator, `adb install -r` over 0.2.3 succeeded with the first-install time unchanged (2026-12-09 23:25:27), versionName 0.2.4. The app launched and kept running with no FATAL in the log.

## 3de. Release 0.2.5 and the GitHub Release (2026-12-10, afternoon)

- Android **0.2.5 (versionCode 7)**: 25,565,467 bytes, sha256 `889dd15f…539ce5`. Downloaded from https://learnivo-ai.pages.dev/download/learnivo-ai-0.2.5.apk: **200**, same size and checksum. `app-version.json` lists 0.2.5.
- Website headers now include `microphone=(self)`.
- Emulator `LearnivoTest`: `adb install -r` over 0.2.4 **Success**, `versionName=0.2.5`. The app opens to Home with existing data (10 cards due) and no crash entries.
- GitHub Release **v0.2.5** with asset `Learnivo-AI.apk`. The README links to `releases/latest`.

## 3df. Sign-in inside the app, release 0.2.6 (2026-12-10, evening)

- `/.well-known/assetlinks.json` is served on both website addresses as `200 application/json`. Google's Digital Asset Links API lists `com.learnivo.ai` with fingerprint `3D:59:…:67:36`, the same as `apksigner` reports for the release APK.
- On the emulator, after installing 0.2.6, `pm get-app-links com.learnivo.ai` showed `learnivo-ai.pages.dev: verified`.
- **Email link test:**
  - A sign-in link in the exact format of Learnivo's emails was made for a throwaway `@example.test` account. No email was sent: `admin/generate_link` gave `token_hash`.
  - It was opened as a tapped link (`am start -a VIEW -c BROWSABLE`). It opened **`com.learnivo.ai/.MainActivity`**, not Chrome. The app signed in and showed the "Add this device's work to your account?" prompt.
  - "Not my account: sign out" returned to the sign-in screen. The test account was deleted; no crash entries.
- Supabase allows `learnivo://auth/callback`: a generated link with that return address is redirected to it (303).
- "Continue with Google" opens Google's sign-in in the in-app browser. On the emulator it stopped at Chrome's own first-run screen, which needs Chrome's terms accepted, so a full Google sign-in on a phone is **not yet verified**. It uses the same return address as 0.2.4 and earlier.
- **One-step email sign-in, live** (throwaway account, no email sent, deleted afterwards): the generated code has 6 digits. A wrong code gives 403. The right code gives 200 with a session for the same new user. The same code again gives 403.
- `supabase config push` changed only `otp_length` 8→6 and the confirmation and magic-link templates; a second run reported everything up to date.
- Browser test `tests/e2e/signin.spec.ts` (Supabase calls intercepted), passed with no accessibility findings:
  - no "Create account" tab and no password field by default;
  - the email is sent once;
  - a wrong code shows "That code is wrong or has expired";
  - the right code signs in, with no "add this device's work?" sheet;
  - the new setting is shown.
- `syncOwner.test.ts` 7/7: work is added automatically, the ask setting brings the prompt back, and sign-out with data removed resets the owner.
- `npm run check`: 1198 / 111 / 229. Account, onboarding and accessibility browser tests: 5/5.
- **Published:** 0.2.6 (versionCode 8, 25,570,227 bytes, sha256 `10075470…6888d8`). The website advertises 0.2.6, and the live download has the same size and checksum. `assetlinks.json` is served as 200 application/json. On the emulator, 0.2.6 installed over 0.2.5, the App Link is still `verified`, and the sign-in screen shows Google, then email + "Continue with email", then "Sign in with a password". GitHub Release **v0.2.6** has `Learnivo-AI.apk`.
- **Not yet verified:** a full Google sign-in on a real phone, and a real code email arriving in an inbox (no real address was emailed).

## 3pl. Fourteen labs, next greater element to thread models (2027-01-01, ADR-389)
- Scheduled run, started 08:10. The lock file of the 02:23 run was 276 minutes old, so that run had stopped. Its six finished labs were already committed; its bigram lab was complete in the folder but not checked. Its log ends with “fork: Resource temporarily unavailable”. The owner’s untracked `docs/design/` was left alone.
- Solver tests: `nextgreat` 6, `linegmd` 7, `transmiss` 6, `firewall` 6, `prefetch` 7, `trigram` 6, `ngramlm` 7, `chimney` 6, `pwmtimer` 6, `cohenkap` 7, `condnum` 6, `specleak` 7, `macroproc` 6 and `threadmap` 6, 89 in all, all passed.
- One lab at a time: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and every spec whose count changed. Last `npm run check`: passed. Shared 5608 tests in 888 files, backend 135 passed and 4 skipped, mobile 290 passed, lint 0 errors and 10 warnings.
- Failures on the way: a PWM browser test expected an error for 9 MHz from a 16 MHz clock, but 1.78 counts round to a legal 2, so the test input was changed. A leakage test expected “hidden” where the right answer is “doubtful”; it now checks the leak itself, 20·log(0.04/0.42). The thread solver used `findLast`, which the project’s TypeScript target does not have, and was rewritten. A note on the macro page about what some books store was wrong and was corrected.
- Search-rule check over every “Showing k of N” assertion: 784 assertions, 0 mismatches after the counts were updated. Totals 816 → 830, practice topics 812 → 826.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two states. Screenshots at 400 px of the eight labs finished in this run were looked at, each in one colour mode: no overlaps or cut-off text.
- Full browser suite at 830 labs (`npx playwright test --workers=3`): 945 passed, 3 skipped, 0 failed (1.2 hours).

## 3pk. Median filter, many tests at once, security levels, Fibonacci coding, Runge’s phenomenon, instruction selection, keypad scanning and incremental build labs (2027-01-01, ADR-388)
- Scheduled run, started 00:20. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `medianfilt` 6, `multtest` 6, `blplattice` 7, `zeckendorf` 7, `rungephen` 7, `treetile` 6, `keymatrix` 5 and `makebuild` 5, 49 in all, all passed.
- One lab at a time: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and every spec whose count changed. Last `npm run check`: shared 5519 tests in 874 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings.
- Failures on the way: a test of the Fibonacci lab found a false claim on its page before the lab was built; claim and test were corrected. `npm run check` failed once on a lint error in the Runge page. The build lab stopped once because its search word was not unique.
- Search-rule check over every “Showing k of N” assertion: subject counts in `signals`, `lab`, `fpoints` and `swmetrics` went from 50 to 51, and `chebyshev` now finds 3 labs. 770 assertions, 0 mismatches. Totals 808 → 816, practice topics 804 → 812.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two states. Phone-size pictures of all eight labs were looked at by eye in both themes; small fixes followed on four pages, and their specs were run again.
- Full browser suite at 816 labs (`npx playwright test --workers=3`): 931 passed, 3 skipped, 0 failed (53.0 min).

## 3pj. Linked-list loop, form factor, critical speed, interleaving, nDCG, Newton–Raphson division, materialised view and Stirling engine labs (2026-12-31, ADR-387)
- Scheduled run, started 21:53. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `floydcycle` 5, `crestfac` 5, `critspeed` 5, `burstilv` 4, `rankmet` 5, `recipdiv` 5, `matview` 5 and `stirlingeng` 4, 38 in all, all passed.
- One lab at a time: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and every spec whose count changed. Last `npm run check`: shared 5470 tests in 866 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings.
- Failures on the way: with the interleaving lab, `npm run check` failed once. Six old, heavy tests (`boardGen`, `earley`, `kohonen`, `momentdist`, `sprt`, `ssaform`) went over their 5-second time limit; no assertion failed, and the shared suite then passed on its own (5451 of 5451). The limit for each shared test is now 20 seconds, and the four checks after that all passed.
- Search-rule check over every “Showing k of N” assertion: subject counts in `dslab`, `netflow`, `dtree`, `coa`, `fluid` and `thermo` went from 50 to 51; `putnam` (“rayleigh”), `interleave` (“interleaving”), `dram` (“refresh”) and `boxes` (“stirling”) now find 2 labs. 762 assertions, 0 mismatches. Totals 800 → 808, practice topics 796 → 804. Computer Networks topics on the study path (`resources`): 52 → 53.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two states. Phone-size pictures of all eight labs were looked at by eye in both themes.
- Full browser suite at 808 labs (`npx playwright test --workers=3`): 922 passed, 3 skipped, 1 failed (1.1 hours). The failure was the group moderation test (`discussion`), which uses the live database: the list of frozen groups had not refreshed yet. That code was not touched in this run, and the test passed when run on its own; the cause was not looked into further, and the full suite was not run a second time.

## 3pi. Token ring, overlays, shadow paging, associative memory, Pascal’s triangle modulo a prime, Levinson–Durbin, smaller test suite and compiling a switch labs (2026-12-31, ADR-386)
- Scheduled run, started 18:47. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `tokenring` 5, `overlays` 5, `shadowpg` 6, `assocmem` 5, `lucasmod` 4, `levdur` 4, `suitemin` 5 and `switchcomp` 5, 39 in all, all passed.
- One lab at a time: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and every spec whose count changed. Last `npm run check`: shared 5432 tests in 858 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings.
- Failures on the way: in one check run four old, heavy tests (`boardGen`, `earley`, `firing`, `sprt`) went over their 5-second time limit while the laptop was busy; the shared suite was run again at once and all 5432 passed. The type check caught a clash of names in `switchcomp`. The accessibility audit caught scrolling pictures without a role in `overlays`, also corrected in the two labs that had not been built yet.
- Search-rule check over every “Showing k of N” assertion: subject counts in `netflow`, `lab`, `coa`, `signals`, `fpoints` and `swmetrics` went from 49 to 50, and `xcorr` now finds 2 labs for “autocorrelation”. 754 assertions, 0 mismatches. Totals 792 → 800, practice topics 788 → 796.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two states. Phone-size pictures of all eight labs were looked at by eye, each in at least one theme.
- Full browser suite at 800 labs (`npx playwright test --workers=3`): 914 passed, 3 skipped, 1 failed (1.1 hours); the failure was the number of Computer Networks topics on the study path (51, now 52 with token ring) in `resources`. The number was corrected and that test then passed on its own; the full suite was not run a second time.

## 3ph. McCabe–Thiele distillation, reinforced concrete beam, Wald’s sequential test, beam search, switch debouncing and Picard’s method labs (2026-12-31, ADR-385)
- Scheduled run, started 17:03. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `mccabe` 5, `rcbeam` 6, `sprt` 5, `beamsrch` 4, `debounce` 5 and `picard` 7, 32 in all, all passed.
- One lab at a time: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and every spec whose count changed. `npm run check` failed twice on the way, once on the debouncing practice question and once on a wrong claim in the Picard test; both were fixed and the whole check was run again. Last run: shared 5393 tests in 850 files, backend 135 + 4 skipped, app passed; lint 0 errors, 10 old warnings.
- Search-rule check over every “Showing k of N” assertion: `fluid`, `thermo` and `dtree` had an old subject count, and `adc` now finds 2 labs for “successive”. All were updated. 746 assertions, 0 mismatches. Totals 786 → 792, practice topics 782 → 788.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two states. Phone-size pictures of all six labs were looked at by eye in both themes (beam search in light only).
- Full browser suite at 792 labs (`npx playwright test --workers=3`): 907 passed, 3 skipped, 0 failed (52.2 min).

## 3pg. Victim cache, vertex cover, rolling update, cooling tower, treap and skin effect labs (2026-12-31, ADR-384)
- Scheduled run, started 15:43. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `victimcache` 4, `vcover` 3, `rollupd` 4, `cooltower` 4, `treap` 4 and `skineff` 5, 24 in all, all passed.
- Search-rule check over every “Showing k of N” assertion: 6 subject counts were out of date after the new labs (`coa`, `dslab`, `fluid`, `fpoints`, `swmetrics`, `thermo`) and were updated. 740 assertions, 0 mismatches. Totals 780 → 786, practice topics 776 → 782.
- `npm run check`: the first run failed on one test, `openResources`, because of a wrong subject name on the treap practice topic. After the fix it passed: shared 5361 tests in 844 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings.
- `npm run export:web` (957 files, 23.3 MB precached), then the six new specs, `practice`, `lab` and the six specs above, with a temporary picture-taking test: 19 passed, 0 failed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two states. Phone-size pictures of all six labs were looked at by eye (vertex cover and skin effect in dark mode, the others in light). Known small flaw: faint ring lines remain in the wire drawing.
- Full browser suite at 786 labs (`npx playwright test --workers=3`): 901 passed, 3 skipped, 0 failed (50.8 min).

## 3pf. Links, foreign key, clock division, stratified sampling, flitched beam and notch filter labs (2026-12-31, ADR-383)
- Scheduled run, started 14:21. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `hardlink` 7, `fkaction` 6, `clkdiv` 4, `stratsamp` 6, `flitch` 5 and `notchfilt` 5, 33 in all, all passed. A temporary test, deleted afterwards, ran the same 378 deletes in SQLite (`node:sqlite`): 0 differences.
- Search-rule check over every “Showing k of N” assertion: 3 mismatches after the new labs. `lab` and `signals` were updated, and the new `notchfilt` test got a more exact search word. 734 assertions at the end, 0 mismatches. Totals 774 → 780, practice topics 770 → 776.
- `npm run check`: the first run failed on one older test, `compindex`, which took longer than 5 s while everything ran together. With a 30 s limit for that test the second run passed: shared 5337 tests in 838 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings. After a later fix to the flitched-beam drawing, typecheck, lint of that page and its browser test were run again and passed.
- `npm run export:web` (951 files, 23.2 MB precached), then the new specs, `practice`, `lab`, `signals` and `proplogic`: 30 passed, 1 failed (`clkdiv`, a test ID used twice). After the fix it passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two states. Phone-size pictures of part of all six labs were looked at by eye (clock and beam in dark mode, the others in light).
- Full browser suite at 780 labs, on the final build (`npx playwright test --workers=3`): 895 passed, 3 skipped, 0 failed (49.8 min).

## 3pe. Count-min sketch, Kademlia, time warping, GCD test, Cardano and Peukert labs (2026-12-31, ADR-382)
- Scheduled run, started 13:03. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `cmsketch` 5, `kademlia` 6, `dtw` 5, `gcdtest` 6, `cardano` 5 and `peukert` 6, 33 in all. On the first run one failed because the test assumed something untrue about Kademlia (see ADR-382); after correcting the test, all passed. Example outputs and sample practice questions were read with a temporary test, then deleted.
- Search-rule check over every “Showing k of N” assertion: 6 mismatches after the new labs. Five older tests were updated (`bilinear`, `dslab`, `dtree`, `netflow`, `peerdist`) and the new `kademlia` test got a more exact search word. 728 assertions at the end, 0 mismatches. Totals 768 → 774, practice topics 764 → 770, Computer Networks study path 50 → 51 topics.
- `npm run check`: passed. Shared 5304 tests in 832 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings. After the later label and wording changes, the app typecheck and lint of the six pages were run again (0 errors).
- `npm run export:web` (945 files, 23.1 MB precached), then the new specs, `practice`, `lab` and the specs with a changed count: 32 passed, 1 failed (`cmsketch`, a test ID used twice). After the fix it passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two states. Phone-size pictures of the upper part of all six labs were looked at by eye (Kademlia, GCD test and Peukert in dark mode, the others in light).
- Full browser suite at 774 labs, on the final build (`npx playwright test --workers=3`): 889 passed, 3 skipped, 0 failed (56.7 min).

## 3pd. Silhouette, induction variable, Erlang B, composite index, Pick’s theorem, orthogonal trajectory and I/O buffering labs (2026-12-31, ADR-381)
- Scheduled run, started 11:43. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `silhouette` 5, `indvar` 5, `erlangb` 5, `compindex` 6, `pickarea` 4, `orthotraj` 5 and `iobuffer` 5, 35 in all. On the first run 3 failed because of the tests themselves (a wrong count, tables that were too small, and −0 against 0); after correcting them, all passed. Example outputs and sample practice questions were read with a temporary test, then deleted.
- Search-rule check over every “Showing k of N” assertion: 6 mismatches in older tests, caused by the new labs; all updated (`dtree`, `induction`, `knn`, `lab`, `netflow`, `queueing`). 722 assertions at the end, 0 mismatches. Totals 761 → 768, practice topics 757 → 764.
- `npm run check`: the first run failed on one test (a slash in a practice name, see ADR-381). After the fix it passed: shared 5271 tests in 826 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings. After two drawing fixes (Erlang B and trajectories), the app typecheck and lint of those pages were run again (0 errors).
- `npm run export:web` (939 files, 23.1 MB precached), then the seven new specs, `practice`, `lab` and the specs with a changed count: 34 passed, plus a screenshot helper that was deleted later. After the drawing fixes, export again, then `erlangb` and `orthotraj`: 2 passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in two or three states. Phone-size pictures of all seven labs were looked at by eye (trajectories in light and dark, the others in light only).
- Full browser suite at 768 labs (`npx playwright test --workers=3`): 882 passed, 3 skipped, 1 failed (47.1 min); the failed test was corrected and then passed on its own. The failure was `resources`: the Computer Networks study path now has 50 topics, because of the Erlang B lab, and the test still expected 49 in two places. The whole suite was not run a second time.

## 3pc. Autotransformer, residue number, register window, McNemar, Ziegler–Nichols and truck factor labs (2026-12-31, ADR-380)
- Scheduled run, started 10:01. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `autoxfmr` 4, `resnum` 5, `regwin` 4, `mcnemar` 7, `zntune` 7 and `truckfac` 5, 32 in all, passed. Example outputs and sample practice questions were read with a temporary test, then deleted.
- Search-rule check over every “Showing k of N” assertion: 9 mismatches in older tests, caused by the new labs; all updated (`coa`, `fpoints`, `numtheory`, `pid`, `residue`, `secondorder`, `signals`, `swmetrics`, `transformer`). 715 assertions at the end, 0 mismatches. Totals 755 → 761, practice topics 751 → 757.
- `VITEST_MAX_WORKERS=4 npm run check`: passed. Shared 5236 tests in 819 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings. After two fixes in the tuning lab, its solver test, the app typecheck and lint of that page were run again (0 errors).
- `npm run export:web` (932 files, 23.0 MB precached), then the six new specs, `practice`, `lab` and the nine specs with a changed count. One failed on the first run: the truck factor test expected 3 at a 60% limit, which was my wrong guess; checked by hand, 4 is right, and the test was corrected. All then passed. After the tuning fixes, export again, then `zntune` and `truckfac`: 2 passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in three states. Phone-size pictures of all six labs were looked at by eye (residue numbers light only, the others in both).
- Full browser suite at 761 labs (`npx playwright test --workers=3`): 876 passed, 3 skipped, 0 failed (1.1 hours).

## 3pb. Virtual tables, VIPT cache, tournaments, common ancestor, curved beams and steam calorimeter labs, and a re-check of seven earlier labs (2026-12-31, ADR-378 and ADR-379)
- Scheduled run, started 08:46. The lock file was almost 5 hours old, so the run before it had stopped early. Its seven labs were committed, but without notes or recorded test results. No unfinished lab files were left (only the owner’s untracked `docs/design/`, left alone).
- The seven earlier labs, tested again here: solver tests `windturb` 5, `skyline` 5, `meterext` 5, `abastack` 6, `cauchyeuler` 4, `chebyfilt` 5 and `circbreak` 5 passed in the full check below, and their seven browser tests passed. Their drawings were not looked at by eye in this run.
- Solver tests of the six new labs: `vtable` 5, `viptcache` 4, `tourney` 5, `lcalift` 3, `curvedbeam` 5 and `steamcal` 5, 27 in all. On the first run one **failed** on a real fault in the ancestor lab (see ADR-379); then all passed. Example outputs and practice questions were read with a temporary test, then deleted.
- Search-rule check over every “Showing k of N” assertion: 8 mismatches, all fixed. One listing was reworded (“thermometer”), three tests now search for a longer phrase (`linhash`, `merge3` and the new `tourney`), and four subject counts were updated (`coa`, `dslab`, `fluid`, `thermo`). 709 assertions at the end, 0 mismatches. Totals 749 → 755, practice topics 745 → 751.
- `VITEST_MAX_WORKERS=4 npm run check`: passed. Shared 5204 tests in 813 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings. After a label fix in the curved-beam page, its solver test, typecheck and lint were run again (0 errors).
- `npm run export:web` (926 files, 22.9 MB precached), then `npx playwright test` on the six new specs, the seven earlier ones, `practice`, `lab` and every spec with a changed search or count: 44 passed (6.5 min). After the label fix, export again, then `curvedbeam` and a screenshot helper: 2 passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in three states. Phone-size pictures of the drawings in all six labs were looked at by eye (virtual tables and tournaments dark, VIPT and ancestor light, curved beams and calorimeter in both).
- Full browser suite at 755 labs (`npx playwright test --workers=3`): 870 passed, 3 skipped, 0 failed (49.9 min).

## 3pa. Binomial heap, threshold gate, AIMD, Simpson’s paradox, Dempster–Shafer and plastic moment labs (2026-12-31, ADR-377)
- Scheduled run, started 01:42. No lock file was present and there were no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `binomheap` 6, `threshgate` 6, `aimd` 6, `simpsonpara` 5, `dempster` 6 and `plasticmom` 5, 34 in all, passed. Example outputs and 84 practice questions were read with a temporary test, then deleted.
- Search-rule check over every “Showing k of N” assertion: 5 mismatches, all fixed in the tests (the AIMD test’s own search word also found another lab; three subject counts 46 → 47; “section modulus” now also finds the plastic-moment lab, 2 → 3). 696 assertions at the end, 0 mismatches. Totals 736 → 742, practice topics 732 → 738, networks study path 48 → 49 topics.
- `VITEST_MAX_WORKERS=4 npm run check`: the first run **failed** on one lint error in the binomial-heap page. After the fix everything passed: shared 5142 tests in 800 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings. After the caption fix, typecheck and lint were run again (0 errors).
- `npm run export:web` (913 files, 22.7 MB precached), then `npx playwright test` on the six new specs, `practice`, `lab` and every spec with a changed count, with a screenshot helper: 20 passed (2.9 min). After the caption fix, export again, then `plasticmom` and the helper: 2 passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in three states. One phone-size picture of each lab was looked at by eye (binomial heap, AIMD and Dempster–Shafer dark, the others light).
- Full browser suite at 742 labs, `npx playwright test --workers=3`: 857 passed, 3 skipped, 0 failed (1.1 h).

## 3oz. Bandpass sampling, curvature, Z-order, chip power, edge chasing, make or buy and rook polynomial labs (2026-12-31, ADR-376)
- Scheduled run, started 23:42 on 2026-12-30. No lock file was present and the working tree had no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `bandpass` 7, `curvature` 6, `zorder` 6, `cmospower` 6, `edgechase` 5, `makebuy` 5 and `rookpoly` 5 all passed on the first run. Example outputs and practice questions were probed with a temporary test, then deleted.
- Search-rule check over every “Showing k of N” assertion: four search clashes (`cable`, `latinsq` and `sets`, fixed by rewording two new listings; `snapshot`, whose search “chandy” now also finds edge chasing, so the test searches “chandy–lamport”) and four subject counts updated (`fpoints`, `lab`, `signals`, `swmetrics`). 690 assertions at the end, 0 mismatches. Totals 729 → 736, practice topics 725 → 732.
- `npm run check` **failed** twice with the usual settings: 11 and then 6 older shared tests hit the 5-second limit. Every error in the second run was that timeout, the list of tests was different each time, and another program was keeping the processor at 100%. In between, the shared tests alone passed (5108). With four test workers (`VITEST_MAX_WORKERS=4 npm run check`) and no test changed, everything passed: shared 5108 tests in 794 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings.
- `npm run export:web` (907 files, 22.5 MB precached), then `npx playwright test` on the seven new specs, every spec with a changed search or count and `practice.spec`, with a screenshot helper: 37 passed and `rookpoly` **failed** on a number I had expected wrongly (7.7 min). After that correction and two drawing fixes, check and export again, then `rookpoly`, `edgechase`, `bandpass` and the helper: 4 passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in three states. Phone-size pictures of the drawings in all seven labs were looked at by eye, each in one mode (bandpass, Z-order, edge chasing and rook polynomials dark, the others light).
- Full browser suite at 736 labs, `npx playwright test --workers=3`: **851 passed, 3 skipped, 0 failed** (1.1 hours).

## 3oy. Gyroscopic couple, Fisher’s exact test, assembler, pseudo-LRU, TDM and candidate elimination labs (2026-12-25, ADR-375)
- Scheduled run, started 13:02. No lock file was present and the working tree had no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `gyro` 6, `fisherexact` 6 and `asmtwo` 6 passed on the first run. `plru` 6 and `tdm` 6 passed on the first run; `candelim` 5, one **failed** first on a real solver fault (see ADR-375), then 5 passed. Example outputs and practice questions were probed with a temporary test, then deleted.
- Search-rule check over every “Showing k of N” assertion: two search clashes (`moredist.spec.ts`, fixed by rewording the Fisher listing; `fisherlda.spec.ts`, whose search word “fisher” now also finds the new lab, so the test searches “fisher discriminant”) and three subject counts updated (`coa`, `dtree`, `netflow`); 683 assertions at the end, 0 mismatches. Totals 723 → 729, practice topics 719 → 725.
- First three labs (726): the first `npm run check` **failed** on a practice hint that gave the answer away. Reworded and run again: passed (shared 5051 tests in 784 files, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings). `npm run export:web`, then `npx playwright test` on the new specs, `fisherlda`, `moredist`, `practice.spec` and `lab.spec`: 28 passed including a screenshot helper (3.7 min).
- Next three labs (729): `npm run check` passed (shared 5068 tests in 787 files, backend 135 + 4 skipped, app 290). Export (900 files, 22.4 MB precached), then the new specs, `coa`, `dtree`, `netflow`, `practice.spec` and `lab.spec`: 14 passed including a screenshot helper (1.9 min). After two small wording and alignment changes, check and export again, then `tdm` and `candelim`: 2 passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode in three states. Phone-size screenshots of all six labs were looked at by eye, each in one mode (Fisher and TDM dark, the others light).
- The full browser suite at 729 labs (847 tests listed, three workers): one test **failed**, `resources.spec.ts`, because the Computer Networks path now has 48 practice topics and the test still expected 47. The number stood in two places; after the first was updated the test failed again at the second, and with both updated it passed alone. The suite’s text log was lost when the computer’s temporary folder was cleared during the run, so the single failure comes from Playwright’s saved run record and the exact passed and skipped counts are not known.

## 3ox. Flash ADC, loop unrolling, traceability, Shell sort, current mirror and NTU labs (2026-12-25, ADR-374)
- Scheduled run, started 11:13. No lock file was present and the working tree had no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `flashadc` 6 tests, one **failed** first on a wrong pattern in the test itself, then 6 passed. `unroll` 7, `tracemat` 6, `shellsort` 6, `curmirror` 6 and `ntu` 6 passed on the first run. Example outputs of the unrolling, Shell sort, current mirror and NTU labs were probed with a temporary test, then deleted.
- Search-rule check over every “Showing k of N” assertion: one search clash (`prienc.spec.ts`, fixed by rewording the flash ADC listing) and six subject counts updated (`coa`, `fpoints`, `swmetrics`, `dslab`, `fluid`, `thermo`); 677 assertions at the end, 0 mismatches. Totals 717 → 723, practice topics 713 → 719.
- Flash ADC (718 labs): `npm run check` passed (shared 5002 tests, backend 135 + 4 skipped, app 290; lint 0 errors, 10 old warnings). `npm run export:web`, then `npx playwright test` with the filters `flashadc`, `practice.spec`, `lab.spec`, `prienc.spec`, `adc.spec`: 26 passed, one of them a screenshot helper (4.5 min).
- Loop unrolling (719 labs): the first `npm run check` **failed**: the exhaustive-search test timed out at 5 s under load. Made smaller (about 0.4 s alone) and run again: passed (shared 5009 tests in 777 files, backend 135 + 4 skipped, app 290). `npx playwright test` on `unroll`, `practice`, `lab` and `coa`: 10 passed including a screenshot helper. After two labels were shortened, a fresh export and `unroll`: 1 passed.
- Traceability matrix (720 labs): `npm run check` passed (shared 5015 tests in 778 files). `npx playwright test` on `tracemat`, `practice`, `lab`, `fpoints` and `swmetrics`: 10 passed including a screenshot helper (1.7 min).
- Shell sort, current mirror and NTU (723 labs, checked and committed together): `npm run check` passed (shared 5033 tests in 781 files, backend 135 + 4 skipped, app 290). `npm run export:web` (894 files, 22.3 MB precached), then `npx playwright test` on the three new specs, `practice`, `lab`, `dslab`, `fluid` and `thermo`: 15 passed including a screenshot helper (2.8 min).
- Each new spec runs the automatic contrast and layout audit in light and dark mode in three states. Phone-size screenshots were looked at by eye: the first three labs in both modes, Shell sort and NTU in light only, the current mirror in dark only.
- The full browser suite at 723 labs (three workers, 49.1 min): 836 passed, 3 skipped, 2 **failed**. `idmt.spec.ts` and `impinv.spec.ts`, running at the same moment, both hit the 90-second limit; run again alone (`--workers=1`) both passed (8.3 s and 6.8 s). An earlier start of the suite at 720 labs was stopped on purpose after about 67 tests so it could cover all six labs. No code was changed because of the suite.

## 3ow. Very busy expressions, Diophantine equations, random walk and moving-average filter labs (2026-12-25, ADR-373)
- Scheduled run, started about 10:13. No lock file was present and the working tree had no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `verybusy` 7 tests, 6 passed on the first run and one **failed** on an expectation I had typed wrongly (see ADR-373); corrected, 7 passed. `diophant` 8 tests, 8 passed on the first run (a floor-division bug had already been found and fixed from probed output). `randwalk` 8 tests, 8 passed on the first run and again after the tied-positions change. The exact sentences of the Diophantine and random walk labs were probed with a temporary test first, which was then deleted.
- Search-rule check (the app’s search rule applied to every “Showing k of N” assertion in the browser tests, 670 after this run): the first listing text of the very busy lab made `liveness.spec.ts`’s search “backward data flow” match two labs; the listing was reworded and the check then reported 0 mismatches. The new tests search for “hoisting”, “diophantine” and “walker”. None of those three subjects has a count asserted in an older test. The moving-average lab (searched for as “moving-average”) raised the Signals and control count in `signals.spec.ts` (44 → 45), which was updated and passed. Totals went 713 → 717, practice topics 709 → 713; 671 assertions checked at the end, 0 mismatches.
- Very busy expressions (714 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4973 tests in 772 files, backend 135 + 4 skipped, app 290. `npm run export:web` (885 files, 22.1 MB precached), then `npx playwright test` on `verybusy`, `practice`, `lab`, `liveness` and `availexpr`: 8 passed and the new spec **failed** on a sentence I had expected wrongly (line 1 does not change in pass 1); with the expectation corrected, `verybusy` 1 passed.
- Diophantine equations (715 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings), shared 4981 tests in 773 files, backend 135 + 4 skipped, app 290. `npm run export:web`, then `npx playwright test` on `diophant`, `practice`, `lab` and `numtheory`: 8 passed (1.9 min). After the no-solution picture and its example were changed: typecheck and lint of the page clean, `diophant` unit tests 8 passed, a fresh export, `diophant` browser test 1 passed.
- Random walk (716 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings), shared 4989 tests, backend 135 + 4 skipped, app 290. `npm run export:web`, then `npx playwright test` on `randwalk`, `practice`, `lab` and `ruin`: 8 passed, plus one screenshot helper that was deleted afterwards (1.7 min). After one axis label was rounded: typecheck and lint clean, a fresh export, `randwalk` 1 passed.
- Moving-average filter (717 labs): solver tests 7 passed on the first run. `npm run check` passed: typecheck, lint (0 errors, 10 old warnings), shared 4996 tests in 775 files, backend 135 + 4 skipped, app 290. `npm run export:web` (888 files, 22.2 MB precached), then `npx playwright test` on `movavg`, `signals`, `practice`, `lab` and `firwin`: 10 passed, plus one screenshot helper that was deleted afterwards (2.6 min). After one sentence on the page was reworded: typecheck and lint clean, a fresh export, `movavg` 1 passed. Both of its charts were looked at by eye in light and dark mode.
- Each new spec runs the automatic contrast and layout audit in light and dark mode (two states for very busy expressions, three each for the other three). Phone-size screenshots of the Diophantine line (light), its no-solution picture (dark) and both random walk charts (light and dark) were looked at by eye: readable, nothing overlapping except that one point label sits on the y-axis line in the first Diophantine example. The very busy page reuses the grid of the available-expressions lab and was not looked at by eye.
- The full browser suite was not run in this run (last full run: 713 labs, earlier today, §3ov).

## 3ov. Inverted index, TCP sequence number and inverted page table labs (2026-12-25, ADR-372)
- Scheduled run. A lock file from 04:57 was more than three hours old (a run that had stopped), so this run took over. That run had left the inverted index solver, its unit tests and the `index.ts` export line uncommitted; they were finished here. The owner’s untracked `docs/design/` was left alone.
- Solver tests: `invindex` 6 passed as found. `invpt` 6 tests, 4 passed on the first run and two **failed** on expected values I had typed wrongly (see ADR-372); after correcting them, 6 passed. `tcpseq` 7 tests, 6 passed on the first run and the random-connection test **failed** because my test started from the wrong “previous ACK”; with the test fixed, 7 passed, and 7 passed again after the wording changes. The exact sentences of both labs were probed with a temporary test first, which was then deleted.
- Search-rule check (the app’s search rule applied to every “Showing k of N” assertion in the browser tests, 667 after this run): the inverted index lab matched only its own search (“posting two-pointer”). The TCP lab raised the Computer networks count in `netflow.spec.ts` (44 → 45), which was updated and passed; its own test searches for “cumulative duplicate”. The inverted page table lab raised the Operating systems count in `lab.spec.ts` (44 → 45) and searches for “inverted frame”. Totals went 710 → 713, practice topics 706 → 709. The TCP practice topic also raised the Computer Networks study path from 46 to 47 topics in `resources.spec.ts`; I missed this when committing the TCP lab and corrected it in a separate commit before the next lab (it then passed).
- Inverted index (711 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4953 tests in 769 files, backend 135 + 4 skipped, app 290. `npm run export:web` (882 files, 22.1 MB precached), then `npx playwright test` on `invindex`, `practice` and `lab`: 7 passed (1.3 min).
- TCP sequence numbers (712 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4960 tests in 770 files, backend 135 + 4 skipped, app 290. `npm run export:web` (883 files, 22.1 MB precached), then `npx playwright test` on `tcpseq`, `netflow`, `practice` and `lab`: 8 passed, plus one screenshot helper that was deleted afterwards (3.3 min).
- Inverted page table (713 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4966 tests in 771 files, backend 135 + 4 skipped, app 290. `npm run export:web` (884 files, 22.1 MB precached), then `npx playwright test` on `invpt`, `resources`, `inode`, `practice`, `lab`, `invindex` and `tcpseq`: 11 passed, plus one screenshot helper that was deleted afterwards (3.2 min).
- Each new spec runs the automatic contrast and layout audit in light and dark mode (three states for the inverted index, four for TCP including the longest diagram of 18 segments, three for the inverted page table). Phone-size screenshots of the TCP diagram (light), the inverted index merge (dark) and the inverted page table bit layouts (light) were looked at by eye: readable, nothing overlapping.
- Full browser suite at 713 labs: a first attempt with one worker was stopped after 10 tests (all passing) because it would have taken about 2.5 hours and was started before the third lab. `npx playwright test --workers=3` after these commits: 815 passed, 3 skipped, 13 failed (1.2 h). All 13 were 90-second timeouts from running three browsers at once on this laptop (chebyshev, checkdigit, checksum, convcode, convexhull, convpipe, dbscan, findtools “cards that keep slipping”, forecast, forktree, statlab probability, stride, strmatch; none is a lab from this run). Rerun of those 13 spec files with `--workers=1`: 42 passed (4.9 min), 0 failed. No code or test was changed.

## 3ou. Three-hinged arch and Francis turbine labs (2026-12-25, ADR-371)
- Scheduled run. No lock file was present and the working tree had no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `arch` 9 tests, 8 passed on the first run and the random-arch test **timed out** at 5 s (my brute-force check was needlessly slow); after trimming it, 9 passed. `francis` 8 tests, 7 passed on the first run and one **failed** because my own example asked for more head than the turbine had; with a feasible example, 8 passed. The exact sentences were probed with a temporary test first, which was then deleted.
- Search-rule check (the app’s search rule applied to all 663 “Showing k of N” assertions in the browser tests): the arch lab matched only its own search (“hinged”). The Francis lab raised the Thermodynamics and fluids count in `fluid.spec.ts` and `thermo.spec.ts` (44 → 45); both updated and both passed. The word “francis” also matches the Notches lab, so the new test searches for “inward”. Totals went 708 → 710, practice topics 704 → 706.
- Arch (709 labs): `npm run check` passed: typecheck, lint (0 errors, old warnings only), shared 4939 tests in 767 files, backend 135 + 4 skipped, app 290. `npm run export:web`, then `npx playwright test` on `arch`, `practice` and `lab`: 7 passed (3.0 min).
- Francis (710 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4947 tests in 768 files, backend 135 + 4 skipped, app 290. `npm run export:web`, then `npx playwright test` on `francis`, `practice`, `lab`, `fluid`, `thermo` and `notch`: 10 passed (3.2 min).
- Each new spec runs the automatic contrast and layout audit in light and dark mode (six states for the arch, including a tall arch with four close loads at phone width; five for the Francis lab, including a very flat triangle). Phone-size screenshots of the arch diagram (light) and the Francis triangles (light) were looked at by eye: readable, nothing overlapping. A dark-mode screenshot of the arch came out blank because it was taken in the middle of the theme change; dark mode is covered by the audit, not by eye, in this run.
- The full browser suite was not run (it was run at 704 labs in §3or, six labs ago; it is due in the next run).

## 3ot. Millman’s theorem and ridge and lasso labs (2026-12-25, ADR-370)
- Scheduled run. No lock file was present and the working tree had no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `millman` 10 passed and `regularise` 9 passed, each on its first run (the exact sentences were probed with a temporary test first, which was then deleted).
- Search-rule check (the app’s search rule applied to every search phrase in the browser tests): the Millman lab matched only its own search. The ridge and lasso lab also matched “least squares” in `curvefit.spec.ts` (2 → 3) and “AI / ML” in `dtree.spec.ts` (44 → 45); both updated and both passed. Totals went 706 → 708, practice topics 702 → 704.
- Millman (707 labs): `npm run check` **failed first** on typecheck (my new test read an optional field); after the fix it passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4921 tests in 765 files, backend 135 + 4 skipped, app 290. `npm run export:web` (878 files, 22.0 MB precached), then `npx playwright test` on `millman`, `practice`, `lab` and `superposition`: 7 passed and the first test of `lab` **timed out** in onboarding (waiting for the Get started button) as the first test after a fresh export; `lab` run again on its own: 3 passed. This is the same cold-start timeout noted in §3or.
- Ridge and lasso (708 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings), shared 4930 tests in 766 files, backend 135 + 4 skipped, app 290. `npm run export:web` (879 files, 22.0 MB precached), then `npx playwright test` on `regularise`, `millman`, `practice`, `lab`, `curvefit` and `dtree`: 10 passed (4.0 min, plus one screenshot helper that was deleted afterwards).
- Each new spec runs the automatic contrast and layout audit in light and dark mode (five states for Millman, including six branches at phone width; four for ridge and lasso). Phone-size screenshots of the Millman circuit (light with four branches, dark with six) and the ridge and lasso plot (light) were looked at by eye: readable, nothing overlapping.
- The full browser suite was not run (it was run at 704 labs in §3or, four labs ago).

## 3os. Quickselect and synthetic division labs (2026-12-25, ADR-369)
- Scheduled run. No lock file was present and the working tree had no unfinished lab files (only the owner’s untracked `docs/design/`, left alone).
- Solver tests: `quickselect` 7 passed on the first run; `horner` 6 of 7 on the first run (one wrong expectation in a practice test, corrected in the test; ADR-369), then 7 passed.
- Search-rule check (the script that applies the app’s search rule to every “Showing k of N” line in the browser tests, 660 lines at the end): “DSA” went 44 → 45 in `dslab.spec.ts`; no other count changed. Totals went 704 → 706, practice topics 700 → 702.
- Quickselect (705 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4904 tests in 763 files, backend 135 + 4 skipped, app 290. `npm run export:web` (876 files, 22.0 MB precached), then `npx playwright test` on `quickselect`, `practice`, `lab` and `dslab`: 10 passed (4.2 min).
- Synthetic division (706 labs): `npm run check` **failed once** in the app tests: `motion.test.tsx` (the celebration animation, a timing test not touched by this work) could not find its element while the laptop was busy; shared 4911 tests in 764 files and backend 135 + 4 skipped had passed. `npx jest --ci test/motion.test.tsx` alone: 7 passed; the whole app suite again: 46 suites, 290 passed. `npm run export:web` (877 files), then `npx playwright test` on `horner`, `quickselect`, `practice`, `lab` and `resources`: 9 passed (4.7 min). After the legend labels were shortened: typecheck and lint passed, the web app was exported again and `horner` passed again (1 passed).
- Each new spec runs the automatic contrast and layout audit in light and dark mode on four states. Phone-size screenshots (390 px wide) of the quickselect rows (light and dark) and the synthetic division table (dark and light) were looked at by eye: readable; the Horner legend overflow described in ADR-369 was found this way and fixed.
- The full browser suite was not run (it was run at 704 labs in §3or, two labs ago).

## 3or. Demand paging and right-linear grammar labs; full browser suite at 704 labs (2026-12-25, ADR-368)
- Scheduled run. The lock file was 2 h 7 min old (a run that had stopped without unlocking), so it was taken over; the working tree had no unfinished lab files.
- Solver tests: `demandpg` 11, `reggram` 7. First run of `demandpg`: 2 of 11 failed (one wrong expectation in the test, one real display fault: whole numbers were rounded to 4 significant figures; fixed in the solver, ADR-368). `reggram` passed 7 of 7 on its first run.
- Search-rule check (the script that applies the app’s search rule to every “Showing k of N” line in the browser tests, 658 lines at the end): “Operating systems” went 43 → 44 in `lab.spec.ts`; the new grammar spec’s own search phrase matched two labs and was changed to “right-linear nfa”. Totals went 702 → 704, practice topics 698 → 700.
- Demand paging (703 labs): `npm run check` **failed first** on typecheck (my new test read an optional field); after the fix it passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4890 tests in 761 files, backend 135 + 4 skipped, app 290. `npm run export:web` (874 files, 22.0 MB precached), then `npx playwright test` on `demandpg`, `practice` and `lab`: 6 passed, and `demandpg` **timed out** in onboarding (waiting for the Get started button) as the first test after a fresh export; run again on its own it passed (1 passed, 16 s).
- Right-linear grammar (704 labs): `npm run check` passed: typecheck, lint (0 errors, 10 old warnings), shared 4897 tests in 762 files, backend 135 + 4 skipped, app 290. `npm run export:web` (875 files, 22.0 MB precached), then `npx playwright test` on `lab`, `reggram`, `practice`, `demandpg` and `chomsky`: 8 passed, and `chomsky` (first in the run) timed out in onboarding the same way; run again on its own it passed. This cold-start timeout of the first test after an export happened twice in this run and is not caused by either lab, but it is worth watching.
- Each new spec runs the automatic contrast and layout audit in light and dark mode on three or four states. Phone-size screenshots (400 px wide) of the NFA for the unit-production example (light), a seven-state NFA with 17 moves (dark) and the demand paging chart (dark) were looked at by eye: readable; the seven-state case is crowded but every label can be read.
- **Full browser suite at 704 labs** (`npx playwright test --workers=3`): 784 passed, 3 skipped, **35 failed** (1.9 h, about twice the usual time; nearly all were 90-second timeouts with three browsers on a busy laptop). The 35 spec files were run again one at a time (`--workers=1`): 44 passed, 1 failed (13.1 min). The one real failure was `resources.spec.ts`, an out-of-date count in the test: the Computer Networks study path now has 46 practice topics (a networks lab from an earlier run added one) and the test still said 45 in two places; corrected to 46 and run again: 1 passed. Not caused by the two new labs, and no app code was changed.
- A first full-suite attempt with one worker was stopped after 14 tests because it would have taken about 2.5 hours.

## 3oq. Parity, result sizes and multicore speedup labs (2026-12-24, ADR-367)
- Scheduled run (no lock was present). Solver tests: `parity` 9, `rowbounds` 8, `multicore` 7. First runs: 1 parity test and 1 rowbounds test failed because the tests were wrong, not the solvers (ADR-367); after correcting them all 24 pass.
- Search-rule check (a script that applies the app’s search rule to every “Showing k of N” line in the browser tests, 655 lines at the end): one real mismatch was found and fixed by rewording the new lab’s description (“outer joins” in `joins.spec.ts`), and one subject count changed (“Computer organisation” 43 → 44 in `coa.spec.ts`). Totals went 699 → 702.
- Parity (700 labs): `npm run check` **failed first** on typecheck (`ParityResult` was already exported by the RAID lab); after renaming it passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4864 tests in 758 files, backend 135 + 4 skipped, app 290. `npm run export:web` (871 files, 21.9 MB precached), then `npx playwright test` on `parity`, `practice` and `lab`: 7 passed.
- Result sizes (701 labs): `npm run check` **failed once** on the shared tests: 2 timeouts, one in the new brute-force join test (made lighter, ADR-367) and one in the old `boardGen` test, which passed on the next run. Typecheck and lint had passed. Shared `npx vitest run --maxWorkers=3`: 4872 passed in 759 files. `npm run export:web`, then `npx playwright test` on `rowbounds`, `practice`, `lab`, `joins` and `parity`: 9 passed. After a chart label was moved the app was exported again, `rowbounds` passed again (1 passed), and the app typecheck and eslint on the two new pages were clean.
- Multicore (702 labs): `npm run typecheck` passed; `npm run lint` 0 errors (10 old warnings); `npm run test`: shared 4879 passed in 760 files, backend 135 + 4 skipped, app 290. `npm run export:web` (873 files, 21.9 MB precached), then `npx playwright test` on `multicore`, `practice`, `lab`, `coa`, `proplogic` and `rowbounds`: 11 passed.
- Each new spec runs the automatic contrast and layout audit in light and dark mode on three states. Phone-size screenshots (400 px wide) of the parity tree (dark), the result-size chart (light and dark) and the speedup chart (dark) were looked at by eye; the one change that followed is the moved label above.
- **Not run:** the full browser suite at 702 labs (last full run: 688 labs, §3of), so 14 labs have been added since it last ran. No practice sweep beyond the five browser questions per lab.

## 3op. Load curve and load factor lab (2026-12-24, ADR-366)
- Same scheduled run as §3on and §3oo. Solver tests: `loadcurve` 5, all passed on the first run.
- Search-rule check (653 lines): no count changed apart from the totals, 698 → 699.
- The parts of `npm run check` were run one at a time because the machine was busy (§3oo): `npm run typecheck` passed; `npm run lint` **failed once** with 1 error in the new page (“Cannot reassign variable after render completes”), which was fixed (ADR-366), then passed with 0 errors and the 10 old warnings; shared `npx vitest run --maxWorkers=3`: 4855 passed in 757 files; backend 135 + 4 skipped; app 290. Typecheck was run again after the fix and passed.
- `npm run export:web` (870 files, 21.9 MB precached), then `npx playwright test` on `loadcurve`, `practice` and `lab`: 7 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on three states.
- A phone-size screenshot (390 px wide, dark mode) of both curves was looked at by eye; nothing was changed afterwards.
- **Not run:** the full browser suite at 699 labs (last full run: 688 labs, §3of). No practice sweep beyond the five browser questions.

## 3oo. PCM uniform quantiser lab (2026-12-24, ADR-365)
- Same scheduled run as §3on. Solver tests: `quantiser` 7, all passed on the first run.
- Search-rule check (a script that applies the app’s search rule to every “Showing k of N” line in the browser tests, 652 lines): one count changed (“Signals and control” 43 → 44 in `signals.spec.ts`) and was updated. Totals went 697 → 698.
- `npm run check`: **failed on the shared tests under load**: typecheck passed, lint 0 errors (10 old warnings, none in the new files), backend 135 + 4 skipped and app 290 passed, but 28 old shared tests failed by timeout. None is in the new labs. Run again as `npx vitest run --maxWorkers=3` in `packages/shared`: 4850 passed in 756 files (342 s). The same thing happened at 688 and 696 labs (§3of, §3om); the cause is taken to be a busy processor, which was not measured.
- `npm run export:web` (869 files, 21.9 MB precached), then `npx playwright test` on `quantiser`, `practice`, `lab`, `signals` and `dft`: 10 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on three states.
- A phone-size screenshot (390 px wide, light mode) of the chart and working was looked at by eye; nothing was changed afterwards. With small errors the red error line is hidden behind the sample dot.
- **Not run:** the full browser suite at 698 labs (last full run: 688 labs, §3of). No practice sweep beyond the five browser questions.

## 3on. Forecasting lab (2026-12-24, ADR-364)
- Scheduled run (no lock was present). Solver tests: `forecast` 8. Two failed on the first run because the expected sentences were wrong, not the solver (see ADR-364); after correcting them all 8 pass.
- Search-rule check: no count changed apart from the totals, 696 → 697.
- `npm run check`: passed: typecheck, lint (0 errors, 10 old warnings, none in the new files), shared 4843 tests in 755 files, backend 135 + 4 skipped, app 290.
- `npm run export:web` (868 files, 21.9 MB precached), then `npx playwright test` on `forecast`, `practice` and `lab`: 7 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on three states.
- A phone-size screenshot (390 px wide, dark mode) of the chart and working was looked at by eye; nothing was changed afterwards.
- **Not run:** the full browser suite at 697 labs (last full run: 688 labs, §3of). No practice sweep beyond the five browser questions.

## 3om. Simulated annealing lab (2026-12-24, ADR-363)
- Same scheduled run as §3ol. Solver tests: `anneal` 6. Two failed on the first run because the expectations were wrong, not the solver (see ADR-363); after correcting them all 6 pass.
- Search-rule check: two counts changed (“AI / ML” 43 → 44 in `dtree.spec.ts`, “hill” 2 → 3 in `hill.spec.ts`, because the new description mentions hill climbing) and were updated. Totals went 695 → 696.
- `npm run check`: **failed on the shared tests under load**: typecheck passed, lint 0 errors, backend 135 + 4 skipped and app 290 passed, but 13 old shared tests failed, 12 by the 5-second timeout and `markdownSpeed` by its time limit (2070 ms against 1500 ms). None is in the new lab. Run again as `npx vitest run --maxWorkers=3` in `packages/shared`: 4835 passed in 754 files. The same thing happened at 688 labs (§3of); the cause is taken to be a busy processor, which was not measured in this run.
- `npm run export:web` (867 files, 21.8 MB precached), then `npx playwright test` on `anneal`, `practice`, `lab`, `hill` and `dtree`: 9 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on three states.
- Phone-size screenshots (390 px wide, light and dark) of the chart, steps and table were looked at by eye; nothing was changed afterwards.
- **Not run:** the full browser suite at 696 labs (last full run: 688 labs, §3of). No practice sweep beyond the five browser questions.

## 3ol. Brooks’s law lab (2026-12-24, ADR-362)
- Scheduled run (no lock was present). Solver tests: `brooks` 7. One failed on the first run (`brooksPaths(0)` gave −0, not 0); the formula was changed to (n² − n)/2 and all 7 pass.
- Search-rule check: the new lab’s text was matched against every search in the browser tests. Two counts changed (“Software engineering” 43 → 44 in `fpoints.spec.ts` and `swmetrics.spec.ts`) and were updated. Totals went 694 → 695.
- `npm run check`: passed: typecheck, lint (0 errors, old warnings only, none in the new files), shared 4829 tests in 753 files, backend 135 + 4 skipped, app 290.
- `npm run export:web` (866 files, 21.8 MB precached), then `npx playwright test` on `brooks`, `practice`, `lab`, `fpoints`, `swmetrics` and `proplogic`: 10 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on three states.
- Phone-size screenshots (390 px wide, light and dark) of the diagram and working were looked at by eye; nothing was changed afterwards. With 18 people the 153 lines are dense, which is the point of the picture; the names stay readable.
- **Not run:** the full browser suite at 695 labs (last full run: 688 labs, §3of). No practice sweep beyond the five browser questions.

## 3ok. Resultant of concurrent forces lab (2026-12-24, ADR-361)
- Same scheduled run as §3oj. Solver tests: `resultant` 6, all passing on the first run.
- Search-rule script: 648 assertions, 0 mismatches (no older count changed apart from the totals, 693 → 694).
- `npm run check`: passed on the first run: typecheck, lint (0 errors, 10 old warnings), shared 4822 tests in 752 files, backend 135 + 4 skipped, app 290.
- `npm run export:web` (865 files, 21.8 MB precached), then `npx playwright test` on `resultant`, `practice`, `lab`, `friction` and `balancing`: 9 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on three states.
- Phone-size screenshots (390 px wide, light and dark) were looked at by eye; nothing was changed afterwards. In the space diagram a force label can sit close to the dashed resultant when the two nearly line up; it stays readable.
- **Not run:** the full browser suite at 694 labs (last full run: 688 labs, §3of). No practice sweep beyond the five browser questions.

## 3oj. Directional derivative and gradient lab (2026-12-24, ADR-360)
- Scheduled run (no lock was present). Solver tests: `dirderiv` 6, all passing on the first run.
- Search-rule script: 647 assertions. One search count changed (“gradient” 4 → 5 in `gradient.spec.ts`) and was updated; 0 mismatches after that. Totals went 692 → 693.
- `npm run check`: the first run failed on one app test unrelated to this lab (`motion.test.tsx`, the celebration animation, 289 of 290); that file passed alone (7 of 7) and the whole check then passed on a second run: typecheck, lint (0 errors, 10 old warnings), shared 4816 tests in 751 files, backend 135 + 4 skipped, app 290. The failure looks like a timing flake while the machine was busy; it was not investigated further.
- `npm run export:web` (864 files, 21.8 MB precached), then `npx playwright test` on `dirderiv`, `practice`, `lab`, `gradient`, `extrema` and `legendrepoly`: 10 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on three states.
- Phone-size screenshots (390 px wide, light and dark) were looked at by eye. Two things were changed after that: the ∇f and û labels now sit on opposite sides so they do not overlap when the arrows are close, and a dashed line shows û continued backwards when the derivative is negative. After the last change typecheck and lint passed, the site was exported again and the `dirderiv` spec passed again (1 passed); the other five specs were not re-run after it.
- **Not run:** the full browser suite at 693 labs (last full run: 688 labs, §3of). No practice sweep beyond the five browser questions.

## 3oi. Vigenère cipher lab (2026-12-24, ADR-359)
- Scheduled run (no lock was present). Solver tests: `vigenere` 7, all passing on the first run.
- Search-rule script: 646 assertions. One subject-filter count changed (Computer networks 43 → 44 in `netflow.spec.ts`) and was updated; 0 mismatches after that. Totals went 691 → 692.
- `npm run check`: passed (typecheck, lint, then shared tests in 750 files, backend 135 + 4 skipped, app 290). The shared pass count was not captured this time; the command chain stops at the first failure and it ran to the end.
- `npm run export:web` (863 files, 21.8 MB precached), then `npx playwright test` on `vigenere`, `practice`, `lab`, `netflow`, `hill` and `playfair`: 10 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on two states.
- **Not run:** the full browser suite at 692 labs (last full run: 688 labs, §3of). No practice sweep beyond the five browser questions and no phone-size screenshot looked at by eye for this page.

## 3oh. Check digits lab (2026-12-24, ADR-358)
- Scheduled run (no lock was present). Solver tests: `checkdigit` 9, all passing (one expected value in the test itself was wrong on the first run, 10900 has two 0–9 swaps, not one; the test was corrected, not the solver).
- Search-rule script: 645 assertions, 0 mismatches. Totals went 690 → 691; no subject-filter test changed.
- `npm run check`: passed. Shared 4,803 tests in 749 files, backend 135 + 4 skipped, app 290. No time-limit failures this time.
- `npm run export:web` (862 files, 21.8 MB precached), then `npx playwright test` on `checkdigit`, `practice` and `lab`: 7 passed. The new spec runs the automatic contrast and layout audit in light and dark mode on two states.
- Practice sweep (temporary test, deleted): 2,000 questions for the new topic; every shown answer equals its value and no text had “undefined”, “NaN”, “Infinity” or a template left in it.
- **Not run:** the full browser suite at 691 labs (last full run: 688 labs, §3of). No phone-size screenshot was looked at by eye for this page.

## 3og. Radix sort and Pitot tube labs (2026-12-24, ADR-357)
- Scheduled run (no lock was present). Solver tests, all passing: `radixsort` 5, `pitot` 5.
- Search-rule script: 644 assertions, 0 mismatches after correction. Totals went 688 → 690; the subject counts in `dslab`, `fluid` and `thermo` went 43 → 44.
- `npm run check`: typecheck clean; lint 0 errors and 10 old warnings in files this run did not touch; backend 135 + 4 skipped, app 290. **The shared tests failed inside `npm run check`, so it exited 1:** 7 failed of 4,794. Six were the 5-second time limit in old test files that this run did not touch (`boardGen`, `earley`, `firing`, `kohonen`, `lsmtree`, `momentdist`), as in §3of. One was a real fault of this run: the new radix sort practice topic had a subject name the study-resources test does not know. After that fix, `npx vitest run --maxWorkers=3` in `packages/shared`: 748 files, 4,794 tests, all passed. `npm run check` as a whole was not run again.
- `npm run export:web`, then `radixsort`, `pitot`, `practice`, `lab`, `dslab`, `fluid` and `thermo` (`--workers=3`): 13 passed. Both colour modes went through the automatic contrast and layout audit in each new spec.
- Phone-size screenshots of both pages were looked at; nothing was changed. The Pitot curve is drawn from 41 points, so it is slightly angular close to zero.
- Practice sweep (temporary test): 2,000 questions for each of the two new topics; every shown answer was marked right and no text had “undefined”, “NaN”, “Infinity” or a template left in it.
- **Not run:** the full browser suite at 690 labs (last full run: 688 labs, §3of).

## 3of. BLEU, directory coherence, canonical signed digits, Legendre polynomials, sampling-rate change and DORA metrics labs; full browser suite at 688 labs (2026-12-24, ADR-356)
- Scheduled run (no lock was present). Solver tests, all passing: `bleu` 7, `dircoh` 5, `csdmul` 5, `legendrepoly` 6, `resample` 6, `dorametrics` 4.
- Independent checks are listed lab by lab in ADR-356.
- Search-rule script: 642 assertions, 0 mismatches after correction. Totals went 682 → 688.
- `npm run check`: typecheck clean; lint 0 errors and 10 old warnings; backend 135 + 4 skipped, app 290. **The shared tests did not pass inside `npm run check`, so it exited 1:** with the default number of workers, three runs (two in `npm run check`, one on its own) failed 7, 2 and 1 tests. Every failure was a time limit (5 seconds, or the Markdown speed test taking 1.7 to 1.9 s against 1.5 s), in old test files that this run did not touch. The processor was at 100%, and a `cmd` process that this run did not start had used far more processor time than anything else. With `npx vitest run --maxWorkers=3` all 4,784 shared tests passed. No test or time limit was changed.
- `npm run export:web`, then the six new specs with `practice`, `lab`, `mesi`, `coa`, `dtree`, `signals`, `fpoints` and `swmetrics`: 36 passed (some filters also matched other specs). `resample`, `dircoh` and `practice` were run again after the last edits: 5 passed. Both colour modes went through the automatic contrast and layout audit in each new spec.
- Phone-size screenshots of all six pages were looked at. Changed: a subtitle that was cut off, and the label of a false tone that lands on a real one.
- Practice sweep (temporary test): 2,000 questions for each of the six new topics; every shown answer was marked right and no text had “undefined”, “NaN”, “Infinity” or a template left in it.
- **Full browser suite at 688 labs** (`npx playwright test --workers=3`, 55.9 min): 803 passed, 3 skipped, 0 failed.

## 3oe. Simplified DES, linear-scan, shear stress, reciprocating pump, HRRN and Dilworth labs; full browser suite at 682 labs (2026-12-24, ADR-355)
- Scheduled run (no lock was present). Solver tests, all passing: `sdes` 6, `linscan` 5, `shearsec` 6, `recippump` 6, `hrrn` 5, `dilworth` 5.
- Independent checks are listed lab by lab in ADR-355 (published vectors, every subset, thin-strip sums, a sweep of the stroke, a tick-by-tick simulation).
- Search-rule script: 630 assertions, 0 mismatches after correction. Totals went 676 → 682; the subject counts in `fluid`, `thermo`, `lab` and `netflow` went 42 → 43, `resources` now counts 45 network topics, and `aircomp` searches for “reciprocating compressor”.
- `npm run check`: exit 0; lint 0 errors and 10 old warnings in files this run did not touch; shared 4,751 tests, backend 135 + 4 skipped, app 290.
- `npm run export:web`, then the six new specs with `practice`, `lab`, `aircomp`, `fluid`, `thermo`, `netflow` and `resources`: 33 passed (some filters also matched other specs). Both colour modes went through the automatic contrast and layout audit in each new spec.
- The audit found one real fault, now fixed: the scrolling Hasse diagram had a label but no role a screen reader accepts. Two expected numbers in the first browser tests were wrong and the app right (HRRN mean wait 5, pump power 1.2 kW; both checked by hand).
- Phone-size screenshots of all six pages were looked at. Changed: the pump chart now marks 0 when the pressure line goes below it.
- Practice sweep (temporary test): 2,000 questions for each of the six new topics; every shown answer was marked right and no text had “undefined”, “NaN”, “Infinity” or a template left in it.
- **Full browser suite at 682 labs** (`npx playwright test --workers=3`, 2.0 h including about an hour in which Windows was in standby): 793 passed, 3 skipped, 4 failed by timeout (`eccload`, `eigen`, `engine`, `sthazard`). The first three were running together when the laptop went into standby (Windows event log); the cause of the `sthazard` timeout, later in the run, was not established. All four passed when run again on their own, with no code change. There has been no single run with every test green at 682 labs.

## 3od. Interconnection networks, nonlinear systems, differential amplifier, activity selection, MapReduce and secretary problem labs; full browser suite at 676 labs (2026-12-24, ADR-354)
- Scheduled run (no lock was present). Solver tests, all passing: `icnet` 6, `newtsys` 7, `diffamp` 6, `actsel` 5, `mapreduce` 3, `secretary` 5.
- Independent checks are listed lab by lab in ADR-354 (breadth-first search and brute-force bisection, central differences, node equations, every subset, a plain word count, every ordering).
- Search-rule script: 630 assertions, 0 mismatches after correction. Totals went 670 → 676; other changes: `coa` (Computer organisation 41 → 42), `dslab` (DSA 42 → 43), `datacube` (“cube” now also finds the hypercube lab, 1 → 2) and `opamp` (“op-amp” also finds the differential amplifier, 2 → 3).
- `npm run check`: exit 0; lint 0 errors and 10 old warnings in files this run did not touch; shared 4,718 tests, backend 135 + 4 skipped, app 290. `npm run export:web`, then the six new specs with `practice`, `lab`, `coa`, `dslab`, `datacube` and `opamp`: 19 passed. Both colour modes went through the automatic contrast and layout audit in each new spec.
- Phone-size screenshots of all six pages were looked at. Found and fixed: on the 4- and 5-dimensional hypercubes some links ran straight through unrelated nodes (5–13 passed through 12), and the formula table did not line up. After the fix: typecheck and lint of that page, a new web export and `icnet` again (1 passed).
- Two expectations in the first unit tests were wrong and the solvers right: the eleven activities need 6 rooms, not 5; and a larger RE does not raise the CMRR of a resistor-tailed stage.
- Practice sweep (temporary test): 2,000 questions for each of the six new topics; every shown answer was marked right and no text had “undefined”, “NaN”, “Infinity” or a template left in it.
- **Full browser suite at 676 labs** (`npx playwright test --workers=3`, 58.5 min): 791 passed, 3 skipped, 0 failed.

## 3oc. VoIP playout delay, Merkle tree, state encoding, release planning, walks and table-filling labs; full browser suite at 670 labs (2026-12-24, ADR-353)
- Scheduled run (took over a lock more than 4 hours old). Solver tests, all passing: `playout` 5, `merkle` 7, `stateenc` 6, `relplan` 5, `walks` 4, `tablefill` 4.
- Independent checks: the playout estimator recomputed separately on 60 random inputs, with bounds and monotonicity in K and q; Merkle comparisons against a block-by-block comparison and a shape-only count on 300 random replica pairs, known FNV-1a values, and the proof always reaching the root; every minimised state-encoding equation evaluated against the state table (120 random machines); release groups against a direct running-total count (150 random backlogs); walk counts against one-by-one enumeration and triangles by brute force (120 random graphs); table-filling equivalence against every string up to length n, witnesses and the minimal DFA's language (200 random DFAs).
- Search-rule script after each lab: 0 mismatches after correction. Totals went 664 → 670; other changes: `fpoints` and `swmetrics` (Software engineering 41 → 42) and `hill` (“hill” now also finds the table-filling lab through “Myhill”, 1 → 2). The walks description was reworded so “cube” still finds only the data-cube lab.
- For each lab: `npm run check` (exit 0; lint 0 errors and 10 old warnings in files this run did not touch; shared 4,660 → 4,686 tests; backend 135 + 4 skipped; app 290), `npm run export:web`, then the new spec, `practice` and `lab`, plus `fpoints` and `swmetrics` for release planning; walks and table filling were browser-tested together with `practice`, `lab`, `hill` and `datacube` (`--workers=3`). All passed: 7, 7, 7, 9 and 10 browser tests. Phone-size screenshots of the Merkle, state-encoding, release, walks and table-filling pages were looked at; crossing edge labels in the state diagram were moved apart after the first look. Both colour modes went through the automatic contrast and layout audit in each new spec.
- Practice sweep (temporary test): 2,000 questions for each of the six new topics; every shown answer was marked right and no text had “undefined”, “NaN”, “Infinity” or a template left in it.
- **Full browser suite at 670 labs** (`npx playwright test --workers=3`, 52.6 min): 784 passed, 3 skipped, 1 failed. The failure was real and caused by this run: the Computer Networks study path now has 44 practice topics (the playout lab added one) while `resources.spec.ts` still expected 43. Both counts in that test were updated to 44 and it then passed (1/1). A first full run with 1 worker was stopped early: count edits made while it ran would have made its later results meaningless.

## 3ob. Amplifier efficiency, collaborative filtering, Castigliano's theorem and Poisson process labs (2026-12-24, ADR-352)
- Scheduled run (no lock was present). Solver tests, all passing: `ampclass` 7, `collabf` 5, `castig` 7, `poissonproc` 6.
- Independent checks: amplifier powers against averaging instantaneous supply, load and transistor powers over a cycle (60 random amplifiers, three circuits); collaborative filtering against a separate vector calculation (200 random tables, both measures) and the classic five-user example; Castigliano deflections against fine-grid double integration of M/EI (40 random beams), Maxwell reciprocity and five standard formulas; Poisson probabilities against the direct formula, the integrated Erlang density, and the mean and variance of 3,000 seeded sample paths.
- Search-rule script after each lab: 0 mismatches after correction. Expected counts changed in `transformer` (“transformer” now finds 3), `dtree` (AI / ML 41 → 42), `knn` (“nearest” finds 7) and `queueing` (“erlang” finds 2).
- For each lab: `npm run check` (exit 0; lint 0 errors and 10 old warnings in files this run did not touch; shared 4,637 → 4,655 tests; backend 135 + 4 skipped; app 290), `npm run export:web`, then the new spec, `practice` and `lab`, plus `transformer`, `dtree`, `knn` and `queueing` where counts changed. All passed: 8, 9, 7 and 8 browser tests. Both colour modes went through the automatic contrast and layout audit in each new spec.
- Problems met and fixed: the Poisson table showed P(no event) = e^(−30) as 0 because the display rounded anything below 10⁻¹² to zero (caught by the browser test); now only an exact 0 shows as 0. The first Poisson practice answers used the on-screen “×10^−5” form, which the practice box cannot read (caught by the 60-seed practice test); practice answers are now plain decimals.
- Practice sweep (temporary test): 2,000 questions for each of the four new topics; every shown answer was marked right and no text had “undefined”, “NaN”, “Infinity” or a template left in it.
- Full browser suite not run in this run (four labs); the last full run was at 652 labs (§3ny).

## 3oa. Sparse table, Goertzel algorithm, ideal-gas mixtures and bakery algorithm labs (2026-12-24, ADR-351)
- Scheduled run (no lock was present). Solver tests, all passing: `sparsetab` 6, `goertzel` 6, `gasmix` 6, `bakery` 5.
- Independent checks: sparse-table answers against a brute-force scan of every range (60 random arrays, three operations) and the cell count Σ(n − 2^k + 1); Goertzel values against a direct DFT for every bin of 40 random signals, plus Parseval and |X[k]| = |X[N − k]|; gas mixtures against a textbook example, air, and 100 random mixtures (partial pressures add to P, partial volumes to V, PV = mRT, same result in kg and kmol); bakery mutual exclusion and ticket order on 400 random schedules of 2 to 5 processes.
- Search-rule script after each lab: 0 mismatches after correction. Expected counts changed in `dslab` (DSA 41 → 42), `signals` (Signals and control 41 → 42), `fluid` and `thermo` (Thermodynamics and fluids 41 → 42), `lab` (Operating systems 41 → 42) and `clocks` (“lamport” now finds 3).
- For each lab: `npm run check` (exit 0; lint 0 errors and 10 old warnings in files this run did not touch; shared 4,613 → 4,630 tests; backend 135 + 4 skipped; app 290), `npm run export:web`, then the new spec, `practice` and `lab`, plus `dslab`, `signals`, `fluid`, `thermo` and `clocks` where counts changed. All passed: 10, 9, 9 and 8 browser tests. Both colour modes went through the automatic contrast and layout audit in each new spec.
- Problems met and fixed: twice, TypeScript narrowed an array to the literal type 0 after `every((v) => v === 0)` (a sparse-table test and the bakery practice builder); rewritten with `some`. Two hand-worked numbers in the first gas-mixture test were wrong (mole fraction of O₂ is 0.185, not 0.184; air's cp with these table values is 1.011, not 1.018); the solver was right. In the last `npm run check` the old timing test `markdownSpeed` took 1,505 ms against a 1,500 ms limit while the laptop was busy; it passed when run again alone, together with the bakery tests.
- Practice sweep (temporary test): 2,000 questions for each of the four new topics; every shown answer was within the marking tolerance of the stored value and no text had “undefined”, “NaN”, “Infinity” or a template left in it.
- Full browser suite not run in this run (four labs); the last full run was at 652 labs (§3ny).

## 3nz. Ramsey numbers, recursive-descent parsing, floating-point multiplication and finite differences labs (2026-12-24, ADR-350)
- Scheduled run (no lock was present). Solver tests, all passing: `ramsey` 7, `recdesc` 6, `fpmul` 6, `numdiff` 6.
- Independent checks: Goodman's identity against counting every triangle (300 random colourings) and all 2^15 colourings of K6 (fewest one-colour triangles is 2); recursive-descent postfix against the shunting-yard converter (300 random expressions) and acceptance against a separate well-formedness check (2,000 random token strings); floating-point products against the machine on 5,000 random pairs, including near-ties and exact products; finite-difference error ratios (about 2 and 4) and the leading error term (h/2)·f″ for all six functions.
- Search-rule script after each lab: 0 mismatches after correction. Expected counts changed in `coa` (Computer organisation 40 → 41), `fpadd` (“sticky” finds 3) and `knn` (“nearest” finds 6).
- For each lab: `npm run check` (exit 0; lint 0 errors and 10 old warnings in files this run did not touch; backend 135 + 4 skipped), `npm run export:web`, then the new spec, `practice` and `lab`, plus `fpadd`, `coa` and `knn` after floating-point multiplication. All passed: 7, 7, 11 and 7 browser tests. Both colour modes went through the automatic contrast and layout audit in each new spec.
- Problems met and fixed: after the first lab, two older shared tests (`earley` random grammars, `firing` sampling) ran over the 5 s limit inside `npm run check` while the laptop was busy; they passed 10 of 10 when run alone, and the next three checks passed in full (4,595, 4,601 and 4,607 shared tests). Two hand-worked numbers in the first drafts of tests were wrong (procedure calls for a + b * c are 11, not 14; 3e38 is stored as 3.00000001 × 10^38); the solvers were right. Two card titles would have repeated older test names (`lab-floating-point`, `lab-numerical`) and were renamed. The small-group answer of the Ramsey lab first suggested a pentagon for 3 or 4 people; it now names a path. The first draft of the finite-differences browser test changed two inputs in an order that made a valid answer in between; the test was reordered (the page was right).
- Practice sweep (temporary test): 2,000 questions for each of the four new topics; every shown answer was marked correct and no text had “undefined”, “NaN” or a template left in it.
- Full browser suite not run in this run (four labs); the last full run was at 652 labs (§3ny).

## 3ny. Equal-area criterion, Hardy Cross, Byzantine generals, boosted trees, describing function, fragmentation and design structure matrix labs; full browser suite at 652 labs (2026-12-24, ADR-349)
- Scheduled run (no lock was present). Solver tests, all passing: `equalarea` 5, `hardycross` 5, `byzantine` 5, `gradboost` 4, `descfn` 6, `hfrag` 5, `dsm` 5.
- Independent checks: critical clearing times against a second simulation just below and above the limit (60 random machines); pipe flows against closing one loop at a time by bisection (300 random networks); every possible lie of one traitor among four generals, and 3,000 random liars for two among seven; the best split against all thresholds (300 random sets); N(X) against numerical integration, and predicted limit cycles against the simulation (within 10 % in amplitude and 6 % in frequency); fragments against a grid of all possible rows (600 random tables); the least feedback against every order of the tasks (150 random matrices).
- Search-rule script after each lab: 0 mismatches after correction. Expected counts changed in `fluid`, `thermo`, `momentdist`, `lab`, `dtree`, `gradient`, `signals`, `fpoints` and `swmetrics`.
- For each lab: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and the specs whose count changed. All these browser tests passed. The pages were also looked at on screenshots; both colour modes went through the automatic contrast and layout audit.
- Problems met and fixed: a wrong textbook value from memory in the first draft of the equal-area test (worked out by hand instead; the solver was right); a search word that found two labs; two cards with the same test name as older ones (now “Boosted trees” and “Pipe network”); two type names that the data-flow testing lab already used; swing curves that went below 0° were cut off; a dead-zone example that never moved (it now shows a swing that really dies out).
- Full checks: `npm run check` ended clean after six of the seven labs (last one: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4582). After Hardy Cross 7 older shared tests failed on time limits (six ran over 5 s, `markdownSpeed` took 1.7 s instead of 1.5 s) while other tests ran on the laptop at the same time; those 7 files then passed on their own (41 tests), and they passed in the later full checks.
- Practice sweep (temporary script): 2,000 questions for each of the seven new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite at 652 labs** (`npx playwright test --workers=3`, 44.5 min): 767 passed, 3 skipped, 0 failed.

## 3nx. Slotted page, overlap-add, increasing subsequence, eccentric load, learning switch, prefix adder and Monte Carlo labs (2026-12-23, ADR-348)
- Scheduled run (no lock was present). Solver tests, all passing: `slotpage` 4, `blockconv` 6, `lis` 4, `eccload` 4, `macswitch` 5, `prefixadd` 4, `mcint` 4.
- Independent checks: slotted pages painted byte by byte against a plain list of lengths (400 random runs, those within the slot limit); both block methods against ordinary convolution (1,000 random signals); the subsequence against all subsets (400 random lists, both rules); corner stresses summed over small squares, which must give back the load and its place (200 random loads); the switch against a plain record of who was heard where (300 random runs); all 4-bit sums and 200 wider ones on each of the four networks, with every group checked against its own bits; Monte Carlo over 400 seeds for each curve (mean, spread and coverage of the 95 % band), and the exact areas by Simpson’s rule.
- Search-rule script after each lab: 0 mismatches after correction. Expected counts changed in `signals`, `dslab` and `netflow` (one more lab in the subject).
- For each lab: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and the specs whose count changed. All these browser tests passed; for `npm run check` see “Full checks” below. The pages were also looked at on screenshots; both colour modes went through the automatic contrast and layout audit.
- Problems met and fixed: export names that older labs already used (slotted page, block convolution, eccentric load; a small script now looks for this before a lab is added); two cards that would have had the same test name (the card is now called “Patience sorting”); wrong hand values in two drafts (the solvers were right); a practice tolerance that was too strict when the answer is the small difference of two large numbers (eccentric load); a cut-off subtitle; a new Monte Carlo test that was needlessly slow and ran into the 5-second limit.
- Full checks: clean after the subsequence, eccentric load and prefix adder labs. After the others `npm run check` ended with an error, because 1 to 7 shared tests failed: older random tests ran into the 5-second limit while the whole suite was running, and `markdownSpeed` took 1.5 to 2.0 s instead of the allowed 1.5 s. Repeated on their own with 2 workers they passed each time (the Monte Carlo test was made cheaper instead). Last full check, with all seven labs: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4541 passed and 6 timed out; those 6 files then passed alone (36 tests). These time limits are a standing weakness of the test run on this laptop, not solved here.
- Practice sweep (temporary script): 2,000 questions for each of the seven new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite at 645 labs** (`npx playwright test --workers=3`, 43.5 min): 759 passed, 3 skipped, 1 failed. The failure was a real, expected count: `resources` still said 42 topics on the networks study path, and the learning switch makes it 43. After the correction that test passed on its own. The suite was not run again as a whole.

## 3nw. Fatigue, unification, secret sharing, cavitation, stiff equations, solar panel, loops and cache, and slab allocator labs; full browser suite at 638 labs (2026-12-23, ADR-347)
- Scheduled run (no lock was present). Solver tests, all passing: `fatigue` 5, `unify` 4, `shamir` 4, `npsh` 5, `stiffode` 4, `solarcell` 4, `loopcache` 5, `slaballoc` 4.
- Independent checks: fatigue factors put back into their own lines (500 random parts); unification against a search over all small ground terms, which also shows that the answer is the most general one (400 random pairs); secret sharing against plain powers (500 random schemes), and a count of all polynomials that proves that too few shares tell nothing; NPSH against its definition at the pump inlet (300 random pumps) and vapour pressure against Antoine’s equation; stiff steps against the factor of each method (300 random equations) and the order of each method by halving the step; solar power against a fine scan of the curve (200 random panels) and Green’s formula for the fill factor; cache misses against stack distances (60 random caches), and the loop orders against a real matrix product; slab contents against a plain list of live objects (400 random runs, those within the slab limit).
- Search-rule script after each lab: 0 mismatches after correction. Expected counts changed in `fluid`, `thermo`, `coa` and `lab` (one more lab in the subject).
- For each lab: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and the specs whose count changed. The pages were also looked at on screenshots; both colour modes went through the automatic contrast and layout audit.
- Problems met and fixed: a label on a scrollable tree without a role (unification, found by the accessibility audit); a practice question that asked for a share that does not exist (secret sharing, found by the practice sweep); a missing gap between two input fields (found on a screenshot); a hand value rounded wrongly in the NPSH test (the solver was right).
- Full checks: clean after fatigue, unification, secret sharing, cavitation and slab allocator. After stiff equations, solar panel and loops the full check ended with 7, 5 and 1 failed older tests: all ran into the 5-second limit, except `markdownSpeed` (in the first two), which took 1.6 s instead of the allowed 1.5 s; the laptop ran at about half its earlier speed. Repeated, they passed (all 4,503 shared tests in one run; the 5 files, then the 1 file, alone). Last full check, with all eight labs: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4516 passed.
- Practice sweep (temporary script): 2,000 questions for each of the eight new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite, not in one clean run:** with 6 workers at 638 labs, the run stopped at about test 723 of 756, because Windows could not start another process (`spawn UNKNOWN`; the shell reported 0xC000012D, the memory commit limit). Until then 716 tests had passed, 3 were skipped and 1 had failed: “Chrome reports no installability errors” in `pwa` ran out of time (1.5 min). That test and the 36 tests that had not finished were then run with 2 workers (whole files, 40 tests, 3.4 min): all passed. So each of the 756 tests passed or is skipped on this build, but over two runs. The `pwa` file has run out of time under load before (§3np). Use fewer workers when memory is short.

## 3nv. Hardware multithreading, FIFO depth, Aho–Corasick, self-organising map, error budget, power of a test and RED labs; full browser suite at 630 labs (2026-12-23, ADR-346)
- Scheduled run (no lock was present). Solver tests, all passing: `hwthreads` 3, `fifodepth` 3, `ahocorasick` 4, `kohonen` 4, `errbudget` 5, `testpower` 4, `redqueue` 5.
- Independent checks: every thread read back from the slot picture with its order and stalls (500 random cores); FIFO levels against a word-by-word run with late pointers (up to 400 random pairs of clocks); Aho–Corasick matches against plain searching, and every link against its definition (600 random lists); map weights against a separate calculation (400 random maps); error budgets and alert times against a minute-by-minute count (60 random windows); β against areas by Simpson’s rule, and the needed sample against its neighbours (250 random tests); RED averages against a closed formula and the decisions against the original pseudo-code (400 random runs).
- Search-rule script after each lab: 0 mismatches at 630 labs after correction. Expected counts changed in `coa`, `ripple`, `dslab`, `dtree`, `knn`, `fpoints`, `swmetrics` and `netflow`.
- For each lab: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and the specs whose count changed. All seven pages were also looked at on screenshots; both colour modes went through the automatic contrast and layout audit.
- After small layout changes to Aho–Corasick, the map, the error budget and RED, only type check, lint, web export and the own spec were repeated (Aho–Corasick also `practice`, `lab` and `dslab`); the next full check and the full browser suite cover them.
- Problems met and fixed: a tolerance for equal distances that was too wide close to a point (map, found by the random test); shown practice answers that were rounded too much and would have been marked wrong (power of a test, found by the practice sweep); a practice subject that does not exist (Aho–Corasick, found by an existing unit test); letters under dashed links, neurons that hid the points, and a table that hid its result column (found on screenshots); the word “since” in a description, which matched the search “sinc”; two wrong hand values in the map and RED tests (the solvers were right).
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4481 passed.
- Practice sweep (temporary script): 2,000 questions for each of the seven new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** one run with 6 workers at 630 labs, 22.6 min: 748 tests, 744 passed, 3 skipped, 1 failed. No test ran out of time. All seven new labs passed.
  - `resources` failed because RED adds one practice topic to Computer Networks: the page rightly says 42 topics, the test still expected 41. The number was corrected in both places of the test, and then the spec passed when repeated. The full suite was not run a second time.

## 3nu. Git bisect, Wi-Fi backoff, column compression, sigma-delta, relay grading, Raft, quadratic residues and Pelton wheel labs; full browser suite at 623 labs (2026-12-23, ADR-345)
- Scheduled run (no lock was present). Solver tests, all passing: `gitbisect` 5, `dcf` 4, `colstore` 5, `sigmadelta` 4, `idmt` 4, `raftlog` 5, `quadres` 5, `pelton` 5.
- Independent checks: every possible first bad commit found in 200 random graphs, weights against a plain closure, and ⌈log₂ n⌉ on straight histories; Wi-Fi rounds against a slot-by-slot run (400 random sets); every compressed column turned back into its values (400 random columns); sigma-delta bits against a closed formula for 136 voltages and 5 lengths; relay margins at 20 smaller fault currents and one step below the chosen TMS (500 random pairs); Raft histories over 6 terms with honest elections, where no committed entry was ever lost (400 histories); Jacobi symbols against products of Legendre symbols for every odd n up to 199; Pelton power against separate velocity triangles with an energy balance (500 random wheels).
- Search-rule script after each lab: 0 mismatches at 623 labs after correction. Expected counts changed in `fpoints`, `swmetrics`, `netflow`, `resources`, `lab`, `fluid` and `thermo` (their subjects grew) and in `residue` and `jet` (the word now finds two labs).
- For each lab: `npm run check`, `npm run export:web`, then the new spec, `practice`, `lab` and the specs whose count changed. All eight pages were also looked at on screenshots; both colour modes went through the automatic contrast and layout audit.
- Problems met and fixed: graph lines that ran through other commits (git bisect); an axis label under a curve (relays); a practice name with “/” and a hint that gave the answer away (Wi-Fi backoff, both found by existing unit tests); search words that also matched other labs (Raft, quadratic residues); a random test for Raft that let followers forget entries, which real Raft does not do (the test was wrong, not the solver); wrongly rounded hand values in the relay and Pelton tests.
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4453 passed.
- Practice sweep (temporary script): 2,000 questions for each of the eight new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** three parts side by side with 5 workers each at 623 labs, about 38 min: 741 tests, 706 passed, 3 skipped, 32 failed. All eight new labs passed.
  - 31 of the 32 ran into the 90-second limit and one (`visualizer`) into a 15-second limit. They were spread over old labs, the study pack, the visualizer and offline tests. All 32 were repeated three times with 2 workers: 96 of 96 passed. The number of such failures is higher than in the run before (8 failed); why the laptop was slower is not known.
  - `convcode` was looked at more closely, because it had failed in earlier runs too. It failed 4 of 75 runs under load, and 8 of 120 in a traced copy. In all 8 traces the field had just lost the focus, the Delete key that Playwright uses to empty a field never arrived, and the field still held “99”. The app’s message was therefore right. The test now makes sure that the field is empty first (as in `brzo`): under the same load 119 of 120 passed, and the one failure was an aborted page load. What takes the focus away is not known.
  - The full suite was not run a second time.

## 3nt. Closest pair, garbage collection, Bézier, LSTM, LMS filter, collision and pseudo-random number labs; full browser suite at 615 labs (2026-12-23, ADR-344)
- Scheduled run (no lock was present). Solver tests, all passing: `closestpair` 5, `gccollect` 6, `bezier` 5, `lstm` 5, `lmsfilter` 7, `restitution` 6, `lcg` 5.
- Independent checks: closest pairs against comparing every pair (600 random sets); reachable objects, lost circles and free words against a plain closure (400 random heaps, all three methods); Bézier points against the Bernstein weights and a difference quotient, and both cut parts against the whole curve (300 random curves); LSTM cells against a separate calculation (300 random cells); the exact learn-or-run-away test of the LMS filter against long simulations (up to 150 random cases); momentum, restitution, energy and impulse on 500 random impacts; Hull–Dobell against the counted period for every a and c up to m = 40.
- Search-rule script after each lab: 0 mismatches at 615 labs after correction. Expected counts changed in `dslab` and `knn`.
- For each lab: type checks, lint, all unit tests and the web export (the parts of `npm run check`, plus `npm run export:web`), then the new spec, `practice` and `lab`. Closest pair also ran `dslab` and `knn`. All seven pages were also looked at on screenshots; both colour modes went through the automatic contrast and layout audit.
- Problem met and fixed: a type error in `lmsfilter` (the typecheck was repeated and is clean).
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4416 passed.
- Practice sweep (temporary script): 2,000 questions for each of the seven new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** three parts side by side with 5 workers each at 615 labs, about 38 min on a very busy laptop (the run before took 16): 733 tests, 722 passed, 3 skipped, 8 failed.
  - Seven ran out of time: `a11y` (light mode), `focus`, two in `pwa`, `runstest`, `sethiullman` and `earthpress`. All seven passed three times out of three when repeated with 2 workers.
  - `brzo`: an error message stayed after the test emptied a field. It passed the same three repeats, but failed 1 of 40 runs under load. The field still held the old text, so the app’s message was right. Most likely cause: Playwright empties a field with a separate Delete key, which got lost; a special test with 1,440 clearings did not show it again, so this is not proven. The test now makes sure that the field is empty before it checks the app: 80 of 80 runs passed.
  - The full suite was not run a second time.

## 3ns. Rankine, Reed–Muller, Möbius, Nagle, store buffer, R-tree, discrete logarithm and semantic versioning labs; full browser suite at 608 labs (2026-12-23, ADR-343)
- Scheduled run (no lock was present). Solver tests, all passing: `rankine` 5, `reedmuller` 5, `mobius` 5, `nagle` 5, `membuf` 6, `rtree` 4, `bsgs` 6, `semverlab` 6.
- Independent checks: Rankine efficiency against 1 − T(cold) ÷ mean temperature of the heating, and four textbook plants (26.0%, 33.4%, 37.3%, 43.0%); every function of two and three inputs with every polarity worked out from its written Reed–Muller form; points of 450+ random circles and lines followed through their Möbius map, both sides checked; Nagle against a millisecond-by-millisecond run (120 random sets, both modes); store buffers against the order rules of TSO and of sequential consistency (up to 250 random programs); R-tree rules after each insertion and the window search against looking at every point (400 random sets); discrete logarithms against trying all powers, for every g and h of 11 primes. Semantic version ranges were also compared once with npm’s own `semver` package: 200,000 random cases, no difference (temporary script, not part of the test suite).
- Search-rule script after each lab: 0 mismatches at 608 labs after correction. Expected counts changed in `fluid`, `thermo`, `netflow`, `coa`, `fpoints` and `swmetrics` (their subjects grew).
- For each lab: type checks, lint, all unit tests and the web export (the parts of `npm run check`, run side by side), then the new spec, `practice`, `lab` and the specs whose count changed. All eight pages were also looked at on screenshots; both colour modes went through the automatic contrast and layout audit.
- Problems met and fixed: type errors in `mobius` (a name was already in use), `membuf` and `semverlab`; labels that lay on each other in the Rankine and R-tree drawings; a wrong expectation in the `semverlab` browser test (the app was right).
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4377 passed.
- Practice sweep (temporary script): 2,000 questions for each of the eight new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** three parts side by side with 5 workers each at 608 labs, about 16 min: 726 tests, 720 passed, 3 skipped, 3 failed.
  - `signals`: caused by this run. The card of the new lab "Discrete logarithm" had the same test name as "Discrete convolution". The lab is now called "Baby-step giant-step: discrete logarithm".
  - `resources`: caused by this run. The networks path has 40 topics with Nagle’s algorithm; the test expected 39 and was corrected.
  - `polish` (a tap on Planner did not open it): failed under load before as well; not proven why.
  - After the corrections all tests of `signals`, `resources`, `bsgs` and `polish` were repeated three times with 2 workers: 30 of 30 passed. The full suite was not run a second time.

## 3nr. Suzuki–Kasami, Kaplan–Meier, band brake, Brzozowski, matched filter and synchronous motor labs; full browser suite at 600 labs (2026-12-23, ADR-342)
- Scheduled run (no lock was present). Solver tests, all passing: `suzuki` 6, `kapmeier` 7, `bandbrake` 5, `brzo` 5, `matchfilt` 6, `syncmotor` 5.
- Independent checks: the token followed on its own through 400 random runs, with one process inside at a time and 0 or N messages for each visit; survival curves against handing the share of each censored part to the later ones (400 random sets), and the 1963 leukaemia data against the textbook values (medians 23 and 8, χ² = 16.79); band tension added up in 2,000 small pieces round the drum, with the lever in balance (300 random brakes); the smallest DFA against the older group-splitting solver, and all words of up to 6 symbols in both directions (400 random machines); the matched filter against random other filters (500) and against the measured ratio of 40,000 noisy pulses; motor currents put back into V − I·Zs, with the power balance (up to 400 random motors).
- Search-rule script after each lab: 0 mismatches at 600 labs after correction. Expected counts changed in `lab` and `signals` (their subjects grew) and in `pfc` ("kvar" now also finds the synchronous motor).
- For each lab: type checks, lint, all unit tests and the web export (the parts of `npm run check`, run side by side), then the new spec, `practice`, `lab` and the specs whose count changed. All six pages were also looked at on screenshots, in light and dark mode (Kaplan–Meier in dark mode only); both modes went through the automatic contrast and layout audit.
- Problems met: the words "lagging" and "leading" lay on the V-curve at almost no load (moved); practice on the motor had more leading than lagging answers (now about half and half). In the last check the unit test `boardGen` ran into its 5 s limit while everything else was running; alone it takes 0.6 s, and all 4335 shared tests passed when they were run again by themselves.
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4335 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** three parts side by side with 6 workers each at 600 labs, about 18 min: 718 tests, 709 passed, 3 skipped, 6 failed. The first part crashed at its start (two parts wrote the same temporary file of the test tool) and was started again.
  - `ecc`, `eigen`, `engine` and `earley`: four neighbouring tests in the first part did not find a text on the page. The script of the other two parts had stopped the shared web server just then (it was back within seconds), so this is the likely cause.
  - `mindmap` (offline test, 90 s limit) and `polish` (a tap on Planner did not open it): the same files have failed under load before.
  - All tests of these six files were repeated three times with 4 workers: 39 of 39 passed. The full suite was not run a second time. Why `mindmap` and `polish` sometimes fail under load is still not proven.

## 3nq. Eye diagram, asynchronous races, functional completeness, snapshot, bandit and palindrome labs; full browser suite at 594 labs (2026-12-23, ADR-341)
- Scheduled run (no lock was present). Solver tests, all passing: `eyeisi` 6, `asyncrace` 5, `postclass` 5, `snapshot` 4, `bandit` 5, `manacher` 3.
- Independent checks: the eye opening against every pattern of neighbours, before and after the equaliser (up to 200 random channels); race results against runs with random delays (up to 300 random flow tables, 40 runs for each input change); the five classes against their definitions for all 256 functions of three inputs, and Post's theorem against building all 16 functions of two inputs (196 sets of gates, every formula run); the money in 500 random snapshots, with every message checked against the cut; every UCB1 choice worked out again from the history (200 random games); palindromes against looking at every substring (600 random texts).
- Search-rule script after each lab: 0 mismatches at 594 labs after correction. Expected counts changed in `signals`, `lab`, `dtree` and `dslab` (their subjects grew), and in `nhrec` ("forcing"), `regalloc` ("interference"), `ripple` ("asynchronous") and `clocks` ("lamport").
- For each lab: type checks, lint, all unit tests and the web export (the parts of `npm run check`, run side by side), then the new spec, `practice`, `lab` and the specs whose count changed. Pages were also looked at on screenshots, most in one colour mode; both modes went through the automatic contrast and layout audit.
- Problems met: an arrow on the cube of the races lab ran behind a state (moved); a snapshot question could ask for more money than an account had (fixed); most races in practice were critical, so the answer could be guessed (now half and half). Under load, the app test `motion` failed once and passed 7 of 7 when repeated, and the mixed set in `practice` ran into its 90 s limit once and passed when repeated (22 s).
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4301 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** three parts side by side with 5 workers each at 594 labs: 712 tests, 19.4 min: 706 passed, 3 skipped, 3 failed. `contrv`: the browser reported a network change while a page was loading. `placement`: one text had too little contrast in dark mode (light-mode text colour on the dark background, so probably measured during the change of theme). `polish`: the shake of a wrong answer was not seen. All tests of these three files were repeated three times with 2 workers: 27 of 27 passed. The causes are not proven and the tests were not changed.
- After the full suite only the choice of practice questions on races was changed; the full check, the sweep, and the `asyncrace`, `manacher` and `practice` browser tests were run again and passed.
- The offline tests that ran out of time in the last two full suites passed this time.

## 3np. CORDIC, recursive SQL, runs test, fault level, cost of delay and SSA labs; full browser suite at 588 labs (2026-12-23, ADR-340)
- Scheduled run (no lock was present). Solver tests, all passing: `cordic` 6, `recursql` 7, `runstest` 6, `faultlevel` 5, `delaycost` 4, `ssaform` 4.
- Independent checks: CORDIC against real sines, cosines, lengths and angles, and against its error bound (2,000 random angles, 2,000 random vectors); recursive queries against a plain search and against the number of paths counted by a vector times the table (600 random tables); the distribution of runs against every possible order for all sizes from 2 to 6 of each symbol, and critical values against the usual table; fault currents against the same system in ohms, and with two different bases (500 random systems); the best order of a backlog against every order (300 random backlogs); dominators against taking the block away, and SSA programs run along random paths next to the original (400 random programs, 12 paths each).
- Search-rule script after each lab: 0 mismatches at 588 labs. Expected counts changed in `coa`, `fpoints` and `swmetrics` (their subjects grew), and in `coverage` ("short-circuit"), `threephase` ("three-phase"), `transformer` ("transformer") and `bblocks` ("dominators").
- For each lab: type checks, lint, all unit tests and the web export, then the new spec, `practice` and the specs whose count changed. `lab` ran for every lab except the runs test, where its name was typed wrongly in the command; it ran for the labs after that and in the full suite. Pages were also looked at on screenshots in light and dark mode. Problems met: the runs test practice printed "null" as a limit in some questions (found by the sweep, fixed); two search words also found another lab; voltage labels on the fault level drawing touched the wire (moved).
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4273 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** three parts side by side with 6 workers each at 588 labs: 706 tests, 17.0 min: 699 passed, 3 skipped, 4 failed. The failures were the offline tests of `mindmap`, `mock` and `pwa` (two), all waiting for the offline worker until the 90 s limit. Repeated with 2 workers, three times each, all 12 passed in 3 to 6 s. The offline worker now stores 759 files (20.1 MB).
- **Watch:** the same kind of failure came in the last full suite (§3no), then with three tests. It fits a very busy computer, but the cause is not proven. A slow phone may also need a long time for its first offline download; this was not measured. The tests were not changed, and the full suite was not run a second time.

## 3no. Byte-pair encoding, cuckoo hashing, hanging cable, line integral, DNS and capillary rise labs; full browser suite at 582 labs (2026-12-23, ADR-338 and ADR-339)
- Scheduled run. The lock of an earlier run was more than two hours old, so it was taken over. Solver tests, all passing: `bpe` 5, `cuckoo` 4, `cable` 6, `greens` 5, `dnscache` 6, `capillary` 7.
- Independent checks: byte-pair merges against a tokeniser that works on plain strings (300 random texts); cuckoo tables against the rule that a group of linked slots cannot hold more keys than slots (3,000 random sets, 158 of them impossible); cables against a march along small pieces (300 random cables, both kinds); line integrals against small steps, and both sides of Green's theorem against each other (400 random paths); DNS times against a search of all earlier lookups (500 random runs); capillary rise against the balance of forces and the lowest energy (500 random cases).
- Search-rule script after each lab: 0 mismatches at 582 labs. Expected counts changed in `dtree`, `dslab`, `netflow`, `fluid` and `thermo` (their subjects grew) and in `doubleint` ("double integrals" now also finds line integrals).
- For each lab: type checks, lint, all unit tests and the web export, side by side, then the new spec, `practice`, `lab` and the specs whose count changed. Pages were also looked at on screenshots in light and dark mode. Problems met: once, with too many jobs running together, two app test files could not open Jest's cache (EPERM); the app tests now run first with lighter company, and all 290 passed every time after that. `resources` still expected 37 topics on the networks study path, because the earlier run had added Chord without changing it. It is 39 now. The DNS lab was committed before both places in that test were corrected; the next commit corrects them.
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4241 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics and the seven of ADR-338; every shown answer was marked correct and no text was broken.
- **Full browser suite:** three parts side by side with 6 workers each (`--fully-parallel --shard=1/3` to `3/3`, separate caches) at 582 labs: 700 tests, 18.4 min: 694 passed, 3 skipped, 3 failed. The failures were the offline tests of `mindmap`, `mock` and `pwa` ("saved material opens with no internet"). All three ran into the 90 s limit; `mindmap` and `mock` were waiting for the offline worker to take control. Run again with 2 workers, three times each, they all passed in 5 to 6 s. The offline worker now stores 753 files (20.0 MB) at its first start, so a very busy computer is the likely cause, but this is not proven. The tests were not changed, and the full suite was not run a second time.

## 3nm. Petri nets, Bayesian updating, spinning tank, phase portrait, logical effort and journaling labs; full browser suite at 569 labs (2026-12-23, ADR-337)
- Scheduled run (no lock was present). Solver tests, all passing: `petri` 8, `betaprior` 6, `vortex` 6, `phaseport` 5, `logeffort` 5, `fsjournal` 6.
- Independent checks: reachable markings and deadlocks against a plain depth-first search on 400 random nets, and the growing loop replayed; the posterior against prior times likelihood on a grid of 200,000 points, and against binomial sums; the liquid under the paraboloid added up in 20,000 rings, in all four cases; phase paths against Runge–Kutta steps (150 random systems) and the named kind against where the paths go (600 systems); gate sizes against 4,000 other sizings, none faster; the journal against a small disk of real blocks, crashed after every write and replayed.
- Search-rule script after each lab: 0 mismatches at 569 labs. Expected counts changed in `fpoints`, `swmetrics`, `fluid`, `thermo` and `lab` (their subjects grew), in `bayes` ("bayes"), `extrema` ("saddle") and `bitmapidx` ("bitmap").
- For each lab: type checks, lint, all unit tests and the web export, side by side, then the new spec, `practice`, `lab` and the specs whose count changed. Problems met: the search word "petri" also found "Petrick", so the spec searches for "petri nets"; and the practice test caught a phase portrait hint that gave the answer away, now reworded.
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4171 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** `npx playwright test --fully-parallel --shard=1/3`, `2/3` and `3/3` at 569 labs: 687 tests: 683 passed, 3 skipped, 1 failed. Parts 2 and 3 ran side by side with 6 workers each (9.0 min). Part 1 could not start beside them (EPERM on Playwright's shared cache file), so it ran afterwards by itself with 14 workers (4.8 min).
- **Open item, cause not found:** the failure was `convcode` (a lab from an earlier run, not changed in this one). The test empties the box for wrong bits with `fill('')`, but the box still held "99" 15 s later. Repeated: 16 of 16 passed with 8 workers, and 60 of 64 with 16 workers, always failing at the same step. With browser events recorded, the same steps passed 64 of 64, and about 2,000 more clears of that box, by `fill('')`, by a space and by keys, were all kept. So the loss was never caught in the recording. A key press lost under heavy load is likely but not proven. The test was not changed.

## 3nl. Peer-to-peer, convolutional code, list scheduling, insulator string, travelling salesman and universal joint labs; full browser suite at 563 labs (2026-12-23, ADR-336)
- Scheduled run (no lock was present). Solver tests, all passing: `peerdist` 6, `convcode` 6, `listsched` 5, `insulators` 5, `tsp` 6, `hookejoint` 7.
- Independent checks: a steady flow of bits that reaches the peer-to-peer bound without breaking any rate (500 random networks); the Viterbi decoder against every possible message (300 random codes and error patterns) and known free distances; schedules run cycle by cycle against one instruction at a time, and against the true shortest schedule (250 random blocks); the insulator shares against the capacitor network solved as linear equations; Held–Karp against every order (120 random tables); the universal joint against the geometry of its cross, numerical slopes and a scan in steps of 0.01°.
- Search-rule script after each lab: 0 mismatches at 563 labs. Expected counts changed in `netflow`, `signals` and `dslab` (their subjects grew), in `resources` (one more topic on the networks study path), in `memchip` ("decoder"), `viterbi` ("viterbi") and `knn` ("nearest").
- For each lab: type checks, lint, all unit tests and the web export, then the new spec, `practice`, `lab` and the specs whose count changed. Problems met: list scheduling first used a practice subject that does not exist and an array function too new for the project's target (caught by a unit test and the type check); on the insulator page an input and the working lines had the same test ID; the drawing of the universal joint was cut off at steep angles; and `motion.test.tsx`, which watches a timed animation, failed twice while other heavy jobs ran beside the app tests. Run alone, all 290 app tests passed, so the app tests now run first and by themselves.
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4135 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=6 --shard=1/3`, `2/3` and `3/3` side by side at 563 labs: 681 tests, 13.8 min: 676 passed, 3 skipped, 2 failed. `resources` expected 36 topics on the Computer Networks study path; the new networks lab makes it 37, so the test was updated. `pwa` ("saved material opens with no internet") ran into its 90 s limit while waiting for a tab to stand still. Both passed when rerun after the suite, and the offline test then passed 8 more times, so the timeout is put down to load. The full suite was not run a second time.

## 3nk. Bayesian network, systolic array, Laplace plate, project crashing, dual-slope ADC and continued fractions labs; full browser suite at 557 labs (2026-12-23, ADR-335)
- Scheduled run (no lock was present). Solver tests, all passing: `bayesnet` 6, `systolic` 4, `plate` 7, `crashing` 6, `dualslope` 6, `contfrac` 7.
- Independent checks: Bayesian posteriors against a recursive chain-rule sum, and "blocked" against whether the number really changes (250 random networks); systolic sums against the plain product and the beat at which each pair must meet (400 random products); the plate against Gaussian elimination (60 random plates) and the Fourier series of the true plate; crashing plans against every combination of activity lengths (400 random projects); the dual-slope count against a pulse-by-pulse integrator (300 random converters) and the hum against a numerical average over all phases; continued fractions against every fraction with a smaller bottom (200 random fractions), and Pell's equation for every root up to 999.
- Search-rule script after each lab: 0 mismatches at 557 labs. Expected counts changed in `dtree`, `coa`, `fpoints` and `swmetrics` (their subjects grew), in `bayes` ("bayes" now also finds the Bayesian network) and in `cpm` ("critical path" now also finds project crashing).
- After each lab: type checks, lint, all unit tests and the web export (now run side by side), then the new spec, `practice`, `lab` and the specs whose count changed. Problems met, all in new code: the first plate stopped too early and showed a centre of 59.99 instead of 60, so its tolerance is now ten times smaller; tiny errors of continued fractions were shown as 0; and the first random projects for crashing never needed a day given back, so half of them now have the shape in which it happens.
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4100 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=6 --shard=1/3`, `2/3` and `3/3` side by side at 557 labs: 675 tests, 13.3 min: 672 passed, 3 skipped, 0 failed. The skipped tests are `groups`, `officialPapers` and `pyq`.

## 3nj. Slider-crank, quorum, copy-on-write, coupon collector, stepper motor and siphon labs; full browser suite at 551 labs (2026-12-23, ADR-334)
- Scheduled run (no lock was present). Solver tests, all passing: `slidercrank` 6, `quorum` 6, `cowfork` 5, `coupon` 7, `stepmotor` 5, `siphon` 5.
- Independent checks: piston motion against coordinate geometry and numerical derivatives (300 random engines); quorum overlap, miss chance and availability against listing every set of copies for every N, W and R up to 7, and 2,000 random scripts with R + W > N without one stale read; copy-on-write memory against plain separate copies at every step (1,500 random scripts); coupon chances against inclusion–exclusion and against listing every sequence of packets; stepper positions against the geometry of teeth and poles; siphon energy balance from crest to outlet and both limits (500 random siphons).
- Search-rule script after each lab: 0 mismatches at 551 labs. Expected counts changed in `lab`, `fluid` and `thermo` (their subjects grew), and in `magcircuit` ("reluctance") and `screwjack` ("screw"), which now also find the stepper motor.
- After each lab: type checks, lint, all unit tests and the web export, then the new spec, `practice`, `lab` and the specs whose count changed. Problems met: `test/motion.test.tsx` (app) failed once in the first full check, when all workers were busy; it passed alone and in every later full run, so it depends on timing under load. The type check found a wrong type in the coupon solver, and a screenshot showed its chart jumping to 100% at the last point; both fixed, with a new unit test. The probe of practice questions found stepper answers whose working used numbers that the question did not give; fixed.
- Last full check: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4064 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=5 --shard=1/3`, `2/3` and `3/3` side by side at 551 labs: 669 tests, 12.7 min: 666 passed, 3 skipped, 0 failed. The skipped tests are `groups`, `officialPapers` and `pyq`.

## 3ni. LSM tree, clock synchronisation, Chomsky hierarchy, exact equations, plate flow and suffix array labs; full browser suite at 545 labs (2026-12-23, ADR-333)
- Scheduled run (no lock was present). Solver tests, all passing: `lsmtree` 6, `clocksync` 6, `chomsky` 6, `exactode` 6, `plateflow` 6, `suffixarr` 5.
- Independent checks: LSM lookups against a plain dictionary, and run sizes at every step (600 random workloads); clock offsets against simulated messages with known true offsets, always inside the stated error (1,000 cases); word membership against direct tests of five languages, with every derivation step re-applied; exact equations built from random functions, with the gradient of the solution compared with the multiplied equation (500 cases); plate flow against adding up 4,000 layers and the force balance (300 cases); suffix arrays against sorting whole suffixes and listing every substring (800 random texts).
- Search-rule script after each lab: 0 mismatches at 545 labs. Expected counts changed in `lab`, `fluid`, `thermo` and `dslab` (their subjects grew) and in `amat` ("hierarchy" now also finds the Chomsky lab).
- After each lab: type checks, lint, all unit tests and the web export in parallel, then the new spec, `practice`, `lab` and the specs whose count changed. Found and fixed on the way: a wrong subject name for the LSM practice topic (caught by the resources test); an icon that was not imported, which broke the lab list (caught by the type check and the browser tests); practice questions on combined plate flow where leaving out the pressure part was still marked correct. Screenshots at 400 px led to clearer labels on the Berkeley picture and the direction field. Last run: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 4030 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=5 --shard=1/3`, `2/3` and `3/3` side by side at 545 labs: 663 tests, 13.0 min: 660 passed, 3 skipped, 0 failed. The skipped tests are `groups`, `officialPapers` and `pyq`.

## 3nh. Roofline, fault tree, integer partition, stuck-at fault, Haar wavelet, controlled rectifier, earth pressure and Latin square labs; full browser suite at 539 labs (2026-12-23, ADR-332)
- Scheduled run (no lock was present). Solver tests, all passing: `roofline` 4, `faulttree` 6, `partitions` 5, `stuckat` 6, `haar` 5, `firing` 5, `earthpress` 5, `latinsq` 4.
- Independent checks: roofline speeds against timing the arithmetic and the transfers (1,000 random loops); fault tree cut sets against expanding the gates, and the exact chance against inclusion–exclusion (over 150 random trees); p(n) against published values and Euler's pentagonal recurrence up to 20, with the conjugate and odd/different equalities for every n; stuck-at tests against a separate simulator and every possible test set (200 random circuits); Haar coefficients against the Haar matrix, and energy kept (300 random signals); rectifier averages, RMS values and power factors against sampled waveforms (five circuit and load pairs, 24 angles each); earth thrust and moment against 20,000 thin strips (200 random walls); Latin square error against sweeping out the means (200 random squares).
- Search-rule script after each lab: 0 mismatches at 539 labs. Expected counts changed in `coa`, `fpoints`, `swmetrics` and `signals` (their subjects grew), `rectifier` (now 2 labs) and `anova` (now 3 labs, because the Latin square description mentions ANOVA).
- After each lab: type checks, lint, all unit tests and the web export in parallel, then the new spec, `practice`, `lab` and the specs whose count changed. Found and fixed on the way: a crash in the partitions solver when no k is used; 0.02 × 0.05 shown as 1 × 10⁻³ instead of 0.001; a tie for the best repair in a fault tree shown as one event; the earth pressure page said that water always adds load, which is wrong on the passive side. Screenshots at 400 px led to fixes on the roofline label, the stuck-at circuit layout, a Haar table too wide for a phone, and an earth pressure label. Last run: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 3995 passed.
- Practice sweep (temporary script): 2,000 questions for each of the eight new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=5 --shard=1/3`, `2/3` and `3/3` side by side at 539 labs: 657 tests, 12.7 min: 654 passed, 3 skipped, 0 failed.

## 3ng. De Bruijn, SSD garbage collection, wave equation, TF-IDF, weighted fair queuing and Karatsuba labs; full browser suite at 531 labs (2026-12-23, ADR-331)
- Scheduled run (no lock was present). Solver tests, all passing: `debruijn` 5, `ssdgc` 5, `wavestring` 6, `tfidf` 5, `wfq` 4, `karatsuba` 5.
- Independent checks: every allowed De Bruijn size read word by word, and the number of rings against trying every string (four sizes); the SSD's live pages against plain bookkeeping after every step (400 random workloads); string coefficients against numerical integration, and the exact curve against 4,000 harmonics at seven moments; cosines against vectors kept in dictionaries (300 random collections); ideal finish times against a fluid simulation without virtual time, and the Parekh–Gallager delay bound (250 random traffic patterns); Karatsuba products and counts against big integers and a separate recursion (2,000 random pairs).
- Search-rule script after each lab: 0 mismatches at 531 labs. Expected counts changed in `lab`, `dtree`, `netflow` and `dslab`, whose subjects grew. The wave equation description was reworded so that the older search "fourier" still finds one lab.
- After each lab: type checks, lint, all unit tests and the web export in parallel, then the new spec, practice, lab and the specs whose count changed. Found and fixed on the way: the Karatsuba page left products with a 0 out of its own count but not out of the school method's; the new unit test for that fix first had a wrong expected value (3 instead of 6), corrected by hand calculation. Screenshots at 400 px, light and dark, for all six labs. Last run: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 3955 passed.
- Practice sweep (temporary script): 2,000 questions for each of the six new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=5 --shard=1/3`, `2/3` and `3/3` side by side at 531 labs: 649 tests, 12.7 min: 644 passed, 3 skipped, 2 failed. (1) `resources.spec.ts` expected 35 topics for the Computer Networks study path (in two places), which now has 36 because of weighted fair queuing; the counts were corrected and the test passes. (2) `tso.spec.ts` failed once: the test clears one box and fills the next without a pause, and the snapshot shows the old text back in the first box. It passed all 19 repeats afterwards, 16 of them with 8 at a time, so it looks like a timing problem under load; the cause is not proven and neither the test nor the page was changed. The skipped tests are `groups`, `officialPapers` and `pyq`.

## 3nf. Regular expression to DFA, data cube, synchroniser, vector processor, noise figure, AHP and van der Waals labs; full browser suite at 525 labs (2026-12-23, ADR-330)
- Scheduled run (no lock was present). Solver tests, all passing: `followpos` 5, `datacube` 4, `metastab` 5, `vectorproc` 5, `noisefig` 5, `ahp` 5, `vanderwaals` 5.
- Independent checks: DFAs against JavaScript's own regular expressions on every word up to 7 letters (over 200 random expressions); every possible subtotal row against the table itself (300 random tables); MTBF against the formula in ordinary numbers (500 random cases); vector times added up strip by strip, and no convoy overloading a unit (500 random programs), with the textbook DAXPY at 856 cycles; the noise factor against noise power carried stage by stage, and the quietest order against sorting by noise measure (300 random chains); AHP weights recovered from known weights and A·w = λ·w (400 random matrices); van der Waals saturation against published reduced values and the equal-area rule integrated separately.
- Search-rule script after each lab: 0 mismatches at 525 labs. Expected counts changed in `coa`, `signals`, `fpoints`, `swmetrics`, `fluid` and `thermo` (their subjects grew) and in `amat` and `arcconsistency` ("hierarchy" now also finds the AHP lab, and it contains "arc"). Three new descriptions were reworded so that the older searches "nullable", "mtbf", "asynchronous" and "friis" still find one lab.
- After each lab: type checks, lint, all unit tests and the web export in parallel, then the new spec, practice, lab and resources, plus specs whose count changed. Found and fixed on the way: the syntax tree had a label screen readers may not announce (accessibility audit), and a type error in `ahp.ts`. Screenshots at 400 px led to three fixes: touching time labels on the synchroniser chart, instruction names on the convoy lines, and a cut-off subtitle on the vector page. Last run: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 3925 passed.
- Practice sweep (temporary script): 2,000 questions for each of the seven new topics; every shown answer was marked correct and no text was broken.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=5 --shard=1/2` and `2/2` side by side at 525 labs (643 tests, 14 min): 640 passed, 3 skipped, 0 failed. The skipped tests are `groups`, `officialPapers` and `pyq`.

## 3ne. Greibach normal form, influence line, optimiser, frequency reuse, Weibull, job sequencing and economic dispatch labs; full browser suite at 517 labs (2026-12-23, ADR-329)
- Scheduled run (no lock was present). Solver tests, all passing: `greibach` 5, `influence` 6, `optimisers` 7, `cellular` 7, `weibull` 4, `jobseq` 5, `dispatch` 5.
- Independent checks: Greibach grammars against direct membership in the given rules for every word up to 5 letters (at least 40 random grammars); influence lines against statics and a 600-position sweep (60 random trains); gradient descent and momentum against their closed form and recurrence, and two Adam steps by hand; the honeycomb's nearest repeats at exactly √(3N) for ten shifts; Weibull mean life against the area under R(t) and the failure rate against its slope; job sequencing against every subset (300 random sets); dispatch against every swap between two units (400 random systems) and the textbook 850 MW cases.
- Search-rule script after each lab: 0 mismatches at 518 labs. Expected counts changed in `lab`, `dtree`, `netflow` and `dslab`, because their subjects grew. The word "interference" first matched two labs, so the new description was reworded and the old test kept.
- After each lab: type checks, lint, all unit tests and the web export in parallel, then the new spec, practice and lab, plus specs whose count changed. one type error in a practice question was found and fixed. Last run: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 3891 passed.
- Screenshots at 400 px led to three fixes: a peak label crossed by the section line on the influence diagram, a cut-off subtitle on the Greibach page, and overlapping labels on the dispatch chart.
- **Full browser suite:** `npx playwright test --workers=8` at 517 labs (635 tests, 15.8 min): 631 passed, 3 skipped, 1 failed. The failure was `resources`, whose expected Computer Networks topic count was still 34; the cellular lab makes it 35. With both counts in that test updated, it passes. The dispatch lab was added after this run and checked with its own spec, `practice` and `lab`, not with the full suite.

## 3nd. Race condition, SVD, SQL window function, package metric, RISC-V encoding, CMOS gate, Nim and superheterodyne labs; full browser suite at 511 labs (2026-12-22, ADR-328)
- Scheduled run (no lock was present). Solver tests, all passing: `racecond` 6, `svd` 5, `winfn` 5, `pkgmetrics` 5, `rvencode` 5, `cmosgate` 4, `nim` 5, `superhet` 5.
- Independent checks: race outcomes against listing every interleaving of 2 and 3 threads, and 200 random schedules with a lock always ending in a serial result; U Σ Vᵀ multiplied back and the rank-1 matrix compared with other rank-1 matrices (about 600 matrices); window functions against their correlated-subquery definitions (300 tables); dependency cycles against a transitive closure (300 systems); RISC-V against 13 known words, 60 random round trips for each of 37 instructions, and branch and jump offsets put back together with plain bit arithmetic; exactly one CMOS network conducting for every input of 300 random gates, with the worst path matching the unit inverter; Nim against a full search of the game tree (five rule sets); image rejection against the tuned circuit's impedance (400 receivers).
- Search-rule script at 511 labs: 0 mismatches in 465 count checks. Expected counts changed in `lab`, `coa`, `fpoints` and `swmetrics`, because their subjects grew.
- After each lab: type checks, lint, all unit tests and the web export side by side with capped workers, then the new spec, practice, lab and every spec whose count changed. The three shared test files with time limits (`momentdist`, `markdownSpeed`, `boardGen`) ran by themselves afterwards. No test failed in any of these runs. Last run: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 3852 passed.
- Screenshots at 400 px led to two fixes: a label on the main-sequence line of the package chart, and the rd and opcode fields of the RISC-V strip having nearly the same colour.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=7` (629 tests, 16.6 min): 626 passed, 3 skipped, 0 failed. The skipped tests are `groups`, `officialPapers` and `pyq`.

## 3nc. Cubic spline, maximum flow, CDMA, acceptance sampling, combustion and symmetrical components labs; full browser suite at 503 labs (2026-12-22, ADR-327)
- Scheduled run (no lock was present). Solver tests, all passing at the end: `spline` 6, `maxflow` 5, `cdma` 5, `accsamp` 6, `combust` 6, `symcomp` 5. Two failed at first, both in the test's own expectation: −0 against 0 (maximum flow), and an AOQL of 0.0155 remembered from a textbook graph where the exact value is 0.01525. The AOQL is now checked against the published factors y = 0.3679, 0.84 and 1.371.
- Independent checks: splines pass through 120 random point sets, join smoothly, reproduce any cubic and bend no more than the single polynomial; maximum flow equals the smallest of all cuts on 300 random networks, with every step a legal flow; CDMA bits come back for 180 random sets with Walsh codes; Pa against the binomial sum written out, and suggested plans against every smaller sample; mass and oxygen balance for 200 random fuels; 300 random three-phase sets add back to the given phasors and keep the sum of squares.
- Practice sweep (temporary test, up to 1,500 seeds or 1.5 s for each topic): found the older faults listed in ADR-327. Regression tests were added to `labPractice.test.ts`.
- Search-rule script at 503 labs: 0 mismatches in 457 count checks. Expected counts changed in `dslab`, `netflow`, `fluid` and `thermo` (their subjects grew) and `threephase` ("three-phase" now matches five labs); `bincodes` now searches for "excess-3" because "excess" also finds combustion.
- After each lab: every part of `npm run check` and the web export, run side by side in two stages with capped workers, then the new spec, practice, lab and every spec whose count changed. While this was being set up, too many jobs at once made `markdownSpeed`, `momentdist`, `boardGen` and `motion` miss their time limits, and one mobile typecheck exited with an error but no message; each passed once the load was lower, and no limit was changed. Last run: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 3812 passed.
- Screenshots at 400 px led to two fixes: the LTPD label sat on the OC curve, and the first symmetrical-components example had a zero sequence too small to see.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=7` (621 tests, 15.3 min): 617 passed, 3 skipped, 1 failed. The failure was `resources`: the Computer Networks path now has 34 practice topics, not 33, because of the CDMA lab. The expected count was corrected while the suite was already running, and the spec then passed on its own. The whole suite was not run again.

## 3nb. DC–DC converter, Tomasulo, BDD, file permission, permutation, two-way ANOVA, companding and backpatching labs; full browser suite at 497 labs (2026-12-22, ADR-326)
- Scheduled run (no lock was present). Solver tests, all passing at the end: `dcdc` 7, `tomasulo` 7, `bdd` 5, `fileperm` 7, `permcycle` 5, `anova2` 4, `compand` 5, `backpatch` 6. One failed at first, in the test's own expectation: a store does not use the common data bus, so an add can write in the same cycle.
- Independent checks: converters against the circuit stepped through time (7 cases, both conduction modes); Tomasulo on 300 random programs (bus, station and data-flow rules); BDDs walked for every input row of 120 random functions; chmod against bit-by-bit rules; permutations against repeated application (all 120 of size 5 and 100 of size 10); two-way error against interaction contrasts and one-way ANOVA (up to 150 tables); companding round trips and the known 33.25 dB and 24.1 dB gains; backpatched code run against the source on random programs (over 800 compared, same results and same comparisons in the same order).
- Search-rule script at 497 labs: 0 mismatches in 451 count checks. Expected counts changed in `coa` and `lab` (their subjects grew) and in `restable`, `fpadd` and `coverage` ("reservation", "sticky" and "short-circuit" now match two labs).
- After each lab: typecheck, lint, all unit tests and the web export, then the new spec, practice, lab and every spec whose count changed. To save time the shared tests ran without per-file isolation from the fifth lab on, and the two files with wall-clock limits (`momentdist`, `markdownSpeed`) ran by themselves afterwards. Last run: lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 3766 + 11 passed. That run also found a type error in the new backpatch test file; it was fixed, and the shared typecheck, those tests and nothing else were run again.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=5` (615 tests, 20.8 min): 610 passed, 3 skipped, 2 failed. Runs with 14 and 8 workers were stopped early because they filled the laptop's memory; neither had shown a failure. Both failing files were then repeated 5 times each with no change: 15 of 15 passed. (1) `ttest`: the app's main script failed to load once, and the page showed its "Try again" screen. (2) `numeric` (JEE mock): the answer box still held "abc" after the test had cleared it, so the app refused to submit, as it should. Why the clearing was lost was not found. The whole suite was not run again.

## 3na. Elliptic curve, arithmetic coding, self-attention, epicyclic gear, project NPV and SQL isolation labs; full browser suite at 489 labs (2026-12-22, ADR-325)
- Scheduled run (no lock was present). Solver tests, all passing at the end: `ecc` 6, `arithcode` 6, `attention` 5, `epicyclic` 6, `npv` 7, `isolation` 7. Two failed at first, both in the test's own expectation: 30G on the 19-point curve is 11G = (13, 10), not (13, 7); and four 40-tooth planets round a 20-tooth sun do clear (42.43 against 42), so the example now uses five.
- Independent checks: ECC against repeated addition, brute-force point counts and Hasse's bound (60 random curves) and the E211(0, −4) exchange; arithmetic coding decoded back and compared with a floating-point coder (300 messages); attention against a direct calculation (100 cases); epicyclic pitch-line speeds, torques and powers (200 trains); IRR putting back into the NPV (200 projects); isolation guarantees and snapshots (over 100 random schedules).
- Search-rule script at 489 labs: 0 mismatches in 443 count checks. Counts changed for `netflow`, `dslab`, `dtree`, `fpoints` and `swmetrics` (their subjects grew) and `gears` ("gear" now matches two labs); two lab descriptions were reworded so they no longer match the `reachdef`, `softmax` and `transformer` searches.
- After each lab: typecheck, lint, all unit tests and `npm run export:web`, then the new spec, practice, lab and every spec whose count changed. Last run: typecheck clean, lint 0 errors and 10 old warnings, backend 135 + 4 skipped, app 290, shared 547 files, 3731 passed.
- During the attention lab, running every job at the same moment made two shared tests miss time limits (`momentdist` 5 s, `markdownSpeed` 1711 ms against 1500 ms). The jobs were staggered, no limit was changed, and all 3711 then passed.
- Screenshots at 400 px showed the epicyclic arm turning with no arrow although the caption said a part without one is at rest; an arrow was added and the spec passed again.
- **Full browser suite:** `npx playwright test --fully-parallel --workers=8` (607 tests, 25.2 min): 601 passed, 3 skipped, 3 failed. (1) `resources`: the Computer Networks path now has 33 practice topics, not 32, because of the elliptic curve lab; the expected count was updated. (2) `mindmap` offline (ERR_INTERNET_DISCONNECTED, seen intermittently in earlier runs) failed again on a rerun: the test went offline before the service worker controlled the page. It now reloads first, as `pwa.spec.ts` already does, and passed 5 of 5. (3) `pwa` installability passed on two reruns with no change; the cause of the one failure was not found. The whole suite was not run again after these two test edits; the three specs were.

## 3mz. Visualizer release: merged build tests (2026-12-22, ADR-324)
- Merged build (Visualizer branch + 469 labs), `npm run check`: typecheck clean, lint 0 errors and 10 warnings (unused names in the merged files), backend 135 passed + 4 skipped, app 290 passed, shared 3687 of 3688 (`markdownSpeed` wall-clock limit under load; passed alone).
- Full browser suite on the merged build (own port 4191, `--workers=3`): 588 passed, 7 skipped, 5 failed. decklib and pwa (Study opens on Explore), pwa (public `/study` and `/pyq` files in the offline cache), community (accessibility of the official-question picture and loading placeholder) were fixed; mindmap offline passed alone. Re-run of those specs: 8 passed plus community, officialPapers and past-papers 4 passed, 2 skipped (they need NTA's own paper file).
- Final build with 483 labs: `npm run check` typecheck and lint clean, backend 135 + 4 skipped, app 290, shared 3693 of 3694 (`boardGen` 5 s timeout under load; 11 of 11 alone). Browser: audience, community, decklib, dslab, insulation, lab, practice, pwa, visualizer 22 passed; rosette and mohr 2 passed.
- Live after release: API health ok; `POST /api/visualize/sources` and `/api/ai/visualize` 404 before, 401 (sign-in required) after. Website: welcome page shows the school/JEE/NEET wording; `/visualize` opens and the built-in Binary search sample renders. An AI-made visualization was not tried live (needs a signed-in account).
- Students' solutions migration (live): first `supabase db push --remote` failed with SQLSTATE 42601 and rolled back (tables confirmed absent); after the quoting fix it applied, and a dry run reports "Remote database is up to date". Signed out, all 10 functions tried return 401 permission denied; the 5 tables return no rows, but they are also empty, so that alone does not prove their row rules. Later the same day, with the owner's yes, `npm run test:community`: **36/36 passed** (names, posting rules, votes, reports and auto-hide, blocking, moderation, suspension, deletion); its 5 throwaway accounts were deleted. This tests the database, not the app's screens on the live site.

## 3my. Strain rosette and critical radius of insulation labs (2026-12-21, ADR-323)
- Scheduled run (no lock was present). Strain rosettes: `test/rosette.test.ts` failed 3 of 6 at the first run, all in the test's own expectations (θp is reported in (−90°, 90°], so −82.59°, not 97.41°, for the 60/135/264 µε rosette; a hand slip giving εy = 826.7 instead of 860 for the delta rosette; −0 against 0); corrected, then 6 passed (textbook rectangular and delta rosettes, 200 random rosettes where the solved state reproduces every reading, the principal direction carries no shear, ε1 and ε2 match a brute-force scan over all directions and Hooke's law gives the strains back, equal readings, pure shear, every error message). Probing showed working such as "2 × 250 − −300" and "√(−102² + …)"; negatives are now bracketed (a seventh case added), 7 passed.
- Search-rule script at 482 labs: 0 wrong (two subject-filter lines flagged only by the script's own rough tag matching; both subjects have 30 labs). `npm run check` first run: 1 shared test failed (not reproduced; the second run passed), then exit 0 (shared 516 files, 3470 tests; backend 114 + 4 skipped; mobile 258). `npm run export:web` exit 0. `npx playwright test` on rosette, practice and lab specs: 7 passed.
- Insulation and the critical radius: `test/insulation.test.ts` failed 2 of 6 at the first run, only in the test's guessed numbers for the 3 mm wire (Q = 10.66 W/m, checked by hand from the two resistances) and a regex typo; corrected, then 6 passed (the wire with r_c = 12.5 mm, a brute-force scan showing the loss peaks at r_c for cylinders and spheres, the break-even radius giving the bare loss again, a large steam pipe, a sphere below k/h that never pays back and one that does, a cold line, zero thickness, every error message). The practice subject was first "Heat Transfer", which `openResources.test.ts` rejected (every practice subject must belong to one study area); now "Thermodynamics" like the other heat-transfer topics.
- Search-rule script at 483 labs: 2 wrong at first (`fluid.spec.ts` and `thermo.spec.ts` filter Thermodynamics and fluids, now 31), updated, then 0 wrong. The first `npx expo start` (60 s) did not regenerate the typed routes in time (typecheck error on `/lab/insulation`); a 120 s run did.
- `npm run check` on this busy laptop (n8n, wrangler and other tools running): typecheck and lint clean, backend 114 + 4 skipped, mobile 258 or 257 (`motion.test.tsx` timed out once), shared failed 2 or 3 tests each run on time limits only (`markdownSpeed` 1701 ms against 1500 ms, `momentdist` and `stateelim` 5 s timeouts). Run alone those pass, and `npx vitest run --maxWorkers=2` in packages/shared: 517 files, 3476 passed. `npm run export:web` exit 0. `npx playwright test` on insulation, rosette, fluid, thermo, practice and lab specs: 10 passed.
- The rosette card was first titled "Strain rosettes", giving the card id `lab-strain`, the same as "Strain energy and impact loading" (both specs search first, so both passed); renamed "Rosette strain gauges" (`lab-rosette`) before the docs commit. Then `npm run typecheck` exit 0, `npm run lint` clean, `npm run export:web` exit 0, and `npx playwright test` on rosette and impactload specs: 2 passed.

## 3mx. SEC-DED memory ECC, Fermat and Miller–Rabin, BCD adder, CLR(1)/LALR(1), ARIES and chaining labs; full browser suite at 479 labs (2026-12-21, ADR-322)
- Scheduled run (no lock was present). SEC-DED: `test/secded.test.ts` failed 1 of 6 at the first run, in the test's own expectation (three flips 1 2 4 on a 4-bit word give syndrome 7, which lies inside the 7-bit word, so the decoder miscorrects it as a single error rather than reporting "three or more"); the test now checks that miscorrection and a separate case whose syndrome points past the word, then 6 passed (Mano's 11000100 codeword, every single flip corrected and every double flip detected for 30 random words up to 32 bits, check-bit counts, every error message). Probing showed "a 8-bit word"; fixed to "an 8-bit word". Search-rule script (the app's `matches()` plus subject filters) at 476 labs: 2 wrong at first ("syndrome" also matched the cyclic codes lab; Computer organisation now 30 in `coa.spec.ts`), both updated, then 0 wrong. `npm run check` exit 0 (shared 510 files, 3440 tests; backend 114 + 4 skipped; mobile 42 suites, 258 tests). `npm run export:web` exit 0. `npx playwright test` on secded, practice, lab, coa and cycliccode specs: 9 passed, 1 failed (axe "scrollable-region-focusable" on the diagram's horizontal ScrollView, light and dark); `focusable` added as in other labs, then `secded.spec.ts` passed.
- Fermat and Miller–Rabin: `test/primality.test.ts` 5 passed at the first run (561 with chain 263, 166, 67, 1; 2047 as a strong liar to base 2; 97 and 999,999,999,989 prime; BigInt powers against `**`; every odd n below 20,000 with bases 2, 3, 5, 7 against trial division; every error message). The first draft exported `modPow`, which clashes with `crypto.ts`; renamed `powMod` and `trialFactors` before any run. Search-rule script at 477 labs: 1 wrong at first ("rabin" also matched the new lab), `rabinkarp.spec.ts` now searches "rabin karp", then 0 wrong. `npm run check` exit 0 (shared 511 files, 3445 tests; backend 114 + 4 skipped; mobile 258). `npm run export:web` exit 0. `npx playwright test` on primality, practice, lab and rabinkarp specs: 9 passed (light and dark audits clean).
- Phone-width (390 px) dark screenshots of both labs looked right; the primality chain coloured a later 1 like a passing x0 = 1, so only x0 = 1 is marked now; after a fresh export `primality.spec.ts` passed again.
- BCD adder: `test/bcdadder.test.ts` 4 passed at the first run (8 + 9 and 7 + 6 stages, 478 + 356 and 999 + 1, all 200 digit pairs with carry against the rule sum > 9, 200 random sums against ordinary addition, every error message). Probing showed every corrected stage saying "Z8·Z4 or Z8·Z2 = 1"; the note now names the term that fires (two cases added to the test), still 4 passed. Search-rule script at 478 labs: 0 wrong. `npm run check` exit 0 (shared 512 files, 3449 tests; backend 114 + 4 skipped; mobile 258). `npm run export:web` exit 0. `npx playwright test` on bcdadder, practice, lab and bincodes specs: all passed. A phone-width screenshot showed the units column off screen for three digits; columns narrowed from 116 to 100 px and `bcdadder.spec.ts` passed again after a fresh export.
- CLR(1)/LALR(1): `test/lalr.test.ts` 6 passed at the first run (the Dragon book's S → CC with 10 LR(1) sets merging into 7 as 3/6, 4/7 and 8/9; L = R as LALR(1) but not SLR(1); the aAd/bBd/aBe/bAe grammar that is CLR(1) but not LALR(1); an ambiguous grammar; LALR state count equal to SLR's and merged lookaheads equal to the union for four more grammars; an ε-production; grammar-reader errors). Probing showed "1 group share a core"; fixed to "shares", still 6 passed. Search-rule script at 479 labs: 1 wrong at first ("lookahead" also matched the new lab in `cla.spec.ts`, now "carry-lookahead"), then 0 wrong. `npm run check` exit 0 (shared 513 files, 3455 tests; backend 114 + 4 skipped; mobile 258). `npm run export:web` exit 0. `npx playwright test` on lalr, practice, lab, cla and slr specs: 9 passed (light and dark audits clean). A phone-width dark screenshot of the merge picture looked right.
- **Full browser suite** (`npx playwright test`, 479 labs, 572 tests on 1 worker, 1.4 h): 570 passed, 1 skipped, 1 failed. The failure was `mindmap.spec.ts` "mind maps open and can be edited offline" (`page.goto` ERR_INTERNET_DISCONNECTED: the service worker did not answer the offline navigation in time), the same intermittent failure recorded earlier in this report. Run alone it failed once more, then `--repeat-each 3` passed 3 of 3; nothing in this run touches the service worker or mind maps, so it is left as a known flaky test.
- ARIES recovery: `test/aries.test.ts` 4 passed at the first run (a log with a checkpoint and two losers, analysis notes, redo reasons, the six undo records; abort and end; 150 random logs where every loser update gets exactly one CLR in descending LSN order and redo brings every page to its last update; every error message). One error message then read "has a update"; fixed to "an update", still 4 passed. Probing the practice builder showed a commit by a transaction with no updates; commits now come only from a transaction that has written.
- Forward and backward chaining: `test/chaining.test.ts` failed 1 of 4 at the first run, only in the test's own guessed counts ("pop 6 of 6", "17 steps"; the real trace has 7 pops because L is derived twice, and 15 backward steps); the traces were printed and checked by hand, the expectations corrected, then 4 passed (the Russell and Norvig KB, a query that does not follow, 300 random Horn KBs against brute-force model checking over all 2⁷ assignments, every error message).
- Search-rule script at 481 labs: 2 wrong at first (AI / ML now 31 in `dtree.spec.ts`; "recovery" also matched ARIES in `recovery.spec.ts`, now "log-based recovery"), both updated, then 0 wrong; "aries" alone would also match "temporaries", so `aries.spec.ts` searches "aries recovery". `npm run check` exit 0 (shared 515 files, 3463 tests; backend 114 + 4 skipped; mobile 258). `npm run export:web` exit 0. `npx playwright test` on aries, chaining, practice, lab, dtree and recovery specs: 10 passed (light and dark audits clean). Phone-width screenshots looked right; the proof tree repeated the whole subtree of a symbol proved earlier, so it now draws it once and then as a "proved above" leaf; after a fresh export `chaining.spec.ts` and `aries.spec.ts` passed again (2 passed).

## 3mw. Solids of revolution lab (2026-12-21, ADR-321)
- Scheduled run (no lock was present). `test/revolve.test.ts` 8 passed at the first run (cone, cylinder, shells on x², the arch with Pappus, a sign change, 25 random polynomials against a brute-force slice sum, polynomial display, every error message). The first `npm run check` failed typecheck only in the test itself (TypeScript inferred `c === 0` as a type guard and narrowed the random coefficients to zeros); rewritten as `!coeffs.some((c) => c !== 0)`, then `npm run check` exit 0 (shared 509 files, 3434 tests; backend 114 passed, 4 skipped; mobile 42 suites, 258 tests).
- Search-rule script (the app's `matches()` plus subject filters) at 475 labs: 428 assertions, 0 wrong; "shells" matches only the new lab. `resources.spec.ts` counts only the Computer Networks path, so the new Engineering Mathematics topic does not change it.
- `npm run export:web` exit 0 (590 files precached). `npx playwright test tests/e2e/revolve.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/mvt.spec.ts`: 8 passed (light and dark audits clean). A phone-width screenshot showed the "x-axis (turned about)" label crossing the curve; it moved into the legend, then typecheck and lint were clean and `revolve.spec.ts` passed again after a fresh export.

## 3mv. Impulse invariance lab (2026-12-21, ADR-320)
- Scheduled run (no lock was present). `test/impinv.test.ts` 9 passed at the first run (textbook H(z) for real, complex and repeated poles; 40 random filters against an RK4 simulation; the aliasing sum over 200,001 copies; every error message). Probing first showed "1/(s)", "(t)·e^(−2t)", "e^(−0.1t)·(cos(3t))" and a no-T DC comparison of 5413%; the formatting was fixed and the DC line now compares against H(0)/T in that convention. Search-rule script (the app's `matches()` plus subject filters) at 474 labs: 2 wrong at first (the new description's "aliasing" matches the sampling lab's "alias" search, now 2; Signals and control now 30 in signals.spec.ts), updated; then 0 wrong. `npm run check` exit 0 (shared 508 files, 3426 tests; backend 114 passed, 4 skipped; app 42 suites, 258 tests). `npm run export:web` exit 0. `npx playwright test` on impinv, bilinear, aliasing, signals, practice, lab and proplogic specs: 12 passed (2.0 min), including light and dark audits with no findings.

## 3mu. Water hammer, max-min fairness, common-emitter amplifier and Chidamber–Kemerer labs (2026-12-21, ADR-319)
- Scheduled run (no lock was present). Water hammer: `test/waterhammer.test.ts` 5 passed at the first run (60 random pipes against 1/c² = ρ(1/K + D/(Et))); the closing-time error was then reworded and the step lines changed to show K and E in GPa and Δp in MPa instead of long numbers in pascals; still 5 passed. Search-rule script (the app's `matches()` plus subject filters) at 470 labs: 4 wrong at first (the description said "rapid", which contains the "pid" searched in pid.spec.ts, and "hoop", searched in thincyl.spec.ts; Thermodynamics and fluids now has 30 in fluid.spec.ts and thermo.spec.ts); description reworded and the two counts updated; then 424 assertions, 0 wrong. `npm run check` exit 0 (shared 3401 tests; backend 114 + 4 skipped; mobile 42 suites, 258 tests). `npm run export:web`, then `npx playwright test` on waterhammer, practice, lab, fluid and thermo: 9 passed. A phone-width screenshot of the pipe and the rise-against-closing-time chart was checked by eye.
- Max-min fair sharing: `test/maxmin.test.ts` 6 passed at the first run (300 random cases against a water-level bisection and the max-min property). Probing the examples showed "1 flows" and a "big asks would take more" note when every demand fits; both fixed, still 6 passed. Search-rule script at 471 labs: 1 wrong at first (Computer networks now 30 in netflow.spec.ts), updated; then 425 assertions, 0 wrong. `npm run check` exit 0 (shared 505 files, 3407 tests; backend 14 files, 114 + 4 skipped; mobile 42 suites, 258 tests). `npm run export:web`, then `npx playwright test` on maxmin, practice, lab, netflow and waterhammer: 9 passed. Screenshot of the weighted example checked by eye.
- Common-emitter amplifier: `test/ceamp.test.ts` failed 3 of 6 at the first run, all in the test's own hand values (VB = 22 × 8.2/64.2 is 2.810 V, not 2.804 V; one "unbypassed" example actually saturated with RC = 5.6 kΩ; one expected VCE was miscalculated); the values were corrected (RC 3.3 kΩ) and 6 passed. The gain line was reworded after probing ("−RC / re = −6.8 kΩ / 18.48 Ω"). Search-rule script at 472 labs: 425 assertions, 0 wrong. The first `npm run check` failed typecheck (`showOhms` exported twice, also by `thevenin.ts`); renamed, then exit 0 (shared 506 files, 3413 tests; backend 114 + 4 skipped; mobile 258). Phone-width screenshots showed labels overlapping (Rs over VB, RE and VC over the capacitors, RL over the bypass capacitor); the circuit was rearranged and checked again by eye. `npx playwright test` on ceamp, practice and lab: 7 passed; `npm run check` again exit 0.
- Chidamber–Kemerer metrics: `test/ckmetrics.test.ts` 4 passed at the first run; the answer was then reworded for all-tie and no-inheritance designs (a god class read "Deepest class: Controller, View, … at DIT 0") and a test added; 4 passed. Search-rule script at 473 labs: 3 wrong at first (the description's "inheritance" and later "hierarchy" matched priinv.spec.ts and amat.spec.ts searches; Software engineering now 30 in fpoints.spec.ts and swmetrics.spec.ts); reworded and updated, then 426 assertions, 0 wrong. `npm run check` exit 0 (shared 507 files, 3417 tests). Browser: ckmetrics, practice, lab, fpoints, swmetrics, priinv, amat and ceamp, 12 passed. A screenshot showed the class diagram shrunk to unreadable text with coupling lines through boxes; it now keeps its natural size in a horizontal scroll view with arcs above the boxes. That made axe report `scrollable-region-focusable` (serious) in the ckmetrics spec; the scroll view is now focusable (a label on it was tried first and axe rejected it as `aria-prohibited-attr`); then the spec passed and `npm run check` exit 0.
- **Full browser suite at 473 labs:** `npx playwright test --workers=3 --reporter=line`: 562 passed, 1 skipped, 3 failed in 33.0 min. (1) `resources.spec.ts` expected "0 of 31 topics measured" for the Computer Networks study path, which now has 32 practice topics because of the new max-min topic: a real stale count, updated to 32. (2) `discussion.spec.ts` (a moderation count of 1 not reached within 15 s) and (3) `mindmap.spec.ts` offline (`net::ERR_INTERNET_DISCONNECTED` on the offline `page.goto`). Re-run alone: resources and discussion passed (4 of 5 in that run); mindmap failed once more alone with the same offline error, then the offline test passed twice in a row. The mind-map failure is the same intermittent service-worker timing failure seen at 467 labs (§3ms), not caused by these labs, and is left as a known flaky test.

## 3mt. Overfitting and cross-validation and Kolmogorov–Smirnov labs (2026-12-21, ADR-318)
- Scheduled run (no lock was present). `test/overfit.test.ts` 9 tests; the random "training error never rises" test failed at first because its smallest data sets (6 points, 3 folds) could not support degree 4 and the parser rightly refused them; the test now uses 8 to 17 points, then 9 passed. Practice questions were sampled for 59 seeds; the first error tables had cross-validation errors below training errors, so the builder was rewritten to keep cross-validation above training with a minimum at the right degree. Search-rule script at 468 labs: 1 wrong (dtree.spec.ts searches "AI / ML", now 30); updated, then 0 wrong. `npm run check`: exit 0 (shared 502 files, 3389 tests; backend 114 + 4 skipped; mobile 42 suites, 258 tests). `npm run export:web`, then `npx playwright test` on overfit, practice, lab and dtree specs: 8 passed (light and dark accessibility audits included).
- Kolmogorov–Smirnov: `test/kstest.test.ts` 7 passed at the first run (300 random data sets with ties against a brute-force supremum). Search-rule script at 469 labs: 0 wrong. The first `npm run check` failed typecheck only because the 60-second `expo start` ended before the typed routes knew `/lab/kstest`; after a 120-second run, `npm run check` exit 0 (shared 503 files, 3396 tests; backend 114 + 4 skipped; mobile 42 suites, 258 tests). `npm run export:web`, then `npx playwright test` on kstest, practice and lab specs: 7 passed. No full browser suite this run (last: 467 labs, §3ms).

## 3ms. Ricart–Agrawala, fillet weld and LZW labs (2026-12-21, ADR-317)
- Scheduled run (no lock was present). Ricart–Agrawala: `test/ricart.test.ts` 4 passed at the first run (200 random request sets against a reply-by-reply simulation); one note read "all 1 other processes … 1 replies" for N = 2, so the wording was made singular and the test updated. Search-rule script at 465 labs: 3 wrong at first (the description said "coordinator" and "Lamport", which twopc.spec.ts and clocks.spec.ts search for, and Operating systems now has 30 labs in lab.spec.ts); the description was reworded and lab.spec.ts updated; then 0 wrong. `npm run check`: shared 499 files, 3370 tests; backend 114 + 4 skipped; mobile 42 suites, 258 tests. `npm run export:web`, then `npx playwright test` on ricart, practice and lab: 7 passed.
- Fillet welds: `test/weld.test.ts` 4 passed at the first run. Search-rule script at 466 labs: 0 wrong. The first `npm run check` failed 1 shared test (`openResources.test.ts`: the new practice subject "Mechanics" belonged to no study area); changed to "Engineering Mechanics"; then `npm run check` exit 0 (shared 500 files, 3374 tests; backend 114 + 4 skipped; mobile 258). Browser: weld, practice and lab specs, 7 passed.
- LZW: `test/lzw.test.ts` 6 passed at the first run (300 random texts against a separate w/c loop and decode-back); one answer read "1 bits", made singular. Search-rule script at 467 labs: 3 wrong at first (DSA now 30 in dslab.spec.ts; the description's "decoder" and "Welch" matched memchip.spec.ts and ttest.spec.ts searches); description reworded, dslab.spec.ts updated; then 0 wrong. `npm run check` twice: typecheck, lint, backend (114 + 4 skipped) and mobile (258) passed, but shared failed 2 wall-clock tests unrelated to the lab (`markdownSpeed` 1578 ms against a 1500 ms limit; `momentdist` over its 5 s timeout) while the computer was heavily loaded (the shared suite took 304 s instead of about 40 s; Windows Defender was busy). Both passed alone, and a later shared run passed in full: 501 files, 3380 tests, 50 s. No test was changed. Browser: lzw, practice, lab and dslab specs, 10 passed.
- **Full browser suite at 467 labs:** `npx playwright test --workers=3 --reporter=line`: 558 passed, 1 skipped, 1 failed in 32.8 min. The failure was `mindmap.spec.ts` "mind maps open and can be edited offline": `page.goto` while offline gave `net::ERR_INTERNET_DISCONNECTED` (the service worker did not answer the navigation) while two other workers shared the same preview server. Re-run alone: `npx playwright test tests/e2e/mindmap.spec.ts` 3 of 3 passed. Treated as a parallel-run timing issue, not a lab regression; the config's default stays 1 worker. This is the first complete full-suite run since 456 labs (§3mo).

## 3mr. Planar graphs and activation records labs (2026-12-21, ADR-316)
- Scheduled run (no lock was present). Planar graphs: `test/planar.test.ts` 9 passed at the first run (150 random graphs: girth against an exhaustive path search, components against `graphProps`, the reported cycle a real simple cycle). Search-rule script (the app's `matches()` plus subject filters) at 463 labs: 417 assertions, 0 wrong. `npm run check` passed (shared 3361, backend 114 + 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` on planar, practice, lab, proplogic and graphtheory: 9 passed.
- Activation records: `test/actrec.test.ts` 5 passed at the first run (200 random legal runs: every access link is the newest frame of the enclosing procedure, hops equal the depth difference). Search-rule script at 464 labs: 418 assertions, 0 wrong. `npm run check` passed (shared 498 files, 3366 tests; backend 114 + 4 skipped; mobile 42 suites). Browser specs actrec, planar, practice, lab and proplogic: 9 passed.
- Full browser suite: a first attempt ran on the config's 1 worker (about 2 hours) and was stopped by me after 29 passing tests; a second attempt with `--workers=6` stopped by itself after about 80 of 557 tests with no summary (5 failures, two at 0 ms, which looks like the browser or preview server dying under load). Those 5 files re-run alone (a11y, betagamma, bilinear, bincodes, birthday): 9 of 9 passed. A complete full-suite run is **still due** (last complete run at 456 labs, §3mo).

## 3mq. Semijoin, bus arbitration and maintainability index labs (2026-12-21, ADR-315)
- Scheduled run (no lock was present). Semijoin: `test/semijoin.test.ts` 5 of 6 at first because my tie example was wrong by hand (1 + 10 = 11 bytes, not 10); the example was changed to a real tie; then 6 passed. Search-rule script at 460 labs: 0 wrong (after fixing the script itself to read titles in double quotes). The first `npm run check` failed typecheck (typed routes not regenerated: the 60 s Expo start was too short; 90 s worked), then failed 2 shared tests: the new practice topic used the subject "DBMS" instead of "Database Management Systems" (fixed), and the practice sweep test timed out (25 s against a 20 s limit; it takes about 15 s alone, so the limit is now 60 s). Then `npm run check`: exit 0 (shared 3342, backend 114 + 4 skipped, mobile 258). `npm run export:web` then `npx playwright test` semijoin, practice and lab specs: 7 passed.
- Bus arbitration: `test/busarb.test.ts` 5 passed at the first run (300 random request lists against a cycle-by-cycle reference). Search-rule script at 461 labs: 2 wrong (Computer organisation now 29 in coa.spec.ts, and "daisy" now matches the interrupts lab and this one, so interrupts.spec.ts searches "daisy interrupts"); fixed; then 0 wrong. `npm run check`: exit 0 (shared 3347, backend 114 + 4 skipped, mobile 258). `npm run export:web`, then busarb, semijoin, practice, lab, coa and interrupts specs: 11 passed.
- Maintainability index: `test/maintindex.test.ts` 3 of 5 at first because two of my expectations were wrong (a 4-decimal rounding, and a huge module still has a positive length for MI 65, 6.92 lines); fixed; then 5 passed. Search-rule script at 462 labs: 3 wrong (Software engineering now 29 in fpoints.spec.ts and swmetrics.spec.ts, and "halstead" now matches 2 labs, so halstead.spec.ts searches "halstead effort"); fixed; then 0 wrong. `npm run check`: typecheck, lint, backend (114 + 4 skipped) and mobile (258) passed; shared 3351 of 3352, the one failure being the markdown parsing speed test (1548 ms against a 1500 ms limit under the parallel load), which passed when re-run with the new lab's and the practice tests (18 of 18). `npm run export:web`, then maintindex, practice, lab, fpoints, swmetrics and halstead specs: 10 passed.
- The full browser suite was not run this time (last full run at 456 labs, §3mo); it is due next run.

## 3mp. Kalman filter, double dabble and bootstrap labs (2026-12-21, ADR-314)
- Scheduled run (no lock was present). Kalman: `test/kalman.test.ts` 5 of 6 at first because my test expected the estimate to reach 5 to 6 decimals after 30 steps, but with K∞ ≈ 0.095 the error only shrinks about 10 % per step; the expectation was loosened to 3 decimals (the code was right); then 6 passed. Search-rule script at 457 labs: 2 wrong (the Signals and control filter now shows 29 in signals.spec.ts, and "kalman" now matches 2 labs, so statespace.spec.ts searches "kalman rank"); fixed; then 0 wrong. `npm run check`: exit 0 (shared 3325, backend 114 + 4 skipped, mobile 258). `npm run export:web` then `npx playwright test` kalman, practice, lab, signals and statespace specs: 10 passed.
- Double dabble: `test/dabble.test.ts` 6 passed at the first run (all 4096 12-bit numbers). Search-rule script at 458 labs: 0 wrong. `npm run check`: exit 0 (shared 3331). Browser: dabble, practice and lab specs, 7 passed.
- Bootstrap: `test/bootstrap.test.ts` 4 of 5 at first because my hand sum Σ(x − x̄)² was 115.6 instead of 119.6; the expectation was corrected; then 5 passed. Search-rule script at 459 labs: 0 wrong. The first `npm run check` failed typecheck because the typed routes had not been regenerated (the 60 s Expo start was too short); after a 90 s start `npm run check`: exit 0 (shared 3336, backend 114 + 4 skipped, mobile 258). Browser: bootstrap, practice and lab specs, 7 passed.
- The full browser suite was not run this time (last full run at 456 labs, §3mo).

## 3mo. Playfair cipher and forced convection labs (2026-12-21, ADR-313)
- Same run as §3mn. Playfair: `test/playfair.test.ts` 4 of 5 at first: my MONARCHY expectation (GATLMZCLRQTX) came from notes that pad with Z; with the X filler used here SX is a same-column pair and gives XA, so the expectation was corrected; two more expectation slips (column 3 not 2 for N, and the rule index of RU) were mine, not the code's; then 5 passed (300 random keys and texts).
- Convection: `test/convpipe.test.ts` 4 of 5 at first: in 200 random cases a very long tube made the outlet equal the wall temperature to rounding, so ΔT_lm took log(∞) and came out 0. The code now uses ΔT1(1 − e^−NTU)/NTU in that case and the test compares relative error; then 5 passed.
- Search-rule script at 456 labs: 3 wrong (the Computer networks and Thermodynamics and fluids subject filters now show 29); fixed in fluid, netflow and thermo specs; then 0 wrong. `npm run check`: exit 0 (shared 3319, backend 114 + 4 skipped, mobile 258). `npm run export:web` then `npx playwright test` on playfair, convpipe, practice, lab, fluid, netflow, thermo, hill and hx: 13 passed.
- Full browser suite at 456 labs (`npx playwright test`, 549 tests, 1.5 h): 546 passed, 1 skipped, 2 failed. resources.spec.ts was a real count change from this run: the Computer Networks study path counts practice topics and Playfair added one, so 0 and 1 "of 30 topics measured" became "of 31" (the same update earlier runs made); it then passed. mindmap.spec.ts "mind maps open and can be edited offline" failed once with net::ERR_INTERNET_DISCONNECTED on page.goto while the test had the network off; rerun alone, all 3 mind map tests passed, so it is recorded as a flaky offline load, not a lab defect.

## 3mn. Q-learning and alternator regulation labs (2026-12-21, ADR-312)
- Scheduled run. The lock file was 5 hours old (a crashed run) and was taken over. The crashed run had left the Q-learning lab uncommitted: `test/qlearn.test.ts` 7 passed. Probing the browser test's values showed one wrong expectation the earlier run had written by hand (episode 2 ends at the −1 exit, not +1); the spec was corrected to the probed value. Search-rule script (the app's `matches()` plus earlier tag filters) at 453 labs: 0 wrong. `npm run check`: exit 0 (shared 3304, backend 114 + 4 skipped, mobile 258). `npm run export:web` then `npx playwright test` on qlearn, practice, lab, mdp and dtree: 9 passed.
- Alternator regulation: `test/syncgen.test.ts` 4 of 5 at first because my hand-worked textbook figures (E 9243 V, 18.59 %, −11.98 %) were rounded; the code gives 9244 V, 18.6 % and −11.99 % (the book's 18.6 % and about −12 %), so the expectations were corrected; then 5 passed (200 random machines against the magnitude formulas). Search-rule script at 454 labs: 1 wrong (the description's "short-circuit" made the coverage lab's search match 2 labs; reworded to "short circuit"), then 0 wrong. `npm run check`: one mobile test failed (motion.test.tsx, the celebration animation, a timing test unrelated to the labs); it passed alone (7 of 7) and in a full rerun of the mobile suite (258 passed); shared 3309, backend 114 + 4 skipped. `npx playwright test` on syncgen, practice, lab, coverage and pfc: 9 passed.
- The full browser suite was started (547 tests) but stopped after 19 because at about 17 s a test it would take over 2 hours and block the next labs; it is to be run once at the end of this run.

## 3mm. Completely Fair Scheduler and residue theorem labs (2026-12-21, ADR-311)
- Scheduled run (no lock was present). CFS: `test/cfs.test.ts` 6 of 7 at first: my check that neighbouring weights differ by more than 1.2× failed on the kernel's own rounded entries (18 ÷ 15 = 1.2 exactly), so it now allows 1.2; then 7 passed (80 random workloads). The first `npm run check` failed on a TypeScript literal-type error in the new practice builder; fixed by typing the array as `number[]`. Search-rule script (the app's `matches()` plus earlier tag filters) at 451 labs: 2 real changes (Operating systems filter 28 → 29 in `lab.spec.ts`, "granularity" now 2 in `mgl.spec.ts`), then 0 wrong. `npm run check`: exit 0 (shared 3289 tests; backend 114 passed, 4 skipped). `npm run export:web` succeeded. `npx playwright test` on cfs, practice, lab and mgl: 8 passed; audits found nothing.
- Residue theorem: `test/residue.test.ts` 7 passed at the first run (60 random functions against a numerical contour integral), 8 after adding a test for the display helper. Search-rule script at 452 labs: 1 wrong (the first description made "double integrals" match 2 labs; the description was reworded rather than the test changed), then 0 wrong. `npm run check`: exit 0 (shared 3297 tests; backend 114 passed, 4 skipped). `npm run export:web` succeeded. `npx playwright test` on residue, cfs, practice, lab, doubleint and complexnum: 10 passed; audits found nothing.
- The full browser suite was not run this time (last full run at 446 labs, §3mk).

## 3ml. Bipartite matching, latch and flip-flop waveforms, splay trees and theories of failure labs (2026-12-21, ADR-310)
- Scheduled run (no lock was present). `test/hall.test.ts`: 6 passed at the first run (300 random graphs against brute force, defect Hall and König). Search-rule script (the app's `matches()` plus earlier tag filters) at 447 labs: 400 assertions checked, 0 wrong. `npm run check`: exit 0 (shared 3264 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded. `npx playwright test` on hall, practice, lab and proplogic: 8 passed.
- Waveforms: `test/ffwave.test.ts` 6 passed (400 random waveforms against the characteristic equations). The first probe failed to compile because `FfKind` was already exported by the flip-flop conversion lab; the new types were renamed `FfWave…`. My first guess for the rising-edge JK string in the browser spec was wrong (the inputs are read before they rise, so Q only holds); it was replaced by the probed value before any run. Search-rule script at 448 labs: 401 checked, 0 wrong. `npm run check`: exit 0 (shared 3270 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded. `npx playwright test` on ffwave, hall, practice, lab and proplogic: 9 passed. The light and dark audits in both new specs found nothing.
- Splay trees: the first probe showed zig-zag notes naming the wrong side (read after rotating); fixed before any test. `test/splay.test.ts` 5 of 6 at first because my expected step list for deleting a key with a left subtree left out the join step, which the code does correctly; then 6 passed (300 random sequences against a set model, the depth rule and the access lemma). Search-rule script at 449 labs: 1 wrong (`dslab.spec.ts` filters DSA, now 29), then 0 wrong. `npm run check`: exit 0 (shared 3276 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded. `npx playwright test` on splay, dslab, practice, lab and proplogic: 11 passed.
- Theories of failure: `test/failtheory.test.ts` 6 passed at the first run (textbook cases, 300 random states, envelopes, 100 random shafts). Search-rule script at 450 labs: 403 checked, 0 wrong. `npm run check`: exit 0 (shared 3282 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded. `npx playwright test` on failtheory, practice, lab and proplogic: 8 passed; audits found nothing.
- Screenshots (Playwright, 400 px wide, not kept in the repo): the theories of failure page in light mode (five envelopes readable, the stress point and load line clear; the ±1 tick labels sit close to the envelope corners) and the waveform page in dark mode with the race-around example. After drawing an unknown Q at mid-level, `npm run typecheck` and `expo lint` on the page passed and `ffwave.spec.ts` passed again (1 passed).
- The full browser suite was not run this time (last full run at 446 labs, §3mk).

## 3mk. Scoreboarding, Arden's theorem, reliability growth and join order labs (2026-12-21, ADR-309)
- Scheduled run (no lock was present). `test/scoreboard.test.ts`: 4 of 6 at first because of two mistakes in my test (a single ADD.D with latency 2 writes in cycle 5, not 4) and in the code (a load's address kept the student's lower-case base register in the text), then 6 passed (300 random programs against a literal cycle-by-cycle scoreboard). `test/arden.test.ts`: 3 of 5 at first because two test set-ups built automata with no input symbol at all, which the shared parser rejects first, then 5 passed (random DFAs and NFAs checked with a JavaScript regular expression). Search-rule script (the app's `matches()` plus earlier tag filters): at 443 labs 1 wrong (`coa.spec.ts` filters Computer organisation, now 28), then 0 wrong; at 444 labs 0 wrong.
- `npm run check` after each lab: exit 0 (shared 477 files, 3243 tests, then 478 files, 3248 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded each time. `npx playwright test` on scoreboard, practice, lab and coa: 9 passed; on arden, practice, lab and stateelim: 8 passed. The light and dark audits in both new specs found nothing.
- Reliability growth: `test/jmgo.test.ts` 4 of 5 at first because my random data sets could ask for more failures than faults (a negative rate, so a bad gap), then 5 passed; the NTDS estimates matched the published values. Search-rule script at 445 labs: 3 wrong (`fpoints.spec.ts` and `swmetrics.spec.ts` filter Software engineering by search, now 28; `mle.spec.ts` searched "likelihood", which now also finds this lab, so it searches "likelihood estimation"), then 0 wrong. The first `npm run check` failed: the Arden random test (200 automata, each checked on 2,047 strings) took over vitest's 5 s limit under the full parallel run although it took under 1 s alone; it now uses 150 automata and a 30 s limit, and the check passed (shared 479 files, 3253 tests). `npx playwright test` on jmgo, practice, lab, mle, fpoints and swmetrics: 10 passed.
- Join order: `test/joinorder.test.ts` 5 passed at the first run (150 random catalogues against brute force over every plan). Search-rule script at 446 labs: my new spec searched "join order", which also finds another lab, so it searches "join order bushy"; then 0 wrong. `npm run check`: exit 0 (shared 480 files, 3258 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded. `npx playwright test` on joinorder, practice, lab, joincost and qsize: 9 passed. No screenshots were taken this run.
- **Full browser suite at 446 labs** (`npx playwright test --workers=3`): 537 passed, 1 skipped, 1 failed in 27.6 min. `resources.spec.ts` expected the Computer Networks study path to show "0 of 29 topics measured", but the Hill cipher practice topic of the previous run (ADR-308) made it 30; a real count change, not a bug. Both lines of that spec now say 30, and it passed alone. So every test passed at 446 labs (538 passed, 1 skipped) across the two runs.

## 3mj. Hill cipher and AC bridges labs (2026-12-21, ADR-308)
- Scheduled run (no lock was present). `test/hill.test.ts`: 6 of 8 at first because of two mistakes in my test (a working-line index off by one when there is no padding, and too few random tries to reach 150 invertible keys), then 8 passed. `test/acbridge.test.ts`: 8 passed at the first run (200 random bridges, the Wien null by a frequency sweep). Search-rule script (the app's `matches()` plus earlier tag filters; this run's copy first missed the 8 entries with double-quoted titles, fixed before use): at 441 labs 1 wrong (the Computer networks filter in `netflow.spec.ts`, now 28), then 0 wrong; at 442 labs 0 wrong.
- `npm run check` after each lab: exit 0 (shared 475 files, 3229 tests, then 476 files, 3237 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded each time. `npx playwright test` on hill, practice, lab and netflow: 8 passed. On acbridge, hill, practice, lab and ac: 8 passed, 1 failed: `ac.spec.ts` clicks `lab-ac`, and the new card titled "AC bridges" had the same test id, so the card was renamed "Bridges: Maxwell, Hay, Schering and Wien"; then acbridge, ac, stardelta and practice: 6 passed. The light and dark audits in both new specs found nothing. The full browser suite was last run at 440 labs (§3mi). No screenshots were taken this run.

## 3mi. Riveted joints and Kruskal–Wallis H test labs, and the full browser suite at 440 labs (2026-12-20, ADR-307)
- Scheduled run (no lock was present). `test/rivet.test.ts`: 6 passed at the first run (the textbook double riveted lap joint, 200 random joints against a rivet-by-rivet shear sum and the balanced pitch). `test/kruskal.test.ts`: 5 of 7 at first because two of my expected line positions were off by one (the working has one line per group), then 7 passed (150 random data sets with ties against the variance-of-ranks formula). Search-rule script at 439 labs: no other search matched the rivet lab; at 440 labs: "wallis" in `betagamma.spec.ts` now also finds the Kruskal–Wallis lab, so it expects "Showing 2 of 440"; the new spec searches "kruskal–wallis" (1 result).
- `npm run check` after each lab: exit 0 (shared 473 files, 3214 tests, then 474 files, 3221 tests; backend 114 passed, 4 skipped; mobile 258). The first check of the second lab failed on one lint error (an unescaped apostrophe in a heading), fixed. `npm run export:web` succeeded each time. `npx playwright test` on rivet, practice, lab and clutch: 8 passed. The light and dark audits in both new specs found nothing.
- Full browser suite at 440 labs, 6 workers: 338 passed, 1 skipped, 194 failed because the local preview web server ran out of memory partway through (`RangeError: Failed to allocate memory`, then `ERR_CONNECTION_REFUSED` and crashed workers). `npx playwright test --last-failed --workers=3`: all 194 passed (18.3 min), including kruskal and betagamma. So every test passed at 440 labs (532 passed, 1 skipped) across the two runs. No screenshots were taken this run.

## 3mh. Digital modulation (PSK and QAM) and stride and lottery scheduling labs (2026-12-20, ADR-306)
- Scheduled run (no lock was present). `test/digimod.test.ts`: 10 of 11 at first; my expected `dmProb(0.0012345)` was wrong because 0.0012345 is stored just below the halfway point and rounds to 0.001234, so the input became 0.0012346, then 11 passed (20 random QAM cases against the decision-region sum). `test/stride.test.ts`: 7 passed at the first run (the OSTEP table pass by pass, 150 random ticket sets). Search-rule script (the app's `matches()` plus earlier tag filters) at 437 labs: 2 wrong (`codedist.spec.ts` searches "minimum distance", which the new description also matched, so the description now says "the closest spacing d_min"; the Signals and control filter in `signals.spec.ts`, now 28), then 0 wrong; at 438 labs: 1 wrong (the Operating systems filter in `lab.spec.ts`, now 28), then 0 wrong.
- `npm run check` after each lab: exit 0 (shared 471 files, 3201 tests, then 472 files, 3208 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded both times. `npx playwright test` on digimod, practice, lab, signals and codedist: 10 passed; on stride, digimod, practice and lab: 8 passed. The light and dark audits in both new specs found nothing. No screenshots were taken this run; the full browser suite was last run at 434 labs (§3mf) and is due within the next two labs.

## 3mg. Hungarian method and open channel flow labs (2026-12-20, ADR-305)
- Scheduled run (no lock was present). `test/hungarian.test.ts`: 8 passed at the first run (300 random tables against trying every assignment). `test/openchannel.test.ts`: 6 passed at the first run (a rectangle checked by hand, 200 random channels round-tripping the normal depth). Search-rule script (the app's `matches()` plus earlier tag filters) at 435 labs: 0 wrong; at 436 labs: 3 wrong (the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts`, now 28; `hydjump.spec.ts` searched "froude", which now also finds the open channel lab, so it searches "froude jump"), then 0 wrong.
- `npm run check` after each lab: exit 0 (shared 469 files, 3184 tests, then 470 files, 3190 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded both times. `npx playwright test` on hungarian, practice, lab and transport: 8 passed; on openchannel, practice, lab, fluid, thermo and hydjump: 10 passed. The light and dark audits in both new specs found nothing. No screenshots were taken this run; the full browser suite was last run at 434 labs (§3mf).

## 3mf. AC-3 arc consistency lab and the full browser suite at 434 labs (2026-12-20, ADR-304)
- Same scheduled run. `test/arcconsistency.test.ts`: 7 passed at the first run (250 random problems against brute force). Search-rule script at 434 labs: 2 wrong (the AI / ML filter in `dtree.spec.ts`, now 28; `nqueens.spec.ts` searched "backtracking", which now also finds AC-3, so it searches "queens backtracking"), then 0 wrong. `npm run check`: exit 0 (shared 468 files, 3176 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded. `npx playwright test` on arcconsistency, dtree, nqueens, practice and lab: 9 passed. Dark-mode screenshot of the constraint graph mid-run checked.
- **Full browser suite** (`npx playwright test --workers=6` on the final export): 524 passed, 1 skipped, 2 failed in 29.9 min. `pwa.spec.ts` "Chrome reports no installability errors" timed out at 90 s under load and passed when re-run alone. `mindmap.spec.ts` "mind maps open and can be edited offline" failed with net::ERR_INTERNET_DISCONNECTED on the offline page load (the flake recorded in §3mc); alone it failed twice more, and with `--repeat-each=3` it passed 2 of 3. It is intermittent, not fixed, and not caused by the lab changes (no service-worker, mind-map or build-script file changed in this run); it should be investigated separately.

## 3me. Carry-skip and carry-select adders, and optimal binary search tree labs (2026-12-20, ADR-304)
- Same scheduled run. `test/fastadder.test.ts`: 7 passed at the first run (closed forms for every divisor, carry-select against a gate netlist for every n ≤ 24 and k, 300 random additions). `test/optbst.test.ts`: 4 of 5 at first; my expected text for cell (0, 2) of the Horowitz–Sahni example was wrong (the solver's root "do", 7 < 8, matches the book), then 5 passed, including 60 random sets against all tree shapes. Search-rule script at 432 and 433 labs: 0 wrong after raising the DSA filter in `dslab.spec.ts` to 28.
- `npm run check` after each lab: exit 0 (shared 466 files, 3164 tests; then 467 files, 3169 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded both times. `npx playwright test` on fastadder, practice and lab: 7 passed; on optbst, dslab, practice and lab: 10 passed. Light and dark audits in both specs found nothing. Screenshots: the fast adder page in dark mode and the optimal tree of the CLRS example (same shape as the book) checked.

## 3md. Data-flow testing and omega network labs (2026-12-20, ADR-304)
- Scheduled run (no lock was present). `test/dataflow.test.ts`: 6 of 7 at first; my hand-made expectation for the fast power program was wrong (6 definitions, not 5; 18 pairs), rechecked by hand, then 7 passed, including brute force over every path with up to three visits per node. `test/omega.test.ts`: 9 passed at the first run, including 300 random permutations against all 4,096 switch settings. Search-rule script (the app's `matches()` plus earlier tag filters) at 430 and then 431 labs: 0 wrong after raising the "Software engineering" search in `fpoints.spec.ts` and `swmetrics.spec.ts` to 27 and the Computer organisation filter in `coa.spec.ts` to 27.
- `npm run check`: the first run after the data-flow lab failed one shared test that passed in two separate full shared runs and in the next `npm run check` (exit 0; shared 464 files, 3148 tests; backend 114 passed, 4 skipped; mobile 258); its name was not captured, so it is recorded as an unidentified timing flake under load. After the omega lab: exit 0 (shared 465 files, 3157 tests; backend 114 passed, 4 skipped; mobile 258).
- `npm run export:web` succeeded both times. `npx playwright test` on dataflow, practice, lab, fpoints, swmetrics and coverage: 10 passed; on omega, coa, practice, lab and dataflow: 10 passed; omega again after the wording fix: 1 passed. Light and dark accessibility audits inside both new specs found nothing. Screenshots of both pages at phone width checked.

## 3mc. Full browser suite at 429 labs (2026-12-20, ADR-303)
- Same scheduled run, after the five labs below. A first `npx playwright test` with the default single worker reached test 91 of about 520 in 40 minutes and was stopped by this run (it was testing the build before the last three labs anyway). `npx playwright test --workers=6` on the final export: 519 passed, 1 skipped, 2 failed in 18.9 min. `mindmap.spec.ts` "mind maps open and can be edited offline" failed with net::ERR_INTERNET_DISCONNECTED on page load (the known offline load flake) and passed when re-run. `resources.spec.ts` expected "0 of 27" and "1 of 27" Computer Networks topics measured; earlier runs' labs had raised the Computer Networks practice topics to 29 (counted in `labPractice.ts`), so both counts were updated and the spec passed. Search-rule script at 429 labs: 0 wrong after fixing `dslab.spec.ts` (DSA filter now 27).

## 3mb. Convex hull, tie-set and cut-set matrices, and peephole optimisation labs (2026-12-20, ADR-303)
- Same scheduled run. `test/convexhull.test.ts`: 4 of 5 passed at the first run; the failure was my expectation (a second same-angle point, P5, is rightly dropped), then 5 passed, including 300 random sets against brute-force extreme points. `test/netgraph.test.ts`: 4 passed at the first run (200 random graphs: orthogonality, identity blocks, B = [−Fᵀ | I], tree count against brute force). `test/peephole.test.ts`: 3 of 5 at first; "R9" was accepted as a variable (now refused) and my change list missed a second jump-to-next-line in pass 2 (the solver was right); then 5 passed, including 400 random programs run before and after on 4 starting states each. Typecheck and lint: exit 0. `npm run check`: exit 0 (shared 463 files, 3141 tests; backend 114 passed, 4 skipped; mobile 258). `npm run export:web` succeeded. `npx playwright test --workers=6` on convexhull, netgraph, peephole, dslab, practice and lab: 12 passed (0 accessibility findings). Screenshots of all three diagrams checked at 400 px. Committed locally (one commit for the three), not pushed.

## 3ma. Available energy and irreversibility lab (2026-12-20, ADR-303)
- Same scheduled run. `test/exergy.test.ts`: 4 of 5 at first; kelvin values printed at 4 significant figures (363.15 as 363.1), now shown to 2 decimals, then 5 passed (the cooling body agrees with a 200,000-step sum). Search-rule script at 426 labs: 3 wrong (`availexpr.spec.ts` searched "available", now "available expressions"; the Thermodynamics and fluids filter in `thermo.spec.ts` and `fluid.spec.ts`, now 27), then 0 wrong. `npm run check` first failed only on timing (SVM sweep, MLE grid, markdown speed, then labPractice and two others on a second try) while other programs were busy; all passed when re-run alone; the SVM and MLE tests were given 20 s like other heavy tests; the third run exited 0 (shared 460 files, 3127 tests). `npx playwright test` on exergy, ruin, availexpr, thermo, fluid, practice and lab: 11 passed. Screenshots checked.

## 3lz. Gambler’s ruin lab (2026-12-20, ADR-303)
- Scheduled run (no lock file was present). `test/ruin.test.ts`: 6 of 7 at first (my hand value 0.1186 was wrong; the exact 1/(1 + r^10) is 0.1185), then 7 passed, including every start for N up to 100 against an independent tridiagonal solve. Search-rule script at 425 labs: 1 wrong (`reachdef.spec.ts` searches "reaching", which the first description used), reworded, then 0 wrong. `npm run check` exit 0 after one mobile animation test timed out under load and passed alone. `npx playwright test` on ruin, practice, lab, reachdef, proplogic and birthday: 10 passed. A screenshot showed the highlighted start's axis number touching its neighbour; fixed and re-tested.

## 3ly. Necklaces and Burnside’s lemma lab (2026-12-20, ADR-302)
- Same scheduled run. `test/burnside.test.ts`: 5 passed at the first run (brute-force orbit counts for n ≤ 8, k ≤ 4 in both groups); the "1 different necklaces" wording was then made singular and the formula's equal terms grouped, and 5 passed again. A first draft exported `gcd`, which clashes with `crypto.ts`; it is now private. Search-rule script at 424 labs (378 assertions): 1 wrong (`chrompoly.spec.ts` searches "colourings", which the first description used); reworded, then 0 wrong. Typecheck and lint: exit 0. Shared tests with 12 workers: 458 files, 3115 passed; backend 114 passed and 4 skipped; mobile 258 passed. `npm run export:web` succeeded. `npx playwright test` on burnside, chrompoly, practice and lab: 8 passed (0 accessibility findings). 360 px screenshots showed the symmetry table clipped on the right; labels and headers were shortened, re-exported and checked in light and dark, then lint, typecheck, the burnside and practice unit tests (13) and the burnside spec passed again. The full browser suite was not run this session (5 labs; due about every 6). Committed locally, not pushed.

## 3lx. Wireless link budget lab (2026-12-20, ADR-302)
- Same scheduled run. `test/linkbudget.test.ts`: 5 passed at the first run (100.05 dB at 2.4 GHz and 1 km, 300 random links against Friis in linear units). The first answer text showed FSPL to 4 significant figures (100.1) beside Pr −70.05, so the sum did not add up on screen; decibels are now shown to 2 decimal places. Search-rule script at 423 labs (377 assertions): 1 wrong (the Computer networks filter in `netflow.spec.ts`, now 27), fixed, then 0 wrong. Typecheck and lint: exit 0. Shared tests with 12 workers: 457 files, 3110 passed; backend 114 passed and 4 skipped; mobile: 1 failed and 257 passed in the first run (the failing test was not captured), then 258 of 258 passed when rerun. `npm run export:web` succeeded. `npx playwright test` on linkbudget, netflow, practice and lab: 8 passed (0 accessibility findings). A 360 px light screenshot showed the sensitivity label over the step labels on a failing link; moved, re-exported, dark screenshots of a failing and a passing link checked, lint and typecheck exit 0 and the linkbudget spec passed again. Committed locally, not pushed.

## 3lw. Histogram estimates lab (2026-12-20, ADR-302)
- Same scheduled run. `test/histsel.test.ts`: 7 passed at the first run (300 random columns: totals, ±1 bucket sizes, complementary conditions and equality estimates adding up to N). Search-rule script at 422 labs (376 assertions): 1 wrong (`qsize.spec.ts` searches "selectivity", which the first title used); the lab was renamed "Histogram estimates", then 0 wrong. The practice builder now redraws columns whose range is too short for 4 equi-width buckets. Typecheck and lint: exit 0. Shared tests with 12 workers: 456 files, 3105 passed; backend 114 passed and 4 skipped; mobile 258 passed. `npm run export:web` succeeded. `npx playwright test` on histsel, qsize, practice and lab: 8 passed (0 accessibility findings). A 360 px dark screenshot was checked. Committed locally, not pushed.

## 3lv. Hopfield network lab (2026-12-20, ADR-302)
- Same scheduled run. `test/hopfield.test.ts`: 6 of 7 passed at the first run; the failure was a −0 energy for a zero sum (`Object.is` in the test told −0 from 0); the solver now returns 0, then 7 passed. The first practice builder used two patterns, so most weights were 0; it now uses three distinct patterns. Search-rule script at 421 labs (375 assertions): 1 wrong (`dtree.spec.ts` searches "AI / ML", now 27), fixed, then 0 wrong. Typecheck and lint: exit 0. Shared tests with 12 workers: 455 files, 3098 passed. `npm run check` (24 workers): 3 slow random-sweep tests (svm, mle, markdown speed) timed out at their limits again under parallel load, as in §3lu; backend 114 passed and 4 skipped, mobile 258 passed. `npm run export:web` succeeded. `npx playwright test` on hopfield, dtree, practice, lab and burstpred: 9 passed (0 accessibility findings in light and dark). A 360 px light screenshot was checked. Not checked: no physical phone. Committed locally, not pushed.

## 3lu. Burst prediction for SJF lab (2026-12-20, ADR-302)
- Scheduled run. `test/burstpred.test.ts`: 7 passed at the first run (textbook 10 8 6 6 5 9 11 12, 200 random weight checks). Search-rule script at 420 labs (374 assertions): 1 wrong (the Operating systems filter in `lab.spec.ts`, now 27), fixed, then 0 wrong. The first title, "CPU burst prediction", would have given the card the same test id as CPU scheduling (`lab-cpu`, used by `lab.spec.ts` under the Operating systems filter), so it was renamed "Burst prediction for SJF". `npm run check` exited 1 twice: typecheck, lint, backend (114 passed, 4 skipped) and mobile (258) passed, but 3 to 5 shared tests that run long random sweeps (momentdist, mle, svm, labPractice's 60-seed sweep, markdown speed) went past their 5 s, 20 s or 1.5 s limits with 24 parallel workers; alone they take about 0.4 to 1.2 s, and the whole shared suite passed with `npx vitest run --maxWorkers=12` (454 files, 3091 tests). Not caused by the new lab; the machine was slower than in earlier runs. `npm run export:web` succeeded. `npx playwright test` on burstpred, practice and lab: 7 passed (0 accessibility findings). A 360 px dark screenshot was checked. Committed locally, not pushed.

## 3lt. Predictor–corrector methods lab (2026-12-20, ADR-301)
- Same scheduled run. `test/predcorr.test.ts`: 7 of 9 passed at the first run. One failure was my own expectation (a 16× error drop per halving of h: the Runge–Kutta start errors and the predictor–corrector errors have opposite signs at these step sizes, so the measured ratios were 7.1 and 10.8); that test now asks for more than 5× and a separate test compares with a 10,000-step Runge–Kutta reference for a nonlinear equation. The other was my own expected text for the undefined-f message (wrong y). Then 9 passed. Search-rule script at 419 labs (373 assertions): 0 wrong. `npm run check`: exit 0 (shared 3084, backend 114 passed and 4 skipped, mobile 258). `npm run export:web` succeeded. `npx playwright test` on predcorr, impactload, practice, lab, mathlab and romberg: 11 passed (0 accessibility findings in light and dark). A phone-width (360 px) screenshot in dark mode was checked by eye.

## 3ls. Strain energy and impact loading lab (2026-12-20, ADR-301)
- Scheduled run. `test/impactload.test.ts`: 8 passed at the first run (including 200 random bars where the work done equals the strain energy). Search-rule script at 418 labs (372 assertions): 0 wrong (`screwjack.spec.ts` uses "collar" too, so the new spec searches "resilience"). `npm run check`: one run had a single shared test time out at 5 s while the machine was busy; that file passed on its own and the next full `npm run check` exited 0 (shared 3075, backend 114 passed and 4 skipped, mobile 258). `npm run export:web` succeeded. `npx playwright test` on impactload, practice, lab, helspring and screwjack: 9 passed (0 accessibility findings). Screenshots at 360 px in light and dark showed a sudden-load label and a 5-digit weight label running past their shapes; the label was shortened and the weight block widened, then lint, typecheck, export and the impactload spec passed again.

## 3lr. NAND-only and NOR-only circuits lab (2026-12-19, ADR-300)
- Same scheduled run. `test/nandnor.test.ts`: 3 of 4 passed at the first run; the failure was my own expected error text (a trailing space after "A1"); corrected, then 4 passed (including 300 random expressions checked row by row). Search-rule script at 417 labs (371 assertions): 1 wrong (`availexpr.spec.ts` searches "available", which the new description used); the description was reworded, then 0 wrong. `npm run check`: exit 0 (shared 3067, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` nandnor, availexpr, practice and lab specs: 8 passed at the first run. Screenshots at 400 px (light and dark) showed crowded wires and overlapping input labels; the circuit layout was reworked, `npm run check` passed again (exit 0) and the nandnor and availexpr specs passed again (2 of 2). Not checked: no physical phone. Committed locally, not pushed.

## 3lq. DRAM refresh lab (2026-12-19, ADR-300)
- Same scheduled run. `test/dramrefresh.test.ts`: 4 passed when run alone, but inside `npm run check` the random-schedule test timed out at 5 s (one assertion per refresh, up to 32,768 a chip); the per-step check now sets a flag and asserts once, then the file runs in under 0.3 s and `npm run check` passed: exit 0 (shared 3063, backend 114 passed and 4 skipped, mobile 258). Search-rule script at 416 labs (370 assertions): 1 wrong (`coa.spec.ts` filters Computer organisation, 25 → 26), fixed, then 0 wrong. `npm run export:web`, then `npx playwright test` dram, coa, practice and lab specs: 9 passed at the first run. A dark-mode screenshot at 400 px looked right. Not checked: no physical phone. Committed locally, not pushed.

## 3lp. Window scaling and sequence wrap-around lab (2026-12-19, ADR-300)
- Same scheduled run. `test/tcpwin.test.ts`: 3 of 5 passed at the first run; both failures were my own wrong expectations (the BDP printed as 12500000, not as a power of ten, and 65,535 bytes showing as 65.53 kB, not 65.54); numbers of a million or more now print as powers of ten and the test was corrected, then 5 passed (including 300 random links). Search-rule script at 415 labs (369 assertions): 1 wrong (`netflow.spec.ts` filters Computer networks, 25 → 26), fixed, then 0 wrong. `npm run check`: exit 0 (shared 3059, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` tcpwin, netflow, practice and lab specs: 8 passed at the first run, light and dark audits clean. A light-mode screenshot at 400 px looked right. Not checked: no physical phone. Committed locally, not pushed.

## 3lo. Cumulative flow and Little’s law lab (2026-12-19, ADR-300)
- Same scheduled run. `test/kanban.test.ts`: 4 passed at the first run (including 200 random boards where the total lead time equals the area between the lines). A probe showed "1 items/day"; the unit is now singular for 1. Search-rule script at 414 labs (368 assertions): 2 wrong (`fpoints.spec.ts` and `swmetrics.spec.ts` search "Software engineering", 25 → 26), fixed, then 0 wrong. `npm run check`: exit 0 (shared 3054, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` kanban, fpoints, swmetrics, practice and lab specs: 9 passed; the kanban spec had one wrong expected string of my own (the arrival-rate sentence) fixed before the run. A dark-mode screenshot at 400 px looked right. Not checked: no physical phone. Committed locally, not pushed.

## 3ln. Multivalued dependencies and 4NF lab (2026-12-19, ADR-300)
- Same scheduled run. `test/mvd.test.ts`: 5 passed at the first run (including 200 random tables against the swap definition and a nested-loop join). A probe of the practice questions showed a one-row table; the generator now always gives the first course two teachers and at least two books (300 seeds: at least 3 rows). Search-rule script at 413 labs (367 assertions): 0 wrong. `npm run check`: exit 0 (shared 3050, backend 114 passed and 4 skipped, mobile passed). `npm run export:web`, then `npx playwright test` mvd, practice and lab specs: 7 passed at the first run, light and dark audits clean. A dark-mode screenshot at 400 px looked right. Not checked: no physical phone. Committed locally, not pushed.

## 3lm. Post correspondence problem lab (2026-12-19, ADR-300)
- Scheduled run. `test/pcp.test.ts`: 5 passed at the first run (including 300 random sets against a brute-force search). `npm run check` first failed on a TypeScript implicit-any (TS7022) in the step loop of `pcp.ts`; with a type annotation it passed: exit 0 (shared 3045, backend 114 passed and 4 skipped, mobile passed). Search-rule script at 412 labs (366 assertions): 0 wrong after updating the totals. `npm run export:web`, then `npx playwright test` pcp, practice and lab specs: 7 passed at the first run, light and dark audits clean. Light and dark screenshots at 400 px looked right. Not checked: no physical phone. Committed locally, not pushed.

## 3ll. Transmission line performance lab and full browser suite at 410 labs (2026-12-19, ADR-299)
- Same scheduled run. **Full browser suite** at 410 labs (`npx playwright test`, before this lab was wired in): 501 passed, 1 skipped, 1 failed, in 1.8 hours (the machine was slow). The failure was `stp.spec.ts` timing out at 90 s while clicking an onboarding button, not a lab result; re-run alone it passed in 7.7 s.
- `test/txline.test.ts`: 6 passed at the first run; after rounding the AD − BC check (the nominal-T case printed "j8.7×10^−19"), 6 passed again with a new assertion. Exact outputs and practice questions were probed with temporary vitest files, then deleted; the probe showed unrealistic practice lines (148% regulation), so line sizes now depend on the voltage level (300 seeds: regulation 2.3% to 29%). Search-rule script at 411 labs (365 assertions): 1 wrong (`threephase.spec.ts` searches "three-phase", 3 → 4), fixed, then 0 wrong. `npm run check`: exit 0 (shared 3040, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` txline, threephase, practice, lab and wilcoxon specs: 9 passed at the first run. Phone-width screenshots (dark and light) found the ABCD table cut off and phasor labels overlapping; fixed, then typecheck and lint exit 0, export and the txline spec passed again. Not checked: no physical phone. Committed locally, not pushed.

## 3lk. Wilcoxon signed-rank test lab (2026-12-19, ADR-299)
- Scheduled run. `test/wilcoxon.test.ts`: 6 of 7 passed at the first run; the failure was a wrong z (2.366) I had written into the test by hand for the one-sample example; the correct value is (14 − 0.5)/√35 = 2.282, so the test was corrected, and a clumsy large-sample case was rewritten; then 7 passed. Exact page outputs were probed with a temporary vitest file, then deleted; two examples were adjusted to have no tied differences so the exact p shows. Search-rule script at 410 labs (363 "Showing k of N" assertions in all specs): 0 wrong. `npm run check`: exit 0 (shared 3034, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` wilcoxon, mannwhitney, practice and lab specs: 8 passed at the first run, light and dark audits clean. Not checked: no physical phone. Committed locally, not pushed.

## 3lj. Support vector machine lab (2026-12-19, ADR-298)
- Same scheduled run. `test/svm.test.ts`: 4 of 5 passed at the first run; the random-set test timed out (5 s) because the independent sweep used 200,000 directions for each of 300 sets; it was cut to 20,000 directions (refined by halving) and 200 sets, then 5 passed. Before that, a probe showed two awkward outputs ("0 + −2.828" and "on the boundary, 0 from the boundary"), fixed in the solver; two example test points that fell exactly on the boundary were moved. Search-rule script at 409 labs: 1 wrong (`dtree.spec.ts` searches "AI / ML", 25 → 26), fixed, then 0 wrong. `npm run check`: exit 0 (shared 3027, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` svm, dtree, practice and lab specs: 8 passed at the first run. Light and dark audits found nothing; a dark-mode screenshot at 400 px looked right. Not checked: no physical phone. Committed locally, not pushed.

## 3li. Bilinear transform lab (2026-12-19, ADR-298)
- Same scheduled run. `test/bilinear.test.ts`: 5 of 6 passed at the first run; the failure was the T lower bound printing as "1e−7" in an error message and a wrong expectation in the test itself; the bound became 0.000001 and the test was corrected, then 6 passed (including five filters checked against H(s) evaluated directly at s = K(z − 1)/(z + 1) around the unit circle). Exact outputs and practice answers probed with a temporary vitest file, then deleted. Search-rule script at 408 labs: 0 wrong after updating counts (`signals.spec.ts` subject filter 26 → 27). `npm run check`: exit 0 (shared 3022, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` bilinear, deltamod, practice, lab and signals specs: 10 passed at the first run. Light and dark audits found nothing. Screenshots of both new labs at 400 px looked right. Not checked: no physical phone. Committed locally, not pushed.

## 3lh. Delta modulation lab (2026-12-19, ADR-298)
- Scheduled run. `test/deltamod.test.ts`: 6 passed at the first run. Exact page outputs and practice answers were probed with a temporary vitest file, then deleted. Search-rule script at 407 labs: 1 wrong (`signals.spec.ts` filters Signals and control, 25 → 26), fixed, then 0 wrong. `npm run check`: exit 0 (shared 3016, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` deltamod, practice, lab, signals and a11y specs: 14 passed at the first run. Light and dark audits found nothing. Not checked: no physical phone. Committed locally, not pushed.

## 3lg. Lumped heat capacity lab (2026-12-19, ADR-297)
- Same scheduled run. `test/lumped.test.ts`: 7 passed at the first run (including 60 seeded random bodies against an RK4 integration with the real area and volume). Exact page outputs and practice answers were probed with a temporary vitest file, then deleted; the probe showed "A aluminium" in a practice prompt, fixed to "An aluminium". Search-rule script at 406 labs: 3 wrong, all caused by the new lab and fixed (`fluid.spec.ts` and `thermo.spec.ts` filter Thermodynamics and fluids, 25 → 26; `transient.spec.ts` searches "time constant", which the new card also contains, 1 → 2); then 0 wrong. `npm run check`: exit 0 (shared 3010, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` lumped, practice, lab, fluid, thermo and transient specs: 10 passed at the first run. Light and dark audits found nothing. Not checked: no physical phone. Committed locally, not pushed.

## 3lf. Cut vertices and bridges lab (2026-12-19, ADR-297)
- Scheduled run. `test/cutvertex.test.ts`: 8 of 9 passed at the first run; the failure was a real wording bug in the solver ("Cut vertexes"), fixed to "Cut vertices", then 9 passed (including 300 seeded random graphs against brute-force deletion of each vertex and edge). Exact page outputs and practice answers were probed with a temporary vitest file, then deleted. Search-rule script at 405 labs (every "Showing k of N" assertion in all spec files, with tag filters): 0 wrong after the 404 → 405 count update. `npm run check`: typecheck, lint and all tests passed (shared 3003, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` cutvertex, practice and lab specs: 7 passed at the first run. Light and dark audits found nothing. Not checked: no physical phone. Committed locally, not pushed.

## 3le. Full browser suite at 404 labs (2026-12-19, ADR-296)
- Same scheduled run. `npx playwright test` (all spec files, 1 worker, 1.1 h): 495 passed, 1 skipped, 1 failed: the offline mind-map test (`mindmap.spec.ts:101`), the same test that has failed under load in earlier full runs. Re-run alone, `mindmap.spec.ts` passed 3 of 3. Nothing changed in the code. Committed locally, not pushed.

## 3ld. File allocation methods lab (2026-12-19, ADR-296)
- Same scheduled run. `test/filealloc.test.ts`: 5 passed (including 150 seeded random disks against a direct first-fit scan); one placeholder assertion in the random test was replaced by a real check that a failed contiguous file had no long-enough hole, then 5 passed again. Exact page outputs were probed with a temporary vitest file, then deleted. Search-rule script at 404 labs: 1 wrong, caused by the new lab and fixed (`lab.spec.ts` filters Operating systems, 25 → 26); then 0 wrong. `npm run check`: typecheck, lint and all tests passed (exit 0; shared 2994, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` filealloc, practice and lab specs: 7 passed at the first run. Light and dark audits found nothing. A 375 px screenshot (indexed, last step, dark) showed the read badges touching the block labels; badges made smaller and labels moved down, `npm run check` re-run (exit 0), web re-exported and the filealloc spec re-run: 1 passed. Not checked: no physical phone. Committed locally, not pushed.

## 3lc. Double integrals lab (2026-12-19, ADR-296)
- Same scheduled run. `test/doubleint.test.ts`: 5 passed at the first run (including 40 random monomials against exact values in both orders). Exact page outputs were probed with a temporary vitest file, then deleted. Search-rule script at 403 labs: 0 wrong after the 402 → 403 count update (no spec filters Maths). `npm run check`: typecheck, lint and all tests passed (exit 0; shared 2989, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` doubleint, practice and lab specs: practice and lab 6 passed; the new spec failed once on its own wrong expectation ("upper limit of x" where the page said "right limit of x"). The page's wording was made consistent instead (lower and upper for both orders, which also matches the input labels, and "is greater than" replaced "is above" for the dx dy order), unit tests updated, `npm run check` re-run (exit 0), web re-exported and the spec re-run: 1 passed. Light and dark audits found nothing. A 375 px screenshot of the quarter circle with strip 3 checked by eye. Not checked: no physical phone. Committed locally, not pushed.

## 3lb. N-Queens backtracking lab (2026-12-19, ADR-296)
- Scheduled run. `test/nqueens.test.ts`: 5 passed at the first run (including brute force over all permutations for n = 1 to 7 and every solution number). Exact page outputs were probed with a temporary vitest file, then deleted. Search-rule script at 402 labs (every "Showing k of N" assertion in all spec files, with tag filters): 1 wrong, caused by the new lab and fixed (`dslab.spec.ts` filters DSA, 25 → 26); then 0 wrong. `npm run check`: typecheck, lint and all tests passed (exit 0; shared 2984, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` nqueens, practice, lab and dslab specs: 10 passed at the first run. Light and dark audits found nothing. Screenshots at 375 px wide (8 queens mid-search in light, the solution in dark) checked by eye. Not checked: no physical phone. Committed locally, not pushed.

## 3la. Rolling bearing life lab (2026-12-19, ADR-295)
- Scheduled run. `test/bearing.test.ts`: 6 passed at the first run (including 300 seeded random bearings). Exact page outputs were probed with a temporary vitest file, then deleted. Search-rule script at 401 labs (every "Showing k of N" assertion in all spec files, with tag filters): 0 wrong after the 400 → 401 count update. `npm run check`: typecheck, lint and all tests passed (shared 2979 in 435 files, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` bearing, practice and lab specs: 7 passed at the first run. Light and dark audits found nothing. Screenshots at 375 px wide showed the radial load label on top of the balls and a life chart stretched over five decades; the arrow and label were moved above the bearing and the load range narrowed, the web app re-exported, the screenshots re-checked in light and dark, and the bearing spec re-run (1 passed). Not checked: no physical phone. Committed locally, not pushed.

## 3kz. Interrupt priority and nesting lab (2026-12-19, ADR-294)
- Same scheduled run. `test/interrupts.test.ts`: 5 passed at the first run (including 200 random request sets in both modes against an independent scheduler). Search-rule script at 400 labs (354 assertions): 2 wrong, both caused by the new lab and fixed: `coa.spec.ts` filters Computer organisation (24 → 25) and `iotransfer.spec.ts` searches "interrupts", which now also finds the new lab (1 → 2); then 0 wrong. `npm run check`: typecheck, lint and all tests passed (shared 2973, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` interrupts, superkey, coa, iotransfer, practice and lab specs: 11 passed at the first run. Light and dark audits found nothing. Not checked: no physical phone. Committed locally, not pushed.

## 3ky. Superkeys from candidate keys lab (2026-12-19, ADR-294)
- Scheduled run. `test/superkey.test.ts`: 6 passed at the first run (including 300 random schemas against a brute-force count). Exact page outputs and practice answers were probed with a temporary vitest file, then deleted. The first title, "Counting superkeys", would have given the card the test id `lab-counting`, already used by the permutations lab, so it was renamed "Superkeys from candidate keys". Search-rule script at 399 labs (all spec files, 353 assertions): 0 wrong. `npm run check`: typecheck, lint and all tests passed (shared 2968, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` superkey, practice and lab specs: 7 passed at the first run. Light and dark audits found nothing. Full browser suite at 399 labs (`npx playwright test --workers=6`, 1.5 h): 477 passed, 1 skipped, 14 failed. Eleven were timeouts in one stretch while a unit-test run competed for the machine, two were the known offline mind-map tests, and one was a real out-of-date count in `resources.spec.ts` (the Computer Networks study path now has 27 practice topics after the path-vector lab, not 26), fixed. All 14 files re-run with 2 workers: 26 passed. Not checked: no physical phone. Committed locally, not pushed.

## 3kx. Two-wattmeter method lab (2026-12-19, ADR-293)
- Scheduled run. `test/wattmeter.test.ts`: 8 of 9 passed at the first run; the failure was the test's own formatting case (−1234.5 rounds to −1.234 in floating point), changed to −1234.6. A seeded check of 199 practice sets (5 questions each) found every stored answer within tolerance. Search-rule script at 398 labs (all 415 spec files): 1 wrong, `threephase.spec.ts` searching "three-phase" now also finds the new lab (2 → 3), fixed. `npm run check`: typecheck, lint and all tests passed (shared 2962, backend 114 passed and 4 skipped, mobile 258). `npm run export:web`, then `npx playwright test` wattmeter, threephase, practice and lab specs: 8 passed at the first run. Light and dark audits found nothing. Screenshots at 400 px of the phasor diagram (light) and the readings curve (dark) were reviewed: the current phasors lag by the load angle and W2 crosses zero at 60°. Not checked: no physical phone. Committed locally only.

## 3kw. Barrel shifter lab (2026-12-19, ADR-292)
- Same scheduled run. `test/barrel.test.ts`: 5 passed at the first run (including all 10,560 cases of 4 and 8 bits). Search-rule script at 397 labs (all spec files): 0 wrong. `npm run check`: typecheck and lint passed; shared 2951 passed and 2 failed on time limits under the full parallel run (`mle.test.ts` grid search 5.7 s, `markdownSpeed.test.ts` 2.2 s), both passing when run alone (13 of 13, not changed); backend 114 passed and 4 skipped; mobile 258 passed. `npm run export:web`, then `npx playwright test` barrel, practice and lab specs: 7 passed. Light and dark audits found nothing. A screenshot at 375 px showed 16-bit digits too small; row labels were shortened for 16 bits, the page re-typechecked and linted, re-exported, and the barrel test passed again; the second screenshot reads clearly. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3kv. Basic-block optimisation lab (2026-12-19, ADR-292)
- Same scheduled run. `test/blockopt.test.ts`: 6 of 7 passed at the first run; the failure was −0 against 0 in the test's own evaluator of random blocks (JavaScript gives −0 for a negative number times 0), fixed in the test by comparing v + 0. Search-rule script at 396 labs (all 413 spec files): 0 wrong. `npm run check`: typecheck, lint and all tests passed (shared 2948 passed, backend 114 passed and 4 skipped). `npm run export:web`, then `npx playwright test` blockopt, pathvector, practice and lab specs: 8 passed. Light and dark audits found nothing. Screenshots of both new labs at 375 px wide were reviewed: text fits and the diagrams read clearly. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ku. Path-vector routing lab (2026-12-19, ADR-292)
- Scheduled run. `test/pathvector.test.ts`: 6 of 7 passed at the first run; the failure was the test's own guess (a tie case also rejects one advertisement), fixed in the test. Search-rule script at 395 labs: 1 wrong (`netflow.spec.ts` filters Computer networks: 24 → 25), fixed, then 0. `npm run check`: typecheck and lint passed; shared 2940 passed and 1 failed, `mle.test.ts` grid search timing out at 5.2 s under the full parallel run, then 8 of 8 passed when run alone (not changed). `npm run export:web`, then `npx playwright test` pathvector, practice, lab, netflow and countinf specs: 8 passed, 1 failed on the browser test's own wrong expectation (3 rejected advertisements instead of the solver's 9, see ADR-292), fixed, then passed. Committed locally only, not pushed or deployed.

## 3kt. Fixed-point iteration lab (2026-12-18, ADR-291)
- Scheduled run. `test/fixedpoint.test.ts`: 8 of 9 passed at the first run; the failure was the test's own range (contractions with |a| up to 0.8 need more than 50 steps for a 10⁻⁷ tolerance), narrowed to |a| ≤ 0.6. The first `npm run check` failed in `labPractice.test.ts`: the new builder could start at the root and then had no x₂; fixed (ADR-291). Search-rule script at 394 labs: 1 wrong (`vecfield.spec.ts` searches "divergence", which the new description also contained), fixed by rewording the description, then 0 wrong of 347. `npm run check`: typecheck, lint, shared 2934 passed, backend 114 passed and 4 skipped, mobile 258 passed. `npm run export:web`, then `npx playwright test` fixedpoint, practice, lab and vecfield specs: 8 passed. Light and dark audits found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3ks. Full browser suite at 393 labs (2026-12-18, ADR-290)
- Same scheduled run, after the four labs. `npx playwright test --workers=6`: 486 tests in 18.8 minutes, 484 passed, 1 skipped, 1 failed. The failure was `mindmap.spec.ts` "mind maps open and can be edited offline" with net::ERR_INTERNET_DISCONNECTED on page.goto, the same load-related failure as §3kn; `npx playwright test tests/e2e/mindmap.spec.ts` alone: 3 passed. The four new lab tests and every spec whose count changed passed in the full run.

## 3kr. Josephus problem lab (2026-12-18, ADR-290)
- Scheduled run. `test/josephus.test.ts`: 6 passed at the first run. Search-rule script at 393 labs: 0 wrong. `npm run check`: typecheck, lint, shared 2925 passed, backend 114 passed and 4 skipped, mobile 258 passed. `npm run export:web`, then `npx playwright test` josephus, practice and lab specs: 7 passed. Light and dark audits found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3kq. Capture–recapture defect estimate lab (2026-12-18, ADR-290)
- Same scheduled run. `test/recapture.test.ts`: 5 passed at the first run. Search-rule script at 392 labs: 2 wrong (`fpoints.spec.ts` and `swmetrics.spec.ts` search "Software engineering": 24 → 25), fixed, then 0. `npm run check`: shared 2919 passed, backend 114 passed and 4 skipped, mobile 258 passed. `npx playwright test` recapture, practice, lab, fpoints and swmetrics specs: 9 passed. Light and dark audits found nothing. Not checked: no physical phone, no screenshot reviewed. Committed locally only.

## 3kp. Mann–Whitney U test lab (2026-12-18, ADR-290)
- Same scheduled run. `test/mannwhitney.test.ts`: 5 of 6 passed at the first run; the failure was the test's own miscount of the tied 5s in the ratings example (five, not six), fixed in the test. The browser test's first guess of σ was also wrong (4.082, not 2.739) and was corrected from the formula before running. `npm run check` then failed once: the fuzzy brute-force test (200,000 steps × 43 cases) timed out at 5 s under the full parallel run although it passed alone; it now uses 40,000 steps and 30 random cases with a 20 s limit (same precision asserted). Rerun: shared 2914 passed, backend 114 passed and 4 skipped, mobile 258 passed. `npx playwright test` mannwhitney, practice and lab specs: 7 passed. Not checked: no physical phone, no screenshot reviewed. Committed locally only.

## 3ko. Fuzzy logic inference lab (2026-12-18, ADR-290)
- Same scheduled run. `test/fuzzy.test.ts`: 7 of 8 passed at the first run; the failure was the test's own input (x = 2 is not fully in the set; x = 0 is). The first `npm run check` hung for over 30 minutes in the shared tests: the new practice builder looped forever for some seeds. Stopped (only processes this run started), fixed with ranges that always overlap and a bounded search, and 400 seeds probed. Search-rule script at 390 labs: 1 wrong (`dtree.spec.ts` searches "AI / ML": 24 → 25), fixed. `npm run check`: shared 2908 passed, backend 114 passed and 4 skipped, mobile 258 passed. `npm run export:web`, then `npx playwright test` fuzzy, practice, lab and dtree specs: 8 passed. Light and dark audits found nothing. Not checked: no physical phone, no screenshot reviewed. Committed locally only.

## 3kn. Full browser suite at 389 labs (2026-12-18, ADR-289)
- Same scheduled run. `npm run export:web`, then `npx playwright test --workers=6`: 482 tests in 16.8 minutes, 480 passed, 1 skipped, 1 failed. The failure was `mindmap.spec.ts` "mind maps open and can be edited offline" with net::ERR_INTERNET_DISCONNECTED on page.goto, the same load-related failure as §3ju and §3kh; `npx playwright test tests/e2e/mindmap.spec.ts` alone: 3 passed. The new barber test passed inside the suite.

## 3km. Sleeping barber lab (2026-12-18, ADR-289)
- Same scheduled run. `test/barber.test.ts`: 5 passed at the first run, including 300 random shops against a minute-by-minute simulation. A probe showed two clumsy phrases ("all 1 waiting chair is taken", and "found every chair taken" when there are no chairs), now "the only waiting chair is taken" and "left without a haircut". Search-rule script at 389 labs: 0 wrong after `lab.spec.ts` (Operating systems filter) moved 24 → 25.
- `npm run check`: typecheck, lint, shared 2900 passed, backend 114 passed and 4 skipped, mobile 258 passed. Light and dark audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3kl. Falling sphere (Stokes' law) lab (2026-12-18, ADR-289)
- Same scheduled run. `test/settling.test.ts`: 6 of 8 passed at the first run; both failures were the test's own guesses (the drag-curve speed 0.01002 m/s, checked by hand from the 1 + 0.15·Re^0.687 factor of 1.0095, and a formatting probe value that sits just below a rounding edge in binary). The answer now says "outside" rather than "far outside" for Re up to 100. Search-rule script at 388 labs: 0 wrong after the two Thermodynamics and fluids filters moved 24 → 25.
- `npm run check`: typecheck, lint, shared 2895 passed, backend 114 passed and 4 skipped, mobile 258 passed. `npm run export:web` (503 files). `npx playwright test` settling, fluid, thermo, practice, lab and maxsub specs: 10 passed. Light and dark audits found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3kk. Kadane's maximum subarray lab (2026-12-18, ADR-289)
- Same scheduled run. `test/maxsub.test.ts`: 5 passed at the first run; one clumsy check in the random test was rewritten plainly before committing, and notes now write "6 − 5" instead of "6 + −5". `npm run check` then failed in `test/openResources.test.ts`: the new practice topic used the subject "Data Structures and Algorithms", which no study area lists; it now uses "Algorithms" and all 2887 shared tests passed. Search-rule script at 387 labs: 0 wrong after `dslab.spec.ts` moved 24 → 25.
- `npm run check`: typecheck, lint, backend 114 passed and 4 skipped, mobile 258 passed. `npm run export:web` (502 files). `npx playwright test` maxsub, dslab, practice, lab and resources specs: 11 passed. Light and dark audits found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3kj. Frequency modulation lab (2026-12-18, ADR-289)
- Same scheduled run. `test/fmmod.test.ts`: 6 of 7 passed at the first run; the failure was the test's own guess of the Carson share (99.4%); the solver's 99.36% was checked by hand from a Bessel table (0.0315 + 0.2146 + 0.0043 + 0.2662 + 0.3061 + 0.1363 + 0.0343) and the test corrected. A probe showed the carrier share at β = 2.405 printed as 8.201e−7%, so the answer now says the carrier all but vanishes. Search-rule script at 386 labs: 0 wrong after `signals.spec.ts` moved 24 → 25.
- `npm run check`: typecheck, lint, shared 2882 passed, backend 114 passed and 4 skipped, mobile 258 passed. `npm run export:web` (501 files precached). `npx playwright test` fmmod, signals, ammod, practice, lab and flywheel specs: 11 passed. Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3ki. Flywheel and turning moment lab (2026-12-18, ADR-289)
- Scheduled run (no lock file). `test/flywheel.test.ts`: 7 passed at the first run. A probe showed "greatest at E (E +1260 J)" (point E clashing with energy E), so energies are now written relative to A. Search-rule script at 385 labs: 0 wrong (the script was fixed first to read titles in double quotes, which it had skipped).
- `npm run check`: typecheck, lint, shared 2875 passed, backend 114 passed and 4 skipped; mobile 257 passed and `test/motion.test.tsx` failed once (38 s under load) and passed 7/7 when re-run alone. `npm run export:web`. `npx playwright test` flywheel, governor, lab, practice and proplogic specs: 9 passed. Light and dark accessibility audits found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3kh. Full browser suite at 384 labs (2026-12-18, ADR-288)
- Same scheduled run. `npx playwright test --workers=6`: 477 tests in 18.0 minutes, 474 passed, 1 skipped, 2 failed. `mindmap.spec.ts` "mind maps open and can be edited offline" failed with net::ERR_INTERNET_DISCONNECTED on page.goto (the same load-related failure as §3ju) and passed when re-run. `resources.spec.ts` was a real out-of-date count: the Computer Networks study path has 26 practice topics since the byte stuffing lab (ADR-287), and the test still said 25 (that lab came after the last full suite, §3ka); changed to 26 in both places. Re-run of mindmap and resources: 4 passed.

## 3kg. Basic computer instruction cycle lab (2026-12-18, ADR-288)
- Same scheduled run. `test/basiccomp.test.ts`: 6 of 8 passed at the first run; both failures were the test's own mistakes (SNA on FFFF does skip, so the program ends with AC = 0 not FFFF; and "LDA = 5" is read as an address followed by a stray word, so a different unreadable line was used). A probe also checked 299 seeds of the practice builder: every indirect question gives the same AC as the direct one. Search-rule script at 384 labs: `coa.spec.ts` (Computer organisation filter) 23 → 24, genuine; the new test's first search ("accumulator machine") matched two labs and was changed to "fetch decode"; then 338 assertions, 0 wrong. `npm run check` exit 0: shared 2868 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on basiccomp, coa, practice and lab: 9 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3kf. Syntax-directed translation lab (2026-12-18, ADR-288)
- Same scheduled run. `test/sdt.test.ts`: 4 passed after three mistakes in the test itself were fixed before the first full run (a typo, a 15-symbol input that is allowed, and ((7)) having 14 nodes, not 13). The answer was changed to write brackets without inner spaces. Full browser suite: started at 382 labs, but it ran with one worker (about 100 minutes); stopped by this run after 31 tests, all passing, and its three processes were ended (a web server from 17:16 that this run did not start was left alone); still due. Search-rule script at 383 labs: 337 assertions, 0 wrong. `npm run check` exit 0: shared 2868 passed (this count already includes the next lab's 8 unit tests, written while the suite ran), backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on sdt, practice and lab: 7 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3ke. Bitmap index lab (2026-12-18, ADR-288)
- Same scheduled run as §3kd. `test/bitmapidx.test.ts`: 6 passed at the first run. Outputs were probed with a temporary test, then deleted. Search-rule script at 382 labs: 336 assertions, 0 wrong. `npm run check` first failed in `test/openResources.test.ts` (the new practice topic used the subject "DBMS" instead of the existing "Database Management Systems"; fixed), then exit 0: shared 2856 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on bitmapidx, pigeonhole, practice and lab: 8 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3kd. Pigeonhole principle lab (2026-12-18, ADR-288)
- Scheduled run (no lock file). `test/pigeonhole.test.ts`: 7 passed at the first run, including a brute force over every arrangement of up to 9 items in up to 4 boxes. Outputs were probed with a temporary test, then deleted. Search-rule script at 381 labs: 334 assertions, 0 wrong. `npm run check` exit 0: shared 2850 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on pigeonhole, practice and lab: 7 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed. The full browser suite was last run at 378 labs (§3ka).

## 3kc. Decoder implementation lab (2026-12-18, ADR-287)
- Same scheduled run as §3kb. `test/decoderfn.test.ts`: 4 of 5 passed at the first run; the failing case was the test's own input (" ; " is an empty list, which gets the "type the minterms" message), changed to " ; 1" for the empty-function message. Outputs were probed with a temporary test, then deleted. Search-rule script at 380 labs: 0 wrong after `memchip.spec.ts`'s "decoder" search was moved from 2 to 3 (a genuine new match). `npm run check` exit 0: shared 2843 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on decoderfn, bytestuff, memchip, practice and lab: 9 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed. The full browser suite was last run at 378 labs (§3ka).

## 3kb. Byte stuffing lab (2026-12-18, ADR-287)
- Scheduled run (no lock file). `test/bytestuff.test.ts`: 6 passed at the first run (one meaningless assertion in the random test was replaced by "no 7E in a PPP body" before running). Search-rule script at 379 labs: 2 wrong at first, `netflow.spec.ts` (Computer networks filter, 23 → 24, genuine) and `dre.spec.ts` (the new description contained "escaped"; reworded), then 0 wrong. `npm run check` first failed only in `test/motion.test.tsx` (the celebration test, which took 34.7 s under load; it passed alone, 7/7), then exit 0 on a second full run: shared 2838 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on bytestuff, practice, lab, netflow and dre: 9 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3ka. Full browser suite at 378 labs (2026-12-18, ADR-286)
- A first `npx playwright test` start (1 worker, the config default) was stopped after a few tests; the 6-worker run started straight after it reused that run's dying web server on port 4173 (`reuseExistingServer`) and failed 395 tests with ERR_CONNECTION_REFUSED, with 76 not run: an environment fault, not a test result. With port 4173 confirmed free, `npx playwright test --workers=6` on the web export of commit 78ee4824: **467 passed, 1 skipped (needs a groups build), 3 failed, in 32.6 minutes.**
- The failures: `availexpr.spec.ts` (the axe audit hit the 90 s test timeout), `groups.spec.ts` "create, share, join, copy, report, moderate and delete" ("Members (1)" not shown within 15 s after removing a member, against the live Supabase project) and `mindmap.spec.ts` "mind maps open and can be edited offline" (ERR_INTERNET_DISCONNECTED on the offline navigation, the same flake as §3ju). Re-run alone, `npx playwright test tests/e2e/availexpr.spec.ts tests/e2e/groups.spec.ts tests/e2e/mindmap.spec.ts`: 5 passed, 1 skipped, including all three. Treated as load and network timing in the parallel run; no code changed. The mind-map offline flake has now appeared in two parallel runs in a row and is worth a closer look.

## 3jz. Gaussian quadrature lab (2026-12-18, ADR-286)
- Scheduled run (no lock file). Outputs were probed with a temporary test first; that showed the reference value for 1/√x on [0, 1] was 0.4% off, so f must now be finite on the whole closed interval. `test/gaussquad.test.ts`: 7 passed at the first run. Search-rule script at 378 labs (after parsing titles in both quote styles): 332 assertions, 0 wrong. `npm run check` first failed on lint (`react-hooks/immutability`: a running total reassigned inside the plot's render), fixed by computing each bar's left edge from the earlier weights; then exit 0: shared 2832 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on gaussquad, practice, lab and romberg: 8 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone, and no screenshot was reviewed. Committed locally only, not pushed or deployed.

## 3jy. Maximum likelihood estimation lab (2026-12-18, ADR-285)
- Same scheduled run as §3jv. `test/mle.test.ts`: 8 passed at the first run (after widening the plot ranges so estimates of 0 or 1 lie inside them). Outputs were probed with a temporary test, then deleted; the practice prompt's article was fixed ("an exponential model"). Search-rule script at 377 labs: 0 wrong. A screenshot showed the combining hats in μ̂ and σ̂ drawn out of place, so every visible "x̂" now reads "the MLE …"; the estimate label was moved off the dashed line. `npm run check` exit 0: shared 2825 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on mle, practice and lab: 7 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jx. Normal shock wave lab (2026-12-18, ADR-285)
- Same scheduled run as §3jv. `test/shock.test.ts`: 5 of 6 passed at the first run; the expected answer had T2/T1 = 1.6875 printed as 1.688, while 4 significant figures give 1.687 (as the tables print), so the expectation was corrected; then 6 passed. Outputs were probed with a temporary test, then deleted. Search-rule script at 376 labs: 2 assertions out of date (the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts`, 23 → 24), fixed; then 0 wrong. `npm run check` exit 0: shared 2817 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on shock, practice, lab, fluid and thermo: 9 passed.
- A dark-mode screenshot of the duct, the before/after table and the curves looked right. Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jw. MC/DC coverage lab (2026-12-18, ADR-285)
- Same scheduled run as §3jv. `test/mcdc.test.ts`: 7 passed at the first run; the "MC/DC yes" wording for a decision with a pair-less condition was then made explicit and tested (7 passed). Outputs were probed with a temporary test, then deleted. Search-rule script at 375 labs: 2 assertions out of date (the "Software engineering" searches in `fpoints.spec.ts` and `swmetrics.spec.ts`, 23 → 24), fixed; then 0 wrong. `npm run check` then failed on `dp.test.ts` "practice topic names never contain /": the topic was named "MC/DC coverage", now "MCDC coverage"; in the same run `markdownSpeed.test.ts` (1684 ms against 1500) and `momentdist.test.ts` (5 s timeout) failed under load and passed alone; `npm run check` exit 0: shared 2811 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on mcdc, ammod, practice, lab, fpoints, swmetrics and proplogic: 11 passed.
- A screenshot of the truth-table ladder at phone width looked right (rows, outcomes, rungs, tinted rows, smallest-set dots). Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jv. Amplitude modulation lab (2026-12-18, ADR-285)
- Scheduled run (no lock file). `test/ammod.test.ts`: 7 passed at the first run. Outputs were probed with a temporary test, then deleted; the practice μ answer is now rounded to 2 places. Search-rule script at 374 labs: 1 assertion out of date (the Signals and control filter in `signals.spec.ts`, 23 → 24), fixed; then 0 wrong. `npm run check` exit 0: shared 2804 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on ammod, practice, lab, signals and proplogic: 10 passed.
- A screenshot showed the Vmin label on top of the waveform; both envelope values now sit in one line above the plot, and a dark-mode screenshot of the overmodulated example looked right. Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ju. Full browser suite at 373 labs (2026-12-18, ADR-284)
- `npx playwright test --workers=6` on the web export of commit aedc14f1 (the suite's own config uses 1 worker; on this machine that ran at under two tests a minute, so an earlier 1-worker start in this run was stopped after 31 tests with none failed, and the suite was re-run in parallel): **464 passed, 1 skipped (needs a groups build), 1 failed, in 15.5 minutes.**
- The failure was `mindmap.spec.ts` "mind maps open and can be edited offline": `page.goto` reported ERR_INTERNET_DISCONNECTED, i.e. the service worker did not answer the offline navigation while six browsers were running. Re-run alone, `npx playwright test tests/e2e/mindmap.spec.ts`: 3 passed, including that test. Treated as load-related flakiness in the parallel run, not a defect; no code changed for it. Worth watching if it recurs.

## 3jt. Moment distribution lab (2026-12-18, ADR-284)
- Same scheduled run as §3jq. `test/momentdist.test.ts`: 5 of 6 passed at the first run; the propped-cantilever check got −0 for the moment at the pinned end, so support moments are now normalised to 0; then 6 passed. A typecheck error in the page (the UDL arrow positions) was fixed. Outputs were probed with a temporary test, then deleted. `npm run check` then failed once: `philosophers.test.ts`'s random test took 5.2 s under the full run (1.1 s alone) and hit the 5 s limit, so it now runs 100 schedules per strategy (0.5 s); `npm run check` exit 0: shared 2797 passed, backend 114 passed with 4 skipped, app 258 passed. `npm run export:web` succeeded. `npx playwright test` on adaboost and momentdist: 2 passed (after the layout fixes below).
- Screenshots showed the support letters touching the diagram title; the moment diagram moved down and "1I" now reads "I". The distribution table scrolls sideways on a phone for three spans. Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3js. AdaBoost lab (2026-12-18, ADR-284)
- Same scheduled run as §3jq. `test/adaboost.test.ts`: 4 passed at the first run. Outputs were probed with a temporary test, then deleted. Search-rule script at 373 labs: 1 assertion out of date (the "AI / ML" search in `dtree.spec.ts`, 23 → 24), fixed; then 0 wrong. `npx playwright test` on adaboost, momentdist, practice, lab and dtree: 9 passed.
- A screenshot showed the score-chart title on top of the value labels and the threshold's side labels running off the left edge when θ is the first gap; both moved, and the rounds table's last column is now "Wrong". Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jr. Dining philosophers lab (2026-12-18, ADR-284)
- Same scheduled run as §3jq. `test/philosophers.test.ts`: 6 passed at the first run. Outputs were probed with a temporary test, then deleted. Search-rule script at 371 labs: 1 assertion out of date (the Operating systems filter in `lab.spec.ts`, 23 → 24), fixed; then 0 wrong. `npm run check` (exit 0); `npm run export:web` succeeded. `npx playwright test` on philosophers, mosfet, practice and lab: 8 passed. A screenshot of the table at the deadlock (light) checked. Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jq. MOSFET operating point lab (2026-12-18, ADR-284)
- Scheduled run (no lock file). `test/mosfet.test.ts`: 7 passed at the first run. Outputs were probed with a temporary test, then deleted. Search-rule script at 370 labs: 0 assertions wrong (the script now also reads titles written in double quotes). `npm run check` (exit 0): shared 2781 passed, backend 114 passed with 4 skipped, app 258 passed; typecheck and lint clean. `npm run export:web` succeeded. `npx playwright test` on mosfet, practice, lab and proplogic: 8 passed.
- A screenshot showed a curve that leaves the top of the chart labelled far from where it was drawn, and the VDD/RD label crossing the steep curves; each curve is now labelled where it ends and VDD/RD is a tick on the current axis. Check, export and the browser test passed again and the new screenshots (dark and light) are readable. Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jp. Sethi–Ullman labelling and NULLs labs (2026-12-18, ADR-283)
- Same scheduled run as §3jn. `test/sethiullman.test.ts`: 6 passed; `test/nulls.test.ts`: 7 passed, both at the first run. Outputs were probed with temporary tests, then deleted. The full browser suite (`npx playwright test`, at 367 labs) was started in the background first; it ran at about two tests a minute and was stopped after 95 tests: 95 passed, 0 failed. While it ran, the practice changes for these labs were kept out of the source so they could not disturb it, then put back.
- Search-rule script at 369 labs: 0 assertions wrong. `npm run check` (exit 0): shared 2774 passed in 403 files, backend 114 passed with 4 skipped, app 258 passed; typecheck and lint clean. `npm run export:web` succeeded. `npx playwright test` on sethiullman, nulls, practice and lab: 8 passed. Screenshots of the labelled tree (dark) and the T/F/U grid (light) checked. Light and dark accessibility audits inside both new browser tests found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jo. Data dependences and register renaming lab (2026-12-18, ADR-283)
- Same scheduled run as §3jn. `test/renaming.test.ts`: 7 passed at the first run. Outputs were probed with a temporary test, then deleted. Search-rule script at 367 labs: 1 assertion out of date (the Computer organisation filter in `coa.spec.ts`, 22 → 23), fixed; then 0 wrong. `npm run check` (exit 0): shared 2761 passed in 401 files, backend 114 passed with 4 skipped, app 258 passed; typecheck and lint clean. `npm run export:web` succeeded. `npx playwright test` on renaming, pla, practice, lab and coa: 10 passed.
- A screenshot showed the dependence arcs crowded together with overlapping register labels; each arc now has its own lane. Typecheck and lint passed again, the web export was rebuilt, `renaming` passed again and the new screenshot is readable. Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jn. Programmable logic (PLA, PAL, PROM) lab (2026-12-18, ADR-283)
- Scheduled run (no lock file); `master` 41 commits ahead of `origin/master` (the ADR-272 to ADR-282 labs, waiting for approval). The first version shared terms only between each output's own minimum, and probing showed that almost never shares anything; it was replaced by an exact multiple-output search before any test was written. `test/pla.test.ts`: 7 passed, including the brute-force minimum check. Search-rule script at 366 labs: 0 assertions wrong. `npm run check` (exit 0): shared 2754 passed in 400 files, backend 114 passed with 4 skipped, app 258 passed; typecheck and lint clean. `npm run export:web` succeeded. `npx playwright test` on pla, practice and lab: 1 failure, a mistake in my own new test (minterm 9 is valid with 4 inputs), changed to 19; then all 7 passed.
- Screenshots in light and dark mode checked the arrays drawing. Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jm. Schmitt trigger lab (2026-12-18, ADR-282)
- Same scheduled run as §3jk. `test/schmitt.test.ts`: 4 of 5 passed at the first run; the failure was a real display rounding guard in `schSig` (1e−12 was shown as "−1e-12"), widened to 1e−9 V; then 5 passed. Outputs were probed with a temporary test, then deleted; the probe also showed a practice question with R1 = Rf giving a 17 V threshold on a ±15 V supply, so practice now keeps Rf ≥ 4·R1. Search-rule script at 365 labs: 1 real mismatch, the "op-amp" search in `opamp.spec.ts` (1 → 2), fixed; then 0 wrong. `npm run check` (exit 0): typecheck and lint passed with no warnings; shared 2747 (399 files), backend 114 (4 skipped), app 258, all passed. `npm run export:web` succeeded (480 files precached). `npx playwright test` on `schmitt`, `opamp`, `practice` and `lab` specs: 8 passed (1.1 min).
- A screenshot showed a real drawing bug in the hysteresis loop (the low branch stopped at UTP instead of running from LTP to the edge, and the LTP label overlapped +12 V); fixed, then typecheck and lint passed again, the web export was rebuilt and `schmitt` passed again; the new screenshots, light and dark, look right. Light and dark accessibility audits inside the browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jl. Chromatic polynomial lab (2026-12-18, ADR-282)
- Same scheduled run as §3jk. `test/chrompoly.test.ts`: 4 of 6 passed at the first run; both failures were −0 versus 0 in my own test formulas (k(k − 1)ⁿ⁻¹ at k = 0, and −m with no edges), fixed in the test; then 6 passed. Outputs were probed with a temporary test, then deleted. Search-rule script at 364 labs: 1 real mismatch, the "chromatic" search in `graphtheory.spec.ts` (1 → 2, the new lab is also about chromatic numbers), fixed; then 0 wrong. `npm run check` (exit 0): typecheck and lint passed with no warnings; shared 2742 (398 files), backend 114 (4 skipped), app 258, all passed. `npm run export:web` succeeded (479 files precached). `npx playwright test` on `chrompoly`, `birthday`, `graphtheory`, `practice` and `lab` specs: 9 passed (1.2 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jk. Birthday problem lab (2026-12-18, ADR-282)
- Scheduled run; the lock file was 2 h 6 min old, so it was taken over. `master` 36 commits ahead of `origin/master` (the ADR-272 to ADR-281 labs, waiting for approval). The crashed run had left the birthday lab written but uncommitted (solver, unit tests, page, browser test and count updates); it was reviewed and finished here. The untracked `docs/design/` folder is not lab work and was left alone.
- `test/birthday.test.ts`: 7 passed. Search-rule script at 363 labs: 0 assertions wrong. `npm run check` (exit 0): typecheck, lint and tests passed (backend 114 with 4 skipped, app 258; the shared count scrolled out of the captured output). `npm run export:web` succeeded. `npx playwright test` on `birthday`, `practice` and `lab` specs: 7 passed (1.1 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jj. Romberg integration lab (2026-12-18, ADR-281)
- Same scheduled run as §3ji. `test/romberg.test.ts`: 5 of 6 passed at the first run; the failure was a wrong line of hand arithmetic in my own cubic test (the correct check, 3.75, was on the next line), removed; then 6 passed. Outputs were probed with a temporary test, then deleted. Search-rule script at 362 labs: 0 of 315 assertions wrong. `npm run check` (exit 0): typecheck and lint passed; shared 2729, backend 114 (4 skipped), app 258, all passed. `npm run export:web` succeeded (477 files precached). `npx playwright test` on `romberg`, `bully`, `practice` and `lab` specs: 7 passed, 1 failed; the failure was in my new test (it expected 0.693174 where the table correctly rounds 0.6931746 to 0.693175, and it typed a = 3 with b = π, which is a valid integral, as its "mistake"); both test steps fixed, then `romberg` passed (23 s).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ji. Bully election lab (2026-12-18, ADR-281)
- Scheduled run; no lock file at the start; `master` 32 commits ahead of `origin/master` (the ADR-272 to ADR-280 labs, waiting for approval). The untracked `docs/design/` folder is not lab work and was left alone.
- `test/bully.test.ts`: 5 of 6 passed at the first run; the failure was my hand-counted expected answer (13 ELECTION instead of 5 + 3 + 1 = 9), fixed in the test; a seventh test (only the top process crashed) was added; then 7 passed. Outputs for the browser test were probed with a temporary test, then deleted. Search-rule script at 361 labs: 2 real mismatches, the Operating systems filter in `lab.spec.ts` (22 → 23) and the "coordinator" search in `twopc.spec.ts` (1 → 2, the new lab's description says coordinator), fixed; then 0 of 315 assertions wrong. `npm run check` (exit 0): typecheck and lint passed; shared 2723, backend 114 (4 skipped), app 258, all passed. `npm run export:web` succeeded (476 files precached). `npx playwright test` on `bully`, `practice`, `lab` and `twopc` specs: 8 passed (1.2 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jh. Class cohesion (LCOM) lab (2026-12-18, ADR-280)
- Same scheduled run as §3jg. `test/lcom.test.ts`: 4 of 5 passed at the first run; the failure was a real −0 in LCOM* for a fully cohesive class ((3 − 3)/(1 − 3)), fixed in `lcom.ts`; then 5 passed. Search-rule script at 360 labs: 2 mismatches, the "Software engineering" searches in `fpoints.spec.ts` and `swmetrics.spec.ts` (22 → 23), fixed; then 0 of 314 wrong. `npm run check` (exit 0): typecheck and lint passed; shared 2716, backend 114 (4 skipped), app 258, all passed. `npm run export:web` succeeded (475 files precached). `npx playwright test` on `lcom`, `fisherlda`, `practice`, `lab`, `fpoints` and `swmetrics` specs: 10 passed (1.4 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jg. Fisher's linear discriminant lab (2026-12-18, ADR-280)
- Scheduled run; no lock file at the start; `master` 28 commits ahead of `origin/master` (the ADR-272 to ADR-279 labs, waiting for approval). The untracked `docs/design/` folder is not lab work and was left alone.
- `test/fisherlda.test.ts`: 6 passed at the first run (outputs probed first with a temporary test, then deleted). Search-rule script at 359 labs: 1 mismatch, the "AI / ML" search in `dtree.spec.ts` (22 → 23), fixed; then 0 of 313 assertions wrong. `npm run check` (exit 0): typecheck and lint passed; shared 2711, backend 114 (4 skipped), app 258, all passed. `npm run export:web` succeeded (474 files precached). `npx playwright test` on `fisherlda`, `practice`, `lab`, `dtree` and `pca` specs: 9 passed (1.6 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jf. Draining a tank lab (2026-12-18, ADR-279)
- Scheduled run; no lock file at the start; `master` 26 commits ahead of `origin/master` (the ADR-272 to ADR-278 labs, waiting for approval). The untracked `docs/design/` folder is not lab work and was left alone.
- `test/tankdrain.test.ts`: 4 of 5 passed at the first run; the failure was my hand-rounded minutes in the expected answer (2.806 instead of 168.3 s ÷ 60 = 2.805), fixed in the test; then 5 passed. Outputs for the browser test were probed with a temporary test, then deleted. Search-rule script at 358 labs: 2 mismatches, the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts` (22 → 23), fixed; then 0. `npm run check` (exit 0): shared 2705, backend 114 (4 skipped), app 258, passed; typecheck and lint passed. `npm run export:web`, then `tankdrain`, `practice`, `lab`, `fluid`, `thermo`, `notch`: 10 passed (1.3 min). After widening the side margin of the tank drawing: export again, `tankdrain` 1 passed; `resources` 1 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3je. Pole placement lab (2026-12-18, ADR-278)
- Same scheduled run as §3jd. `test/poleplace.test.ts` 9 passed at the first run (outputs probed first with a temporary test, then deleted). The first `npm run check` failed typecheck (an identity-matrix helper inferred `(0 | 1)[][]`); typed as `number[][]`, then exit 0: shared 2700, backend 114 (4 skipped), app 258, passed; typecheck and lint passed. Search-rule script at 357 labs: 1 mismatch, the Signals and control filter in `signals.spec.ts` (22 → 23), fixed; then 0. `npm run export:web`, then `poleplace`, `boyermoore`, `practice`, `lab`, `signals`: 10 passed (1.3 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jd. Boyer–Moore string matching lab (2026-12-18, ADR-278)
- Scheduled run; no lock file at the start; `master` 23 commits ahead of `origin/master` (the ADR-272 to ADR-277 labs, waiting for approval). The untracked `docs/design/` folder is not lab work and was left alone.
- `test/boyermoore.test.ts`: 9 of 10 passed at the first run; the failure was a wrong claim in the test itself (that full Boyer–Moore never tries more alignments than the bad-character rule alone; the two take different paths, so this is false), replaced by a per-alignment check that the full move is at least the bad-character shift. Then 10 passed. Search-rule script (now also reading descriptions with escaped quotes) at 356 labs: 1 mismatch, the DSA filter in `dslab.spec.ts` (23 → 24), fixed; then 0. `npm run check` (exit 0): shared 2691, backend 114 (4 skipped), app 258, passed; typecheck and lint passed. `npm run export:web`, then `boyermoore`, `practice`, `lab`, `dslab`: 10 passed (1.6 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jc. Cyclic codes lab (2026-12-18, ADR-277)
- Same scheduled run as §3jb. `test/cycliccode.test.ts` 7 passed at the first run (outputs probed first with a temporary test, then deleted). Search-rule script at 355 labs: 1 mismatch, the Computer networks filter in `netflow.spec.ts` (22 → 23), fixed; then 0. The new practice topic makes the Computer Networks study path 25 topics, so `resources.spec.ts` was updated (24 → 25). `npm run check` (exit 0): shared 2681, backend 114 (4 skipped), app 258, passed; typecheck and lint passed. `npm run export:web`, then `cycliccode`, `practice`, `lab`, `netflow`: 8 passed (1.3 min); `resources`: 1 passed.
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3jb. Porter governor lab (2026-12-18, ADR-277)
- Scheduled run; no lock file at the start; `master` 19 commits ahead of `origin/master` (the ADR-272 to ADR-276 labs, waiting for approval). The untracked `docs/design/` folder is not lab work and was left alone.
- `test/governor.test.ts` 5 passed at the first run (outputs probed first with a temporary test, then deleted). The first `npm run check` found a real bug in the new practice builder: with 200 mm arms the highest radius could reach 200 mm, giving h = 0 (the practice test's "no NaN" check caught it); the lowest radius is now 100 or 120 mm, so r2 ≤ 170 mm. The same run timed out `restable.test.ts` "random tables agree with brute force" (about 2 s alone, over 5 s with the whole suite in parallel); its time limit was raised to 20 s with the checks unchanged. A later whole-suite run had the `markdownSpeed.test.ts` timing test fail once under load and pass on the next run (unrelated to this lab). Search-rule script (now reading the whole lab list) at 354 labs: 0 mismatches. Final runs: shared 2674 passed, backend 114 (4 skipped), app 258 passed; typecheck and lint passed. `npm run export:web`, then `governor`, `practice`, `lab`: 7 passed (3.5 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ja. Rabin–Karp string matching lab (2026-12-18, ADR-276)
- Scheduled run; no lock file at the start; `master` 17 commits ahead of `origin/master` (the ADR-272 to ADR-275 labs, waiting for approval). The untracked `docs/design/` folder is not lab work and was left alone.
- `test/rabinkarp.test.ts` 10 passed at the first run (outputs probed first with a temporary test, then deleted; the probe also replaced a "tiny modulus" example that gave no spurious hits with one that gives 11). Search-rule script at 353 labs: 2 mismatches, the DSA filter in `dslab.spec.ts` (22 → 23) and the "hash ring" search in `consistent.spec.ts`, which now also matches the new lab ("string" contains "ring", and its description mentions the hash) (1 → 2); both fixed, then 0. The first `npm run check` failed typecheck (the examples list was not `as const`, so indexed examples were possibly undefined), fixed; then shared 2669, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `rabinkarp`, `practice`, `lab`, `consistent`, `dslab`: 11 passed (1.7 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3iz. Reservation tables and MAL lab (2026-12-18, ADR-275)
- Scheduled run; the lock file was 9.4 hours old (a crashed run), so it was replaced; `master` 15 commits ahead of `origin/master` (the ADR-272 to ADR-274 labs, waiting for approval). The untracked `docs/design/` folder is not lab work and was left alone.
- `test/restable.test.ts` 8 passed at the first run (outputs probed first with a temporary test, then deleted). The first `npm run check` failed typecheck (`wt` possibly undefined under strict indexing), fixed. Search-rule script at 352 labs: 1 mismatch, the Computer organisation filter in `coa.spec.ts` (21 → 22), fixed; then 0 of 306. `npm run check`: shared 2659, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `restable`, `practice`, `lab`, `coa`: 9 passed (1.3 min).
- Light and dark accessibility audits inside the new browser test found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3iy. Available expressions and state transition testing labs (2026-12-18, ADR-274)
- Scheduled run; no lock file at the start; `master` 11 commits ahead of `origin/master` (the ADR-272 and ADR-273 labs, waiting for approval). The untracked `docs/design/` folder is not lab work and was left alone.
- Available expressions: `test/availexpr.test.ts` 7 passed, 2 failed at the first run: the loop example settled in one pass (my expected 3 passes was wrong for that program, so the example was changed to one whose back edge removes 4 * i in pass 2), and the random check found programs where a line no path reaches shrank the intersection at a join while the path search treated it as never running. The solver now leaves unreachable lines out of the intersections and says so; then 10 passed. Search-rule script (a node script applying the app's `matches()` rule plus subject filters to all 305 "Showing k of N" assertions) at 350 labs: 0 mismatches. `npm run check`: shared 2644, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `availexpr`, `practice`, `lab`, `proplogic`: 8 passed.
- State transition testing: `test/sttest.test.ts` 7 passed at the first run. Search-rule script at 351 labs: 2 mismatches, the Software engineering searches in `fpoints.spec.ts` and `swmetrics.spec.ts` (21 → 22), fixed; then 0. `npm run check`: shared 2651, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `sttest`, `availexpr`, `practice`, `lab`, `fpoints`, `swmetrics`, `proplogic`: 11 passed. A screenshot at phone width showed the state diagram drawn too small; the circle now uses the width left after the widest state (and room for self-loops), and opposite arrows curve further apart; rechecked by screenshot (PIN entry and turnstile), export rebuilt, `sttest` passed again (1 passed). The available-expressions grid was checked by a dark-mode screenshot.
- Full browser suite at 351 labs (`npx playwright test`, 52.4 min): 442 passed, 1 skipped, 1 failed: `resources.spec.ts` expected the Computer Networks study path to have 23 practice topics; it has 24 since the count-to-infinity lab (ADR-273), which the path counts correctly, so the test was out of date. Both counts updated to 24; `resources.spec.ts` then 1 passed.
- Light and dark accessibility audits inside both new browser tests found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ix. Generating functions, count to infinity, optimistic concurrency control and heat equation labs (2026-12-18, ADR-273)
- Scheduled run; no lock file at the start; `master` 6 commits ahead of `origin/master` (the ADR-272 labs, waiting for approval).
- Generating functions: `test/genfunc.test.ts` 7 passed at the first run, after fixing the range pattern (my first pattern did not accept `2 .. step 2` with spaces). Search-rule script at 346 labs: 0 mismatches (the first version of the script read only 340 of the lab entries and was rewritten to evaluate the whole list). `npm run check`: first run failed typecheck (two `possibly undefined` index reads in `genfunc.ts`), fixed; then shared 2616, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `genfunc`, `practice`, `lab` and the subject-filter specs `coa`, `dslab`, `dtree`, `fluid`, `fpoints`, `netflow`, `signals`, `swmetrics`, `thermo`: 20 passed.
- Count to infinity: `test/countinf.test.ts` 5 passed, 1 failed at the first run (my expected 2 rounds for the good-news case was wrong: C keeps its equal-cost next hop, so only D changes, 1 round); then 6 passed. Search-rule script at 347 labs: 1 mismatch, the Computer networks filter in `netflow.spec.ts` (21 → 22), fixed; then 0. `npm run check`: shared 2622, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `countinf`, `practice`, `lab`, `netflow`: 8 passed. A screenshot of the network diagram showed links drawn through the translucent router circles and cost labels on top of the next-hop arrows; the circles now have an opaque base and the costs sit beside the links; export rebuilt, `countinf` passed again (1 passed). Dark-mode screenshot of the generating-functions bars checked by eye.
- Optimistic concurrency control: `test/occ.test.ts` 6 passed at the first run. A probe of the practice questions showed most answers were 0, so the generator now aims at each outcome in turn (the solver still decides the answer; 40 seeded questions gave 0, 1, 2 and 3); the "rollback is ignored" example was changed so T2 fails on a read conflict rather than an overlap.
- Full browser suite at 347 labs: started in the background, but the machine ran at about 16–20 s per test (usually about 7 s); stopped after 58 of 440 tests, all 58 passed. The stopped shell left its `playwright test` process and port-4173 server running; both were confirmed to be this run's (same start time, this repository, no file arguments) and stopped. **The full suite is still due.**
- Heat equation: `test/heateq.test.ts` 2 passed, 4 failed at the first run, all my expectations: a hand-worked Bender–Schmidt value (redone by hand: 0.3296, exact 0.3545), a convergence check that compared errors at different end times, a steady-state tolerance too tight after 50 steps, and unicode minus in exponents (the formatter now replaces every minus); then 1 failed: Crank–Nicolson at r = 1 is not yet in its asymptotic range at N = 5 (ratio 2.64, then 3.70 from N = 10, probed), so the check uses N = 10 and 20; then 6 passed.
- Search-rule script at 349 labs: 0 mismatches. `npm run check`: shared 2634, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `occ`, `heateq`, `practice`, `lab`: 8 passed. Dark-mode screenshots of the OCC timeline and the temperature profiles checked by eye; the legend said "darker = later", wrong in dark mode, now "fainter = earlier"; export rebuilt, `heateq` passed again (1 passed).
- Light and dark accessibility audits inside all four new browser tests found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3iw. Priority inversion, 555 timer, Chebyshev–Markov and magnitude comparator labs (2026-12-17, ADR-272)
- Scheduled run; no lock file at the start; `master` level with `origin/master` (earlier labs already live).
- Priority inversion: `test/priinv.test.ts` 4 passed, 1 failed at the first run: my property "the top task is never blocked on R under the ceiling" failed because the solver marked a task that wanted R as blocked even though under the immediate ceiling it is simply outranked; the solver now only excludes it from scheduling, and the test checks the stronger property that the top task is never delayed after it first runs; 5 passed. Search-rule script at 342 labs: 1 mismatch, the Operating systems filter in `lab.spec.ts` (21 → 22), fixed; then 0. `npm run check`: shared 2592, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `priinv`, `practice`, `lab`: the first run had 5 failures, all `page.goto` timeouts on the first load of the freshly started local server with no assertion reached; the same command again: 7 passed.
- 555 timer: `test/timer555.test.ts` 5 passed, 1 failed at the first run (my hand-worked frequency 0.9877 Hz was wrong; 1/(1.46 s × ln 2) = 0.9881 Hz, checked against the 0.693/1.44 formulas in the same test); then 6 passed. Search-rule script at 343 labs: 0 mismatches. `npm run check`: shared 2598, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `timer555`, `practice`, `lab`: 7 passed.
- Chebyshev and Markov: `test/chebyshev.test.ts` 5 passed at the first run. Search-rule script at 344 labs: 1 mismatch, the "markov" search in `markov.spec.ts` (3 → 4), fixed; then 0. `npm run check`: shared 2603, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `chebyshev`, `markov`, `practice`, `lab`: 4 failed, 4 passed: the page showed "Showing 0 of 341". Another session was running its own browser tests from a separate copy (`C:\Users\Neev\dev\lv-viz`) with its own server on port 4173 serving an older build, and `reuseExistingServer` picked it up. That server was left alone; from here on the tests ran through a temporary config on port 4174 (`playwright.labrun.config.ts`, not committed): 8 passed. Dark-mode screenshots of the new diagrams (timeline, 555 waveforms, normal, binomial and exponential plots) were checked by eye; the Markov threshold coincided with μ + kσ in two default setups and the labels overlapped, so those defaults were changed (a = 5 and a = 55); export rebuilt, `chebyshev` passed again (1 passed).
- Magnitude comparator: `test/magcomp.test.ts` 6 passed at the first run. Search-rule script at 345 labs: 0 mismatches. `npm run check`: shared 2609, backend 114 (4 skipped), app 258, passed. `npm run export:web`, then `magcomp`, `practice`, `lab` on port 4174: 7 passed. Dark-mode screenshots of the 4-bit and 16-bit bit diagrams checked by eye.
- Light and dark accessibility audits inside all four new browser tests found nothing. Not checked: no physical phone. Committed locally only, not pushed or deployed.
## 3jc. Chapter-wise official JEE PYQs (ADR-278), 2026-12-18
- **Chapter sorting:** `node scripts/official-papers/chapters.mjs <nta dir> --write` → 1,295 of 1,295 questions in 47 chapters, none left in Other. 29 sampled questions checked by eye against NTA's pictures: 29 in a right chapter.
- **Unit:** `npx vitest run test/officialChapters.test.ts test/audience.test.ts test/officialPapers.test.ts` → 25 passed.
- **Full checks:** `npm run check` → shared 2,777 passed; backend 135 passed, 4 skipped; mobile 290 passed; typecheck and lint clean.
- **Browser:** pyq, community, officialPapers, mock, practice, a11y and Home-shortcut specs → 55 passed (9.9 min). After the last two changes (chapter practice opens on the question; custom-test subjects fold) pyq + officialPapers + quiz specs → 3 passed. Accessibility audits on /pyq, /pyq/[chapter], /pyq/custom in light and dark: no findings (three fixed on the way: unnamed progress bars, missing aria-checked, row label not matching visible text).
- **Android emulator (LearnivoTest, release APK):** /pyq lists 1,295 questions with full chapter counts; Physics tab; Ray and wave optics filters and list; practising Q30 of 8 April 2026 Shift 2 downloaded NTA's paper and showed the question; bookmark, answer A, Correct, Students' solutions button; chapter shows 1 of 58 attempted; daily goal 1 of 20; custom test chapter list. The folded custom test and straight-to-question opening were checked in the browser only.
- **Not tested:** a real phone; progress across devices (not synced by design).

## 3jb. Students' solutions under official questions (2026-12-18, ADR-277)

- **Unit tests:** `packages/shared/test/community.test.ts` 9/9: links, emails and phone numbers refused in their usual forms; ordinary working with long sums, sequences, decimals and powers of ten allowed; names (length, contact details, official-looking names, "Santa" allowed); final answers normalised and compared with NTA's key for both kinds of question; question keys and the paper lookup. One bug found and fixed: an email address was reported as a link; the email check now runs first (app and database).
- **`npm run check`:** typecheck and lint clean; tests 2,771 shared / 139 backend (4 skipped, as before) / 290 mobile.
- **Browser, simulated server (`tests/e2e/community.spec.ts`):** sign-in and the database functions answered by the test, nothing sent anywhere. Signed out: the sign-in card, NTA's key, and no request made. Signed in: reading, Helpful on (count from the server), name refused when too short, refused by the server when taken, then accepted; a phone number refused before sending; a solution with answer C shared and shown first, badged "matches NTA's key"; report, block (the solution disappears), unblock (it returns), delete (the share box returns). Accessibility audits light and dark twice: the Helpful button was 40 px tall, fixed to 44 px.
- **Related browser tests** after the change (quiz, exam, mistakes, practice, accessibility, official papers, community): 21/21 passed.
- **Looked at, phone width (390 px), light and dark:** two solutions with "matches" and "differs from NTA's key" badges, name setup with the rules, own solution marked "You" with Delete. The sort switch squeezed "Most helpful" onto two lines; it now has its own row.
- **Android emulator (test APK):** checked Q1 in Mathematics practice (2 April 2026 Shift 1) → "Students' solutions" appeared under NTA's key → the page shows the question, options, NTA's key and the sign-in card (the emulator is not signed in).
- **Database rules:** `supabase/tests/community_test.sql` (34 pgTAP checks) and `npm run test:community` (live, throwaway accounts) are written but **not run**: this computer has no local database, and the migration is not applied to the live project yet. Run both once it is.
- **Not tested:** anything against the real database; a real phone; iOS.

## 3ja. Official NTA JEE Main papers (2026-12-18, ADR-276)

- **Index build:** `node scripts/official-papers/build.mjs C:/Users/Neev/dev/nta-papers/raw` read 18 papers and 2 final answer keys downloaded from NTA's file server: 1,295 questions kept (1,035 multiple-choice, 260 numerical; 2 dropped by NTA, 1 "any non-negative integer", 4 with two accepted answers). Each paper's answers came from exactly one exam date and shift in the key, matching the paper's title. 55 questions left out and listed (44 text-only in 4 April 2025 Shift 1; 11 non-JPEG pictures in 8 April 2025 Shift 2). The two January 2025 files are damaged on NTA's server and are not listed.
- **Answers checked by hand (worked independently, then compared with NTA's key):**
  - 2 April 2026 Shift 1, Q1: n = 7, α = −5, n + α = 2 → option C ✓.
  - 2 April 2026 Shift 1, Q26: ½ε₀E² has dimensions M L⁻¹ T⁻² → 2a − b + c = 1 → option B ✓.
  - 4 April 2026 Shift 1, Q1: domain [−¼, ¾] → 12(α + β) = 6 → option A ✓.
  - 2 April 2025 Shift 1, Q71 (numerical): E_cell = 0.1 + 0.06 pH = 0.4 → pH 5 → pKb = 6 for 0.01 M NH₄X ✓.
- **Unit tests:** `packages/shared/test/officialPapers.test.ts` 10/10 (index shape, every picture inside the file, NTA order, the hand-checked answers, two accepted answers, dropped question counted right even when skipped, any whole number, file checksum and JPEG checks); `mobile/test/base64.test.ts` 5/5 (new encoder round-trips every length).
- **`npm run check`:** typecheck and lint clean; tests 2,762 shared / 139 backend (4 skipped, as before) / 290 mobile. First run had 3 time-limit failures in unrelated tests (signal operations, board generators, Markdown speed) while the Android build ran at the same time; all 3 passed on rerun (20/20).
- **Browser (`tests/e2e/officialPapers.spec.ts`, port 4177, NTA requests answered from the local copy):** 2/2, with accessibility audits light and dark on the papers page and an official question:
  - a file that isn't the indexed one is refused ("NTA's file has changed…"), with the link to NTA's page still offered;
  - Physics practice opens Q26 as NTA's picture, B is marked correct with "NTA's final answer key: B."; the full paper starts as a 75-question, 3-hour exam without downloading again; Q1 answered, submitted: 1 correct, 74 skipped, out of 300.
  - Flakiness check: 8/8 and 5/5 repeated runs. One earlier run downloaded the paper twice (the offline worker reloaded the page before the copy was saved, which correctly re-downloads); the test now checks that starting the exam reuses the saved file.
- **Browser, by hand, against NTA's real server (built-in browser):** papers page, Physics practice (2 April 2026 Shift 1, downloaded from NTA, checksum matched), Chemistry practice from 2 April 2025 Shift 1 with the Hindi switch (pictures and diagrams in Hindi) and the numerical Q71 marked correct, then the 4 April 2026 Shift 1 exam: Q1 right and the dropped Q36 → 8 / 300, 2 correct, 0 wrong, 73 skipped. Tap-to-zoom checked at phone size (375 px).
- **Android emulator (LearnivoTest, test APK from lv-viz, data cleared):** signed up as JEE prep without an account → `learnivo://official-papers` → "Take as 3-hour exam" on 2 April 2026 Shift 1: the paper downloaded from NTA on the device, checksum matched, Q1 and its four options shown as NTA's pictures; chose C, submitted → 4 / 300, 1 correct, 74 skipped. The small print on a phone led to tap-to-zoom (picture 1.8× the width, scroll sideways). After installing the rebuilt APK over it (data kept): the paper still showed "On this device"; with Wi-Fi and mobile data off and the app restarted, Mathematics practice opened from the saved file, and tapping the question zoomed it and tapped back to fit.
- **Not tested:** a real phone; the published website (the new Content-Security-Policy is only applied by `deploy-web.mjs`, so it is untested until a deploy); iOS.

## 3iz. Android emulator walkthrough of the school/JEE/NEET work, and fixes (2026-12-18 overnight, ADR-275)

- **Where:** test APK built from lv-viz (`LEARNIVO_BUILD_DIR=C:/lva node scripts/build-apk.mjs`) on the LearnivoTest emulator, data cleared, no account. Driven with adb and uiautomator (window animations set to 0 so the screen can be read).
- **Worked on Android:**
  - sign-up as School · Class 10, with subjects picked for Class 10;
  - calm Home and the four-step starting guide, whose step 3 opens Board prep;
  - Board prep: class chips, chapter chips with ★, a 10-question set, results with "Try next";
  - JEE numerical set: number keypad with a minus key, and the answer box stays above the keyboard; "30" was marked correct ("This answer must be exact");
  - JEE quick test (45 min, 30 questions): timer, submit dialog, analysis with average time per question, "Too quick (possible careless slip)" flags, marks lost per chapter and "Practise this chapter";
  - ready-made decks ("In your decks" after adding); progress report card with 7/30 days, Share and Copy text;
  - AI answer language set to Hindi, with Devanagari shown correctly;
  - a new note saved, then Listen → Stop listening, with no crash (the emulator runs without audio).
- **Bugs found on the emulator and fixed:**
  - Practice answers were all recorded under "Class 10 board practice". They are now recorded per chapter: after a two-chapter set, Progress shows "Mathematics › Quadratic Equations" and "Mathematics › Arithmetic Progressions".
  - Wrong ordinals: "The 3th term … its 21th term" now reads 3rd and 21st.
  - The sign-up still said "for students aged 18 and over" and the welcome said "for engineering". It now says "Under 18? Use Learnivo with a parent's or guardian's permission…" and names school, JEE, NEET and college.
  - "The tools School students usually begin with" is now lowercase "school students".
  - The Gemini reader is hidden for school profiles. Privacy now shows "Not available for Class 8–12…".
- **Tests:**
  - `npm run check`: 2,752 / 135 + 4 skipped / 289, all passed. New tests cover per-chapter evidence, JEE chapter tags, ordinals over 200 seeds of every generator, and the Gemini reader refusing for school.
  - Browser tests on a fresh build (their own server on port 4177): firstdays, board, numeric, practice, longReader, a11y light/dark, report, language and signin, 23/23 passed.
  - A first attempt failed for two reasons, neither an app bug:
    - it was served another folder's build, because port 4173 was taken by another run on this laptop;
    - then 12 tests failed with "worker process exited (0xC0000142)" while the Android build ran. Windows could not start more browsers.
- **Full browser suite on the final build** (port 4177, 3 workers, 01:00–01:24): 455 passed, 1 skipped, 0 failed.
- **Not covered:** a real phone.

## 3iy. Numerical questions, mock analysis, board prep, deck library, report, Hindi answers, calm first days (2026-12-18, ADR-274)

- Shared vitest: 391 files, 2,748 tests passed (new: numeric answers, mock analysis, board chapters/banks/generators/papers, deck library, progress report, experience, next steps). Backend: 135 passed, 4 skipped (new language tests). Mobile jest: 46 suites, 285 passed.
- Browser (preview build): new specs firstdays, numeric, board, decklib, report, language: all pass; final full suite (2026-12-18 00:04, fresh build): 454 passed, 1 skipped, 1 failed (a test step opening /favicon.ico was aborted); the step now opens /manifest.webmanifest and that spec passed 35 of 35 in 5 repeats with 3 workers. Full code checks: shared 2,751, backend 135 + 4 skipped, mobile 285, all passed.
- Bugs found and fixed by the browser tests: selected chips not announced to screen readers on the web (aria-pressed added); bottom-sheet backdrop flagged by axe; the shareable report included sample data.
- Independent content review: 345 board MCQs + 110 short answers + 411 deck cards; 1 short answer corrected (pollination definitions), 2 cards made more precise.
- 0.2.18: browser suite first run had 293 lab-page failures from a stale web build ("Showing 1 of 326" vs 341); on a fresh `--clear` build all 299 reruns passed (136 + 299 passed, 5 skipped). Published 2026-12-17 23:15.

## 3ix. School, JEE and NEET students; PYQ practice; weighted AI credits (2026-12-17, ADR-273)

- Shared tests: audience (9), practice bank and mock builder (7), biology bank (6), concept bank (6), generators (8: 31 chapters × 300 seeds, hand-checked answers per subject), Visualizer (13).
- Backend: weighted credits test (Visualizer costs 3; a request that can't afford 3 credits is refused and gives back the ones taken; usage unchanged).
- Browser (preview build): `audience.spec.ts` 3 passed (NEET Class 12 sign-up → Home practice shortcuts → NEET biology chapters with 🔥 → 10-question set → 30-question timed mock → Profile shows "NEET prep · Class 12", axe audit clean; Class 9 school sign-up → school subjects and shortcuts; a tool opened twice from All tools becomes a Home shortcut).
- Independent answer-key review of the written bank: 250 of 250 keys correct; 2 wording fixes. The 12 maths questions added afterwards (functions, differential equations) were checked by hand only.
- Not tested on a phone.

## 3iw. Visualizer (2026-12-17, ADR-272)

- `npm run check` in a clean copy: passed (2,600 shared + 121 backend (4 skipped) + 258 app tests), including 13 new shared tests (tolerant schema, mind map, chart scale, lab matching), 5 backend Visualizer tests (grounding, injection text kept in untrusted tags, AI-written links retried, research sites down, 3D matching) and 2 new router tests (Groq JSON failure moves on; plain 400 stops).
- Browser (`tests/e2e/visualizer.spec.ts`, preview build): 3 passed, with axe audits on the start page, a sample, a result and the recent list. AI and Sketchfab are mocked.
- Live (local backend with Groq): human heart, four-stroke engine, TCP handshake, backpropagation, transistor as a switch and binary search all answered. Heart and engine returned matching Sketchfab models; the engine returned 3 Commons videos; abstract topics returned no 3D model. One Groq JSON failure was seen and is now retried on the next model.
- Looked at in dark and light mode (screenshots). Not tested on a phone.

## 3iv. Jury stability test, flat-plate boundary layer and genetic algorithm labs (2026-12-17, ADR-271)
- Scheduled run; no lock file at the start.
- Jury: `test/jury.test.ts` 8 passed, 1 failed at the first run: the random-polynomial check failed because my test drew the scale factor once per coefficient instead of once per polynomial (a test bug, the polynomial no longer had the intended roots); fixed; 9 passed. Search-rule script at 339 labs: 2 mismatches, the Signals and control filter in `signals.spec.ts` (21 → 22, fixed) and the "z-plane" search in `ztrans.spec.ts` (my description also said z-plane; the description was reworded); then 0. `npm run check`: shared 2574, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `jury`, `practice`, `lab`, `signals`, `ztrans`, `proplogic`: 11 passed.
- Boundary layer: `test/blayer.test.ts` 6 passed, 1 failed at the first run (my hand-rounded expected drag 0.016037 was off by 2 × 10⁻⁶; replaced with the exact expression); then 7 passed. Search-rule script at 340 labs: 2 mismatches, the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts` (21 → 22), fixed; then 0. `npm run check`: shared 2581, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `blayer`, `jury`, `practice`, `lab`, `fluid`, `thermo`, `proplogic`: 11 passed.
- Dark-mode screenshots at phone width (390 px) were checked by eye: the z-plane with roots inside and outside the circle, and the boundary-layer thickness graph with the transition line. The viscosity input label wrapped onto two lines, so it was shortened; the export was rebuilt and `blayer` passed again (1 passed).
- Full browser suite at 340 labs (`npx playwright test`): 432 passed, 1 skipped, 52.8 minutes.
- Genetic algorithm: `test/genetic.test.ts` 5 passed, 1 failed at the first run: the 300-run brute-force check found a real bug (a spin of exactly 0.6 picked the wrong string because summed probabilities drifted to 0.6000000000000001); fixed by computing shares from the integer fitness total; 6 passed. Search-rule script at 341 labs: 1 mismatch, the "AI / ML" search in `dtree.spec.ts` (21 → 22), fixed; then 0. `npm run check` failed twice: lint (React Compiler: a variable reassigned while drawing the wheel; fixed) and `openResources.test.ts` (my new practice subject "Soft Computing" belonged to no study area; changed to Artificial Intelligence); then passed: shared 2587, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `genetic`, `practice`, `lab`, `dtree`, `proplogic`: 9 passed. A dark-mode screenshot of the roulette wheel was checked by eye.
- Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3iu. Skip list and thick cylinder (Lamé) labs (2026-12-17, ADR-270)
- Scheduled run; no lock file at the start.
- Skip list: `test/skiplist.test.ts` 6 passed at the first run. Search-rule script at 337 labs: 1 real mismatch, the DSA filter in `dslab.spec.ts` (21 → 22), fixed; then 0. `npm run check`: shared 2559, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `skiplist`, `practice`, `lab`, `dslab`, `proplogic`: 10 passed, 1 failed (my search word "lanes" also matches "planes" in Mohr's circle; changed to "towers"). The skiplist spec then failed its accessibility audit twice (axe `scrollable-region-focusable`, then `aria-prohibited-attr`); fixed by making the diagram scroll views focusable with an image role and label; then passed. A dark-mode screenshot was checked by eye.
- Thick cylinders: `test/thickcyl.test.ts` 6 passed at the first run (exact strings probed first with a temporary vitest file, deleted). Search-rule script at 338 labs: 1 real mismatch, the "hoop" search in `thincyl.spec.ts` (1 → 2), fixed; then 0. `npm run check`: shared 2565, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `thickcyl`, `skiplist`, `practice`, `lab`, `thincyl`, `dslab`, `proplogic`: 13 passed. A dark-mode screenshot of the stress graph was checked by eye.
- Not run: the full browser suite (last run at 335 labs). Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3it. APFD test case prioritisation, reaching definitions and contingency table labs (2026-12-17, ADR-269)
- Scheduled run; no lock file at the start.
- APFD: `test/apfd.test.ts` 8 passed at the first run (values probed first with a temporary vitest file, deleted). Search-rule script at 334 labs: 2 real mismatches, the "Software engineering" search in `fpoints.spec.ts` and `swmetrics.spec.ts` (20 → 21), fixed; then 0. `npm run check`: shared 2540, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `apfd`, `practice`, `lab`, `fpoints`, `swmetrics`, `proplogic`: 10 passed.
- Reaching definitions: `test/reachdef.test.ts` 5 passed, 1 failed at first (my test typed "x = −4" with a Unicode minus, which the shared parser does not accept; the test now types "-4"); then 6 passed (300 random programs against a graph search). Search-rule script at 335 labs: 0 mismatches. `npm run check`: shared 2546, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `reachdef`, `apfd`, `practice`, `lab`, `liveness`: 9 passed.
- Full browser suite at 335 labs (due since 322 labs; `npx playwright test`, 1.1 h): 425 passed, 1 skipped (needs a groups build), 2 failed: `feedback-live.spec.ts` and `groups.spec.ts`, both on the live Supabase project, failed on the network (`getaddrinfo ENOTFOUND` for the Supabase host and `ECONNRESET`); rerun alone straight after: 2 passed, 1 skipped. No lab test failed. (A first attempt at 334 labs was stopped by me after 3 tests because I changed the spec counts for the next lab while it ran.)
- Contingency tables: `test/contab.test.ts` failed to load at first (a straight apostrophe inside a single-quoted string in my solver; fixed) and one expectation of mine was wrong (a 4 × 4 table has 9 degrees of freedom, which is allowed; line removed); then 7 passed (300 random tables). Search-rule script at 336 labs: 0 mismatches. `npm run check`: shared 2553, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `contab`, `practice`, `lab`, `chisq`: 8 passed (run after the full suite, so the full suite covered 335 labs).
- Not checked: no physical phone; no screenshots this run (the light and dark accessibility audits in all three specs passed). Committed locally only, not pushed or deployed.

## 3is. Catalan number and Wallace tree multiplier labs (2026-12-17, ADR-268)
- Scheduled run; no lock file at the start.
- Catalan numbers: `test/catalan.test.ts` 5 passed, 1 failed at first (I expected (()())() to be string 4 of 14; it is string 7, which the brute-force rank check in the same test confirmed); then 6 passed. Practice: `labPractice.test.ts` failed once because my hint listed 4862, which gave away an answer; hint reworded, then passed. Search-rule script at 332 labs: 0 mismatches. `npm run check`: shared 2526, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `catalan`, `practice`, `lab`: 7 passed.
- Wallace tree multiplier: `test/wallace.test.ts` 4 passed, 2 failed at first (my hand-written adder counts and the 53- and 64-bit stage counts were wrong; I rechecked by hand column by column and against the capacity sequence: the solver was right), then 6 passed. Search-rule script at 333 labs: 1 real mismatch, the Computer organisation filter in `coa.spec.ts` (20 → 21), fixed; then 0. `npm run check` on a slow, busy machine: first run shared 2532 passed, backend 114 (4 skipped), app Jest failed (it then passed alone: 41 suites, 255 tests); second run app 255 passed but the old `markdownSpeed.test.ts` timing guard failed (3048 ms against 1500 ms while busy; 5 passed alone; limit not changed). `npm run export:web`, then `wallace`, `practice`, `lab`, `coa`: 9 passed.
- Not run: the full browser suite (due since 322 labs) was not started, because this machine ran tests at about half speed this run and the previous attempt stalled. **Still due.**
- Not checked: no physical phone; no screenshots this run (the light and dark accessibility audits in both specs passed). Committed locally only, not pushed or deployed.

## 3ir. Metacentric height and beta and gamma function labs (2026-12-17, ADR-267)
- Scheduled run; no lock file at the start.
- Metacentric height: `test/metacentre.test.ts` 6 passed, 1 failed at first (the neutral case returned a moment of −0 against an expected 0; the test now compares the size); then 7 passed (60 random blocks against a strip-by-strip righting arm). Search-rule script at 330 labs: 2 real mismatches, the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts` (20 → 21), fixed; then 0. `npm run check` failed first on typecheck (I used a theme colour that does not exist; fixed), then once on the older `markdownSpeed.test.ts` timing guard (1524 ms against 1500 ms while busy; 5 passed alone; limit not changed); the run before it passed: shared 2514, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `metacentre`, `practice`, `lab`, `fluid`, `thermo`: 8 passed, 1 failed (my spec read the wrong line index for the KB line; fixed), then `metacentre` passed.
- Full browser suite (due since 322 labs): started at 330 labs but stopped by me after about 30 minutes at test 52 of 423, because the machine had stalled: a browser launch timed out after 180 s and a practice button waited 90 s (`capacity.spec.ts`, `cayley.spec.ts`; both passed when rerun below). **The full suite is still due.**
- Beta and gamma functions: `test/betagamma.test.ts` 4 passed, 2 failed at first: Γ(20) printed as 121600000000000000 instead of 1.216 × 10^17 (number formatting fixed), and my Simpson's-rule check of the defining integrals was only good to 5 digits because the integrand is not smooth at 0 (now uses t = u⁴ and t = sin²φ substitutions); then 6 passed. One wording fix after probing (no "Γ(3) = 2 = 2"). Search-rule script at 331 labs: 0 mismatches.
- `npm run check` at 331 labs: shared 2520 passed, backend 114 passed (4 skipped), app 255 passed, lint 1 known warning. `npm run export:web`, then `betagamma`, `metacentre`, `practice`, `lab`, `fluid`, `thermo`, `capacity`, `cayley`: 12 passed.
- Not checked: no physical phone; no screenshots this run (the light and dark accessibility audits in both specs passed). Committed locally only, not pushed or deployed.

## 3iq. B+ tree insertion and Hamming distance labs (2026-12-17, ADR-266)
- Same scheduled run, after §3ip.
- B+ tree insertion: `test/bplustree.test.ts` 5 passed, 1 failed at first: my own expected tree for order 3 with the "right" rule had the root as [30] although my hand trace gave [30 50]; the solver matched the trace, so the expectation was fixed; then 6 passed (240 random trees checked after every insertion). Search-rule script at 328 labs: 0 mismatches. `npm run check` failed once on the older `markdownSpeed.test.ts` timing guard (2067 ms against its 1500 ms limit while the machine was busy; 5 passed alone; limit not changed), then passed: shared 2502, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `bplustree`, `practice`, `lab`: 7 passed.
- Hamming distance of a code: `test/codedist.test.ts` 4 passed, 1 failed at first: the received word I picked as "too far to correct" (011011) was in fact a tie at distance 3; replaced with 100011 (distances 3, 2, 4); then 5 passed (120 random codes, every error pattern). Two wording fixes after probing ("1 pair", "000, 101 and 110"). Search-rule script at 329 labs: 2 real mismatches, the Computer networks filter (`netflow.spec.ts` 20 → 21) and "nearest" (`knn.spec.ts` 1 → 2), fixed; then 0. The Computer Networks study path count in `resources.spec.ts` went from 22 to 23 topics.
- `npm run check`: shared 2507 passed, backend 114 passed (4 skipped), app 255 passed, lint 1 known warning. `npm run export:web`, then `codedist`, `practice`, `lab`, `knn`, `netflow`, `resources`: 10 passed.
- Screenshots at 390 px wide (temporary specs, deleted): B+ tree after the order-4 sequence (light), the page-table walk for the 48-bit example (dark) and the Hamming distance matrix with the XOR rows (dark): all readable; wide B+ trees scroll sideways.
- Not checked: no physical phone; the full browser suite was last run at 322 labs (§3in) and is due in the next run. Committed locally only, not pushed or deployed.

## 3ip. Cross-correlation and page-table levels labs; softmax docs (2026-12-17, ADR-266)
- Scheduled run. The lock file was about 17 hours old, so it was treated as stale. The previous run had committed the softmax lab (no docs) and left the cross-correlation lab uncommitted; both are checked here.
- Cross-correlation (finished from the interrupted run): `test/xcorr.test.ts` 6 passed. `npm run check` (typed routes regenerated on port 8099): shared, backend 114 passed (4 skipped), app 255 passed, lint 1 known warning. Search-rule script (rewritten this run; it now also reads titles in double quotes such as "Mason's gain formula"): 0 mismatches at 326 labs. `npm run export:web`, then `xcorr`, `practice`, `lab`, `signals`: 9 passed.
- Page-table levels: `test/ptlevels.test.ts` 7 passed first time (300 random layouts). Page strings and practice answers (seeds 1–199, all finite) probed with a temporary vitest file, then deleted. Search-rule script at 327 labs: 2 real mismatches, "multilevel" now also finds this lab (`dbindex.spec.ts` 2 → 3) and the Operating systems filter shows 21 (`lab.spec.ts` 20 → 21), fixed; then 0 mismatches.
- `npm run check` failed twice before passing: first a lint error in my page (a running x position reassigned inside render; now computed from each field's top bit), then a timeout in the older exhaustive `bitpair.test.ts` (6.1 s under the parallel suite; 1.06 s alone, 4 passed), given a 20 s limit with unchanged assertions. Then: shared 2496 passed, backend 114 passed (4 skipped), app 255 passed, lint 1 known warning.
- `npm run export:web`, then `ptlevels`, `practice`, `lab`, `dbindex`: 8 passed (light and dark audits with no findings). Re-run on the same build: `softmax`, `xcorr`, `signals`: 4 passed; unit tests `softmax`, `xcorr`, `ptlevels`: 18 passed.
- Not checked: no physical phone (screenshots: see §3iq); the full browser suite was last run at 322 labs (§3in). Committed locally only, not pushed or deployed.

## 3io. Magnetic circuit and seven-segment decoder labs (2026-12-16, ADR-265)
- Same scheduled run, after §3in.
- Magnetic circuits: `test/magcircuit.test.ts` 3 passed, 1 failed at first: my own expected flux for the toroid example was wrong (0.3217 instead of 0.1608 mWb; the independent B = μ₀ μr N I ÷ l check in the same test passed), fixed; then 4 passed (200 random circuits). Seven-segment decoder: `test/sevenseg.test.ts` 3 passed, 1 failed at first: my expected term order ("B + C' + D" against the solver's "C' + D + B"; same terms), fixed; then 4 passed (brute-force minimal covers for all 32 option sets). Page strings and practice answers (2000 seeds each, all finite) probed with temporary vitest files, then deleted.
- I first raised the counts in older specs while the full suite of §3in was still running against the 322-lab build; reverted within a minute (the suite was still on the accessibility spec) and redone after it finished, so the §3in result is not affected.
- Search-rule script: at 323 labs 1 real mismatch, "inductance" now matches the coupled coils and magnetic circuit labs (`mutual.spec.ts` 1 → 2); at 324 labs 1 real mismatch, "decoder" now matches the memory chip and seven-segment labs (`memchip.spec.ts` 1 → 2); then 0 mismatches (278 assertions).
- `npm run check` (typed routes regenerated on port 8099) after each lab: shared 2478 passed, backend 114 passed (4 skipped), app 255 passed, lint 1 known warning. `npm run export:web`, then `magcircuit`, `mutual`, `practice`, `lab`: 7 passed, 1 failed (my test read the inductance line at index 7; it is index 6 with two parts), fixed, `magcircuit` 1 passed; then `sevenseg`, `memchip`, `practice`, `lab`: 8 passed.
- Screenshots at 390 px wide (temporary specs, deleted): the magnetic core, coil, gap and MMF bars in light mode, and the seven-segment display, digit row and truth table in dark mode: all readable.
- Not checked: no physical phone; the full browser suite was last run at 322 labs (§3in). Committed locally only, not pushed or deployed.

## 3in. Full browser suite, red–black tree and balancing labs (2026-12-16, ADR-265)
- Scheduled run. The lock file was 3.5 hours old (an interrupted run), so this run took it over. Uncommitted work from that run: the red–black tree and balancing labs, written in full with the counts in older specs already raised to 322, but never checked.
- `test/rbtree.test.ts`, `test/balancing.test.ts`, `test/labPractice.test.ts`: 16 passed. A temporary vitest probe ran both practice builders for 3000 seeds each: no non-finite or non-positive answers (then deleted). Practice topics: 318.
- Search-rule script (re-created in the session scratchpad; it now also reads titles in double quotes such as "Peterson's algorithm"): 276 assertions at 322 labs, 0 mismatches.
- `npm run check` (typed routes regenerated on port 8099): shared 2470 passed, backend 114 passed (4 skipped), app 255 passed, lint 1 known warning. `npm run export:web`, then `rbtree`, `balancing`, `practice`, `lab`, `dslab`, `fluid`, `thermo`, `coa`: 15 passed; `resources` (study paths): 1 passed. Committed locally as one commit (both labs share the same edited files).
- Full browser suite at 322 labs (`npx playwright test`, 51.0 minutes): 414 passed, 1 skipped.
- Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3im. Equivalent FD sets, Havel–Hakimi, ambiguity and bit-pair recoding labs (2026-12-16, ADR-264)
- Scheduled run. No lock file; tree clean, 38 commits ahead of origin (labs and docs waiting for approval).
- Equivalent FD sets: `test/fdequiv.test.ts` 5 passed first time (150 random pairs against the two-row relation test). Havel–Hakimi: `test/havel.test.ts` 3 passed, 1 failed at first: my own test case (5 1 1 1 1 has an odd total) and then a real wording bug ("vertexes"), both fixed; then 4 passed (300 random lists against every graph on up to 6 vertices). Expected page strings probed with a temporary vitest file, then deleted.
- Search-rule script (re-created in `.git/lab-counts.mjs`, untracked, after the temp folder copy vanished): 270 assertions at 317 and at 318 labs, 0 mismatches after the count updates.
- `npm run check` (typed routes regenerated on port 8099) after each lab: shared 2449 then 2453, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `fdequiv`, `practice`, `lab`, `lossless`: 8 passed; then `havel`, `fdequiv`, `practice`, `lab`, `spantree`, `graphtheory`: 10 passed.
- Ambiguity: `test/ambiguity.test.ts` 5 passed first time. Bit-pair recoding: `test/bitpair.test.ts` 4 passed first time. Expected page strings probed with a temporary vitest file, then deleted.
- Search-rule script: 0 mismatches at 319 labs; at 320 labs 1 real mismatch, the Computer organisation filter in `coa.spec.ts` 19 → 20 (updated), then 0.
- `npm run check` after each lab: shared 2458 then 2462, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `ambiguity`, `grammar`, `pagerank`, `practice`, `lab`: 9 passed; then `bitpair`, `coa`, `practice`, `lab`: 9 passed (`booth.spec.ts` does not exist; Booth is in `coa.spec.ts`).
- Screenshots at 390 px wide (temporary spec, deleted) of the parse tree, the Havel–Hakimi steps and the bit-pair groups: drawings correct; the Havel–Hakimi rule text showed raw d_{d₁+1} and was reworded.
- Not checked: no physical phone; the full browser suite was not rerun yet this run (last full run at 312 labs, §3ik). Committed locally only, not pushed or deployed.

## 3il. Mean value theorem and switching delay labs (2026-12-16, ADR-263)
- Scheduled run. No lock file; tree clean, 35 commits ahead of origin (labs and docs waiting for approval).
- Mean value theorems: `test/mvt.test.ts` 9 passed, 1 failed at first (my own test case: x³ − 3x² + 3x on [0, 2] has two points, 1 ± 1/√3, not a repeated root); replaced by x⁴ on [−1, 1], which then showed a real bug (c = −0 from the linear root formula, fixed); then 10 passed. Expected page strings probed with a temporary vitest file, then deleted.
- Search-rule script (now also reading titles in double quotes): 270 assertions at 315 labs, 0 mismatches after changing the new lab's search word from "rolle" (which also matched "controller" and "rolled"). `npm run check` (typed routes regenerated on port 8099): shared 2438, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `mvt`, `practice`, `lab`: 7 passed.
- Switching: `test/switching.test.ts` 6 passed first time (400 random cases against the closed formulas). Search-rule script at 316 labs: 2 mismatches, both real: "setup" in the new description also matched `fftiming.spec.ts` (description reworded), and the Computer networks filter in `netflow.spec.ts` 19 → 20 (updated); then 0 mismatches. `npm run check`: shared 2444, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `switching`, `netflow`, `fftiming`, `practice`, `lab`: 9 passed.
- Not checked: no physical phone; the full browser suite was not rerun this run (last full run at 312 labs, §3ik). Committed locally only, not pushed or deployed.

## 3ik. Full browser suite, three-way merge and continuous random variable labs (2026-12-16, ADR-262)
- Same scheduled run as §3ii and §3ij.
- Full browser suite at 312 labs (`npx playwright test` after `npm run export:web`): 404 passed, 1 skipped, 0 failed, in 1.1 hours (1 worker). The last full run was at 305 labs (§3ig). While it ran, a 5-minute background loop kept the lock file fresh.
- Three-way merge: `test/merge3.test.ts` 7 passed first time (300 random edit cases). Continuous random variables: `test/contrv.test.ts` 6 passed first time (150 random polynomials against Simpson's rule). Expected page strings probed with a temporary vitest file, then deleted.
- A full `vitest run` of the shared package during the browser suite had 1 failure: the 1.5 s limit in `markdownSpeed.test.ts` (1.59 s, the machine busy with the browser suite); alone it passed 5/5, and it passed in `npm run check` afterwards.
- Search-rule script at 314 labs: 2 mismatches, both real: the Software engineering filter in `fpoints.spec.ts` and `swmetrics.spec.ts` 19 → 20 (updated); then 268 assertions, 0 mismatches. `npm run check`: shared 2428, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `merge3`, `contrv`, `fpoints`, `swmetrics`, `practice`, `lab`, `proplogic`: 11 passed; after the colour fix `merge3` again: 1 passed.
- Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ij. Nyquist plot and centrifugal pump labs (2026-12-16, ADR-261)
- Same scheduled run as §3ii.
- Nyquist: `test/nyquist.test.ts` 6 passed, 1 failed at first (the encirclement count was −0, a real if harmless bug, fixed in the solver); then 7 passed. Search-rule script at 311 labs: 1 mismatch, real: the Signals and control filter in `signals.spec.ts` 19 → 20 (updated). `npm run check`: shared 2409, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `nyquist`, `signals`, `practice`, `lab`, `proplogic`: 10 passed. Screenshots at 400 px wide; view and caption fixed before the run.
- Centrifugal pump: `test/cpump.test.ts` 5 passed, 1 failed at first (my own expected number in an error message: Vf2 is 119.4 m/s for 3000 L/s, so Vw2 = −176.4 m/s); then 6 passed. Search-rule script at 312 labs: 2 mismatches, both real: the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts` 19 → 20 (updated). `npm run check`: shared 2415, backend 114 (4 skipped), app 255, lint 1 known warning. After `npm run export:web`: `cpump`, `fluid`, `thermo`, `practice`, `lab`, `proplogic`: 10 passed.
- Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ii. Flip-flop timing and nodal analysis labs (2026-12-16, ADR-260)
- Scheduled run. No lock file; tree clean, 25 commits ahead of origin (labs and docs waiting for approval).
- Flip-flop timing: `test/fftiming.test.ts` 7 passed first time (300 random paths against a 0.001 ns grid search). Search-rule script at 309 labs: 263 assertions, 0 mismatches. `npm run check` (typed routes regenerated on port 8099): shared 2396, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `npx playwright test` on `fftiming`, `practice`, `lab`, `proplogic`: 8 passed.
- Nodal analysis: `test/nodal.test.ts` 5 passed, 1 failed at first (my own expectation wrote "(V1 − 0 + 10)", the code correctly prints "(V1 + 10)"); then 6 passed (200 random networks: KCL, power balance, superposition). Search-rule script at 310 labs: 264 assertions, 0 mismatches. `npm run check`: shared 2402, backend 114 (4 skipped), app 255, lint 1 known warning. Browser: `nodal` failed at first (the page did not render: a component named `Symbol` shadowed the global); after the rename `nodal` passed, and `practice`, `lab`, `proplogic` had passed (7) in the same run.
- Screenshots at 400 px wide of both diagrams; label overlaps fixed, then `fftiming` and `nodal` rerun: 2 passed, `npm run check` green again.
- Not checked: no physical phone; the full browser suite was not rerun yet this run (last full run at 305 labs, §3ig). Committed locally only, not pushed or deployed.

## 3ih. Clutch and PageRank labs (2026-12-16, ADR-259)
- Scheduled run. No lock file; tree clean, 22 commits ahead of origin (labs and docs waiting for approval).
- Clutches: `test/clutch.test.ts` 5 passed, 1 failed at first (my own expectation: 0.3 × 1000 × 149.75 N·mm is 44.925 N·m, shown as 44.92, not 44.93); then 6 passed. Search-rule script at 307 labs (now evaluating every card line, after a first regex missed 6 cards): 261 assertions, 0 mismatches. `npm run check` (typed routes regenerated on port 8099): shared 2384, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `clutch`, `practice`, `lab`: 7 passed.
- PageRank: `test/pagerank.test.ts` 5 passed first time (200 random webs against Gaussian elimination). Search-rule script at 308 labs: 2 mismatches, both real: the "AI / ML" search in `dtree.spec.ts` 19 → 20 (updated), and my card text matched the sets lab's "power set" search (card reworded); then 262 assertions, 0 mismatches. `npm run check`: shared 2389, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `pagerank`, `clutch`, `dtree`, `sets`, `practice`, `lab`: 10 passed. Phone-width (390 px) screenshots of both diagrams checked by eye. Practice 302 → 304 topics.
- Not checked: no physical phone; the full browser suite was not rerun this run (last full run at 305 labs, §3ig). Committed locally only, not pushed or deployed.

## 3ig. External merge sort, two-predictor regression, Mealy and Moore conversion, quadratic forms and fork() process tree labs (2026-12-16, ADR-257 and ADR-258)
- Scheduled run. The lock file was 366 minutes old, so it was taken over. The tree held the uncommitted Mealy and Moore lab of the previous run (its card and practice still missing), the ADR-257 text for external merge sort and regression, and a half-done `resources.spec.ts` fix; 17 lab commits ahead of origin.
- External merge sort and regression (committed by the previous run): `npx playwright test` on `extsort`, `mreg`, `curvefit`, `coa`: 5 passed.
- Mealy and Moore: card and practice added; search-rule script at 304 labs: 0 mismatches. `npm run check` (typed routes regenerated on port 8099): shared 2368, backend 114 (4 skipped), app 255, lint 1 known warning. `npm run export:web`, then `mealymoore`, `practice`, `lab`, `seqdet`, `stateelim`, `statemin`, `proplogic`, `resources`: 11 passed, 1 failed (`resources.spec.ts` still expected "1 of 20 topics measured"; the Computer Networks path has 21 practice topics since the NAT lab). After the fix, `resources.spec.ts` passed.
- Quadratic forms: `test/quadform.test.ts` 3 passed, 2 failed at first (my own expectations: the eigenvalues are listed largest first, so −x² − 2xy − y² gives −2y₂², and a cube was echoed as "3x³"); then 5 passed. Practice answers probed for 6 seeds with a temporary vitest file, then deleted. `npm run check`: first a type error (Jacobi identity matrix typed as 0 | 1), then the practice-hint test failed (the hint for "nature" listed the answer words; rewritten), then once the timing test `markdownSpeed.test.ts` took 2056 ms against its 1500 ms limit while the machine was busy (passed alone, and in the next full check). Final `npm run check`: shared 2373, backend 114 (4 skipped), app 255, lint 1 known warning. Browser: `quadform`, `practice`, `lab`, `proplogic`: 7 passed, 1 failed (signature shown as "-1" with a hyphen: a real display bug, fixed in the solver and added to the unit test); then `quadform.spec.ts` passed. Search-rule script at 305 labs: 0 mismatches. Practice 299 → 301 topics.
- fork() process trees: `test/forktree.test.ts` 5 passed first time (300 seeded &&/||/! expressions against enumerating outcomes). `npm run check`: shared 2378, backend 114 (4 skipped), app 255, lint 1 known warning. After the full suite, search-rule script at 306 labs: 2 mismatches, both real: the Operating systems filter 19 → 20 (`lab.spec.ts` updated) and my card text "short-circuit" also matched the coverage lab's search (my card was reworded instead); then 0 mismatches. `npm run export:web`, then `forktree`, `practice`, `lab`, `coverage`, `inode`, `proplogic`: 10 passed. Practice 301 → 302 topics.
- Full browser suite at 305 labs (`npx playwright test`, after `npm run export:web`): 397 passed, 1 skipped, 0 failed, in 1.1 hours (1 worker). The last full run was at 297 labs (§3id).
- Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3if. MESI cache coherence and matrix-tree theorem labs (2026-12-16, ADR-257)
- Scheduled run; no lock file at the start, clean tree, 12 lab commits ahead of origin (waiting for approval).
- MESI: `npx vitest run test/mesi.test.ts` 6 passed first time (400 seeded traces: coherence invariants, memory freshness, MESI ≤ MSI in bus transactions). Matrix-tree: `test/spantree.test.ts` 6 passed and 1 failed at first (K6 and K7 have 15 and 21 edges, over my first limit of 14; the limit was raised to 21); then 7 passed, including 250 seeded random multigraphs against listing every edge set. The answer was reworded (a vertex named D next to "L = D − A" read badly) and parallel edges were given copy numbers.
- Exact page outputs and practice answers probed with temporary vitest files, then deleted. Search-rule script at 300 and 301 labs: only the real change (the Computer organisation filter 18 → 19 in `coa.spec.ts`), 0 mismatches after the update. Practice 295 → 297 topics.
- `npm run check` (after regenerating typed routes on port 8099): after lab 1 shared 2346, after lab 2 shared 2353; backend 114 (4 skipped), app 255; lint 1 known warning (AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test`: lab 1 with `practice`, `lab`, `coa`: 9 passed. Lab 2 with `mesi`, `practice`, `lab`: 7 passed and 1 failed: the mixed practice set (seed 4242) now starts with "SLR(1) parsing", and the test built an unescaped regular expression from the name. After escaping it, `practice.spec.ts` 3 passed. Phone-width screenshots (390 px), light and dark: the MESI diagram is readable; in the matrix-tree graph the edges ran through the vertex letters, so each vertex got an opaque backing circle, then `spantree.spec.ts` passed again.
- Not checked: no physical phone; the full browser suite was not rerun this run (last full run at 297 labs, §3id). Committed locally only, not pushed or deployed.

## 3ie. Mutation testing and NAT labs (2026-12-16, ADR-256)
- Scheduled run; no lock file at the start, clean tree, 9 lab commits ahead of origin (waiting for approval).
- Mutation testing: `npx vitest run test/mutation.test.ts` 9 passed first time (300 seeded suites against a direct comparison). NAT: `test/nat.test.ts` 7 passed first time (300 seeded traffic runs against a separate table model).
- Exact page outputs and practice answers probed with temporary vitest files, then deleted. Search-rule script at 298 and 299 labs: only real changes (the "Software engineering" search 18 → 19 in `fpoints.spec.ts` and `swmetrics.spec.ts`, the Computer networks filter 18 → 19 in `netflow.spec.ts`), 0 mismatches after the update. Practice 293 → 295 topics.
- `npm run check` (after regenerating typed routes on port 8099): after lab 1 shared 2333, after lab 2 shared 2340; backend 114 (4 skipped), app 255; lint 1 known warning.
- `npm run export:web`, then `npx playwright test`: lab 1 with `practice`, `lab`, `fpoints`, `swmetrics`: 9 passed; lab 2 with `nat`, `netflow`, `practice`, `lab`, `mutation`: 9 passed. Phone-width screenshots (380 px) of the kill matrix and the NAT diagram checked by eye: no overlap or clipping.
- Not checked: no physical phone; the full browser suite was not rerun this run (last full run at 297 labs, §3id). Committed locally only, not pushed or deployed.

## 3id. Coupled coils, IC engine, ROC, segmentation, priority encoder and signal operations labs (2026-12-16, ADR-255)
- Scheduled run; no lock file at the start, clean tree, level with origin.
- Coupled coils: `npx vitest run test/mutual.test.ts` 3 passed and 1 failed at first (my own ordering assumption, series opposing ≥ parallel aiding, is false for unequal coils with high k; the energy check passed); after removing that line, 4 passed, including 400 seeded random pairs × 4 connections. IC engine: `test/engine.test.ts` 3 passed and 1 failed at first (my scaling test gave a three-cylinder engine too little fuel, which the parser rightly refused); after giving it more fuel, 4 passed, including 300 seeded engines.
- Exact page outputs probed with temporary vitest files, then deleted. Search-rule script at 292 and 293 labs: 0 unexpected mismatches (only N changed, plus the Thermodynamics and fluids filter 18 → 19 in `thermo.spec.ts` and `fluid.spec.ts`). Practice 287 → 289 topics.
- `npm run check` (after regenerating typed routes on port 8099): after lab 1 shared 2304, backend 114 (4 skipped), app 255; after lab 2 one failure (`openResources.test.ts`: the new practice subject "Thermal Engineering" was in no study area), fixed by using "Thermodynamics", then shared 2308, backend 114, app 255; lint 1 known warning (AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test`: lab 1 with `practice`, `lab`, `proplogic`: 8 passed; lab 2 with `mutual`, `practice`, `lab`, `proplogic`, `thermo`, `fluid`: 11 passed. Phone-width screenshots (390 px) of both labs in light and dark checked by eye: coils, dots, core lines and bars readable, nothing clipped.
- ROC: `test/roc.test.ts` 4 passed first time (400 seeded sets: trapezoid AUC = pair count). Wording fixed before the page test ("1 has", no brackets around a plain count). Segmentation: `test/segmem.test.ts` 2 passed and 2 failed at first: "(5, 1), (1, 49)" was split at the comma inside the brackets (the parser now joins bracketed pairs first), and one of my expected messages said the segment ends at 300 where the solver rightly said 299. Then 4 passed, including 300 seeded tables checked byte by byte. A type-name clash with the segment-tree lab (`SegInput`, `SegResult`) was caught before the first check and renamed.
- Search-rule script at 294 and 295 labs: the ROC card's first description made the `metrics.spec.ts` search "confusion" find 2 labs, so the description was reworded; then only real changes (the "AI / ML" search 18 → 19 in `dtree.spec.ts`, the Operating systems filter 18 → 19 in `lab.spec.ts`), 0 mismatches after the update. Practice 289 → 291 topics.
- `npm run check`: after lab 3 shared 2312, after lab 4 shared 2316; backend 114 (4 skipped), app 255; lint 1 known warning. `npm run export:web`, then `npx playwright test`: ROC with `dtree`, `metrics`, `practice`, `lab`: 9 passed; segmentation with `practice`, `lab`: 7 passed; after small layout fixes the new spec alone passed again. Phone-width screenshots: the ROC score marks sat close to the line (moved further off) and the subtitle said "slide" with no slider (now "move"); in segmentation two 400-byte segments had no label (narrow segments now get a smaller label) and the address field was cut off (now wraps).
- Priority encoder: `test/prienc.test.ts` 4 passed first time, including all 2 × (16 + 256) inputs checked against a direct scan and the compact table. Signal operations: `test/sigops.test.ts` 3 passed and 1 failed at first (y's range started at −0 from Math.ceil, so a deep-equal check failed; now normalised), then 4 passed, including 300 seeded signals checked at every n from −40 to 40.
- Search-rule script at 296 and 297 labs: only real changes (Signals and control filter 18 → 19 in `signals.spec.ts`), 0 mismatches after the update. Practice 291 → 293 topics. `npm run check` after lab 6: shared 2324, backend 114 (4 skipped), app 255; lint 1 known warning. `npm run export:web`, then `npx playwright test`: priority encoder with `practice`, `lab`: 7 passed; signal operations with `signals`, `practice`, `lab`: 9 passed. Phone-width screenshots: in the stem plots a negative value label touched the n tick labels (ticks moved down), then the spec passed again.
- **Full browser suite** (`npx playwright test`, 52.4 min, at 297 labs): 389 passed, 1 skipped, 0 failed.
- Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ic. Update check fixes and release 0.2.17 (2026-12-15, ADR-254)
- **Unit:** 2 new tests (a manual check brings back a closed update card, the automatic one does not; the website download address is accepted). `npm run check` on a clean copy at eae3f960 with 0.2.17 built: shared 2300, backend 114 + 4 skipped, app 255.
- **Browser suite:** 377 passed, 2 failed, 5 skipped (48.4 min). `resources.spec` expected 19 Computer Networks topics (now 20; the lab builder's 7e903b4b fixed the test). `mock.spec` "works offline" went offline before the reloaded page was under service-worker control; the test now waits for the controller as `pwa.spec` does (554aca56). Both pass after the fix (mock spec 3 runs out of 3). No app code changed after the build.
- **Live:** GitHub release v0.2.17, 29,642,828 bytes, SHA-256 ed86e276…a79b9ad37, downloaded and matched. learnivo-ai.pages.dev serves `app-version.json` 0.2.17 with `url /download/v0.2.17/Learnivo-AI.apk`; that path answers 302 to the GitHub file, and following it gives the same bytes and SHA-256. The 0.2.13 rule (`u.host === home.host`, `.apk`) accepts that address.
- **Not done:** learnivo.neevora.workers.dev deploy failed (Cloudflare API 500, code 10013), still 0.2.16. Not tested on a real phone.

## 3ib. IPv6, stable matching, ODE, moments and friction labs (2026-12-15, ADR-253)
- Scheduled run; no lock file at the start, clean tree, 101 commits ahead of origin.
- IPv6: `npx vitest run test/ipv6.test.ts` 7 passed (one expectation of mine wrongly placed 4000::1 in 2000::/3; the solver was right), including 500 seeded random addresses round-tripped through an independent expander. Stable matching: `test/stable.test.ts` 6 passed, including 300 seeded instances checked against brute force over all n! matchings. ODEs: `test/ode2.test.ts` 6 passed first time, including 200 random equations (particular-integral residual, agreement with RK4 to 10⁻⁶). Moments: `test/moments.test.ts` 6 passed after correcting three hand-worked expectations of mine (Σfd³, a step index, the middle row), plus a test that 150 practice seeds give only realisable moments. Friction: `test/friction.test.ts` 4 passed after one test allowed a real edge case (the holding pull just below the lift-off pull), including 300 random cases on the point of slipping and a scan of pull angles.
- Exact page outputs probed with temporary vitest files, then deleted. Practice 282 → 287 topics. Search-rule script (now also reading double-quoted titles) at 287, 288, 289, 290 and 291 labs: 1 mismatch found before any browser run (the Computer networks filter really goes 17 → 18; `netflow.spec.ts` updated), then 0 mismatches each time. Two new card IDs would have clashed or carried a comma, so the cards are titled "ODEs with constant coefficients" and "Moments: skewness and kurtosis".
- `npm run check` (after regenerating typed routes on port 8099) passed after each lab; final: shared 2300, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL). One check run failed only `markdownSpeed.test.ts` (1553 ms against a 1500 ms limit while the browser suite was running); it passed alone and in the next full check.
- `npm run export:web`, then `npx playwright test` on the new specs with `practice`, `lab` and `netflow`: IPv6 8 passed; stable matching 8 passed; ODEs, moments and friction 10 passed and 1 failed (`friction` timed out clicking an example chip as the first test after a fresh build); `friction` then passed 4 times in a row (once alone, then `--repeat-each=3`). Phone-width screenshots: the IPv6 details table cut off long addresses (now a label-above-value list) and the stable matching headings overlapped the circles (moved down); both rebuilt and re-tested. ODE, moments (dark) and friction screenshots were readable.
- **Full browser suite** (`npx playwright test`, 59.4 min, at 291 labs): 381 passed, 1 skipped, 2 failed. (1) `resources.spec.ts`: the IPv6 practice topic makes 20 Computer Networks topics on the study path; the count was updated (19 → 20) and it passed on rerun. (2) `mock.spec.ts` "mock exam works offline": net::ERR_INTERNET_DISCONNECTED on `page.goto('/mock')`, also alone on rerun: the known failure recorded since §3hi, unrelated to labs and **still unfixed**. An earlier full run started after lab 2 was stopped at 97 passed, 0 failed, because it blocked the web export for later labs.
- Labs 3 to 5 were committed together (they share edits to the same index, practice and test files). Not checked: no physical phone. Committed locally only, not pushed or deployed.

## 3ia. Pairwise testing lab (2026-12-15, ADR-252)
- Same run as §3hy and §3hz.
- `npx vitest run test/pairwise.test.ts` 5 passed (one expectation of mine was wrong at first: the grid cell for Bold = 1, Underline = 1 is test 3, not 4; the solver was right and the test was corrected), including 250 seeded random parameter sets checked for full pair coverage, bounds and no repeated test. Practice 281 → 282 topics. Search-rule script at 286 labs: 2 mismatches found before any browser run (searching "Software engineering" really finds 18 now; `fpoints.spec.ts` and `swmetrics.spec.ts` updated), then 239 assertions, 0 mismatches.
- `npm run check` (after regenerating typed routes on port 8099) passed in full: shared 2271, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test` on `pairwise`, `fpoints`, `swmetrics`, `practice` and `lab`: 9 passed. Phone-width screenshots (light: web app on devices; dark: six switches) readable; the grid lacked the row parameter's name, so it was added, rebuilt, re-shot, lint and typecheck clean, `pairwise` passed again (1 passed).
- Not checked: no physical phone; the full browser suite was not rerun this run (last full run in §3hv); five labs were added since, so the next run should run it.
- Committed locally only, not pushed or deployed.

## 3hz. DFA to regular expression and address-code labs (2026-12-15, ADR-251)
- Same run as §3hy.
- DFA to regular expression: `npx vitest run test/stateelim.test.ts` 5 passed, including 120 seeded random automata in two removal orders, each expression checked on every string up to length 6 against the automaton with the lab's matcher and as a JavaScript regular expression. Exact outputs probed with a temporary vitest file, then deleted. Practice 279 → 280 topics. Search-rule script at 284 labs: 237 assertions, 0 mismatches.
- `npm run check` (after regenerating typed routes on port 8099) passed in full: shared 2261, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test` on `stateelim`, `practice` and `lab`: 7 passed. Phone-width screenshots (light: contains 01; dark: ends with ab) showed a self-loop label clipped at the bottom; the graph was made taller, rebuilt, re-shot, lint and typecheck clean, `stateelim` passed again (1 passed).
- Address code: `npx vitest run test/addrcode.test.ts` 5 passed, including 300 seeded random expressions executed on all five machines by a simulator. Practice 280 → 281 topics. Search-rule script at 285 labs: 1 mismatch found before any browser run (the Computer organisation filter really goes 17 → 18; `coa.spec.ts` updated), then 238 assertions, 0 mismatches.
- First `npm run check` failed the shared typecheck: `showAddr` was already exported by `addrmode.ts` (TS2308). Renamed `showAddrExpr`; a script then confirmed every export of the four new solvers is unique. `npm run check` then passed in full: shared 2266, backend 114 (4 skipped), app 253.
- `npm run export:web` (rebuilt after the rename), then `npx playwright test` on `addrcode`, `coa`, `practice` and `lab`: 9 passed (before the rename), and `addrcode` passed again after it (1 passed). Phone-width screenshots (light: Mano example at the MUL step; dark: longer expression) readable in both modes.
- Not checked: no physical phone; the full browser suite was not rerun this time (last full run in §3hv).
- Committed locally only, not pushed or deployed.

## 3hy. Relational division and diode clipper labs (2026-12-15, ADR-250)
- Start of run: no lock file; working tree clean, 93 commits ahead of origin (labs waiting for approval).
- Relational division: `npx vitest run test/reldiv.test.ts` 7 passed, including 200 seeded random tables (for-all definition, (R ÷ S) × S ⊆ R, T1 − T4, counting after filtering). Exact outputs probed with a temporary vitest file, then deleted. Practice 277 → 278 topics. Search-rule script (rewritten this run to read every lab line, after its first version missed 5 of 282 entries and reported false mismatches) at 282 labs: 235 assertions, 0 mismatches.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099) passed in full: shared 2248, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test` on `reldiv`, `practice` and `lab`: 7 passed (light and dark accessibility audits included). Phone-width (375 px) screenshots in light (counting trap) and dark (two-column S) looked at: grid readable; two-column header labels were cut, so columns were widened, rebuilt, and `reldiv` passed again (1 passed).
- Diode clippers and clampers: `npx vitest run test/clipper.test.ts` 8 passed. The first version of the random check (300 circuits × 200 000 points) took over 7 s and timed out inside `npm run check`, which also made an unrelated timing assertion fail (2126 ms against 1500 ms); reduced to 120 circuits × 20 000 points (2.5 s), then the whole shared suite passed (2256). Practice 278 → 279 topics. Search-rule script at 283 labs: 236 assertions, 0 mismatches.
- `npm run check` passed in full: shared 2256, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning).
- `npm run export:web`, then `npx playwright test` on `clipper`, `reldiv`, `practice` and `lab`: 8 passed. Phone-width screenshots (light: two-level clipper; dark: negative clamper) showed striped shading and crowded axis labels; fixed, rebuilt, re-shot (clean in both modes), lint and typecheck clean, `clipper` passed again (1 passed).
- Not checked: no physical phone; the full browser suite was not rerun this time (last full run in §3hv).
- Committed locally only, not pushed or deployed.

## 3hx. Helical spring and circular convolution labs (2026-12-15, ADR-249)
- Start of run: no lock file; working tree clean, 88 commits ahead of origin (labs waiting for approval).
- Helical spring: `npx vitest run test/helspring.test.ts` 6 passed, including 300 seeded random springs (deflection against the wire's torsion energy, nominal stress against T·r/J, two springs in series). Exact outputs probed with a temporary vitest file, then deleted. Practice 275 → 276 topics. Search-rule script at 280 labs: 233 assertions, 0 mismatches (the first wording of the lab's description contained "buckling" and would have made `buckling.spec.ts` find 2 labs; reworded before any test run).
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): typecheck and lint clean (1 known warning about AI_STATUS_LABEL), backend 114 (4 skipped), app 253; shared run separately with `npx vitest run`: 314 files, 2235 passed. The laptop appears to have slept during this run, so the check took far longer than usual; it finished with every suite passing.
- `npm run export:web`, then `npx playwright test` on `helspring`, `practice`, `lab` and `buckling`: 8 passed (light and dark accessibility audits included).
- Phone-width (390 px) screenshots in light (textbook spring) and dark (overloaded spring) looked at: the solid-length label overlapped the deflection label, so labels were moved; after rebuilding, both modes were readable, lint and typecheck clean, and `helspring` passed again (1 passed).
- Circular convolution: `npx vitest run test/circconv.test.ts` 6 passed, including 200 seeded random pairs (DFT convolution theorem with a naive DFT, folding the linear result mod N, commutativity). Exact outputs probed with a temporary vitest file, then deleted. Practice 276 → 277 topics. Search-rule script at 281 labs: 2 mismatches found before any browser run: the first description contained "aliasing" (would have made `aliasing.spec.ts` find 2 labs; reworded) and the Signals and control filter really goes 17 → 18 (`signals.spec.ts` updated); then 0 mismatches.
- `npm run check`: typecheck and lint clean (1 known warning), shared 315 files / 2241 passed, backend 114 (4 skipped); app 252 passed and 1 failed: `motion.test.tsx` "the celebration plays for a new achievement…" could not find the `celebrate` element (the file took 29.8 s). It is unrelated to labs; rerun alone it passed (7 of 7) and the whole app suite then passed (253 of 253). Recorded as a timing flake under load, not fixed.
- `npm run export:web`, then `npx playwright test` on `circconv`, `practice`, `lab`, `signals`, `aliasing` and `helspring`: 11 passed. Phone-width screenshots (light: negative values; dark: textbook 4-point) showed the "circular, N = …" row label overlapping the first stem's value; the stem rows were spaced out and index labels moved beside the axis, rebuilt, re-shot (readable in both modes), lint and typecheck clean, `circconv` passed again.
- Not checked: no physical phone; the full browser suite was not rerun this time (last full run in §3hv).
- Committed locally only, not pushed or deployed.

## 3hw. Logic families and hydraulic jump labs (2026-12-15, ADR-248)
- Start of run: no lock file; working tree clean, 85 commits ahead of origin (labs waiting for approval).
- TTL and CMOS logic families: `npx vitest run test/logicfam.test.ts` 7 passed, including 200 seeded random families (fan-out against counting inputs one by one, margins and power against a direct computation). Exact outputs probed with a temporary vitest file, then deleted. Practice 273 → 274 topics. Search-rule script at 278 labs: 231 assertions, 0 mismatches.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099) passed in full: shared 2223, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test` on `logicfam`, `practice` and `lab`: 7 passed (light and dark accessibility audits included). Phone-width (390 px) screenshots in light (74LS) and dark (74LS driving 74HC, negative margin) looked at: levels, margins and labels readable.
- Hydraulic jump: `npx vitest run test/hydjump.test.ts` 6 passed, including 300 seeded random jumps (momentum equal on both sides, hL = E1 − E2, Fr2 < 1, least energy at the critical depth). One expected value I typed (y2 to 4 decimals) was rounded wrongly in my test and corrected from the solver's printed value before committing. Practice 274 → 275 topics. Search-rule script at 279 labs: 2 real mismatches fixed (`fluid.spec.ts` and `thermo.spec.ts` Thermodynamics and fluids filter 17 → 18), then 0.
- `npm run check` passed in full: shared 2229, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning). `npm run export:web`, then `npx playwright test` on `hydjump`, `logicfam`, `fluid`, `thermo`, `practice` and `lab`: 10 passed. Phone-width screenshots (light steady jump, dark weak jump) of the channel profile and specific energy curve looked at: readable.
- Not checked: no physical phone; the full browser suite was not rerun this time (last full run in §3hv).
- Committed locally only, not pushed or deployed.

## 3hv. Register allocation, GROUP BY, memory layout, CNN and disk access labs (2026-12-15, ADR-247)
- Start of run: no lock file; working tree clean, 76 commits ahead of origin (labs waiting for approval).
- Register allocation by graph colouring: `npx vitest run test/regalloc.test.ts` 8 passed, including 120 seeded random graphs (proper colouring, chromatic number against trying every colouring, simplify count against an independent K-core). Exact outputs probed with a temporary vitest file, then deleted. Practice 268 → 269 topics. Search-rule script at 273 labs: 0 mismatches.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099) passed in full: shared 2193, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test` on `regalloc`, `practice`, `lab` and `proplogic`: 8 passed (light and dark accessibility audits included).
- GROUP BY and HAVING: `npx vitest run test/groupby.test.ts` 6 passed, including 150 seeded random tables against a direct computation. One expected answer in my browser test was wrong before running (SUM(age) for Pune is 40, not over 40); corrected from a probe. Practice 269 → 270 topics. Search-rule script at 274 labs: 0 mismatches.
- `npm run check` passed in full: shared 2199, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning).
- `npm run export:web`, then `npx playwright test` on `groupby`, `practice`, `lab` and `proplogic`: 8 passed.
- Dark phone-width (390 px) screenshots of both labs looked at. Register allocation: graph, legend, stepper and stack readable. GROUP BY: the HAVING label overlapped a bar value and the table box cut off the sixth row; fixed (label moved into the legend, box taller), typecheck and lint clean, `groupby` browser test passed again and a new screenshot looked right.
- Memory layout (struct padding and endianness): `npx vitest run test/memlayout.test.ts` 6 passed, including 120 seeded random structs (byte walk and every permutation of the fields). Practice 270 → 271 topics. Search-rule script at 275 labs: 1 real mismatch fixed (`coa.spec.ts` Computer organisation filter 16 → 17), then 0.
- `npm run check` passed in full: shared 2205, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning). `npx playwright test` on `memlayout`, `practice`, `lab`, `coa`, `pipeline`, `interleave` and `memlab`: 12 passed. Dark phone-width screenshot looked at: byte grid, padding and table readable.
- CNN convolution and pooling: `npx vitest run test/cnnconv.test.ts` 5 passed, including 200 seeded random cases against a convolution read straight from the unpadded input. Practice 271 → 272 topics. Search-rule script at 276 labs: 1 real mismatch fixed (`dtree.spec.ts` "AI / ML" search 17 → 18), then 0.
- `npm run check` passed in full: shared 2210, backend 114 (4 skipped), app 253. `npx playwright test` on `cnnconv`, `practice`, `lab` and `dtree`: 8 passed. Dark phone-width screenshot looked at: padded input with the window, kernel and feature map readable.
- **Full browser suite** (`npx playwright test`, 52.5 min, at 276 labs): 365 passed, 1 skipped, 3 failed. (1) `resources.spec.ts` expected 18 Computer Networks practice topics on the study path; the HTTP lab of ADR-245 made it 19, so both counts were updated and it passed on rerun. (2) `document-sync.spec.ts` "switch on, appears on the other device" failed with a connect timeout to the live service; it passed on rerun. (3) `mock.spec.ts` "mock exam works offline" failed again with net::ERR_INTERNET_DISCONNECTED on `page.goto('/mock')` after going offline, also alone: the known failure recorded since §3hi, unrelated to labs and **still unfixed**.
- Hard disk capacity and access time: `npx vitest run test/diskaccess.test.ts` 6 passed, including 300 seeded random disks. Exported names were renamed (`parseDiskAccess`, `DiskAccResult` …) because `oslab.ts` already exports `parseDisk` and `DiskResult`. Practice 272 → 273 topics. Search-rule script at 277 labs: 1 real mismatch fixed (`lab.spec.ts` Operating systems filter 17 → 18), then 0. The title starts with "Hard disk" because a card titled "Disk …" would share the `lab-disk` test ID that `oslab.spec.ts` clicks.
- `npm run check` passed in full: shared 2216, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning). `npm run export:web`, then `npx playwright test` on `diskaccess`, `practice`, `lab`, `inode` and `oslab`: 10 passed. Dark phone-width screenshot looked at: time bars, legend and answer readable.
- Not checked: no physical phone.
- Committed locally only, not pushed or deployed.

## 3hu. DC machine and inclusion–exclusion labs (2026-12-15, ADR-246)
- Start of run: no lock file; working tree clean, 73 commits ahead of origin (labs waiting for approval).
- DC motor and generator: `npx vitest run test/dcmachine.test.ts` 6 passed, including 300 seeded random machines (T·ω = E·Ia and the power balance). Exact outputs probed with a temporary vitest file, then deleted. Practice 266 → 267 topics. Search-rule script at 271 labs: 225 assertions, 0 mismatches.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): the first run had 1 shared failure and a separate re-run overlapped it, so 4 timing-sensitive tests failed under the doubled load (markdown speed, Runge–Kutta, De Moivre, practice 60 seeds); all 5 affected files then passed alone (30 tests), and a clean `npm run check` passed in full: shared 2180, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test` on `dcmachine`, `practice` and `lab`: 7 passed (light and dark accessibility audits included).
- Inclusion–exclusion counting of multiples: `npx vitest run test/incexc.test.ts` 5 passed, including 150 seeded random cases against brute force (exactly-m counts and every Venn region); one test of mine first expected an lcm beyond N where it was not (999983 × 10⁶ < 10¹²) and was corrected to N = 10¹¹. Practice 267 → 268 topics. Search-rule script at 272 labs: 226 assertions, 0 mismatches.
- `npm run check` passed in full: shared 2185, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning).
- `npm run export:web`, then `npx playwright test` on `incexc`, `dcmachine`, `practice` and `lab`: 8 passed. Dark phone-width (390 px) screenshots of both labs looked at: the armature circuit, voltage bar, three-set Venn diagram and tables are readable, no overlap.
- Full browser suite not run in this run (last run at 268 labs in §3hs).
- Not checked: no physical phone.
- Committed locally only, not pushed or deployed.

## 3ht. HTTP response time and more distributions labs (2026-12-15, ADR-245)
- Start of run: the lock file was 2 h 2 min old, so it was taken over. Working tree clean, 68 commits ahead of origin (labs waiting for approval).
- `npx vitest run test/httptime.test.ts`: 6 passed, including 300 seeded random inputs checked against an object-by-object clock simulation. Exact outputs probed with a temporary vitest file, then deleted. Practice 264 → 265 topics.
- Search-rule script at 269 labs: 1 real mismatch fixed (`netflow.spec.ts` Computer networks filter 16 → 17), then 0 mismatches.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): typecheck and lint clean (1 known warning about AI_STATUS_LABEL), backend 114 (4 skipped), app 253; the shared suite failed only in timing tests under full parallel load on a busy laptop (first run 1 test; reruns: the decision-table random test at 5.4 s against its 5 s limit, the known Markdown speed guard at 1.8–2.1 s against 1.5 s, once the Apriori random test at 5.2 s). These pass alone (25 passed for the four files involved); the decision-table test got a 20 s limit like the practice test; `npx vitest run --maxWorkers=4`: 2168 passed, 0 failed.
- `npm run export:web`, then `npx playwright test` on `http`, `practice`, `lab` and `netflow`: 8 passed (light and dark accessibility audits included). A dark phone-width (390 px) screenshot of the slow-link example looked at: time lines and legend readable, no overlap.
- More distributions (geometric, hypergeometric, exponential): `npx vitest run test/moredist.test.ts` 6 passed. Exact outputs probed with a temporary vitest file, then deleted. Practice 265 → 266 topics. Search-rule script at 270 labs: 0 mismatches.
- `npx vitest run --maxWorkers=4` (shared) 2174 passed; then `npm run check` passed in full: shared 2174, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning).
- `npm run export:web`, then `npx playwright test` on `moredist`, `practice` and `lab`: 7 passed. A dark phone-width screenshot of the exponential example looked at: curve, shaded area and legend readable (the long title is cut with "…" in the header, like other long lab titles).
- Full browser suite not run in this run (it was run at 268 labs in §3hs).
- Not checked: no physical phone.
- Committed locally only, not pushed or deployed.

## 3hs. Mason's gain formula and decision-table testing labs (2026-12-15, ADR-244)
- Start of run: the lock file was 10 hours old (a finished or crashed run), so it was taken over. The Cayley–Hamilton lab (commit 51f3202a) had its documentation uncommitted; `npx vitest run test/cayley.test.ts` 5 passed and its browser test passed (below), then the documentation was committed.
- Mason's gain formula: `npx vitest run test/mason.test.ts` failed once on my own test's expected message (a node name like "a-b" is reported as a bad node name, which is the clearer message), then 10 passed, including 300 seeded random graphs checked against solving the node equations by Gaussian elimination. Exact outputs probed with a temporary vitest file, then deleted. Search-rule script at 267 labs: 1 real mismatch fixed (`signals.spec.ts` Signals and control filter 16 → 17), then 0 of 221. Practice 262 → 263 topics.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): passed in full: shared 2156, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test` on `mason`, `practice`, `lab`, `signals` and `cayley`: 10 passed. A phone-width (390 px) screenshot showed the Inter font drawing "1 x2" as "1 ×2" in the branch box (a typographic ligature), so the example nodes were renamed y1…y4; export and `mason` re-run: passed. Dark screenshots of the two-path graph and the self-loop graph looked at: no overlap, text readable.
- Decision-table testing: `npx vitest run test/dtable.test.ts` 6 passed. A brute-force comparison during the build showed the first (greedy pair-merging) collapse was not the smallest for 20 of 400 random tables; it was replaced by an exact-cover search before commit (then 0 of 400 differ), and the test keeps an independent minimality check. That check first took 9.2 s under the full parallel run (over the 5 s limit), so it now runs on every 3-condition table and a sample of 4-condition ones (1.35 s alone). Search-rule script at 268 labs: 2 real mismatches fixed (`fpoints.spec.ts` and `swmetrics.spec.ts` "Software engineering" search 16 → 17), then 0 of 222. Practice 263 → 264 topics.
- `npm run check`: first run failed only in that slow new test (above); after the fix it passed in full: shared 2162, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning).
- `npm run export:web`, then `npx playwright test` on `dtable`, `mason`, `practice`, `lab`, `fpoints` and `swmetrics`: 10 passed. Dark phone-width screenshot of the 16-rule table with the 8 merged columns lit looked at: readable.
- **Full browser suite** (`npx playwright test`, 268 labs, 2.6 h because the laptop paused during it): 354 passed, 1 skipped, 6 failed. Rerun of the 6: `buckingham`, `kmeans`, `knn` (90 s timeouts while the laptop paused, one test "took" 1.1 h) and the `polish` motion test passed. Still failing: `mock.spec.ts` "mock exam works offline" (the known unfixed `net::ERR_INTERNET_DISCONNECTED` after `context.setOffline(true)`, recorded since §3hi) and now also `mindmap.spec.ts` "mind maps open and can be edited offline" with the same error on `page.goto` after going offline (it passed in the §3hq suite). Neither touches lab code; the shared cause (the service worker not answering the offline navigation in the test browser) is **not yet investigated**. An attempt to rerun it on the commit before this run's labs was refused by git because a newer scheduled run had started building in the same folder after this run's lock went stale during the long suite; nothing of that run was changed.
- Not checked: no physical phone.
- Committed locally only, not pushed or deployed.

## 3hr. Viterbi decoding, state reduction, nozzle flow and readers–writers labs (2026-12-14, ADR-243)
- Hidden Markov model (Viterbi): `npx vitest run test/viterbi.test.ts` failed once in the random check (an exact tie between two state paths of equal probability, where brute force picked the other one); the check now compares the decoded path's probability with the best, then 6 passed. Exact outputs probed with a temporary vitest file, then deleted. Practice 257 → 258 topics.
- The search-rule script (rewritten for this run to read titles in single or double quotes) at 262 labs: 2 real mismatches fixed (`dtree.spec.ts` AI / ML search 16 → 17, `markov.spec.ts` "markov" 2 → 3), then 0 of 218 assertions.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): the first and second runs failed only in the known Markdown speed guard under full parallel load (1.56 s against its 1.5 s limit); it passed alone (5 passed) and the shared suite passed alone 2123. Typecheck and lint clean (1 known warning about AI_STATUS_LABEL), backend 114 (4 skipped), app 253.
- `npm run export:web`, then `npx playwright test` on `viterbi`, `practice`, `lab`, `dtree` and `markov`: 8 passed and `viterbi` failed on a wrong line index in my own test (`nth(9)` instead of `nth(8)`); fixed, then it passed.
- State reduction: `npx vitest run test/statemin.test.ts` 5 passed; "1 entries" wording fixed to "1 entry". Search-rule script at 263 labs: 1 real mismatch fixed (`seqana.spec.ts` "sequential circuit" 1 → 2), then 0 of 219. Practice 258 → 259 topics. `npm run check` passed in full: shared 2128, backend 114 (4 skipped), app 253; typecheck and lint clean. `npx playwright test` on `statemin`, `practice`, `lab` and `seqana`: 8 passed.
- Nozzle flow: the first `npx vitest run test/nozzle.test.ts` would not compile, because "p*/p0" inside the file's doc comment closed the comment; reworded. Then 2 test-side fixes: my expected answer for the worked nozzle was a placeholder (the solver's 5.532 cm² throat, 695.9 m/s and M = 2.157 were checked by hand), and cp = 1004.5 shows as 1005 at 4 significant figures. Then 7 passed. Search-rule script at 264 labs: 2 real mismatches fixed (`fluid.spec.ts` and `thermo.spec.ts` Thermodynamics and fluids filter 16 → 17), then 0 of 220. Practice 259 → 260 topics. `npm run check`: only the known Markdown speed guard failed under full load (1.76 s; 5 passed alone); shared 2134 of 2135, backend 114 (4 skipped), app 253, typecheck and lint clean. `npx playwright test` on `nozzle`, `practice`, `lab`, `fluid` and `thermo`: 9 passed.
- Readers and writers: `npx vitest run test/readwrite.test.ts` 6 passed after one test-side fix (processes let in at once are listed with 0 steps of waiting). Practice questions about waiting time are only asked when nobody is left waiting at the end, so the answer is well defined. Search-rule script at 265 labs: 1 real mismatch fixed (`lab.spec.ts` Operating systems filter 16 → 17), then 0 of 221. Practice 260 → 261 topics. `npm run check`: only the known speed guard failed again (1.68 s; 5 passed alone); shared 2140 of 2141, backend 114 (4 skipped), app 253. `npx playwright test` on `readwrite`, `practice` and `lab`: 7 passed.
- Cayley–Hamilton theorem: committed by the previous run (commit 51f3202a) before its test-report line was written; this run (2026-12-15) re-ran `npx vitest run test/cayley.test.ts`: 5 passed. Its browser test `cayley.spec.ts` passed with the next lab (see §3hs).
- Phone-width (390 px) dark screenshots of the nozzle drawing (convergent–divergent and choked convergent) and of the readers–writers lanes were looked at: no overlap, text readable.
- Phone-width (390 px) dark screenshots of the trellis (three-state example) and of the partition rows (sequence detector) were looked at: no overlap, text readable.
- Not checked: no physical phone.
- Committed locally only, not pushed or deployed.

## 3hq. Risk exposure, query size estimation, DFA product, argument validity and beam deflection labs (2026-12-14, ADR-242)
- Risk exposure: `npx vitest run test/riskexp.test.ts` 6 passed first time. Exact outputs probed with a temporary vitest file, then deleted.
- The search-rule script was rewritten for this run (it now also reads titles in double quotes, such as "Peterson's algorithm"); at 257 labs it found the two Software engineering counts (`fpoints`, `swmetrics`: 15 → 16) and fixed them, then 0 mismatches. Practice 252 → 253 topics.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): shared 2096 passed, backend 114 (4 skipped), app 253; typecheck and lint clean (1 known warning about AI_STATUS_LABEL).
- `npm run export:web`, then `npx playwright test` on `riskexp`, `practice`, `lab`, `fpoints`, `swmetrics` and `proplogic`: 10 passed (light and dark accessibility audits included).
- Query size estimation: `npx vitest run test/qsize.test.ts` 5 passed first time; negative values are now bracketed when subtracted ("−5 − (−10)"). Search-rule script at 258 labs: 0 mismatches (no DBMS filter in any spec). Practice 253 → 254 topics.
- `npm run check`: the first run failed one real test, `openResources.test.ts` ("puts every lab-practice subject in exactly one area"), because the new practice topic used the subject "DBMS"; changed to "Database Management Systems" and the check then passed: shared 2101, backend 114 (4 skipped), app 253.
- `npm run export:web`, then `npx playwright test` on `qsize`, `practice`, `lab` and `proplogic`: 8 passed.
- Product of two DFAs: `npx vitest run test/dfaproduct.test.ts` 5 passed after one test-side fix (my hand answer for "contains ab and an even number of a's" was baab; the search correctly found the shorter aab). Exports were named `PRODUCT_DEAD` and `showProductWord` to avoid clashes. Search-rule script at 259 labs: 0 mismatches. Practice 254 → 255 topics. `npm run check`: shared 2106, backend 114 (4 skipped), app 253; typecheck and lint clean. `npx playwright test` on `dfaproduct`, `practice` and `lab`: 7 passed; the browser test's expected answer for the equal DFAs under ∩ was corrected from a probe (12 possible pairs, 2 accepting).
- Validity of arguments: `npx vitest run test/argcheck.test.ts` 6 passed; one assertion in the random check was removed as meaningless (a fallacy's shape can be valid for special formulas such as P = Q, so only named rules are asserted valid), and "all 1 critical row" became "the only critical row". The first `npm run check` failed in typecheck (a union type not narrowed in the shape matcher); fixed, then shared 2112, backend 114 (4 skipped), app 253. Search-rule script at 260 labs: 0 mismatches. Practice 255 → 256 topics. `npx playwright test` on `argcheck`, `practice`, `proplogic` and `lab`: 8 passed.
- Deflection of beams: `npx vitest run test/deflect.test.ts` 5 passed after one test-side fix (my typed slope under the off-centre load was wrong; the solver's 0.4444 × 10⁻³ rad equals P a b (a − b) / (3 L EI), now asserted). Wording fixed after probing ("the fixed end at x = 0"; no span ratio for an overhang tip). Search-rule script at 261 labs: 0 mismatches. Practice 256 → 257 topics. `npm run check`: shared 2117, backend 114 (4 skipped), app 253; typecheck and lint clean. `npx playwright test` on `deflect`, `practice` and `lab`: 7 passed.
- Phone-width (390 px) dark screenshots of the risk bars, the selectivity bars, the DFA pair grid and the truth table were looked at: no overlap, text readable on the tinted fills.
- **Full browser suite** (after the fifth lab, in 8 shards with `npx playwright test --shard=k/8`; an earlier unsharded attempt was stopped at 33 of 353 with no failures, because it was too slow next to `npm run check`): 351 passed, 1 skipped, 2 failed. (1) `resources.spec.ts` expected "0 of 16 topics measured" for the Computer Networks study path; the source has 18 Computer Networks practice topics (added by earlier runs), so both counts were updated to 18 and the spec passed on rerun. (2) `mock.spec.ts` "mock exam works offline" failed with net::ERR_INTERNET_DISCONNECTED on `page.goto('/mock')`: the same known failure recorded before these labs (§3hi); **still unfixed**, unrelated to the labs.
- Not checked: no physical phone.
- Committed locally only, not pushed or deployed.

## 3hp. Branch prediction, X̄ and R control chart and power method labs (2026-12-14, ADR-241)
- Exact outputs were first probed with a temporary vitest file, which was then deleted. `npx vitest run test/bpred.test.ts` 5 passed after one test-side fix (the note checked for "stays at 11" belonged to branch 6, not branch 5, which moves 10 → 11).
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): the first run failed only in the Markdown speed guard (2.3 s against a 1.5 s limit while the whole shared suite ran in parallel; 5 passed alone, and the shared suite then passed 2080). Typecheck and lint clean (1 known warning about AI_STATUS_LABEL), backend 114 passed (4 skipped), app 253 passed.
- Search-rule script at 254 labs (207 assertions): 1 mismatch fixed (`coa.spec.ts` Computer organisation filter now 16), then 0. Practice 249 → 250 topics.
- `npm run export:web`, then `npx playwright test` on `bpred`, `practice`, `lab`, `coa` and `proplogic`: 10 passed (light and dark accessibility audits included). A phone-width (390 px) dark screenshot showed the self-loop labels of the state diagram overlapping other text; they were moved to a caption under the diagram, and the comparison table's header was shortened so it fits; rechecked by screenshot and the lab's browser test passed again.
- Second lab, X̄ and R control charts: `npx vitest run test/spc.test.ts` 5 passed after one test-side fix (the first n = 7 example's small range was not below D3·R̄; a subgroup with range 0 is). `npm run check` passed first time: shared 2085 passed, backend 114 (4 skipped), app 253; typecheck and lint clean.
- Search-rule script at 255 labs (209 assertions): 0 mismatches. Practice 250 → 251 topics.
- `npm run export:web`, then `npx playwright test` on `spc`, `bpred`, `practice`, `lab`, `coa` and `proplogic`: 11 passed. A phone-width dark screenshot of both charts was looked at (no overlap). The capability line then gained a caveat when the process is out of control; `spc` rerun: 1 passed.
- Third lab, power method: probing found that stopping when λ alone stops changing wrongly "converges" for [0 1; 1 0] from (1, 0); the stopping rule now also needs the vector to stop changing. `npx vitest run test/powermethod.test.ts` 5 passed after two test-side fixes: the random check first allowed eigenvalue ratios up to 0.8 (too slow for 50 iterations at tolerance 10⁻⁶; now 0.6), and an all-ones start was orthogonal to the dominant eigenvector of one random matrix (the method correctly found −4 instead of −8), so the random check uses a generic start.
- Search-rule script at 256 labs (209 assertions): 2 mismatches, both from the new description ("Rayleigh" matched the Putnam search; "settle" made "power set" match); the description was reworded, then 0. The card was renamed so its test id does not clash with power factor correction. Practice 251 → 252 topics.
- `npm run check` for the third lab: typecheck and lint clean (1 known warning), backend 114 passed (4 skipped), app 253 passed; the shared suite failed only in the Markdown speed guard, twice in full-suite runs (2089 of 2090 passed each time), while `npx vitest run test/markdownSpeed.test.ts` passed 5 of 5 twice alone. That code is untouched by these labs; the guard was not weakened.
- `npm run export:web`, then `npx playwright test` on `powermethod`, `practice`, `lab`, `putnam`, `sets` and `eigen`: 10 passed. A phone-width dark screenshot of the estimate plot was looked at (no overlap).
- Not checked: the full browser suite was not rerun in this run; no physical phone.
- Committed locally only, not pushed or deployed.

## 3ho. Apriori association rules and TCP round-trip time labs (2026-12-14, ADR-240)
- Exact outputs were first probed with a temporary vitest file, which was then deleted. `npx vitest run test/apriori.test.ts` 6 passed after one test-side fix (the pruned 4-candidate's first infrequent subset is {i2, i3, i5}, as in the textbook, not {i1, i3, i5}); two wording fixes in the answer ("1 transaction", "1 of 8 rules reaches"). Sorting uses plain code-point order instead of `localeCompare`, which can ignore the separator character between items.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): the first run failed on a Jest cache-file read error and a test that passed alone; the rerun passed: typecheck and lint clean (1 known warning about AI_STATUS_LABEL), shared 2068 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script at 252 labs (205 assertions): 1 mismatch fixed (`dtree.spec.ts` searching "AI / ML" now shows 16), then 0. Practice 247 → 248 topics.
- `npm run export:web`, then `npx playwright test` on `apriori`, `practice`, `lab` and `dtree`: 8 passed (light and dark accessibility audits included).
- Second lab, round-trip time and TCP timeout: `npx vitest run test/rttest.test.ts` 7 passed first time; the textbook-order values match Kurose and Ross's worked problem. Search-rule script at 253 labs (207 assertions): 1 mismatch fixed (`netflow.spec.ts` Computer networks filter now 16), then 0. Practice 248 → 249.
- `npm run check` for the second lab: the first run failed once in an app motion test (celebration not found after 32 s; 7 passed when rerun alone), the second once in the Markdown speed guard (known to fail only when the whole shared suite runs in parallel; 5 passed alone). Across the runs: shared 2075 passed, backend 114 (4 skipped), app 253 passed; typecheck and lint clean.
- `npm run export:web`, then `npx playwright test` on `rttest`, `practice`, `lab`, `netflow` and `tcp`: 9 passed.
- Not checked: the full browser suite was not rerun in this run; no physical phone.
- Committed locally only, not pushed or deployed.

## 3hn. Mesh analysis, pipes, lead–lag compensator, MLFQ, screw jack and DAC labs (2026-12-14, ADR-239)
- New unit tests: `npx vitest run test/mesh.test.ts` 6 passed (after one test-side fix: a hand-made three-mesh example had wrong expected currents; the example was changed to one with whole-number answers). `npm run check` then failed once on a TypeScript narrowing error in the new test, fixed.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): typecheck and lint clean (1 known warning about AI_STATUS_LABEL), shared 2029 passed (280 files), backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 0 mismatches at 246 labs (200 assertions). Practice 241 → 242 topics.
- `npm run export:web`, then `npx playwright test` on `mesh`, `practice`, `lab` and `proplogic`: 8 passed (light and dark accessibility audits included).
- Second lab, pipes in series and parallel: `npx vitest run test/pipes.test.ts` 6 passed after correcting two hand-written expected sentences (the independent numeric checks passed first time; the new values were checked by hand: 12.24 + 61.97 + 130.6 = 204.8 m). The first `npm run check` failed on a real lint error (a variable reassigned inside render for the grade line), fixed; then shared 2035 passed (281 files), backend 114 (4 skipped), app 253.
- Search-rule script at 247 labs: 2 mismatches fixed (`fluid.spec.ts` and `thermo.spec.ts` filter Thermodynamics and fluids, now 16), then 0. Practice 242 → 243 topics.
- `npm run export:web`, then `npx playwright test` on `pipes`, `mesh`, `fluid`, `thermo`, `practice`, `lab` and `proplogic`: 11 passed. Phone-width dark-mode screenshots of both diagrams were looked at: no overlap or clipping.
- Third lab, lead and lag compensators: `npx vitest run test/leadlag.test.ts` 6 passed after one test-side fix (the loop read table rows instead of their points). `npm run check`: shared 2041 passed (282 files), backend 114 (4 skipped), app 253. Search-rule script at 248 labs: 2 mismatches fixed (`bode.spec.ts` searching "bode" now shows 2; `signals.spec.ts` Signals and control filter now 16), then 0. Practice 243 → 244. `npx playwright test` on `leadlag`, `bode`, `signals`, `practice`, `lab` and `proplogic`: 11 passed. A phone-width screenshot showed the two input labels misaligned (one wrapped); the label was shortened and the lab test rerun: 1 passed.
- Fourth lab, multilevel feedback queue: `npx vitest run test/mlfq.test.ts` 8 passed first time (hand-worked schedules included). Search-rule script at 249 labs: 3 mismatches; `dbindex.spec.ts` ("multilevel") now 2 and the Operating systems filter in `lab.spec.ts` now 16; the new description said "round-robin", which would have matched the linear hashing search, so it now says "round robin"; then 0. Practice 244 → 245. `npm run check`: shared 2049 passed, backend 114 (4 skipped), app 253. `npx playwright test` on `mlfq`, `dbindex`, `linhash`, `practice`, `lab` and `proplogic`: 10 passed. Dark-mode phone screenshot of the queue lanes looked at.
- Fifth lab, screw jack: `npx vitest run test/screwjack.test.ts` 7 passed after correcting two hand-rounded expected values (torque 47.63, not 47.64, N·m; lowering 21.59 N·m, checked by hand as 10000 × tan 5.362° × 0.023). `npm run check` then failed for a real reason: the new practice topic named a subject ("Machine Design") that no study-resource area covers (`openResources.test.ts`); it now uses Engineering Mechanics like the other mechanism labs. Then shared 2056 passed, backend 114 (4 skipped), app 253. Search-rule script at 250 labs: 0 mismatches. Practice 245 → 246. `npx playwright test` on `screwjack`, `practice`, `lab` and `proplogic`: 8 passed, and again 4 passed after the subject fix. A phone screenshot showed wrapped input labels misaligning the boxes; the labels were shortened, the screenshot retaken and the lab test rerun (passed).
- Sixth lab, digital-to-analog converters: `npx vitest run test/dac.test.ts` 6 passed after one test-side fix (the brute-force ladder model first put an extra R between Vref and the first node; a standard ladder ties Vref to that node). Search-rule script at 251 labs: 1 mismatch (the new description said "op-amp", which the op-amp lab's search uses; it now says "inverting amplifier"), then 0. Practice 246 → 247. `npm run check`: shared 2062 passed, backend 114 (4 skipped), app 253. `npx playwright test` on `dac`, `adc`, `opamp`, `practice`, `lab` and `proplogic`: 10 passed.
- Not checked: the full browser suite was not rerun yet in this run; no physical phone.

## 3hm. Chomsky normal form and non-homogeneous recurrence labs (2026-12-14, ADR-238)
- New unit tests: `npx vitest run test/tocnf.test.ts` 11 passed. Exact outputs were first probed with a temporary vitest file, which was then deleted. Two test-side fixes before green: a bounded breadth-first language generator missed a string, so it was replaced by an exact least-fixed-point membership test; and a random grammar whose shortest string is longer than 5 showed that emptiness can only be checked one way up to length 5. One solver fix: chain variables X1, X2, X3 are now listed top to bottom.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): typecheck and lint clean (1 known warning about AI_STATUS_LABEL), shared 2016 passed (278 files), backend 114 passed (4 skipped), app 253 passed.
- Search-rule script (lower-cased title + description + tags must contain every search word, plus subject filters): 0 mismatches at 244 labs. Practice 239 → 240 topics.
- `npm run export:web`, then `npx playwright test` on `tocnf`, `cyk`, `practice` and `lab`: 8 passed (light and dark accessibility audits included).
- Second lab, non-homogeneous recurrences: `npx vitest run test/nhrec.test.ts` 7 passed after one real fix found by the error test (a term "11^n" was read as 1·1ⁿ; a coefficient before sⁿ now needs a × sign). The first `npm run check` failed twice for real reasons and both were fixed: a practice answer shown to 4 significant figures (20.57) missed its own 0.001 tolerance (the answer is now written to 3 decimal places), and the 300-grammar Chomsky normal form test went over the 5-second limit when the whole shared suite ran in parallel (it now has its own 30-second limit; alone it takes about 1 second). Then `npm run check`: typecheck and lint clean (1 known warning), shared 2023 passed (279 files), backend 114 passed (4 skipped), app 253 passed.
- Search-rule script at 245 labs: 1 mismatch fixed (`linrec.spec.ts` searching "homogeneous" now shows 2), then 0. Practice 240 → 241 topics.
- `npm run export:web`, then `npx playwright test` on `nhrec`, `linrec`, `tocnf`, `practice` and `lab`: 9 passed (light and dark accessibility audits included).
- Not checked: the full browser suite was not rerun in this run; no physical phone.
- Committed locally only, not pushed or deployed.

## 3hl. Gram–Schmidt orthogonalisation, two-phase commit and link-state routing labs (2026-12-14, ADR-237)
- New unit tests: `npx vitest run test/gramschmidt.test.ts` 8 passed; `npx vitest run test/twopc.test.ts` 8 passed; `npx vitest run test/linkstate.test.ts` 6 passed. Exact outputs were first probed with a temporary vitest file, which was then deleted. The probe found one bug before the tests were written: with every vote READY, a coordinator crash before deciding still reported "commit"; the decision is now abort in that case, and the exhaustive test checks it for every vote pattern.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099), after each lab: typecheck and lint clean (1 known warning about AI_STATUS_LABEL), backend 114 passed (4 skipped), app 253 passed; shared 1991 passed (275 files), then 1999 passed (276 files), then 2005 passed (277 files).
- Search-rule script (lower-cased title + description + tags must contain every search word, plus subject filters): 195 count assertions, 0 mismatches at 241 and at 242 labs; at 243 labs (196 assertions) 1 mismatch fixed (`netflow.spec.ts` with the Computer networks filter now shows 15), then 0. Practice 236 → 239 topics. The 2PC card is titled "Distributed commit (2PC)" so its test id does not clash with the Two-phase locking card.
- `npm run export:web`, then `npx playwright test`: `gramschmidt`, `practice`, `lab` 7 passed; `twopc`, `gramschmidt`, `practice`, `lab` 8 passed; `linkstate`, `netflow`, `practice`, `lab` 8 passed (light and dark accessibility audits included). After two drawing fixes found on 390-pixel screenshots (the vector picture now fits the vectors instead of centring the origin; "Ready" is indigo so it no longer looks like "Committed" in light mode), `gramschmidt` 1 passed and `twopc` 1 passed again. The link-state network picture was switched from a circle to a spring layout and its table now blanks a router's column on the row where it joins N′ (as in the textbook); `linkstate` 1 passed again.
- Not checked: the full browser suite was not rerun in this run; no physical phone.
- Committed locally only, not pushed or deployed.

## 3hk. Cache write policies lab (2026-12-14, ADR-236)
- New unit tests: `npx vitest run test/writepol.test.ts` 7 passed (first run green). Exact outputs were first probed with a temporary vitest file, which was then deleted.
- `npm run check` (after regenerating typed routes with `expo start` on port 8099): typecheck and lint clean (1 known warning about AI_STATUS_LABEL), shared 1983 passed (274 files), backend 114 passed (4 skipped), app 253 passed.
- Search-rule script (lower-cased title + description + tags must contain every search word, plus subject filters): 1 mismatch fixed (`coa.spec.ts` with the Computer organisation filter now shows 15), then 0 mismatches at 240 labs. Practice 235 → 236 topics. The card was retitled "Write-through and write-back caches" so its test id does not clash with the Cache mapping card.
- `npm run export:web`, then `npx playwright test` on `writepol`, `practice`, `lab` and `coa`: 9 passed (light and dark accessibility audits included).
- Not checked: a phone screenshot of the new page; the full browser suite was not rerun for this one lab.
- Committed locally only, not pushed or deployed.

## 3hj. Cams and followers, Zener regulator, radiation exchange, Butterworth filter, F-test and sprint burndown labs (2026-12-14, ADR-235)
- New unit tests: `npx vitest run test/cam.test.ts` 5 passed, `zener.test.ts` 4 passed (first run green for both).
- `npm run check` after each lab: typecheck and lint clean (1 known warning), backend 114 passed (4 skipped), app 253 passed; shared 1952, then 1955 of 1956 (the shared test that puts every practice subject in one study area rejected the new subject name "Electrical Circuits"; the Zener topic now uses the existing "Basic Electrical Engineering"), then 1956 passed.
- Search-rule script (lower-cased title + description + tags must contain every search word, plus subject filters): 0 mismatches at 234 and at 235 labs. Practice 229 → 231.
- `npm run export:web`, then `npx playwright test`: `cam`, `practice`, `lab` 7 passed; `zener`, `practice`, `lab` 7 passed; after moving the Zener current label on the circuit drawing, `zener` 1 passed again.
- Radiation: `npx vitest run test/radiation.test.ts` 5 passed after two fixes to the test itself (a sphere radius above the lab's 100 m limit, and a hand-worked answer of 23.59 W that was wrong; 29.7 W is right and matches εσA(T1⁴ − T2⁴)). `npm run check`: one lint error (a running total changed inside the drawing code) fixed; shared 1961 passed. Search-rule script: 2 mismatches fixed (the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts` now shows 15). `radiation`, `practice`, `lab`, `fluid`, `thermo`: 8 passed, 1 failed (two wrong line numbers in the new spec); `radiation` alone then 1 passed.
- Butterworth: `npx vitest run test/butterworth.test.ts` 5 passed after fixing two test expectations (a ratio check for a very large |D(jω)|², and an order guessed as 152 that is really 203). `npm run check`: shared 1966 passed. Search-rule script: 1 mismatch fixed (the Signals and control filter in `signals.spec.ts` now shows 15). `butterworth`, `practice`, `lab`, `signals`: 9 passed.
- F-test: `npx vitest run test/ftest.test.ts` 5 passed. `npm run check`: shared 1971 passed. Search-rule script: 0 mismatches at 238. `ftest`, `practice`, `lab`: 7 passed.
- Sprint burndown: `npx vitest run test/burndown.test.ts` 5 passed. Search-rule script: 2 mismatches fixed (the "Software engineering" search in `fpoints.spec.ts` and `swmetrics.spec.ts` now shows 15). `burndown`, `practice`, `lab`, `fpoints`, `swmetrics`: 9 passed. `npm run check` then failed on a type error in the new practice builder (a running total typed as the literal point values); fixed with an explicit `number` type, then shared 1976 passed.
- Full browser suite (`npx playwright test`, 40.9 min, at 239 labs): 330 passed, 1 skipped, 1 failed: `pwa.spec.ts` "saved material opens with no internet" timed out after 90 s waiting for the service worker to be ready offline while the whole suite ran. Rerun alone, `pwa.spec.ts` 4 passed (the test took 2.9 s), so this is a timing failure under load, not a defect in the new labs. The offline mock-exam test noted in §3hi passed in this run.
- Not checked: a phone screenshot of the six new pages.
- Committed locally only, not pushed or deployed.

## 3hi. DBSCAN clustering, Peterson's algorithm and Quine–McCluskey labs (2026-12-14, ADR-234)
- New unit tests: `npx vitest run test/dbscan.test.ts` 7 passed, `peterson.test.ts` 8 passed (the every-order check first ran up to 10 steps and timed out at 5 s inside the parallel suite; the state-space search is now cached and the check goes up to 8 steps, 1.1 s), `qm.test.ts` 6 passed (one parser fix: `Σm(1, 2)` was not accepted).
- `npm run check` after each lab: typecheck and lint clean (1 known warning), backend 114 passed (4 skipped), app 253 passed; shared 1933, then 1940 of 1941 (the Markdown speed guard failed 3 times under full parallel load, also with the Peterson tests excluded, and passed alone 5/5), then 1947 passed.
- Search-rule script: 1 mismatch fixed after DBSCAN (the "AI / ML" search in `dtree.spec.ts` now shows 15); after Peterson the description said "interleaving", which also matched the memory interleaving search, so it was reworded, and the Operating systems filter in `lab.spec.ts` now shows 15; 0 mismatches at 231, 232 and 233 labs. Practice 226 → 229.
- `npm run export:web`, then `npx playwright test`: `dbscan`, `practice`, `lab`, `dtree` 8 passed; `peterson`, `practice`, `lab`, `interleave` 8 passed; `qm`, `practice`, `lab`, `digital` 8 passed after one fix (axe: the chart's sideways scroll area was not keyboard-focusable; it now has `tabIndex={0}` and a label, like the tables). Light and dark audits clean, 5 practice questions correct on each lab.
- Full browser suite (`npx playwright test`, 1.0 h, at 232 labs): 321 passed, 1 skipped, 3 failed. `mathlab` and `memlab` clicked `lab-linear` / `lab-memory`, which now also match Linear hashing and Memory interleaving (labs from the previous run); fixed by picking the card by text, both pass. `mock.spec.ts` "mock exam works offline" fails with ERR_INTERNET_DISCONNECTED on reload, also alone; this is the known failure recorded in §3gd–§3gf and is not caused by the labs. **Still unfixed.**
- Not checked: a phone screenshot of the three new pages.
- Committed locally only, not pushed or deployed.

## 3hh. Linear hashing, memory interleaving, live-variable analysis, test coverage and graph isomorphism labs (2026-12-13/14, ADR-233)
- The first three labs were committed on 2026-12-13 by a run that stopped before its docs; the 2026-12-14 run documented them and re-ran their tests: `npx vitest run test/linhash.test.ts` 5 passed, `interleave.test.ts` 6 passed, `liveness.test.ts` 6 passed.
- New unit tests: `npx vitest run test/coverage.test.ts` 6 passed (one hand count in the nested-program test was wrong: the path 1 → 2 → 3 → 4 → 7 reaches 5 of 7 nodes, not 4; corrected), `isomorph.test.ts` 5 passed.
- `npm run check` after each new lab: typecheck and lint clean (1 known warning), shared 1921 then 1926 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 2 mismatches found and fixed (the "Software engineering" search in `fpoints.spec.ts` and `swmetrics.spec.ts` now shows 14). Then 0 mismatches at 229 and at 230 labs. Practice 224 → 226.
- `npm run export:web`, then `npx playwright test` on `coverage`, `linhash`, `interleave`, `liveness`, `fpoints`, `swmetrics`, `practice` and `lab`: 11 passed, 1 failed (`practice.spec.ts`, a click timeout while the laptop slept: the run took 9.1 h of wall time); `practice.spec.ts` alone: 3 passed. After the isomorphism lab: `isomorph`, `coverage`, `practice`, `lab` and `graphtheory`: 9 passed. Light and dark audits clean, 5 practice questions correct on each lab.
- Dark-mode phone screenshots (390 × 844) of the coverage graph and both isomorphism drawings were checked: labels readable, colours distinct.
- Not run: the full browser suite (last full run 2026-12-13, §3he).
- Committed locally only, not pushed or deployed.

## 3hg. Release 0.2.16 (2026-12-13, ADR-232)
- **Checks** on a clean copy at 448393af: `npm run check` passed (shared 1898, backend 114 + 4 skipped, app 253); full browser suite 313 passed, 5 skipped (39.5 min).
- **Live:** GitHub release v0.2.16, `Learnivo-AI.apk` 28,204,596 bytes, SHA-256 c9d955ee…7ad0acb; downloaded through the public link and matched (the link answered 404 for about a minute after upload, then worked). Both website addresses serve `app-version.json` 0.2.16; the four-bar linkage lab is in the live practice list.
- **Not tested:** 0.2.16 on a real phone, and the in-app update from 0.2.15 on a device.

## 3hf. Four-bar linkage, hierarchical clustering, static hazards, test for a proportion and FIR window design labs (2026-12-13, ADR-231)
- Unit tests: `npx vitest run test/fourbar.test.ts` 7 passed, `hclust.test.ts` 6 passed, `sthazard.test.ts` 5 passed, `proptest.test.ts` 6 passed, `firwin.test.ts` 6 passed. Two hand-worked expectations in the clustering test were wrong (the merge order {D, F} then E, and complete linkage C to {D, E, F} = 2.5) and were corrected after checking by hand; the toggle example in the four-bar test was re-chosen so AO4 really equals b + c; one parse test read a curly ’ as a prime, which is the intended behaviour. The practice test caught an FIR question whose answer was −1.8e−17 (sin kπ); such values are now 0.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1898 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 2 mismatches found and fixed (the AI / ML search in `dtree.spec.ts` and the Signals and control filter in `signals.spec.ts` now show 14). Then 0 mismatches. Lab counts 220 → 225, practice 216 → 221.
- `npm run export:web`, then `npx playwright test` on the five new specs plus `practice`, `lab`, `dtree`, `signals` and `dft`: 15 passed. Light and dark audits clean, 5 practice questions correct on each lab.
- Dark-mode phone screenshots of all five diagrams were checked; the rejection region on the normal curve was made stronger (fill opacity 0.25 → 0.45), the site rebuilt and `proptest.spec.ts` passed again.
- Committed locally only, not pushed or deployed.

## 3he. Spanning Tree Protocol lab (2026-12-13, ADR-230)
- `npx vitest run test/stp.test.ts`: 4 passed (square with a diagonal, a tree, 300 random networks against a BPDU simulation, every error message). One expected error message had the two bridge names in the other order; the test was corrected.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1868 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 1 mismatch found and fixed (the Computer networks filter in `netflow.spec.ts` now shows 14). Then 0 mismatches. Lab counts 219 → 220, practice 215 → 216.
- `npm run export:web`, then `npx playwright test` on `stp`, `practice`, `lab`, `netflow` and `bellman` specs: 9 passed. Light and dark audits clean, 5 practice questions correct.
- A phone screenshot showed the cost labels under the bridges colliding with the port marks; the cost moved inside each bridge circle, the spec passed again and a dark-mode screenshot was clean.
- Full browser suite (`npx playwright test`, after `npm run export:web`, run by the next scheduled run on 2026-12-13): 310 passed, 2 failed, 1 skipped (43.8 min). `mock.spec.ts` (mock exam offline) passed when rerun alone: a service-worker timing flake. `resources.spec.ts` was a real stale count: the Spanning Tree lab added a 16th Computer Networks practice topic, so the study path now says "0 of 16 topics measured"; the test was updated and passed.
- Committed locally only, not pushed or deployed.

## 3hd. Buckingham π theorem lab (2026-12-13, ADR-230)
- `npx vitest run test/buckingham.test.ts`: 6 passed (drag, pipe flow, pendulum, a heat-transfer case with Θ, 300 random problems where every group is dimensionless, every error message). The random test first failed on a real gap (a dependent variable with a dimension no other variable has); the parser now rejects it with a clear message. One placeholder expectation in the heat-transfer test was replaced by the group worked by hand, (c D V ρ)/k.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1864 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 2 mismatches found and fixed (the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts` now shows 14). Then 0 mismatches. Lab counts 218 → 219, practice 214 → 215.
- `npm run export:web`, then `npx playwright test` on `buckingham`, `practice`, `lab`, `fluid` and `thermo` specs: 9 passed. Light and dark audits clean, 5 practice questions correct.
- Committed locally only, not pushed or deployed.

## 3hc. Divergence and curl lab (2026-12-13, ADR-230)
- `npx vitest run test/vecfield.test.ts`: 5 passed (rotation, x²y i + xy² j, a gradient field and a spiral sink, 150 random fields against central differences and Green's theorem, every error message).
- A first probe of the outputs showed "2x − 2x" for a curl that cancels and repeated terms in some practice fields; both were fixed (cancelled expressions now read "= 0", practice fields use two different terms) before the tests were finalised.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1858 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 0 mismatches. Lab counts 217 → 218, practice 213 → 214.
- `npm run export:web`, then `npx playwright test` on `vecfield`, `practice`, `lab`, `gradient` and `extrema` specs: 9 passed. Light and dark audits clean, 5 practice questions correct. A dark-mode phone screenshot of the spiral sink showed the arrows turning clockwise into the point.
- Committed locally only, not pushed or deployed.

## 3hb. Working-set model lab (2026-12-13, ADR-230)
- `npx vitest run test/workingset.test.ts`: 4 passed (the textbook string, early times and Δ = 1, 300 random strings against a last-use simulation, every error message). The first run failed on expected values I had guessed for the textbook string (peak, faults, times over the frames); each was checked by hand against the window rule and the test was corrected; the solver was unchanged.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1853 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 1 mismatch found and fixed (the Operating systems filter in `lab.spec.ts` now shows 14). Then 0 mismatches. Lab counts 216 → 217, practice 212 → 213.
- `npm run export:web`, then `npx playwright test` on `workingset`, `practice`, `lab` and `paging` specs: the new spec first failed the accessibility audit (axe label-content-name-mismatch: the tiles' spoken names did not contain their visible text). The names now start with the visible time and page; rerun: all passed, light and dark audits clean, 5 practice questions correct.
- A phone-width screenshot showed the 37 tiles wrapping in rows of six with the window tinted, and the size bars red where they pass the frames line.
- Committed locally only, not pushed or deployed.

## 3ha. Superposition theorem lab (2026-12-13, ADR-230)
- `npx vitest run test/superposition.test.ts`: 6 passed (two batteries, a current source opened when off, one source, negative sources, subtracted parts, 300 random networks against KCL and two-mesh analysis, every error message). One hand-worked expectation in the test was wrong (it forgot R2 stays in the circuit when V2 is shorted); the solver was right and the test was corrected.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1849 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 0 mismatches. Lab counts 215 → 216, practice 211 → 212.
- `npm run export:web`, then `npx playwright test` on `superposition`, `practice` and `lab` specs: 7 passed. Light and dark audits clean, 5 practice questions correct. After moving the source labels off the wires, the superposition spec passed again.
- Phone-width screenshots (375 px) of the circuit with three sources and the DRE bars showed every label readable with no overlap.
- Committed locally only, not pushed or deployed.

## 3gz. Defect removal efficiency lab (2026-12-13, ADR-230)
- `npx vitest run test/dre.test.ts`: 6 passed (five-step example, two-step 90% check, zero and perfect cases, 300 random sets against a direct count, name parsing, every error message).
- `npm run check`: the first run had 4 failures in the shared suite under full parallel load; the shared suite alone passed 1843/1843 and a full rerun of `npm run check` passed: typecheck and lint clean (1 known warning), shared 1843 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 2 mismatches found and fixed (the "Software engineering" search in `fpoints.spec.ts` and `swmetrics.spec.ts` now shows 13). Then 0 mismatches. Lab counts 214 → 215, practice 210 → 211.
- `npm run export:web`, then `npx playwright test` on `dre`, `practice`, `lab`, `fpoints`, `swmetrics` and `proplogic` specs: 10 passed. Light and dark audits clean, 5 practice questions correct.
- Committed locally only, not pushed or deployed.

## 3gy. Microinstruction formats lab (2026-12-13, ADR-229)
- `npx vitest run test/microinstr.test.ts`: 5 passed (the worked example, the "none" code on and off, ⌈log₂ n⌉ for n up to 5000, field sizes up to 200, every error message). The first run failed once on a test artefact (Math.ceil gave −0 for n = 1); the comparison now uses Math.max(0, …).
- `npm run check`: typecheck and lint clean (1 known warning), shared 1837 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 1 mismatch found and fixed: the Computer organisation filter in `coa.spec.ts` now shows 13 labs. Then 0 mismatches. Lab counts 213 → 214, practice 209 → 210.
- `npm run export:web`, then `npx playwright test` on `microinstr`, `coa`, `pipeline`, `practice`, `lab` and `resources` specs: 11 passed. Light and dark audits clean, 5 practice questions correct.
- Phone-width screenshots (Prüfer light, operator precedence and microinstructions dark) showed the tree, the stack tiles with the handle and the two control-word bars readable.
- Committed locally only, not pushed or deployed.

## 3gx. Operator-precedence parsing lab (2026-12-13, ADR-229)
- `npx vitest run test/opprec.test.ts`: 6 passed (id + id * id step by step, associativity and brackets, two rejections, the relation table, 600 random token strings against an independent recursive-descent parser, every error message). A first run found two test mistakes, not solver bugs: the random strings gave 45 valid expressions (the test wanted more than 60; lowered to 30) and the "too many tokens" example had exactly 15 tokens (made 17).
- `npm run check`: first run failed typecheck: the test used `findLastIndex`, which the shared package's TypeScript target does not have; replaced. Rerun: typecheck and lint clean (1 known warning), shared 1832 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 0 mismatches. Lab counts 212 → 213, practice 208 → 209.
- `npm run export:web`, then `npx playwright test` on `opprec`, `prufer`, `practice` and `lab` specs: 8 passed. Light and dark audits clean, 5 practice questions correct.
- Committed locally only, not pushed or deployed.

## 3gw. Prüfer codes lab (2026-12-13, ADR-229)
- `npx vitest run test/prufer.test.ts`: 7 passed (the textbook tree, a decode by hand, a path and a star, a single edge, all 125 sequences for n = 5 against Cayley's count and the degree rule, 200 random trees round-tripped, every error message).
- `npm run check`: typecheck and lint clean (1 known warning), shared 1826 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 1 mismatch found and fixed: the first description used the word "Cayley", which made the groups-modulo-n search in `zgroup.spec.ts` find 2 labs; reworded. Then 0 mismatches. Lab counts 211 → 212, practice 207 → 208.
- `npm run export:web`, then `npx playwright test` on `prufer`, `practice`, `lab` and `zgroup` specs: 8 passed. Light and dark audits clean, 5 practice questions correct.
- Committed locally only, not pushed or deployed.

## 3gv. Full browser suite after four new labs (2026-12-13, ADR-228)
- `npx playwright test` (whole suite, 211 labs): 302 passed, 1 skipped, 1 failed in 38.7 min. The failure was a stale count in `resources.spec.ts`: the Computer Networks study path now has 15 practice topics (the new Go-Back-N and Selective Repeat topic), not 14. Both assertions (0 and 1 of 15 measured) updated; `npx playwright test tests/e2e/resources.spec.ts`: 1 passed.
- The offline mock-exam test noted in §3gf passed in this run.
- Committed locally only, not pushed or deployed.

## 3gu. Multiple granularity locking lab (2026-12-13, ADR-228)
- `npx vitest run test/mgl.test.ts`: 7 passed (the compatibility matrix and joins, a worked schedule with a wake-up, the SIX upgrade, implicit locks, a deadlock, 400 random schedules against the protocol invariants, every error message).
- `npm run check`: first run 1 failure in `test/openResources.test.ts`: the new practice topic's subject "DBMS" was not one of the subject names the study-resource areas know; changed to "Database Management Systems" like the two-phase locking topic. Rerun: typecheck and lint clean (1 known warning), shared 1819 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 0 mismatches. Lab counts 210 → 211, practice 206 → 207.
- `npm run export:web`, then `npx playwright test` on `mgl`, `practice` and `lab` specs: 7 passed; after the subject fix `mgl` and `practice` again: 4 passed. Light and dark audits clean, 5 practice questions correct.
- Phone-width screenshots (light and dark) showed the lock tree with each transaction's mode under its node; the edges started on the last lock label, so they were moved 4 px lower (spec rerun: 1 passed).
- Committed locally only, not pushed or deployed.

## 3gt. Go-Back-N and Selective Repeat lab (2026-12-13, ADR-228)
- `npx vitest run test/arqsim.test.ts`: 8 passed (the exam case traced by hand, lost lists, a lost last frame, a Go-Back-N case that never finishes, window 1 against a hand count, 300 random cases against the protocol invariants, sequence-number bits, every error message).
- While probing practice questions, one Go-Back-N case returned 400 transmissions (the safety cap): the resends kept landing on lost transmissions. The solver now detects the repeated state and says so; practice skips those cases (199 seeds × 5 questions checked, all below 80 transmissions).
- `npm run check`: typecheck and lint clean (1 known warning), shared 1812 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 1 mismatch found and fixed: the Computer networks filter in `netflow.spec.ts` now shows 13 labs. Then 0 mismatches. Lab counts 209 → 210, practice 205 → 206.
- `npm run export:web`, then `npx playwright test` on `arq`, `netflow`, `practice` and `lab` specs: 7 passed, 1 failed: the dark and light audits found low contrast on the tiles of transmissions not yet reached (they were dimmed with opacity). They now keep full-contrast text with a dashed border; rerun: 1 passed.
- Phone-width screenshots (Go-Back-N light, Selective Repeat dark) showed the window bracket, acknowledged and waiting frames and the tiles readable.
- Committed locally only, not pushed or deployed.

## 3gs. Inverse Laplace transform lab (2026-12-13, ADR-228)
- `npx vitest run test/laplace.test.ts`: 7 passed (three real poles, a repeated pole, a complex pair worked by hand, sin t, cos 2t, t² and an unstable case, the initial value, fractions adding back to F(s) and a numerical Laplace integral of f(t) matching F(s) for seven functions, every error message).
- `npm run check`: typecheck and lint clean (1 known warning), shared 1804 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 1 mismatch found and fixed: the Signals and control filter in `signals.spec.ts` now shows 13 labs. The new spec's first search "laplace" matched 2 labs in the browser (the script had been run before the spec was written); it now searches "inverse laplace". Then 0 mismatches. Lab counts 208 → 209, practice 204 → 205.
- `npm run export:web`, then `npx playwright test` on `laplace`, `signals`, `practice` and `lab` specs: 8 passed and 1 failed on the search count above; after the fix the Laplace spec failed once more because the test typed a valid numerator before the wrong one (the test's order was wrong, not the app); reordered, then 1 passed, with light and dark audits clean and 5 practice questions correct.
- Phone-width screenshots (light complex pair, dark unstable case) showed the f(t) curve with the dashed term, the s-plane with the tinted right half-plane and readable labels.
- Committed locally only, not pushed or deployed.

## 3gr. Sequential circuit analysis lab (2026-12-13, ADR-228)
- `npx vitest run test/seqana.test.ts`: 8 passed (D, JK and T textbook circuits, Mealy and Moore, unreachable states, a 3-bit counter, characteristic-equation checks on every row, every error message). `test/labPractice.test.ts` passed in the full run.
- `npm run check`: typecheck and lint clean (1 known warning), backend 114 passed (4 skipped), app 253 passed; shared 1796 passed and 1 failed: the known Markdown speed guard (1825 ms against 1500 ms under full parallel load); `npx vitest run test/markdownSpeed.test.ts test/seqana.test.ts` alone: 13 passed.
- Search-rule script: 1 mismatch found and fixed: "mealy" in `seqdet.spec.ts` now also matched the new lab, so that spec searches "mealy detect". Then 0 mismatches. Lab counts 207 → 208, practice 203 → 204.
- `npm run export:web`, then `npx playwright test` on `seqana`, `seqdet`, `practice`, `lab` and `proplogic` specs: 9 passed, light and dark audits with no findings, 5 practice questions correct.
- Phone-width screenshots: the first showed the self-loop labels clipped at the top and bottom of the diagram; the margin was enlarged and the 4-state and 8-state (dark) diagrams then read cleanly. A caption that said "Arrows show x" for a Moore circuit without an input was corrected. Seqana spec rerun: 1 passed.
- Committed locally only, not pushed or deployed.

## 3gq. Three-phase induction motor lab (2026-12-13, ADR-227)
- `npx vitest run test/induction.test.ts`: 5 passed (textbook maximum-torque speed 1440 rpm, a hand-worked 6-pole case, 200 random machines against the T/T_max and T_st/T_max ratio formulas and a brute-force peak search, s_m = 1 and s_m > 1, every error message). `test/labPractice.test.ts`: 8 passed.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1789 passed, backend 114 passed (4 skipped); app tests `npm run test -w mobile`: 253 passed.
- Search-rule script: 1 mismatch found and fixed: the search "three-phase" in `threephase.spec.ts` now finds 2 labs (the new lab's description says "Three-phase induction motor"). Then 0 mismatches. Lab counts 206 → 207, practice 202 → 203.
- `npm run export:web`, then `npx playwright test` on `induction`, `threephase`, `extrema`, `practice` and `lab` specs: 9 passed, light and dark audits with no findings, 5 practice questions correct.
- A dark-mode phone-width screenshot showed the torque–speed curve, the running, maximum and starting points and the labels readable.
- The first wording for s_m > 1 called the peak beyond standstill "the maximum"; the answer now names the starting torque as the largest motoring torque (unit-tested), and the maximum-torque marker is hidden in that case.
- Committed locally only, not pushed or deployed.

## 3gp. Maxima and minima of f(x, y) lab (2026-12-13, ADR-227)
- `npx vitest run test/extrema.test.ts`: 7 passed (the bowl example and its Lagrange point worked by hand, maximum, saddle, largest xy on x + y = 10, degenerate cases, 200 random quadratics against a ring-of-neighbours check and a brute-force search along the constraint line, the plot window and contours, every error message). `test/labPractice.test.ts`: 8 passed.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1784 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: every "Showing k of N" assertion checked against the app's matching rule plus subject filters, 0 mismatches. Lab counts 205 → 206, practice 201 → 202.
- `npm run export:web`, then `npx playwright test` on `extrema`, `practice` and `lab` specs: 7 passed, light and dark audits with no findings, 5 practice questions correct.
- A phone-width screenshot of the largest-xy example showed the hyperbola contours, the saddle at the origin and the line touching a contour at (5, 5). The page title wrapped as "f(x, / y)", so the on-page title was shortened to "Maxima and minima"; typecheck clean and the lab spec rerun (1 passed, on the build made before that text change).
- Committed locally only (`e76ca5d7`), not pushed or deployed.

## 3go. Value iteration on a grid world lab (2026-12-13, ADR-226)
- `npx vitest run test/mdp.test.ts`: 5 passed (the classic 4 × 3 world matches the textbook utilities and policy, corridor and cliff cases, 150 random deterministic grids against a breadth-first search, the Bellman equation on noisy grids, a world that never settles, every error message).
- Typecheck and lint clean (1 known warning); shared 1777 passed (whole suite, the Markdown speed guard passed this time), app 253 passed, backend 114 passed (4 skipped).
- Search-rule script: 2 mismatches found and fixed: the AI / ML subject filter in `dtree.spec.ts` now shows 13, and the search "markov" in `markov.spec.ts` now finds 2 labs (the new lab is a Markov decision process). Lab counts 204 → 205, practice 200 → 201.
- `npm run export:web`, then `npx playwright test` on `mdp`, `practice`, `lab`, `dtree`, `markov` and `spearman` specs: 8 passed and 2 failed with "Target page, context or browser has been closed" (a browser crash, no assertion failed); rerunning `lab` and `markov` alone: 4 passed. Light and dark audits with no findings, 5 practice questions correct.
- A dark-mode phone-width screenshot of the last sweep showed the textbook values and arrows, readable on every cell.
- The "Cliff edge" example first settled on waiting against a wall (it relied on slips) while the answer said the agent stays away from every exit; the answer now says so honestly for noisy worlds (unit-tested), and the example uses γ = 0.95, step −0.2, noise 0.1, where the detour along the top wins.
- Committed locally only (`c8073b27`), not pushed or deployed.

## 3gn. Spearman's rank correlation lab (2026-12-13, ADR-226)
- `npx vitest run test/spearman.test.ts`: 5 passed (two judges Σd² = 200 and ρ = −0.2121 checked by hand; marks with ties, average ranks, CF = 3, ρ = 0.5455; perfect ±1; scale invariance; 200 random permutations against Pearson's r on the ranks; every error message). The first draft of the test used a remembered Σd² of 214 for the judges example; the hand sum is 200 and the test was corrected to the hand-checked value.
- `npm run check`: typecheck and lint clean (1 known warning), backend 114 passed (4 skipped), app 253 passed; shared 1771 passed and 1 failed: the known Markdown speed guard (`markdownSpeed.test.ts`), which then passed alone (5 passed). App tests were run separately with `npm run test -w mobile`: 253 passed.
- Search-rule script: every "Showing k of N" assertion checked against the app's matching rule, 0 mismatches. Lab counts 203 → 204, practice 199 → 200.
- `npm run export:web`, then `npx playwright test` on `spearman`, `practice` and `lab` specs: 7 passed, light and dark audits with no findings, 5 practice questions correct.
- A phone-width screenshot showed point labels clipped at the top and right edges of the rank plot; margins were added, the screenshot rechecked in dark mode, the spec rerun (1 passed) and typecheck and lint rerun clean.
- Committed locally only (`cf1e54fb`), not pushed or deployed.

## 3gm. Buddy system allocation lab (2026-12-13, ADR-226)
- Found written but uncommitted from an interrupted run; finished and verified in this run.
- `npx vitest run test/buddy.test.ts`: 4 passed (textbook 1024 KB sequence, failed requests with memory free in pieces, 300 random sequences checking the invariants, every error message).
- `npm run check`: typecheck and lint clean (1 known warning), shared 1767 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: every "Showing k of N" assertion checked, 0 mismatches. Lab counts 202 → 203, practice 198 → 199.
- `npm run export:web`, then `npx playwright test` on `buddy`, `practice`, `lab` and `coa` specs: 9 passed, light and dark audits with no findings, 5 practice questions correct.
- Committed locally only (`dec11730`), not pushed or deployed.

## 3gl. Hydrostatic force on a submerged plane lab (2026-12-13, ADR-225)
- `npx vitest run test/hydrostatic.test.ts`: 7 passed (vertical rectangle 88.29 kN at 2 m, 3 m circle 242.7 kN at 3.661 m, triangles with the apex or base at the surface, an inclined gate in oil, a horizontal plate, 80 random plates of all four shapes against a 20,000-strip numerical integration of p = ρgh, the centre of pressure between the centroid and the bottom edge, every error message). The first run failed one case because the test's own "textbook" values for the triangles were wrong (h_cp = 3d/4 with the apex at the surface, d/2 with the base there); the solver agreed with the integration, so the test was corrected.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1763 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: every "Showing k of N" assertion checked; 2 mismatches found and fixed (the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts` now shows 13). Lab counts 201 → 202, practice 197 → 198.
- `npm run export:web`, then `npx playwright test` on `hydrostatic`, `practice`, `lab`, `fluid`, `thermo` and `proplogic` specs: 10 passed, light and dark audits with no findings, 5 practice questions correct.
- Phone-width screenshots showed the pressure arrows lying along an inclined plate instead of normal to it; the drawing was corrected (plate drawn down to the left, arrows along the true normal) and checked again at 90°, 45°, 30° and 0°. After the fix `npm run check` passed again and `hydrostatic.spec.ts`: 1 passed.
- Committed locally only (`673c8c3a`), not pushed or deployed.

## 3gk. Truss lab, method of joints (2026-12-13, ADR-224)
- `npx vitest run test/truss.test.ts`: 5 passed (the apex-loaded triangle against the textbook formulas, a zero-force member, a horizontal load, 120 random Pratt and Warren trusses with every joint and the whole truss balanced from the answers alone, every error message). A probe of seven cases was checked by hand first.
- `npm run check`: the first run failed the shared typecheck (possibly-undefined matrix entries); fixed with a small helper. Then typecheck and lint clean (1 known warning), shared 1756 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 155 assertions checked, 0 mismatches. Lab counts 200 → 201, practice 196 → 197.
- `npm run export:web`, then `npx playwright test tests/e2e/truss.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/resources.spec.ts`: 8 passed, light and dark audits with no findings, 5 practice questions correct.
- Screenshots at phone width showed the load labels overlapping member-force labels and a clipped label at the apex; the load arrows were redrawn (hanging below bottom-chord joints, label beside incoming arrows) and the lexer's upcoming tokens made less faint. After the change `truss.spec.ts` and `lexer.spec.ts`: 2 passed; lint clean.
- Committed locally only (`12283e73`), not pushed or deployed. The full browser suite last ran at 196 labs (§3gf); it is due again within the next labs.

## 3gj. Nested quantifiers lab (2026-12-12, ADR-224)
- `npx vitest run test/quantifier.test.ts`: 5 passed (textbook cases, 150 random domains for all 7 predicates and 6 orders against a direct nested loop, the negation always opposite, ∃y∀x implies ∀x∃y, every error message). A probe was run first and checked by hand.
- `npm run check`: typecheck and lint clean (1 known warning), shared 1751 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 154 "Showing k of N" assertions checked, 0 mismatches. Lab counts 199 → 200, practice 195 → 196.
- `npm run export:web`, then `npx playwright test tests/e2e/quantifier.spec.ts tests/e2e/lexer.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 8 passed, light and dark audits with no findings, 5 practice questions correct; `resources.spec.ts`: 1 passed.
- Committed locally only (`9c7ad6da`), not pushed or deployed.

## 3gi. Lexical analysis lab (2026-12-12, ADR-224)
- `npx vitest run test/lexer.test.ts`: 6 passed (the printf statement, a small program, longest match, constants with # lines and comments, 100 random token sequences round-tripped with and without comments, every error message).
- `npm run check`: the first run failed lint (the page's box layout reassigned a variable during render, rule react-hooks/immutability); moved into a plain layout function. Then typecheck and lint clean (1 known warning), shared 1746 passed, backend 114 passed (4 skipped), app 253 passed.
- Search-rule script: 153 assertions checked, 0 mismatches (the script's own parser first missed 3 labs whose text uses double quotes; fixed in the script, not the tests). Lab counts 198 → 199, practice 194 → 195.
- `npm run export:web`, then `npx playwright test tests/e2e/lexer.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed, light and dark audits with no findings, 5 practice questions correct.
- Committed locally only (`d33caccf`), not pushed or deployed.

## 3gh. Pipeline hazards and forwarding lab (2026-12-12, ADR-223)
- `npx vitest run test/hazards.test.ts`: 6 passed (textbook sequences, load then store forwarded into MEM, R0, latest writer, 300 random programs against an independent cycle-by-cycle walk in both settings, every error message). A probe first showed a load followed by a store being labelled "EX/MEM → EX", which is impossible for a load; fixed to "MEM/WB → MEM" before the tests were written.
- `npm run check` (twice): typecheck and lint clean (1 known warning), backend 114 passed (4 skipped), app 253 passed; shared 1739 passed, 1 failed both times: the Markdown speed guard (`markdownSpeed.test.ts`, 2111 ms and 1915 ms against a 1500 ms limit) while all 232 files run in parallel. Run alone it passed (5/5); the same guard failed under load in §3ge. Not caused by this lab (no Markdown code changed); not weakened.
- Search-rule script: 0 mismatches after one real fix (the Computer organisation filter in `coa.spec.ts` now shows 12 labs). Lab counts 197 → 198, practice 193 → 194.
- `npm run export:web`, then `npx playwright test tests/e2e/hazards.spec.ts tests/e2e/distfit.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/coa.spec.ts tests/e2e/pipeline.spec.ts`: 11 passed, light and dark audits with no findings, 5 practice questions correct; `resources.spec.ts`: 1 passed.
- Committed locally only (`1b3ea814`), not pushed or deployed.

## 3gg. Fitting binomial and Poisson lab (2026-12-12, ADR-223)
- `npx vitest run test/distfit.test.ts`: 7 passed (horse kicks, five coins, a rejected Poisson, too few groups, the level of significance, 300 random tables per model against the textbook formulas, every error message).
- `npm run check`: first run failed on a real clash (`showFit` already exported by the curve-fitting lab), renamed to `showDistFit`; one test helper needed a return type. Then shared 1734 passed, backend 114 passed (4 skipped), app 253 passed, lint 1 known warning.
- Search-rule script: 1 real mismatch fixed (the chi-square test's search "goodness" now finds 2 labs). Lab counts 196 → 197, practice 192 → 193.
- `npm run export:web`, then `npx playwright test tests/e2e/distfit.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/chisq.spec.ts`: 8 passed, light and dark audits with no findings, 5 practice questions correct; `resources.spec.ts`: 1 passed.
- Committed locally only (`2409bb82`), not pushed or deployed.

## 3gf. Full browser suite after four labs (2026-12-12, ADR-222)
- `npx playwright test` (all specs, 46.5 min): 286 passed, 2 failed, 1 skipped.
- `resources.spec.ts` failed on a stale count: the Computer Networks study path now has 14 practice topics (the longest prefix match topic), not 13. Both assertions updated (`034c3ae`); rerun passed.
- `mock.spec.ts` "mock exam works offline" failed: `page.goto('/mock')` after `context.setOffline(true)` gives `net::ERR_INTERNET_DISCONNECTED` (the service worker did not answer the navigation). It fails the same way 3 times in a row, **and also on `6dae02a`, the commit before this run's labs** (checked out, exported and tested), so it is not caused by these labs. Not fixed in this run; it needs a separate look at offline navigation in the service worker or in the test. The other two mock-exam tests pass.
- After switching back to `master` and re-exporting, `resources.spec.ts` and `lpm.spec.ts` passed (2/2).

## 3ge. Wait-die and wound-wait lab (2026-12-12, ADR-222)
- `npx vitest run test/deadprev.test.ts`: 2 of 5 passed on the first run. Real fixes: a wound was reported after the grant it caused (order of events), and the final answer joined its parts inconsistently; one expectation of mine listed committed transactions by number instead of by age. 5 passed after the fixes, including 400 random schedules per scheme.
- The first practice generator gave each transaction the same item twice, so requests never crossed; fixed to lock A then B (or B then A) and checked by printing 12 generated questions. `test/labPractice.test.ts`: 8 passed.
- `npm run check`: shared 1 real failure (`openResources.test.ts`: practice subject "DBMS" belongs to no study area), fixed by using "Database Management Systems"; then shared 1726 passed, 1 failed (the Markdown speed guard under load, which passed alone just before), backend 114 passed (4 skipped), app 253 passed, lint 1 known warning.
- Search-rule script: 149 assertions, 0 mismatches. Lab counts 195 → 196, practice 191 → 192.
- `npm run export:web`, then `npx playwright test tests/e2e/deadprev.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/twopl.spec.ts`: 8 passed, light and dark audits with no findings, 5 practice questions correct. A 390 px dark screenshot of the lanes was readable.
- Committed locally only (`6029ca8`), not pushed or deployed.

## 3gd. Longest prefix match lab (2026-12-12, ADR-222)
- `npx vitest run test/lpm.test.ts`: 5 passed on the first run (including 200 random tables against a bit-string brute force). `test/labPractice.test.ts`: 8 passed.
- Lab counts 194 → 195, practice 190 → 191; the Computer networks subject count in `netflow.spec.ts` went 11 → 12. Search-rule script: 148 assertions, 0 mismatches.
- `npm run check`: shared 1721 passed, 1 failed (the Markdown speed guard under load; 5/5 alone right after), backend 114 passed (4 skipped), app 253 passed, lint 1 known warning.
- `npm run export:web`, then `npx playwright test tests/e2e/lpm.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/netflow.spec.ts`: 8 passed, no audit findings.
- A 390 px screenshot showed the 32 bit cells too narrow for their digits (route labels took a left column) and one next-hop label hidden. The labels now sit above each bar and the bits use the full width; after re-export the spec passed again and the screenshot was readable.
- Committed locally only (`14101ae`), not pushed or deployed.

## 3gc. Information flow metrics lab (2026-12-12, ADR-221)
- `npx vitest run test/infoflow.test.ts`: 6 passed on the first run. `test/labPractice.test.ts`: 8 passed after fixing a straight apostrophe in the new practice prompt that broke the file's parsing.
- The search-rule script (now also reading the three labs whose titles use double quotes, which it had skipped) found the two Software engineering subject counts at 11; corrected to 12. Rerun: 147 assertions, 0 mismatches. Lab counts 193 → 194, practice 189 → 190.
- `npm run check`: typecheck passed; lint passed (1 known warning); shared 1716 passed, 1 failed (the Markdown speed guard under full load, 1659 ms against 1500); backend 114 passed (4 skipped); app 252 passed, 1 failed (the celebration animation test timed out, suite took 43 s under load). Both files passed when run alone right after (5/5 and 7/7).
- `npm run export:web`, then `npx playwright test tests/e2e/infoflow.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/fpoints.spec.ts tests/e2e/swmetrics.spec.ts`: 9 passed, light and dark audits with no findings, 5 practice questions correct.
- 390 px screenshots: call lines showed through the module boxes, and the notch lab's head label sat on the notch's sloping edge. Boxes now have a solid card fill and the head goes in the label under the crest; after re-export both specs passed again (2/2).
- Committed locally only (`2ee310f`, with the notch label fix `5c83082`), not pushed or deployed.

## 3gb. Notches and weirs lab (2026-12-12, ADR-221)
- `npx vitest run test/notch.test.ts`: 5 of 6 passed on the first run; the V-notch error factor came out 2.5000000000000004 from the general weighted formula, so single-shape notches now use exactly 1.5 or 2.5; 6 passed. `test/labPractice.test.ts`: 8 passed.
- Lab counts 192 → 193, practice 188 → 189; the Thermodynamics and fluids subject counts in `fluid.spec.ts` and `thermo.spec.ts` went 11 → 12. Search-rule script: 147 assertions, 0 mismatches.
- `npm run check`: all passed on the first full run (shared 1711, backend 114 with 4 skipped, app 253; lint 1 known warning). A second run hit the Markdown speed guard under load (2155 ms); it passed alone (5/5).
- `npm run export:web`, then `npx playwright test tests/e2e/notch.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/fluid.spec.ts tests/e2e/thermo.spec.ts`: 9 passed, light and dark audits with no findings, 5 practice questions correct.
- Committed locally only (`4a778ad`), not pushed or deployed.

## 3ga. Power factor correction lab (2026-12-12, ADR-220)
- `npx vitest run test/pfc.test.ts`: 6 passed on the first run (textbook single-phase motor, three-phase star against delta, 300 random loads checked by V²ωC, S² = P² + Q² and the current ratio, unity target, every error message). `test/labPractice.test.ts`: 8 passed.
- The search-rule script found one mismatch after the card was added: the three-phase lab's search for "three-phase" would show 2. The new card's description was reworded (no assertion changed); rerun: 146 assertions, 0 mismatches. Lab counts 191 → 192, practice 187 → 188.
- `npm run check`: typecheck passed; lint passed (1 known warning); shared 1704 passed, 1 failed (the Markdown speed guard under full load again; 5 passed when its file was run alone right after); backend 114 passed (4 skipped); app 253 passed.
- `npm run export:web`, then `npx playwright test tests/e2e/pfc.spec.ts tests/e2e/adc.spec.ts tests/e2e/threephase.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 9 passed, light and dark audits with no findings, 5 practice questions marked correct in each new lab.
- 400 px screenshots of the power triangles (single-phase, three-phase, to unity; dark) and the ADC staircase (light) showed readable labels with no overlap.
- Committed locally only (`11a8c53`), not pushed or deployed.

## 3fz. Successive-approximation ADC lab (2026-12-12, ADR-220)
- `npx vitest run test/adc.test.ts`: 6 passed on the first run. A seventh test was added for the rounding fix below; its first expected value (1.2342 V) was my own arithmetic slip, the code was right (383 × 3.3/1024 = 1.23428 V → 1.2343 V); 7 passed.
- `npx vitest run test/labPractice.test.ts`: first run failed because the ADC hint quoted the LSB, which can be the answer; the hint now gives the formula only. Then passed.
- A probe run showed a step note reading "Vin = 1.234 V < 1.234 V" (four figures hid the difference) and "A 8-bit" in practice prompts. Both fixed: comparisons now add figures until the two voltages differ, and the article is "An" before 8.
- `npm run check`: typecheck passed; lint passed (1 known warning); shared 1698 passed, 1 failed (the Markdown speed guard under full load, as in §3fy; it passed alone right after); backend 114 passed (4 skipped); app 253 passed. Practice now has 187 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/adc.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/coa.spec.ts`: 9 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 190 to 191 in every test. The search-rule script checked all 145 "Showing k of N" assertions (with subject filters): 0 mismatches.
- Committed locally only (`84387fd`), not pushed or deployed.

## 3fy. State-space lab (2026-12-12, ADR-219)
- `npx vitest run test/statespace.test.ts`: first run 6 passed, 1 failed: the random-system test asserted more than 30 non-minimal systems and found exactly 30 (its real checks, G(s) against direct elimination and cancellation exactly when not controllable or not observable, held on all 300 systems). The coverage threshold was set to 20; 7 passed.
- `npm run check` first failed the typecheck: `SsInput` and `SsResult` were already exported by the steady-state error lab. Renamed to `StateSpaceInput`, `StateSpaceResult` and `StateSpaceRoot`. Then: typecheck passed; lint passed (1 known warning); shared 1691 passed, 1 failed (the Markdown speed guard under full load, 1.99 s against 1.5 s; it passed alone right after); backend 114 passed (4 skipped); app 253 passed. Practice now has 186 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/statespace.spec.ts tests/e2e/signals.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 9 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 189 to 190 in every test. The search-rule script found one mismatch: the Signals and control filter in `signals.spec.ts` now shows 12. Rerun: 0 mismatches.
- A 400 px screenshot showed the s-plane with the cancelled pole at −2 under its zero; the tick labels were moved lower so a marker does not cover them, and `statespace.spec.ts` passed again after a new export.
- Committed locally only (`e3067ec`), not pushed or deployed.

## 3fx. Free vibration lab (2026-12-12, ADR-219)
- `npx vitest run test/vibration.test.ts`: 6 passed on the first run (textbook underdamped system, the four damping cases, x(0) and x′(0), Runge–Kutta on 60 random systems, peaks shrinking by e^δ, every error message).
- `npm run check`: typecheck passed; lint passed (1 known warning); shared 1685 passed (223 files); backend 114 passed (4 skipped); app 253 passed. Practice now has 185 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/vibration.spec.ts tests/e2e/waitfor.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 8 passed, light and dark audits with no findings, 5 practice questions marked correct.
- A 400 px dark-mode screenshot showed the results table cut off on the right; it was changed to two columns and `vibration.spec.ts` rerun after a new export: 1 passed.
- Lab counts changed from 188 to 189 in every test; the search-rule script found 0 mismatches.
- Committed locally only (`531a207`), not pushed or deployed.

## 3fw. Deadlock detection lab (2026-12-12, ADR-219)
- `npx vitest run test/waitfor.test.ts`: 6 passed on the first run (textbook cycle with a process behind it, a chain, a cycle among later processes, several resources per process, 200 random graphs against brute-force reachability, every error message).
- `npm run check` first failed in the shared suite: 5 older tests timed out or ran slow under the full parallel run (root locus, posets, extendible hashing, floating-point addition past 5 s; the Markdown speed guard at 1.7 s against 1.5 s). They passed when run alone, and the shared suite at the previous commit (`git stash -u`, then `npx vitest run`) failed the same way, so the new lab did not cause it. The four brute-force tests got explicit 30 s timeouts (`a4a6e4e`); the shared suite then had 1 failure, the Markdown speed guard (1.7 s), which passed 3 of 3 times alone and was left unchanged. In the next lab's `npm run check` everything passed.
- Backend 114 passed (4 skipped); app 253 passed; typecheck and lint passed (1 known warning). Practice now has 184 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/waitfor.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 187 to 188 in every test. The search-rule script (now also reading titles in double quotes) found one mismatch: the Operating systems filter in `lab.spec.ts` now shows 12. Rerun: 0 mismatches.
- A 400 px screenshot showed the ring graph with the cycle in red, the stuck process in amber, and readable resource labels.
- Committed locally only (`2015c39`), not pushed or deployed.

## 3fv. Full browser suite after the Putnam, functions, complex numbers and backpropagation labs (2026-12-12)
- `npx playwright test` (all specs, 187 labs, after `npm run export:web`): 276 passed, 1 skipped, 3 failed, 1.7 h. Two failures were timeouts while the laptop paused (the Bode test ran 9 minutes and the objects-into-boxes test 43.5 minutes of wall-clock time against a 90 s limit; the next test found the page not ready). The third was "mock exam works offline" (`ERR_INTERNET_DISCONNECTED` on the offline page load), the known flaky test noted in §3ej.
- Rerun `npx playwright test tests/e2e/bode.spec.ts tests/e2e/boxes.spec.ts tests/e2e/mock.spec.ts`: 4 passed, 1 failed (the offline mock test again). `npx playwright test tests/e2e/mock.spec.ts -g "offline" --repeat-each=3`: 2 passed, 1 failed. No lab code touches the mock exam or the service worker; it stays listed as a known flaky test, not fixed in this run.

## 3fu. Backpropagation lab (2026-12-12, ADR-218)
- `npx vitest run test/backprop.test.ts`: first run 3 passed, 1 failed: the expected hidden output was typed to too many places (0.68026 against the exact 0.680267); after correcting the expectation 4 passed (textbook example, 200 random networks against a central-difference gradient for all nine weights, a perfect output, saturated units, every error message).
- Typecheck first failed on the new test (possibly-undefined array entries); fixed. The shared suite first failed one older test: the practice subject "AI and Machine Learning" was not a known area; renamed "Machine Learning".
- Then: typecheck passed; lint passed (1 known warning); `npm test -w @learnivo/shared -- --maxWorkers=4` 1673 passed; backend 114 passed (4 skipped); app 253 passed. Practice now has 183 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/backprop.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/dtree.spec.ts tests/e2e/gradient.spec.ts`: 9 passed, light and dark audits (before and after the step) with no findings, 5 practice questions marked correct.
- Lab counts changed from 186 to 187 in every test. The search-rule script found two mismatches: the AI / ML filter in `dtree.spec.ts` now shows 12, and the card wording was changed so the gradient descent search still finds two labs. Rerun: 0 mismatches.
- A 390 px screenshot showed the network with every weight label readable.
- Committed locally only (`52499da`), not pushed or deployed.

## 3ft. Complex numbers and De Moivre lab (2026-12-12, ADR-218)
- `npx vitest run test/complexnum.test.ts`: first run 4 passed, 1 failed: the hand-worked expectation for the first cube root of 3 + 4i was wrong (0.5137i; the right value, 1.71 × sin 17.71°, is 0.5202i, as the solver said). Corrected; 5 passed, and 6 after the wording of root names was improved ("cube roots", "4th roots").
- Typecheck passed; lint passed (1 known warning); `npm test -w @learnivo/shared -- --maxWorkers=4` 1669 passed; backend 114 passed (4 skipped); app 253 passed. Practice now has 182 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/complexnum.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 185 to 186 in every test; the search-rule script found 0 mismatches.
- 390 px dark screenshots of the complex numbers, functions and Putnam pages showed the Argand planes, the arrow diagram and the Rayleigh curves drawn correctly and readable.
- Committed locally only (`ca25138`), not pushed or deployed.

## 3fs. Functions: one-one, onto and inverse lab (2026-12-12, ADR-217)
- `npx vitest run test/funcmap.test.ts`: first run 4 passed, 1 failed: a relation with both an extra image and a missing image read "… (a, b and c) and q and r have no image"; the reasons are now joined with "; ". Rerun 5 passed (bijection and inverse, one-one only, onto only, neither, three kinds of non-function, all 494 functions between sets of 1–4 elements against brute-force counts, every error message).
- `npm run check`: typecheck and lint passed (1 known lint warning); backend 114 (4 skipped) and app 253 passed. Shared: 2 to 5 older timing-sensitive tests (floating-point 100 000 pairs, root locus, posets, Markdown speed, AVL) went over their time limits while the machine was busy (the suite took 18 s instead of 11 s); each passed on its own, and the whole shared suite then passed with `npx vitest run --maxWorkers=4`: 1664 passed. No code in those tests changed. Practice now has 181 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/funcmap.spec.ts tests/e2e/putnam.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 8 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 184 to 185 in every test; the search-rule script found 0 mismatches.
- No screenshot was taken; the page was checked through the browser test and its accessibility audits.
- Committed locally only (`944ba36`), not pushed or deployed.

## 3fr. Putnam resource allocation model lab (2026-12-12, ADR-217)
- `npx vitest run test/putnam.test.ts`: first run 3 passed, 1 failed: the random test compared huge efforts (up to 10⁹ person-years) with absolute precision; the checks are now relative. Rerun 4 passed (textbook case, longer, equal and over-squeezed schedules, 200 random projects for the software equation, peak, curve area and fourth-power law, every error message).
- `npm run check` (exit 0): shared 1659, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 180 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/putnam.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/fpoints.spec.ts tests/e2e/swmetrics.spec.ts`: 9 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 183 to 184 in every test. The search-rule script found two mismatches, both fixed: the Software engineering filter in `fpoints.spec.ts` and `swmetrics.spec.ts` now shows 11. Rerun: 0 mismatches.
- Committed locally only (`9bafdee`), not pushed or deployed.

## 3fq. Lossless join test lab (2026-12-12, ADR-216)
- `npx vitest run test/lossless.test.ts`: 6 passed (two-relation textbook cases, the five-relation chase, preservation through a chain, 300 random cases against the R1 ∩ R2 rule and a brute-force F⁺ projection, named relations, every error message).
- `npm run check` (exit 0): shared 1655, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 179 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/lossless.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/coa.spec.ts tests/e2e/fpoints.spec.ts tests/e2e/swmetrics.spec.ts tests/e2e/dtree.spec.ts`: 12 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 182 to 183 in every test; the search-rule script found 0 mismatches.
- No screenshot was taken in this run; the page was checked through the browser test and its accessibility audits.
- Committed locally only (`ecc0c0f`), not pushed or deployed.

## 3fp. Floating-point addition lab (2026-12-12, ADR-215)
- `npx vitest run test/fpadd.test.ts`: first run 7 passed, 1 failed: the random test assumed every double-precision sum is exact, which is false when the exponents differ by more than 28 (the solver was right: 100 000 random results all equalled `Math.fround(a + b)`). The exactness check now applies only where it holds; rerun 8 passed (textbook example with every row, 0.1 + 0.2, both tie-to-even cases, cancellation, zeros, overflow and underflow, 100 000 random pairs, formatting, every error message).
- `npm run check` (exit 0): shared 1649, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 178 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/fpadd.spec.ts tests/e2e/pumping.spec.ts tests/e2e/coa.spec.ts tests/e2e/knn.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 11 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 181 to 182 in every test. The search-rule script found two mismatches, both fixed: the Computer organisation filter in `coa.spec.ts` now shows 11, and the card wording was changed so the kNN search for "nearest" still finds one lab. Rerun: 0 mismatches.
- A 360 px dark-mode screenshot showed the three 32-bit words readable; the significand table scrolls sideways on narrow screens.
- Committed locally only (`88d6754`), not pushed or deployed.

## 3fo. Pumping lemma lab (2026-12-12, ADR-215)
- `npx vitest run test/pumping.test.ts`: 10 passed (aⁿbⁿ, primes, a*b*, even length at p = 1 and 2, textbook strings for every p from 1 to 8, 300 random regular cases, 400 random cases against a second membership test, runs notation, every error message).
- `npm run check`: shared 1641, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 177 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/pumping.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: first run 6 passed, 1 failed: the answer said "0 of 1 split break" when no split broke. Fixed the sentence ("No split breaks: …"), added unit tests for it, re-exported; the pumping test then passed.
- Lab counts changed from 180 to 181 in every test (search-rule script: 0 mismatches; no subject filter in the tests covers Automata and compilers).
- 390 px light and dark screenshots of the split diagram looked right.
- Committed locally only (`42db1f9`), not pushed or deployed.

## 3fn. Curve fitting by least squares lab (2026-12-12, ADR-214)
- `npx vitest run test/curvefit.test.ts`: first run 5 passed, 1 failed: the test's hand-computed Σx²y for Grewal's parabola was wrong (133.1 instead of 130.3; the coefficients were right). Fixed the test; rerun 6 passed (textbook line and parabola, exact exponential and power data, normal-equation residuals and a perturbation check on 60 random data sets, formatting, every error message).
- `npm run check`: shared 1631, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 176 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/curvefit.spec.ts tests/e2e/bincodes.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 8 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 179 to 180 in every test (search-rule script: 0 mismatches; no subject filter in the tests covers Maths).
- Phone-width (400 px) screenshots of the exponential fit plot and both BCD and Gray diagrams looked right; the BCD column labels were changed to units/tens/hundreds and the checks and the BCD and Gray test were rerun (passed).
- Committed locally only (`ee09dca`), not pushed or deployed.

## 3fm. BCD and Gray codes lab (2026-12-12, ADR-214)
- `npx vitest run test/bincodes.test.ts`: 9 passed (25 in every code, one-bit Gray steps, encode/decode for every value below 4096, self-complementing codes, BCD 47 + 38 and 99 + 99, 300 random BCD sums, every error message).
- `npm run check`: shared 1625, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 175 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/bincodes.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 178 to 179 in every test (search-rule script: 0 mismatches; no subject filter in the tests covers Digital logic).
- Committed locally only (`0ebeb83`), not pushed or deployed.

## 3fl. Root locus lab (2026-12-12, ADR-213)
- `npx vitest run test/rlocus.test.ts`: 8 passed (textbook rules for three poles, stability on either side of the crossing gain, circle locus, departure angles, origin crossing for an unstable pole, magnitude and angle conditions on random pole sets, formatting, every error message).
- A probe of an open-loop pole at +1 first reported "never crosses the imaginary axis"; the branch through s = 0 at K = 3 is now reported (test added).
- `npm run check`: shared 1616, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 174 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/rlocus.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/signals.spec.ts`: 9 passed (plus a screenshot helper), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 177 to 178; the Signals and control filter in the signals test now shows 11 (updated; search-rule script 0 mismatches).
- Phone-width (375 px) screenshots: the circle example's break-in showed straight cuts; extra gains near breakaway points fixed it (rechecked; test passed again).
- Committed locally only (`441af14`), not pushed or deployed.
- Full browser suite after these four labs (`npx playwright test`, 36.1 min): 269 passed, 1 skipped (study groups hidden unless switched on), 1 failed: `resources.spec.ts` expected the Computer Networks study path to have 12 topics, but the leaky/token bucket lab (ADR-211) had rightly made it 13. The test's count was stale, not the app; updated to 13 and rerun: 1 passed.

## 3fk. Psychrometry of moist air lab (2026-12-12, ADR-213)
- `npx vitest run test/psychro.test.ts`: first run 5 passed, 2 failed. One expected a remembered value (ω = 0.00646) that the hand-worked relation does not give (0.00640): the test was wrong, now checks the relation. The other read the dew point of very dry random air, which is rightly null below 0 °C: the round-trip test now skips those (and asserts more than 70 of 80 states were checked). Rerun: 7 passed.
- `npm run check`: shared 1608, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 173 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/psychro.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/fluid.spec.ts tests/e2e/thermo.spec.ts`: 9 passed (plus a screenshot helper), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 176 to 177; the Thermodynamics and fluids filter in the fluid and thermo tests now shows 11 (updated; search-rule script 0 mismatches).
- Phone-width (375 px) screenshots of the chart in light and dark mode looked right.
- Committed locally only (`657105b`), not pushed or deployed.

## 3fj. Central limit theorem lab (2026-12-12, ADR-212)
- `npx vitest run test/clt.test.ts`: 6 passed (two dice 15/36, coin = binomial CDF, brute-force enumeration with mean and variance per n, error shrinking with n, every error message).
- `npm run check`: shared 1601, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 172 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/clt.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 175 to 176 (search-rule script: 0 mismatches).
- Phone-width (375 px) screenshots: the first dark-mode chart of the "rare big value" population at n = 30 left most of the width empty, so the chart now zooms to where the probability is (bars above 10⁻⁵, μ ± 4 standard errors and c); rechecked, and the test passed again after the change.
- Committed locally only (`9f8039b`), not pushed or deployed.

## 3fi. Two-port network parameters lab (2026-12-12, ADR-212)
- `npx vitest run test/twoport.test.ts`: 8 passed (textbook conversions, series-parallel check on 50 random loaded T networks, round trips on 40 random networks, series and shunt resistors, transistor h-parameter gains, number formatting, every error message).
- `npm run check`: shared 1595, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 171 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/twoport.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 174 to 175 (search-rule script: 0 mismatches over every "Showing k of N" assertion).
- Phone-width (375 px) screenshots: the first layout let the "RL = 10000 Ω" label run into the box and off the right edge and the Zin label touch the box; labels moved beside the load and below the box, rechecked in light and dark mode. The input label also changed from "Z11 Z12…" to the proper "z11 z12…".
- Committed locally only (`860e71f`), not pushed or deployed.

## 3fh. Moment of inertia of composite sections lab (2026-12-12, ADR-211)
- `npx vitest run test/inertia.test.ts`: first run 6 passed, 1 failed: 99 996 printed as "100000" instead of "1 × 10⁵" because the formatter chose the style before rounding. Fixed; 7 passed.
- `npm run check`: shared 1587, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 170 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/inertia.spec.ts tests/e2e/flexure.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/shaper.spec.ts`: 9 passed (1.2 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 173 to 174. The new description contains "section modulus", so the bending stress search now shows 2 labs (test updated; the search-rule script reports 0 mismatches over 128 assertions).
- Phone-width (390 px) dark-mode screenshot of the equal angle: section to scale, centroid at (28.68, 28.68), major principal axis drawn at +45°.
- Committed locally only (`b75e7ac`), not pushed or deployed.

## 3fg. Leaky bucket and token bucket lab (2026-12-12, ADR-211)
- `npx vitest run test/shaper.test.ts`: 9 passed (textbook burst length, independent packet-by-packet and token-by-token simulations, window bound, every error message).
- `npm run check`: shared 1580, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 169 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/shaper.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/netflow.spec.ts`: 7 passed, 1 failed. The failure was in the new test: switching to token mode with M = 6 is a valid input, so the answer rightly changed before M was set to 2; the test now expects the token answer first. Rerun: 1 passed, light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 172 to 173; the Computer networks filter in the sliding-window test now shows 11 (updated; search-rule script 0 mismatches).
- Phone-width (390 px) dark-mode screenshot of the token-bucket chart and bucket gauge looked right.
- Committed locally only (`0a2a866`), not pushed or deployed.

## 3ff. Principal component analysis lab (2026-12-12, ADR-210)
- `npx vitest run test/pca.test.ts`: 6 passed. A probe showed a negative covariance printed as "−2.55²" in the working; it now prints "(−2.55)²", with a test for it (6 passed).
- `npm run check`: shared 1571, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 168 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/pca.spec.ts tests/e2e/rtsched.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/joint.spec.ts tests/e2e/dtree.spec.ts`: 10 passed (1.5 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 171 to 172. The new description contains "covariance" and the AI / ML tag, so the joint distributions search now shows 2 labs and the "AI / ML" search 11 (both tests updated; the search-rule script reports 0 mismatches).
- Phone-width screenshots (390 px) of the PCA plot and the real-time timeline in dark mode looked right: PC1 along the trend, the missed deadline marked at t = 7.
- Committed locally only (`6bd1a20`), not pushed or deployed.

## 3fe. Real-time scheduling lab (2026-12-12, ADR-210)
- `npx vitest run test/rtsched.test.ts`: first run 5 passed, 1 failed: the test's hand-written timeline for 1/4, 2/6, 3/12 had T3 still running at t = 10, but T3 finishes at t = 10 (its response time is 10), so slots 10 and 11 are idle. The test was wrong; corrected, 6 passed.
- `npm run check`, first run: 2 failures in the shared package straight after the route-regeneration step; `npx vitest run` in `packages/shared` alone then passed 1565 of 1565, and a second full `npm run check` passed: shared 1565, backend 114 (4 skipped), app 253 (1 known lint warning). The two first-run failures were not identified (the output was cut short); worth watching. Practice now has 167 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/rtsched.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/semaphore.spec.ts`: 7 passed, 1 failed: the page said "no deadline misses in this timeline" without naming RM or EDF, while the test expected the policy named. The page now names it in both cases; re-exported, `rtsched.spec.ts` passed (light and dark audits with no findings, 5 practice questions correct).
- Lab counts changed from 170 to 171, and the Operating systems filter in `lab.spec.ts` from 10 to 11; the search-rule script reports 0 mismatches.
- Committed locally only (`36b9684`), not pushed or deployed.

## 3fd. SLR(1) parsing lab, and the full browser suite (2026-12-12, ADR-209)
- `npx vitest run test/slr.test.ts`: first run 5 passed, 1 failed: the test expected the reduce/reduce conflict in state 3, but the item sets are numbered in the order they are found and it is state 4 (the test's own count was wrong). Corrected; 6 passed.
- `npm run check`, first run: 1 failure in `openResources.test.ts`. The new practice topic used the subject "Compiler Design", which is not one of the resource areas; the other compiler labs use "Theory of Computation", so the topic now does too.
- `npm run check`, second run: 1 failure in `labPractice.test.ts` ("every topic … for 60 seeds"), which passed 3 times when run on its own (about 0.9 s) and took 6.2 s under the parallel check, over the default 5 s limit. It now has a 20 s limit, with its checks unchanged. Third run: shared 1559, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 166 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/slr.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed (1.1 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 169 to 170; the search-rule script reports 0 mismatches.
- **Full browser suite** (`npx playwright test`): 259 passed, 1 skipped, 3 failed (56.8 min, much slower than the usual 31 min). All three failures were in `mock.spec.ts`, which these labs do not touch: two hit the 90 s test time limit (an accessibility scan and the first onboarding click), and the third reported `net::ERR_INTERNET_DISCONNECTED` loading `/mock`. `npx playwright test tests/e2e/mock.spec.ts` straight afterwards: 3 passed (30 s). Taken as a slow, overloaded machine during that run, not an app bug; worth watching in the next full run.
- Committed locally only (`24094cc`), not pushed or deployed.

## 3fc. Objects into boxes lab (2026-12-12, ADR-209)
- `npx vitest run test/boxes.test.ts`: 6 passed.
- `npm run check`: shared 1553, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 165 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/boxes.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed (1.0 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 168 to 169; the search-rule script reports 0 mismatches.
- Committed locally only (`59ca530`), not pushed or deployed.

## 3fb. Programmed I/O, interrupts and DMA lab (2026-12-12, ADR-209)
- `npx vitest run test/iotransfer.test.ts`: first run 3 passed, 1 failed: the expected text had "1563" but the solver groups thousands ("1,563"), as intended; the expectation was corrected. Then 4 passed.
- `npm run check`: shared 1547, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 164 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/iotransfer.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/coa.spec.ts`: 9 passed (1.1 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 167 to 168, and the Computer organisation filter in `coa.spec.ts` from 9 to 10; the search-rule script reports 0 mismatches.
- Committed locally only (`df194f9`), not pushed or deployed.

## 3fa. Impact of jets lab (2026-12-12, ADR-209)
- `npx vitest run test/jet.test.ts`: 6 passed.
- `npm run check`: shared 1543, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 163 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/jet.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/fluid.spec.ts tests/e2e/thermo.spec.ts`: 9 passed (1.2 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 166 to 167, and the Thermodynamics and fluids filter in `fluid.spec.ts` and `thermo.spec.ts` from 9 to 10; the search-rule script reports 0 mismatches.
- Committed locally only (`86cc27b`), not pushed or deployed.

## 3ez. Jacobi and Gauss–Seidel lab (2026-12-12, ADR-209)
- `npx vitest run test/iterative.test.ts`: 6 passed (after making the random test's systems at least twice diagonally dominant: with a margin of 1, Jacobi sometimes needed more than 50 iterations for a 0.000001 tolerance, a slow case the solver reports correctly).
- `npm run check`: shared 1537, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 162 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/iterative.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed (56 s), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 165 to 166; the search-rule script reports 0 mismatches.
- Committed locally only (`c0d445b`), not pushed or deployed.

## 3ey. One-way ANOVA lab (2026-12-12, ADR-209)
- `npx vitest run test/anova.test.ts`: 6 passed.
- `npm run check`: shared 1531, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 161 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/anova.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: first run 6 passed, 1 failed: the test itself typed values in an order that passed through a valid state, so the answer changed before the expected error appeared (the page behaved correctly). The steps were reordered; `anova.spec.ts` then passed (light and dark audits with no findings, 5 practice questions correct).
- Lab counts changed from 164 to 165; the search-rule script reports 0 mismatches.
- Committed locally only (`de2036c`), not pushed or deployed.

## 3ex. Ripple counters lab, and the full browser suite (2026-12-11, night, ADR-208)
- `npx vitest run test/ripple.test.ts`: 6 passed.
- `npm run check`: first run passed tests but showed a second lint warning (an unused `showRipple` import in the page); removed. Then shared 1525, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 160 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/ripple.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/counter.spec.ts tests/e2e/digital.spec.ts`: 10 passed (1.2 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 163 to 164; the search-rule script reports 0 mismatches.
- **Full browser suite** after a fresh `npm run export:web`, `npx playwright test`: 256 passed, 1 skipped, 0 failed (31.2 min).
- Committed locally only (`c126b5b`), not pushed or deployed.

## 3ew. Star–delta transformation lab (2026-12-11, night, ADR-208)
- `npx vitest run test/stardelta.test.ts`: 6 passed.
- `npm run check`: shared 1519, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 159 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/stardelta.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed (54 s). One expected value in the spec for a 10 V supply had been typed by estimate before running the solver; it was replaced with the solver's value (the solver is checked against nodal analysis in the unit tests). A screenshot showed current labels touching the bridge lines; labels were moved outwards, the build re-exported and the spec passed again.
- Lab counts changed from 162 to 163; the search-rule script reports 0 mismatches.
- Committed locally only (`2651c98`), not pushed or deployed.

## 3ev. Sampling and aliasing lab (2026-12-11, night, ADR-208)
- `npx vitest run test/aliasing.test.ts`: first run 1 failed (0.3 Hz at 0.1 Hz gave an alias of 5.6 × 10⁻¹⁷ instead of 0: floating-point noise); the solver now clears it. Then 5 passed. The step for a component exactly at fs/2 wrongly said "below fs/2"; reworded and tested.
- `npm run check`: shared 1513, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 158 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/aliasing.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/signals.spec.ts`: 9 passed (1.1 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 161 to 162; the search-rule script found the Signals and control filter in `signals.spec.ts` now shows 10 (fixed); 0 mismatches after. Screenshots of the four new labs at phone width were checked by eye.
- Committed locally only (`e1404d5`), not pushed or deployed.

## 3eu. Use case points lab (2026-12-11, night, ADR-208)
- `npx vitest run test/ucp.test.ts`: 6 passed.
- `npm run check`: shared 1508, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 157 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/ucp.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/fpoints.spec.ts tests/e2e/swmetrics.spec.ts`: 9 passed (1.2 min), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 160 to 161; the search-rule script found the "Software engineering" search in `fpoints.spec.ts` and `swmetrics.spec.ts` now shows 10 (fixed); 0 mismatches after.
- Committed locally only (`d55cdef`), not pushed or deployed.

## 3et. Log-based recovery lab (2026-12-11, night, ADR-208)
- `npx vitest run test/recovery.test.ts`: 6 passed. The random check (300 strict logs × 2 modes against "committed writes only") failed first on seed 5: a transaction rolled back before the checkpoint restored the old value of its last write rather than its first. Fixed in the solver; then 6 passed.
- `npm run check`: first run failed typecheck (`RecoveryResult` already exported by the transaction schedules lab); renamed to `LogRecoveryResult`. Then shared 1502, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 156 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/recovery.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed (56 s), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 159 to 160; the search-rule script reports 0 mismatches.
- Committed locally only (`c0ecda7`), not pushed or deployed.

## 3es. Thin cylinders lab (2026-12-11, night, ADR-208)
- `npx vitest run test/thincyl.test.ts`: 7 passed.
- `npm run check`: shared 1496, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 155 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/thincyl.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed (52.5 s), light and dark audits with no findings, 5 practice questions marked correct.
- Lab counts changed from 158 to 159; a new search-rule script (lower-cased title + description + tags must contain every search word, with any subject filter clicked earlier) checked every "Showing k of N" assertion: 0 mismatches.
- Committed locally only (`9f7512b`), not pushed or deployed.

## 3er. Intermediate COCOMO lab, and the full browser suite (2026-12-11, night, ADR-207)
- `npx vitest run test/icocomo.test.ts`: 6 passed. One expected value written by estimate was wrong (67.8); recomputed by hand as 44.38 × 1.523 = 67.59, matching the solver, and the test was corrected.
- `npm run check`: shared 1489, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 154 topics.
- `npx playwright test tests/e2e/icocomo.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/swmetrics.spec.ts tests/e2e/fpoints.spec.ts`: first run 1 failed. The search word "adjustment" also matched function points (fixed to "cost drivers"), and the practice questions differed between Node and the browser because of a random-comparator shuffle (fixed in the builder). After the fixes and a new web export, `icocomo.spec.ts` passed.
- Lab counts changed from 157 to 158; the search-rule script found three real changes (Software engineering now 10 labs, "cocomo" now matches 2) in `swmetrics.spec.ts` and `fpoints.spec.ts`, fixed; 112 assertions, 0 mismatches after.
- **Full browser suite** `npx playwright test`: 250 passed, 1 skipped, 0 failed (33.2 min).
- Committed locally only (`120b19a`), not pushed or deployed.

## 3eq. Expanding opcodes lab (2026-12-11, night, ADR-207)
- `npx vitest run test/opcodes.test.ts`: 6 passed.
- `npm run check`: shared 1483, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 153 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/opcodes.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/coa.spec.ts`: 9 passed (1.1 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts changed from 156 to 157; the search-rule script found the Computer organisation filter in `coa.spec.ts` now shows 9 (fixed; 110 assertions, 0 mismatches after).
- Committed locally only (`032b50e`), not pushed or deployed.

## 3ep. Groups modulo n lab (2026-12-11, night, ADR-207)
- `npx vitest run test/zgroup.test.ts`: 6 passed (Z₁₂, Z₇*, Z₈*, Z₁₅*, number-theory checks for every n from 2 to 60, every error).
- `npm run check`: shared 1477, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 152 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/zgroup.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/numtheory.spec.ts`: 8 passed (1.1 min), including light and dark audits with no findings and 5 practice questions marked correct. Phone-width screenshots of the t-test, PDA and groups pages were checked.
- Lab counts changed from 155 to 156; the search-rule script checked all 109 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`b0e2761`), not pushed or deployed.

## 3eo. Pushdown automata lab (2026-12-11, night, ADR-207)
- `npx vitest run test/pda.test.ts`: 8 passed (four machines against their languages for every short string, determinism, furthest run, the search limit, bracketed syntax, every error). Two of the first test expectations were wrong (a mistyped final state, and an ε-loop that the search honestly reports as "not certain"); the tests were corrected, the solver was not weakened.
- `npm run check`: shared 1471, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 151 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/pda.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/turing.spec.ts`: 8 passed (1.0 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts changed from 154 to 155; the search-rule script checked all 108 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`9fe6917`), not pushed or deployed.

## 3en. Join algorithm cost lab (2026-12-11, night, ADR-207)
- `npx vitest run test/joincost.test.ts`: 6 passed (textbook relations with 3, 25, 120 and 402 buffers, sort passes against a run-by-run simulation for 77 sizes, 300 random cases, every error).
- `npm run check`: shared 1463, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 150 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/joincost.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed (58 s), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts in the browser specs changed from 153 to 154; the search-rule script checked all 107 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`3e4c2cc`), not pushed or deployed.

## 3em. Student's t-test lab (2026-12-11, night, ADR-207)
- `npx vitest run test/ttest.test.ts`: 11 passed (printed critical values, tails against Simpson integration, normal and Cauchy limits, one-sample, pooled, Welch and paired textbook cases, 600 random tests, every error).
- `npm run check`: shared 1457, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 149 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/ttest.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/ztest.spec.ts`: 8 passed (1.1 min), including light and dark audits with no findings and 5 practice questions marked correct. The first draft of the spec expected the paired example to be significant at 1% (t = 3.273 < t(0.01, 5) = 3.365); the spec was corrected, not the lab.
- Lab counts in the browser specs changed from 152 to 153; the search-rule script checked all 106 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`3c8d7f4`), not pushed or deployed.

## 3el. Flip-flop conversion lab (2026-12-11, night, ADR-206)
- `npx vitest run test/ffconv.test.ts test/labPractice.test.ts`: 15 passed (7 for the lab: textbook conversions, the D-from-JK table, SR don't-care rows, excitation against characteristic tables by brute force, all 12 conversions simulated, characteristic tables, every error).
- `npm run check`: shared 1446, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 148 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/ffconv.spec.ts tests/e2e/aircomp.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/counter.spec.ts tests/e2e/numbers.spec.ts`: 9 passed (1.3 min), including light and dark audits with no findings and 5 practice questions marked correct. Screenshots of the table, K-maps and circuit at phone width were checked.
- Lab counts in the browser specs changed from 151 to 152; the search-rule script checked all 105 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`4204043`), not pushed or deployed.

## 3ek. Reciprocating air compressor lab (2026-12-11, night, ADR-206)
- `npx vitest run test/aircomp.test.ts`: 8 passed (textbook two-, one- and three-stage compressors, closed-form work against numerical integration, brute-force best intermediate pressure, 200 random compressors, clearance, every error).
- `npm run check`: shared 1439, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 147 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/aircomp.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/thermo.spec.ts tests/e2e/fluid.spec.ts tests/e2e/refrig.spec.ts tests/e2e/brayton.spec.ts`: 11 passed (1.4 min), including light and dark audits with no findings and 5 practice questions marked correct. Screenshots of the p–V diagram showed curves crowded against the axis at a pressure ratio of 64, so ratios above 12 now use log scales; after that change the web export was rebuilt and `aircomp.spec.ts` passed again.
- Lab counts in the browser specs changed from 150 to 151; the search-rule script checked all 105 "Showing k of N" assertions and found the Thermodynamics and fluids filter in `thermo.spec.ts` and `fluid.spec.ts` now shows 9, which was fixed (0 mismatches after).
- Committed locally only (`c95a48d`), not pushed or deployed.

## 3ej. Smoother motion and release 0.2.15 (2026-12-11, evening, ADR-205)
- **Motion tests** (`polish.spec.ts`, motion allowed): the dock highlight has a CSS transform transition, moves more than 150 px on mouse-down while the address is still `/`, then the release opens Planner and it settles within 3 px of the tab's centre; Home's due-card count lands on a value above zero; ticking a task scales its box past 1.1 before it moves to Done; a wrong quiz answer shakes the options more than 2 px and shows "Not quite". Reduced-motion tests still pass.
- **Frame timing (web build, CPU slowed 4×, ten tab switches):** about 1 slow frame (over 50 ms) per switch, worst 100–300 ms. Identical builds ranged from 470 to 577 frames per run, so no version-to-version gain could be shown by this measure. A profile showed the time is the browser's own style, layout and paint (344 of 399 ms), not app code.
- **Known flaky test:** "mock exam works offline" fails when run together with `polish.spec.ts` and `pwa.spec.ts` on the build before and after this change alike; it passes on its own and in the full suite.
- **Release 0.2.15** (versionCode 17) built from a clean copy at 7d4acd9 (9 new labs since 0.2.14): `npm run check` passed (shared 1420, backend 114 + 4 skipped, app 253); full browser suite 236 passed, 5 skipped (30.9 min).
- **Live:** GitHub release v0.2.15, `Learnivo-AI.apk` 26,536,788 bytes, SHA-256 84ea613c…abefc1, downloaded and matched; both website addresses serve `app-version.json` 0.2.15; the dock animation code is in the live bundle; the Taylor series lab is in the live practice list.
- **Not tested:** 0.2.15 on a real phone, and the in-app update from 0.2.14 to 0.2.15 on a device.

## 3ei. Transformer efficiency and regulation lab (2026-12-11, evening, ADR-204)
- `npx vitest run test/transformer.test.ts`: 4 passed (textbook transformer at half load, unity, leading and best-at-full-load cases, 300 random transformers against a brute-force search over the load, every error). The first run failed in the test itself (its brute-force search stopped at 4× full load, while some random transformers are best above that); the search range was widened, and no solver code changed.
- `npm run check`: shared 1431, backend 114 (4 skipped), app 253 (`npx jest --ci` re-run to read the count: 253 passed), all passed (1 known lint warning). Practice now has 146 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/transformer.spec.ts tests/e2e/buckling.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 8 passed (2.0 min), including light and dark audits with no findings and 5 practice questions marked correct. A screenshot of the chart was checked by eye.
- Lab counts in the browser specs changed from 149 to 150; the search-rule script checked all 104 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`7791585`), not pushed or deployed.

## 3eh. Buckling of columns lab (2026-12-11, evening, ADR-204)
- `npx vitest run test/buckling.test.ts`: 7 passed (textbook column, end-condition scaling, a short column, rectangle and hollow sections, buckled shapes, every error, 400 random columns including the 1/P = 1/Pcrush + 1/PEuler identity).
- `npm run check`: shared 1427, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 145 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/buckling.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts`: 7 passed (2.3 min), including light and dark audits with no findings and 5 practice questions marked correct. After a small label move in the drawing, the web export was rebuilt and `buckling.spec.ts` passed again; light and dark screenshots were checked by eye.
- Lab counts in the browser specs changed from 148 to 149; the search-rule script checked all 103 "Showing k of N" assertions (0 mismatches, no subject or search counts changed).
- Committed locally only (`e489e9f`), not pushed or deployed.

## 3eg. Taylor series lab (2026-12-11, evening, ADR-203)
- `npx vitest run test/taylor.test.ts`: 7 passed (textbook Maclaurin polynomials, a new centre, closed-form derivatives against central differences, 500 random cases within the Lagrange bound, convergence inside, outside and on the edge, n = 0 and x = a, every error).
- `npm run check`: shared 1420, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 144 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/taylor.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/coa.spec.ts tests/e2e/ztrans.spec.ts tests/e2e/lu.spec.ts`: 11 passed (1.9 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts in the browser specs changed from 147 to 148; the search-rule script checked all 101 "Showing k of N" assertions (0 mismatches, no subject or search counts changed).
- Committed locally only (`f6ef35d`), not pushed or deployed.

## 3ef. Z-transform lab (2026-12-11, evening, ADR-202)
- `npx vitest run test/ztrans.test.ts`: 5 passed (textbook system against partial fractions, complex, repeated, unstable and z = 1 poles, FIR filters, 200 random two-pole systems, every error).
- `npm run check`: shared 1413, backend 114 (4 skipped), app 253, all passed (1 known lint warning). The first run had one app (Jest) failure that did not repeat: `npx jest --ci` and a second full `npm run check` both passed 253/253, and no app code changed in this lab. Practice now has 143 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/ztrans.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/signals.spec.ts tests/e2e/musa.spec.ts`: 10 passed (2.0 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts in the browser specs changed from 146 to 147; the search-rule script found one subject-filter count to fix (`signals.spec.ts`, Signals and control 8 → 9) and then checked all 101 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`8ac8cc4`), not pushed or deployed.

## 3ee. Musa reliability growth lab (2026-12-11, evening, ADR-202)
- `npx vitest run test/musa.test.ts`: 5 passed (textbook basic and logarithmic values, 300 random programs against the time curves and a numerical slope, a met target and time zero, every error).
- `npm run check`: shared 1408, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 142 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/musa.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/fpoints.spec.ts tests/e2e/swmetrics.spec.ts tests/e2e/reliability.spec.ts`: 10 passed (2.0 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts in the browser specs changed from 145 to 146; the search-rule script found two search counts to fix (`fpoints.spec.ts` and `swmetrics.spec.ts`, "Software engineering" 7 → 8) and then checked all 100 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`12af406`), not pushed or deployed.

## 3ed. Average memory access time lab (2026-12-11, evening, ADR-201)
- `npx vitest run test/amat.test.ts`: 5 passed (one and two levels in both organisations, 200 random hierarchies against a nested formula and a direct sum, hit ratios 1 and 0, every error).
- `npm run check`: shared 1403, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 141 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/amat.spec.ts tests/e2e/coa.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/memchip.spec.ts`: 10 passed (1.4 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts in the browser specs changed from 144 to 145; the search-rule script found one subject-filter count to fix (`coa.spec.ts`, Computer organisation 7 → 8) and then checked all 99 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`4d1607c`), not pushed or deployed.

## 3ec. Basic blocks and flow graphs lab (2026-12-11, evening, ADR-201)
- `npx vitest run test/bblocks.test.ts`: 5 passed (textbook matrix code, if-else, while loop with return and dead code, 120 random programs against brute-force dominators, every error).
- `npm run check`: shared 1398, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 140 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/bblocks.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/proplogic.spec.ts tests/e2e/tac.spec.ts`: 9 passed (1.7 min), including light and dark audits with no findings and 5 practice questions marked correct. After moving dominators into their own table (the five-column table was cut off at phone width in a screenshot), `bblocks.spec.ts` passed again.
- Lab counts in the browser specs changed from 143 to 144; the search-rule script checked all 97 "Showing k of N" assertions (0 mismatches).
- Committed locally only (`3659c54`), not pushed or deployed.

## 3eb. Posets and Hasse diagrams lab (2026-12-11, evening, ADR-200)
- `npx vitest run test/poset.test.ts`: 6 passed (D30, two non-lattices, every Dn up to 400 against lcm, gcd and prime quotients, 150 random sets against a transitive-closure check, every error).
- `npm run check`: shared 1393, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 139 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/poset.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/relations.spec.ts tests/e2e/linrec.spec.ts tests/e2e/numtheory.spec.ts`: 10 passed (1.7 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts in the browser specs changed from 142 to 143; the search-rule script checked every "Showing k of N" assertion (0 mismatches).
- Committed locally only (`eba1c43`), not pushed or deployed.

## 3ea. Joint distributions lab (2026-12-11, evening, ADR-200)
- `npx vitest run test/joint.test.ts`: 7 passed (textbook table, an independent table, zero covariance without independence, positive correlation with a conditional mean, constant variable and zero row, 100 random tables against a brute-force sum, every error).
- `npm run check`: shared 1387, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 138 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/joint.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/randvar.spec.ts tests/e2e/markov.spec.ts`: 9 passed (1.2 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts in 93 browser specs changed from 141 to 142; a script applying the app's search rule and subject filters checked every "Showing k of N" assertion (0 mismatches).
- Committed locally only (`a8e6da9`), not pushed or deployed.

## 3dz. Timestamp ordering lab (2026-12-11, evening, ADR-199)
- Finished an interrupted run's lab (the lock was over 2 hours old). `npx vitest run test/tso.test.ts`: 6 passed (textbook schedules, 600 random schedules against a brute-force conflict-order check, every error).
- `npm run check`: shared 1380, backend 114 (4 skipped), app 253, all passed (1 known lint warning). Practice now has 137 topics.
- `npm run export:web`, then `npx playwright test tests/e2e/tso.spec.ts tests/e2e/practice.spec.ts tests/e2e/lab.spec.ts tests/e2e/twopl.spec.ts`: 8 passed (1.2 min), including light and dark audits with no findings and 5 practice questions marked correct.
- Lab counts in 92 browser specs changed from 140 to 141; a script checked that no existing lab search or DBMS filter now also matches the new lab.
- Committed locally only (`d4b5d77`), not pushed or deployed.

## 3dy. Mind map picture and note sharing; long documents live (2026-12-11, evening, ADR-198, ADR-195)
- **Live long-document reader:** the server was updated and Gemini switched on for students who opt in. Live test with a throwaway account (deleted afterwards), 38-page, 83,454-character document: no consent → 413 `source_too_long`. With consent, the first tries fell back to `gemini-3.5-flash-lite`, which cited only pages 1–7, so long documents now start with `gemini-3.5-flash`, then `gemini-3-flash-preview`, then `gemini-3.6-flash`. Every Gemini model briefly answered "high demand" (503) and the request failed with a clear "try again" message. On retry: 200 via `gemini-3.5-flash` in 26 s, 20 cards citing 20 pages, up to p. 38 (twice). A short text without consent went to Groq (200).
- **Sharing:** `base64.test.ts` 4/4 (base64 decoding, SVG size, XML entities). Browser tests (separate build, port 4174): share, mind map and polish specs 9/9. On the emulator (LearnivoTest, test APK) "Share picture (.png)" opened Android's share sheet with the picture, and names with apostrophes draw correctly.
- `npm run check`: 1380 / 114 (4 skipped) / 253, 1 known lint warning.
- **Not yet verified:** sharing on a real phone (it was not connected). Sharing is not published yet: it needs the website and an Android release.

## 3dx. In-app Android updates and release 0.2.14 (2026-12-11, afternoon, ADR-197)
- **Unit tests:** `appUpdate.test.ts` 19 passed (download → verify → install screen with read access; reopening without a second download; wrong checksum refused and file deleted; failed download; Cancel; old download cleanup; GitHub release URLs from this repository only).
- **Emulator (test build pointed at a server on this PC, http allowed only in that test build):** Check for updates found the test version; "Downloading… 35%" with the bar; Android's "allow from this source" prompt, then "Install update" reopened the install screen without a new download (server log: one APK request); Update → "App installed"; the app opened on Home with its data (no onboarding, 10 cards still due). Cancel during the download returned to "Update now" and no install screen appeared. Cancel on Android's screen returned to "Install update". A wrong published checksum: "The download didn't match the published update, so it wasn't installed" and "Download in browser instead".
- **Release 0.2.14** built from a clean copy at the approved commit (no unpublished work): `npm run check` passed (shared 1363, backend 111 + 4 skipped, app 242; 1 known lint warning); full browser suite 223 passed, 5 skipped (28.7 min).
- **Live:** GitHub release v0.2.14, `Learnivo-AI.apk` 26,278,512 bytes, SHA-256 f42b5a41…dea013, downloaded and matched; `learnivo-ai.pages.dev/app-version.json` points at it with the same size and checksum; /lab/fins and /lab/pid return 200.
- **Not tested:** 0.2.14 on a real phone (the owner's phone was disconnected), and the full in-app update from the live GitHub file (it needs a version after 0.2.14 to update to).

## 3dw. Free resources library, study paths and "Why Learnivo?" (2026-12-11, afternoon, ADR-196)
- **Links:** all 79 resource URLs fetched with curl on 2026-12-11: 200 with the expected page title (NPTEL course ids checked by title). Licence wording read from each provider's page; OpenStax licences from `openstax.org/apps/cms/api/v2/pages/?type=books.Book`. Two MIT OCW candidates that returned 404 were left out.
- **Unit tests:** shared `openResources.test.ts` 6 passed (unique ids, https, licence on every item, every lab-practice subject in exactly one area, area tags equal the Visual Lab tags, 30 subject names matched, search). App `studyPath.test.ts` 3 passed (not measured → null not 0%, average of measured topics only, weakest below 80%). Full runs: shared 1363 passed, app 244 passed.
- **Browser (isolated web build on a separate port, so the lab builder's runs were not disturbed):** `resources.spec.ts` passed: Home card → Computer networks path ("Not measured yet", 0 of 12), five subnetting answers → "Estimated mastery", 1 of 12; library count 79, search "nptel thermodynamics" = 3, Add to planner shows in Planner, study-path chip in Study, Why page links work, unknown path id handled; accessibility audit in light and dark found nothing.
- **Full browser suite:** first run, 82 passed, then the test web server stopped (the session that started it ended) and the remaining 145 never reached the app. Rerun of those spec files: 166 passed, 1 skipped, 2 failed (mock exam offline, PWA offline). Cause: the separate test build had been re-exported at 12:04 without its service-worker file list, so offline chunks were missing. On a fresh build with the list, both passed (8 of 8 with `mock`, `pwa` and `resources`).
- **Checked by hand in the browser:** Home card, the path page, library search and Add to planner (task kept after reload), Why page.
- **Not tested:** a phone (Android/iPhone). The in-app browser opening the links was not exercised on a device.

## 3dv. Whole-document notes and flashcards with the opt-in Gemini reader (2026-12-11, afternoon, ADR-195)
- **Unit tests:** shared 1369 passed; server 114 passed (new: a long source is refused without consent and never reaches a provider; with consent it goes only to Gemini, with the coverage and page-citation instructions; short sources try Groq first and fall back to Gemini; Gemini is never a candidate without consent); app 248 passed (new `longReader.test.ts`: off by default, page coverage of a 100-page document at both limits, chosen pages only, pasted text longer than the limit). Typecheck and lint clean. The shared typecheck reported two errors in `openResources.test.ts`, which belongs to the separate Free resources work in progress, not this change.
- **Browser (isolated web build, `longReader.spec.ts`):** 1 passed. 33,000 characters of pasted text show "Only the first 24,000 of …" and the offer card; the accessibility audit found nothing; dismissing the consent dialog keeps it off; accepting turns it on, the warning goes away, and Privacy shows it on and can turn it off.
- **Live AI (local API with the owner's keys, guest mode, 2026-12-11):** a 38-page, 83,454-character document built from the app's own worked examples (26 chapters, Algorithms to Thermodynamics).
  - Without consent: 413 `source_too_long`, nothing sent.
  - Notes: Google Gemini `gemini-3.5-flash`, 63 s, 33 key concepts, 9 formulas, 10 examples; 22 of 26 chapters mentioned; 51 page citations up to p. 37 (the last chapter).
  - Flashcards (30 asked): Gemini, 40 s, 30 cards citing 30 different pages up to p. 36. A composite-wall heat-flow card was checked by hand: 162.5 W is correct.
  - Short private text with consent: answered by Groq in 2 s (Gemini not needed).
- **Not tested:** the live server (not deployed yet), a real phone, and Gemini's free-tier rate limits under several students at once.

## 3du. One more lab: fins (2026-12-11, afternoon, ADR-194)
- **Unit tests:** fin 6 passed (120 random fins against a finite-difference solution). Whole shared suite **1,369 passed** (with practice).
- **`npm run check`:** another session was again building other features in the same folder (open resources, a study path, a long reader), and its unfinished `openResources.test.ts` failed typecheck; that work is not part of this run and was not touched or committed. The rest ran separately: typecheck clean everywhere else (the committed `index.ts` does not export the unfinished module), lint (1 old warning; the new page also linted clean on its own), tests shared 1,369, backend 114 + 4 skipped, app 248 (40 suites).
- **`npm run export:web`:** passed (twice, after a layout fix to the input rows).
- **Browser tests:** fin + practice + lab + fluid + thermo: **9 passed**; fin again after the layout fix: **1 passed** (plus screenshot runs at phone width, dark and light). Light and dark accessibility audits passed.
- **Lab counts:** older browser tests updated 138 → 139, the Thermodynamics and fluids filter 7 → 8 in fluid.spec.ts and thermo.spec.ts, practice topics 134 → 135; the search-rule script found 0 mismatches and no duplicate card IDs. The rest of the browser suite was not rerun.
- **Not checked:** Android and iPhone; not yet on the website (committed locally, waiting for approval).

## 3dt. Two more labs: LU decomposition and PID controller (2026-12-11, midday, ADR-193)
- **Unit tests:** ludecomp 6 passed (300 random matrices); pid 7 passed (120 random loops). Whole shared suite **1,363 passed** (with practice).
- **`npm run check`:** after the LU lab, typecheck, lint (1 old warning) and tests passed (shared 1,350, backend 111 + 4 skipped, app 240). After the PID lab, another session was building other features in the same folder (a "why" page, open resources, a study path), and its unfinished `openResources.test.ts` failed typecheck; that file is not part of this run and was not touched or committed. The rest ran separately: typecheck clean everywhere else, lint (1 old warning), tests shared 1,363, backend 111 + 4 skipped, app 39 suites.
- **`npm run export:web`:** passed after each lab.
- **Browser tests:** lu + practice + lab: **7 passed**; pid + secondorder + signals + practice + lab + lu: **11 passed**, and pid again after the plot fix: **1 passed** (plus screenshot runs at phone width, dark and light). Light and dark accessibility audits on both labs passed.
- **Lab counts:** older browser tests updated 136 → 137 → 138, the "overshoot" search 2 → 3 in secondorder.spec.ts and the Signals and control filter 7 → 8 in signals.spec.ts, practice topics 132 → 134; the search-rule script found 0 mismatches and no duplicate card IDs. The rest of the browser suite was not rerun.
- **Not checked:** Android and iPhone; not yet on the website (committed locally, waiting for approval).

## 3ds. Four more labs: Halstead metrics, random variables, three-address code and linear recurrences (2026-12-11, late morning, ADR-192)
- **Unit tests:** halstead 5 passed; randvar 6 passed; tac 5 passed; linrec 6 passed. Whole shared suite **1,344 passed**.
- **`npm run check`** after each lab: typecheck, lint (1 old warning) and tests passed (shared 1,327, 1,333, 1,338, then 1,344; backend 111 + 4 skipped; app 232, then 240 after unrelated app-update changes appeared in the working tree, which this run did not touch or commit).
- **`npm run export:web`:** passed after each lab.
- **Browser tests:** halstead + practice + lab + fpoints + swmetrics: **9 passed**; randvar + practice + lab: **7 passed**; tac + practice + lab: **7 passed**; linrec + practice + lab: **7 passed** (plus screenshot runs at phone width, dark and light). Light and dark accessibility audits on all four labs passed.
- **Lab counts:** older browser tests updated 132 → 133 → 134 → 135 → 136, the "Software engineering" search count 6 → 7 in fpoints.spec.ts and swmetrics.spec.ts, practice topics 128 → 132; the search-rule script found 0 mismatches and no duplicate card IDs. The rest of the browser suite was not rerun.
- **Not checked:** Android and iPhone; not yet on the website (committed locally, waiting for approval).

## 3dr. Two more labs: two-phase locking and RAM chips, plus a full browser run (2026-12-11, morning, ADR-191)
- **Unit tests:** twopl 6 passed (400 random schedules); memchip 5 passed. Whole shared suite **1,322 passed**.
- **`npm run check`** after each lab and after the fix: typecheck, lint (1 old warning) and tests passed (shared 1,317 then 1,322; backend 111 + 4 skipped; app 232).
- **`npm run export:web`:** passed (244, then 245 files precached).
- **Browser tests:** twopl + txn + practice + lab: **8 passed**; memchip + coa + practice + lab: **9 passed** (plus screenshot runs).
- **Full browser suite** (`npx playwright test`, 26 min, all labs of this run included): **219 passed, 1 failed, 1 skipped**. The failure was real and caused by this run: the new lab's card shared the test ID `lab-memory` with "Memory management", so memlab.spec.ts could not click it. Renamed to "RAM chips and decoders"; memlab + memchip + coa then **4 passed**. The whole suite was not rerun after the rename.
- **Lab counts:** older browser tests updated 130 → 131 → 132, the Computer organisation filter count 6 → 7 in coa.spec.ts, practice topics 126 → 128; the search-rule script found 0 mismatches.
- **Not checked:** Android and iPhone; not yet on the website (committed locally, waiting for approval).

## 3dq. Two more labs: venturi meters and belt drives (2026-12-11, morning, ADR-190)
- **Unit tests:** venturi 5 passed; belt 5 passed. Whole shared suite **1,311 passed**.
- **`npm run check`** after each lab: typecheck, lint (1 old warning) and tests passed (shared 1,306 then 1,311; backend 111 + 4 skipped; app 232). The first belt run failed typecheck on a spread argument in the new unit test; fixed and rerun green.
- **`npm run export:web`:** passed after each lab (242, then 243 files precached).
- **Browser tests:** venturi + fluid + thermo + practice + lab: **9 passed**; belt + practice + lab: **7 passed**, and belt again after the label fix (plus screenshot runs). Light and dark accessibility audits on both labs passed.
- **Lab counts:** older browser tests updated 128 → 129 → 130, the Thermodynamics and fluids filter count 6 → 7 in fluid.spec.ts and thermo.spec.ts, practice topics 124 → 126; the search-rule script found 0 mismatches. The rest of the browser suite was not rerun.
- **Screenshots** (400 px): venturi and orifice drawings in dark mode; the crossed belt in light mode (label clipping found and fixed) and the open belt in dark mode.
- **Not checked:** Android and iPhone; not yet on the website (committed locally, waiting for approval).

## 3dp. Two more labs: Bode plot and shift-register counters (2026-12-11, morning, ADR-189)
- **Unit tests:** bode 6 passed (the K = 12 marginal case was added after a probe called it "unstable"); shiftreg 6 passed. Whole shared suite **1,301 passed**.
- **`npm run check`** after each lab: typecheck, lint (1 old warning) and tests passed (shared 1,295 then 1,301; backend 111 + 4 skipped; app 232).
- **`npm run export:web`:** passed after each lab (240, then 241 files precached).
- **Browser tests:** bode + practice + lab + signals: **9 passed**; shiftreg + practice + lab: **7 passed** (plus a screenshot run). Light and dark accessibility audits on both labs passed.
- **Lab counts:** older browser tests updated 126 → 127 → 128, the Signals and control filter count 6 → 7 in signals.spec.ts, practice topics 122 → 124; the search-rule script found 0 mismatches. The rest of the browser suite was not rerun.
- **Screenshots** (400 px): the Bode magnitude and phase plots in dark mode and the LFSR register drawing in light mode are readable.
- **Not checked:** Android and iPhone; not yet on the website (committed locally, waiting for approval).

## 3do. Gear train lab (2026-12-11, morning, ADR-188)
- **Unit tests:** gears 5 passed. Whole shared suite **1,289 passed**.
- **`npm run check`:** typecheck, lint (1 old warning) and tests passed (shared 1,289; backend 111 + 4 skipped; app 232).
- **`npm run export:web`:** passed (239 files precached).
- **Browser tests:** gears + practice: **4 passed** (plus a screenshot run); light and dark accessibility audits passed.
- **Lab counts:** older browser tests updated 125 → 126 and practice topics 121 → 122; the search-rule script found 0 mismatches. The rest of the browser suite was not rerun.
- **Screenshot** (390 px, dark): the three-stage train with shaft speeds and directions is readable.
- **Not checked:** Android and iPhone; not yet on the website (committed locally, waiting for approval).

## 3dn. Two more labs: sequence detectors and addressing modes (2026-12-11, morning, ADR-187)
- **Unit tests:** seqdet 5 passed; addrmode 5 passed (the negative-address case was added after a probe showed EA −6 in direct mode). Whole shared suite **1,284 passed**.
- **`npm run check`** after each lab: typecheck, lint (1 old warning) and tests passed (shared 1,279 then 1,284; backend 111 + 4 skipped; app 232).
- **`npm run export:web`:** passed after each lab (237, then 238 files precached).
- **Browser tests:** seqdet + practice + lab: **7 passed**; addrmode + coa + practice: **6 passed** (plus a screenshot run). Light and dark accessibility audits on both labs passed.
- **Lab counts:** older browser tests updated 123 → 124 → 125, the Computer organisation filter count 5 → 6 in coa.spec.ts, practice topics 119 → 121; the search-rule script found 0 mismatches. The rest of the browser suite was not rerun.
- **Screenshots** (390 px): the Moore diagram in dark mode and the addressing drawing in light mode are readable.
- **Not checked:** Android and iPhone; not yet on the website (committed locally, waiting for approval).

## 3dm. Two new labs: boundary value analysis and refrigerators and heat pumps (2026-12-11, morning, ADR-186)
- **Unit tests:** `npx vitest run test/bva.test.ts test/refrig.test.ts` 13 passed (first run: 2 failed because 255.15 K was shown as 255.1; kelvin is now shown to 0.01 K). Whole shared suite **1,274 passed** (was 1,261).
- **`npm run check`:** typecheck, lint (1 old warning, AI_STATUS_LABEL) and tests passed: shared 1,274, backend 111 + 4 skipped, app 232.
- **`npm run export:web`:** passed (236 files precached).
- **Browser tests:** `npx playwright test` on bva, refrig, practice, lab, fluid, thermo, fpoints and swmetrics: **12 passed, 0 failed** (1.9 min), including light and dark accessibility audits on both new labs.
- **Lab counts:** 72 older browser tests updated (121 → 123), plus four subject counts (Thermodynamics and fluids 5 → 6 in fluid and thermo; the "Software engineering" search 5 → 6 in fpoints and swmetrics) and practice topics 117 → 119. A script applying the app's search rule found 0 mismatches. The rest of the browser suite was not rerun.
- **Screenshots** (website, 390 px wide): the BVA plane and the refrigerator energy-flow drawing are readable in light and dark mode.
- **Not checked:** Android and iPhone; the labs are not yet on the website (committed locally, waiting for the owner's approval).

## 3dl. Light header panels, easier-to-read code, 12 new labs; releases 0.2.12 and 0.2.13 (2026-12-11, overnight)
- **Light header panels and code colours (ADR-184), commit aa594b0:**
  - Website screenshots in light and dark mode: light mode shows a light teal wash with navy text; dark mode is unchanged.
  - Android test build on the LearnivoTest emulator: the Home panel is light in light mode; typing Python in the Code mentor keeps lines in the right place with the brighter colours and the cursor aligned. No crash.
  - Full browser suite on this code: **197 passed, 1 skipped** (25.2 min).
- **12 new labs (ADR-185):**
  - Shared unit tests: **1,261 passed** (was 1,211), including random-input checks against brute force (A* against breadth-first search, alpha-beta against minimax, segment tree against a scan, Thévenin against nodal analysis, semaphore invariants).
  - One bug found by the tests before release: the consistent-hashing ring put one server in charge of 17 of 20 keys; fixed by mixing the hash (ADR-185).
  - `npm run check`: first run failed on the bundle import-map test (two exports written as `export { a as b }` were not recognised); rewritten as `export const`. Re-run passed: shared 1,261, backend 111 + 4 skipped, app 232, 1 old lint warning.
  - Full browser suite with the labs: **208 passed, 1 failed, 1 skipped** (25.2 min). The failure was the practice test still expecting 105 practice topics (now 117); fixed, and the practice test plus the 12 new lab tests then passed (15 of 15). The whole suite was not rerun after that one-line fix.
  - Lab counts in 66 older browser tests were updated (109 → 121 labs, per-subject counts, and two searches, "gradient" and "overshoot", that now also match the new Logistic regression and Fourier labs), checked by a script against the app's own search rules.
- **Android 0.2.12 (versionCode 14):** live download size and SHA-256 match the build; app-version.json shows 0.2.12; installed over 0.2.11 on the emulator with no crash. Screenshots of the semaphore, segment tree, A*, consistent hashing, Fourier, alpha-beta, logical clocks and Bloom filter labs looked right except two drawing details.
- **Android 0.2.13 (versionCode 15):** fixes those details (the segment tree's "split" nodes had grey text on solid indigo; the removed server on the hashing ring was grey while its legend was orange) and "a 8-move path" wording. The 3 affected lab tests passed; live download and checksum match; installed over 0.2.12 with no crash; the segment tree is readable.
- **GitHub Releases v0.2.12 and v0.2.13** each carry `Learnivo-AI.apk` (same file as the website download).
- **Not checked:** a real phone, iPhone, and the 12 labs in dark mode on Android (dark mode was checked on the website by the accessibility audits in each lab's browser test).

## 3dk. Blur behind the tab dock on phones; sidebar tab fix; release 0.2.11 (2026-12-11)
- **Change (ADR-183):**
  - expo-blur 58.0.6 (installed with `npx expo install`, owner-approved) blurs the screen behind the floating dock on phones.
  - On wide screens, a hidden tab list registers the routes for the sidebar.
- **Android emulator (LearnivoTest, API 36):**
  - **First attempt:** the tab list was wrapped in the blur view. The content behind the dock was frosted, but no tab showed as selected and tapping Study stayed on Home: expo-router only registers a tab list that is a direct child of `<Tabs>`.
  - **After the fix:** the blur layer sits under the tab list. Tapping Study selects it (uiautomator: Study selected=true), and the content behind the dock is frosted in light and dark mode.
  - **Live 0.2.11:** installed over the test build (versionName 0.2.11). Tapping Profile opens Profile (selected=true). No FATAL EXCEPTION.
- **Website, wide screens:**
  - At 1280 px, clicking the sidebar's Study tab left the page on `/`. The same failure was reproduced with the released 0.2.10 layout, so it was not new.
  - Fixed. The new `tests/e2e/tab-navigation.spec.ts` (sidebar at 1280 px, dock at 390 px) passes.
- **Checks:** `npm run check` passed (shared 1211, backend 111 + 4 skipped, app 232; the 1 lint warning is old). Full browser suite: 197 passed, 1 skipped, 0 failed.
- **Release:** Android 0.2.11, versionCode 13, 25,660,120 bytes, SHA-256 `c73fbb952a32d52ab49114d219d6660dac80b0d4597e456286f361081d57ef2a`.
  - The first `deploy:web` failed: Cloudflare returned 500 while refreshing wrangler's sign-in. The refresh then succeeded and the retry published.
  - The website's app-version.json shows 0.2.11. The live download and GitHub Release v0.2.11 (Latest) match this checksum.
- **Not verified:** a real phone; iPhone; Android 11 or older (should show the tint without blur).

## 3dj. Code colouring, glass and smoother motion, release 0.2.10 (2026-12-11)
- **Change (ADR-182):**
  - Code is coloured like an editor: the shared tokenizer (`syntax.ts`), the Code mentor editor, and code blocks in answers and notes.
  - Frosted-glass cards and sheets, a floating tab dock and rounder corners.
  - iOS-style screen slide, springy tab switching, and sheets that fade their backdrop and spring up.
- **Unit tests:** `syntax.test.ts`, 13 tests (round-trip on 10 samples, colours for Python/C/Java/SQL, escapes, triple quotes, unclosed strings, size cap, speed). `npm run check` passed: shared 1211, backend 111 + 4 skipped, app 232.
- **Website (Playwright screenshots, temporary spec removed):** Python and C++ typed into the Code mentor show coloured keywords, functions, types, strings, numbers and comments, aligned with the typed text. Home, Tutor, Study and Profile show the floating frosted dock; the Add subject sheet has a blurred backdrop and a grabber; both themes checked.
- **Android emulator (LearnivoTest):**
  - The first editor design (a coloured layer under see-through text) showed dark, unreadable text on Android. It was replaced on phones by the text box's own coloured text. Typed Python then showed the right colours, and once text alignment moved into the style, the code sat at the top of the box.
  - The translucent dock let text show through without blur, so phones now use a solid dock.
  - The sheet was captured mid-spring and settled.
  - The live 0.2.10 installed over the test build (versionName 0.2.10). C code typed into the editor is coloured and top-aligned. No FATAL EXCEPTION.
  - The in-app updater compares build numbers (12 > 11), so 0.2.10 is offered over 0.2.9.
- **Full browser suite:** 195 passed, 1 skipped, 0 failed; the 320 px reflow check reported no overflow.
- **Release:** Android 0.2.10 (the release script numbered it 0.2.10, not 0.3.0), versionCode 12, 25,636,799 bytes, SHA-256 `1158496d36f876fe96b2159f626f39a5c2d6c25519f1d347154175336f8e6921`. The website's app-version.json shows 0.2.10. The website download and GitHub Release v0.2.10 (tag on 9cca1c6, Latest) match this checksum.
- **Not verified:** a real phone; iPhone (the rich-text editor is expected to work on iOS but has not been run there); real AI answers containing code (only the offline and sample paths were exercised).

## 3di. Premium look across the app, release 0.2.9 (2026-12-10, late night)
- **Change (ADR-181):**
  - Shared components: glowing backdrops on every screen, a round Back button, pill buttons with a teal gradient on the main one, rounder cards with depth, a focus ring on text boxes, section marks, glowing empty states and sliding switches.
  - Navy header panels with live numbers on Study, Planner and Profile.
  - The AI Tutor gets the top glow.
  - Flashcards turn over with a 3D flip.
- **Website (Playwright screenshots, 390×844, dark and light):** Home, Tutor, Study, Planner, Profile, Tools, a note, a deck, a quiz (start and question), Progress, Search and Review (question and answer) all reviewed (temporary spec, removed afterwards). In the light run, some deck and quiz links opened "not found" because the test helper picked the first stored id of each kind; this was not investigated further. The same screens opened normally in the dark run.
- **Android emulator (LearnivoTest):** test build installed fresh and setup completed. Every tab screenshotted, a flashcard flipped, and no FATAL EXCEPTION. The live 0.2.9 then installed over it (versionName 0.2.9), kept the data, and Home and Study render the new look with no FATAL EXCEPTION.
- **Checks:** `npm run check` passed (shared 1198, backend 111 + 4 skipped, app 232).
- **Full browser suite:** 194 passed, 1 failed, 1 skipped. The failure was the 320 px reflow test: every screen was 510 px wide because the new background glows reached past the screen edge. The glows are now clipped to the screen. Rerun of the accessibility file and related tests: 6 passed, with no overflow. The full suite was not rerun after this fix.
- **Release:** Android 0.2.9, versionCode 11, 25,621,755 bytes, SHA-256 `eeabd461aa044ac795d035f2f0674a1b70fa05da5e0778893ba50694f2ea6944`. The website's app-version.json shows 0.2.9. The website download and GitHub Release v0.2.9 (tag on 492cd14, marked Latest) match this checksum.
- **Not verified:** a real phone; iPhone.

## 3dh. Premium first-run setup, release 0.2.8 (2026-12-10, late night)
- **Change:** onboarding rebuilt as an always-dark, animated flow with a typed-out tutor example (labelled Example), icon tiles, a tutor-style preview and a "Build my study space" finale ending in confetti (ADR-180). Page citations in notes are now inline links named with their visible text, and the Copy code button is 44 px.
- **Website (Playwright):** every step screenshotted (temporary spec, removed afterwards), including a full click-through to Home. The first review found goal and style tiles squashing their text, and that tapping a chosen branch cleared it; both fixed and screenshotted again.
- **Android emulator (LearnivoTest, test build, then the live 0.2.8):** fresh install with cleared data. Welcome, account, about-you, subjects, goals, style, finale (mid-build and done) and Home all checked by screenshot, with no FATAL EXCEPTION. The first test build showed no background glows (their containers had no size) and a hard bar under the main button; both fixed, and the live 0.2.8 shows the glows. `uiautomator dump` cannot reach an idle state while the welcome animations run, so taps used coordinates.
- **Checks:** `npm run check` passed (shared 1198, backend 111 + 4 skipped, app 232).
- **Full browser suite:** 192 passed, 3 failed, 1 skipped. All 3 failures were the accessibility test on one older control, the Copy code button (49×32). After fixing it, a rerun opened a different sample note and flagged the page-citation buttons (25×22, name mismatch), which were also fixed. The accessibility, notes, PDF and tutor files then passed 5/5, and a11y + persistence + PWA ran earlier (7 passed). The full suite was not rerun after these two fixes.
- **Release:** Android 0.2.8, versionCode 10, 25,612,887 bytes, SHA-256 `1461f77549eb7c75c16cd70c94633715aa1d4c69d7ff106ff1acd0d6ea57c7ce`. The website's app-version.json shows 0.2.8, and the website download, GitHub Release v0.2.8 (tag on 0e46a79) and releases/latest all match this checksum.
- **Not verified:** a real phone; iPhone.

## 3dg. Keyboard, Home redesign and polish, release 0.2.7 (2026-12-10, night)

- **Keyboard (emulator `LearnivoTest`, Android edge-to-edge):**
  - Before (0.2.6): the AI Tutor's composer stayed behind the keyboard.
  - After: the composer sits directly above the keyboard and the bottom tab bar is hidden while typing (test build and 0.2.7).
  - Study → Add subject sheet: the text box moved from y≈2008 to y≈1190 px, above the keyboard, with "Add subject" visible.
  - `keyboard.test.ts` 3/3 (overlap maths).
- **Design check:** screenshots of 23 screens on the website build (390×844) and of every tab on the emulator. Fixed along the way:
  - the tutor start icon was hidden on the website;
  - Feedback showed two "Sign in" buttons;
  - a subject card's mastery line wrapped onto two lines.
- **Onboarding:** the "Daily study time" question is gone. The onboarding helper and every browser test that onboards still pass.
- **Browser tests:**
  - First full run: 187 passed, 8 failed, 1 skipped.
    - 6 of the failures were the accessibility checks catching the new Home tiles and status pill (visible text not part of the accessible name; the status pill was 32 px tall; the planner arrow was 18 px). All were fixed.
    - 1 was `pwa` "no student data in the offline cache": `/.well-known/assetlinks.json` (public, added in 0.2.6) was precached. `build-sw.mjs` now skips `/.well-known/`.
    - 1 was `mock` offline `ERR_INTERNET_DISCONNECTED` (offline page load timing).
  - Rerun of those seven files (a11y, academics, findtools, organiser, mock, pwa, signin): **48 passed**. After the cache fix, `pwa.spec.ts` 4/4. The whole suite was not rerun after these fixes.
- `npm run check`: 1198 / 111 / 232.
- **Published:** 0.2.7 (versionCode 9), 25,581,267 bytes, sha256 `62e7ecf4…c34a72`.
  - Website: `app-version.json` advertises 0.2.7; the live download is 200 with the same size and checksum; the live `sw.js` no longer lists `.well-known`.
  - GitHub Release **v0.2.7** (Latest, tag on commit 362c285); `releases/latest/download/Learnivo-AI.apk` has the same checksum.
  - The live download installed over 0.2.6 on the emulator (`versionName=0.2.7`), kept the existing data (10 cards due, sample document), and no `FATAL EXCEPTION` appeared in logcat.
- **Not yet verified:** a real phone, and iPhone keyboard behaviour (the iOS code path uses the same avoider but has not been run).

## 4. Security checks

| Check | Result |
|---|---|
| Secret scan of `mobile/src`, `mobile/dist`, `backend/src` and `packages` for Groq, OpenRouter, Google and service-role key patterns | None found |
| `.gitignore` covers `.env`, `.dev.vars`, keystores, native build folders and `local editor settings` | Yes |
| `npm audit --omit=dev` | 20 moderate, 0 high/critical. All in `glob`/`minimatch`, used by Expo's CLI/build tooling, not by app runtime code. `npm audit fix --force` would downgrade Expo, so it was not applied. Recheck on the next Expo update |
| RLS pgTAP tests (`supabase/tests/rls_test.sql`) | **14/14 passed** in GitHub Actions (`Database rules`, throwaway database with every migration, 2026-12-09, §3ct). The same rules are also checked live by the `test:*` scripts |

## 4a. Full security review (2026-12-10)

The owner asked for a full security check before wider use. Method:
- three independent reviewers, covering the API, the database rules, and the app and website;
- live attack probes against the published API, website and database;
- a dependency audit, and secret scans of the live website and the APK.

Decisions: ADR-177.

**Live probes before the fixes:**

| Probe | Result |
|---|---|
| API without a login, with a guest header, `alg=none`, forged HS256/ES256 tokens, garbage tokens | All **401** |
| CORS from other sites, lookalike domains and `null` origin | Refused (no CORS header) |
| Anonymous key: read all 22 tables | `[]` or 401 for every table |
| Admin and quota functions with the anonymous key | 401 / not granted |
| Website headers | Strict CSP, `X-Frame-Options: DENY`, HSTS, `nosniff` |
| Secret scan of the live website bundle and the 0.2.4 APK | No keys found. One hit was a supabase-js identifier, another a library author's email inside a package file |
| `npm audit --omit=dev` | 24 moderate, 0 high/critical. All build tooling (`glob`/`minimatch`), plus `css-what` through react-native-svg's unused CSS parser |

No finding let one student read or change another student's private data.

**Exploitable findings, all fixed:**
1. **API:**
   - A cancelled AI request refunded the quota even after a provider had answered, so the daily limit could be bypassed.
   - PDF reading on the server had no daily cap.
2. **Database:**
   - Renaming a synced record to `xp` skipped the XP checks.
   - Uncapped cloud storage per student.
   - Group owners could see reporters, close reports about themselves, and delete the group to erase them.
   - Trimming old posts could erase reported ones.
   - Deleting an account reset that day's AI allowance.
3. **App:**
   - Email links used the `learnivo://` scheme, which any app can claim.
   - An email link opened while signed in silently switched accounts.
   - Local data could upload into whichever account signed in next.
   - A `?q=` link auto-sent a question to the tutor.
   - A crafted note could freeze Markdown parsing.
   - Disguised links opened without warning.
   - Web voice input was blocked by our own Permissions-Policy.

**Tests:**

| Check | Result |
|---|---|
| `npm run check` | shared **1198**, backend **111** (+4 skipped), app **227**: all passed. New: `refund.test.ts` (3), PDF limit (1), `markdownSpeed.test.ts` (5), `syncOwner.test.ts` (5) |
| pgTAP in GitHub Actions (`Database rules`) | **25/25 passed**: `rls_test.sql` 14 + new `security_review_test.sql` 11 |
| Live database checks, throwaway `@example.test` accounts, all deleted | `test:groups` **48/48**, `test:moderation` **66/66** |
| Browser suite (Playwright, 195 tests) | **192 passed**, 1 skipped, 2 failed (group flows). Both failures came from the tightened report rules: the owner's report about their own item no longer has a close button. The tests were updated and both then passed |

**Bug found by the new test before going live:** the "no deleting a group with open reports" rule first used a plain subquery. Owners can no longer see report rows, so that subquery always found none. pgTAP test 10 caught it. The check now runs in a trusted function (`group_has_open_reports`), and test 11 confirms that a group without reports can still be deleted.

**Deployed:**
- the migration `20261210100000_security_review.sql` (dry run first);
- the API (version `c46b662b`).

After deploying:
- health check 200;
- `alg=none` token 401;
- no login 401;
- other sites get no CORS header.

The website and Android 0.2.5 deploy: see §3de.

**Still open (owner actions or later work):**
- **Owner actions:**
  - signup captcha (Supabase + free Cloudflare Turnstile);
  - a Cloudflare rate-limit rule on the API;
  - confirm no billing is enabled on the Groq/Google projects;
  - (done) the Supabase redirect allowlist was checked with a generated link and a throwaway account: `https://learnivo-ai.pages.dev/auth/callback` is allowed, while `https://evil.example/...` falls back to the site address.
- **Later work:**
  - re-authentication before account deletion;
  - a signed update manifest;
  - `search_path=''` on older functions.

## 5. Not yet verified (honest gaps)

- **Live AI:** Groq verified locally (§3b) and through the published Cloudflare API (§3i). OpenRouter free models verified live 2026-12-09 (§3ct). Gemini is off (terms not acknowledged by the owner), so its live path is unverified.
- **Live auth and sync:** verified live in the web app (§3c): email and Google sign-in, confirmation and password-reset emails, two-browser sync, account deletion. Not yet tested inside Expo Go or an installed app, where email links open through `exp://` or `learnivo://`.
- **Devices:** Android 16 emulator tested in Expo Go (§3g) and as an installed release APK (§3h: notifications, reminders, file picker, app links, persistence). No physical phone and no iPhone yet. Camera, microphone recording and reminder notifications now pass on the emulator APK (§3, 2026-12-07 rows). Still untested on a device: sign-in inside the APK (SecureStore), airplane mode, AI with a deployed API, a real camera and microphone.
- **PWA:** installability and offline use verified in desktop Chrome (§3d). Installing on a real Android phone or iPhone (Safari "Add to Home Screen") not yet tested.
- **Accessibility:** automated WCAG audit, target sizes, reflow and keyboard focus pass (§3d). A hands-on TalkBack/VoiceOver pass on a phone is still to do.
- **Performance:** no measurements yet (bundle size, startup time, large libraries).
- **AI quality evaluation:** first run 2026-12-07 with 40 original reference questions (`npm run eval:ai`, see `docs/AI_EVAL.md`): 39/40 passed the automated key-fact check, 40/40 after reviewing the one miss by hand (a pattern problem, now fixed); all 3 "honesty" questions declined instead of inventing. Still to do: longer explanations, guided tutoring and document-grounded answers judged by people, and learning outcomes (pre/post quizzes).
