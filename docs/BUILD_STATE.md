# Build state

**Last updated:** 2026-12-07 ~03:00 (overnight session: save bug, maths, study groups (off), code and security reviews fixed, learning order, date rollover; all committed locally, nothing pushed)

**Current milestone:** MVP (M0–M6) implemented and locally tested. M3 live AI verified with Groq. M2: Supabase project `learnivo` (Mumbai, free plan) created 2026-12-06, schema applied, RLS/auth/deletion live-tested; in-app email sign-in and two-browser sync tested in the web app. M7 started: timed mock exams done and locally tested (2026-12-06); their database migration was applied to the live project with the owner's approval the same day.

**Resume here:** read this file, then `DECISIONS.md` and `FEATURE_MATRIX.md`. Run `npm run check`, then continue with "Next actions".

## Milestones

| Milestone | Status | Gate evidence |
|---|---|---|
| M0 Environment and first run | ✅ Done | Clean install. `npm run dev` starts the API and web app without credentials |
| M1 Foundation (theme, navigation, onboarding, screens, local data) | ✅ Done | Browser-tested at phone and desktop widths, dark and light. Data survives restart (test) |
| M2 Accounts and storage | 🟡 Live backend verified | Supabase project live (ref `btktzrgnrurdhenktliz`). `npm run test:supabase` 21/21 on 2026-12-06 (16 before mock exams, 19 before mind maps): A/B isolation, no forged writes, quota functions locked, XP de-dup, API JWKS token check, account deletion. In-app email sign-in, auto-sync and two-browser sync passed in the web app. Google sign-in and in-app account deletion also passed. Pending: real sign-up confirmation email (custom SMTP) |
| M3 Multi-AI tutor | ✅ Done (Groq live) | Router, quotas, fallback, streaming and cancel unit-tested. Live smoke tests with Groq passed on 2026-12-06 (see TEST_REPORT). OpenRouter/Gemini not configured |
| M4 Core learning workflow | ✅ Locally done | PDF/text import, page citations, notes/quiz/cards, study packs, code mentor, offline library |
| M5 Personalization | ✅ Locally done | Planner, reminders (native), Exam Rescue, Knowledge DNA, memory, XP, missions. **Learning order** (prerequisite links that steer recommendations to weak foundations) added 2026-12-07 (ADR-029, TEST_REPORT §3w); **published to the website 2026-12-07 ~02:35** (live `sw.js` identical to the tested build) |
| M6 MVP quality / release candidate | 🟡 Partial | check/lint/tests green, web export OK, `eas.json` ready, docs written. PWA offline/installability and automated accessibility audit pass (2026-12-06). Android 16 emulator pass in Expo Go (2026-12-06, TEST_REPORT §3g; 5 phone bugs fixed). **Release APK built locally** with `npm run build:apk` and tested installed on the emulator (2026-12-06, §3h; 1 bug fixed). **API published** to Cloudflare 2026-12-06 (https://learnivo-api.neevora.workers.dev; §3i: 21/21 + 9/9 live) and built into the APK. **Website published** 2026-12-06 (https://learnivo.neevora.workers.dev; §3j: headers, offline, guest flow). Pending: sign-in on the live website by the owner, signed-in AI test on the owner's phone, iPhone and physical-phone tests (incl. PWA install, TalkBack/VoiceOver), pgTAP RLS execution |
| M7 V1.1 (image doubts, mind maps, timed mocks, assignments) | 🟡 In progress | **Image doubt scanner** done and published 2026-12-07 (ADR-025; TEST_REPORT §3o: 18 unit + 2 browser tests; live 17/17 and 31/31; camera on a phone not yet tried, needs a new APK). Timed mock exams: 16 unit + 3 browser tests, 0 axe violations (2026-12-06). Migration `20261206120000_mock_exams.sql` applied to the live database 2026-12-06 (owner approved); `npm run test:supabase` 19/19. **Mind maps** done 2026-12-06: 19 unit + 3 browser tests, 0 axe violations, live Groq check; migration `20261206170000_mind_maps.sql` applied to the live database 2026-12-06 (owner approved); `npm run test:supabase` 21/21. **Assignment guide and written-answer practice** done locally 2026-12-07 (TEST_REPORT §3k: 35 unit + 2 browser tests, live Groq check); migration `20261207090000_assignments.sql` applied to the live database and API + website republished 2026-12-07 (owner approved; live checks 25/25 and 11/11). Image doubts not started |
| M8 V1.2/V1.3 | 🟡 In progress | **Engineering Visual Lab** done 2026-12-07 (offline, ADR-022; TEST_REPORT §3l); **typed graphs, Dijkstra shortest paths and DC resistor circuits** added 2026-12-07 (ADR-032; §3x). **Research with citations** done 2026-12-07 (ADR-023; TEST_REPORT §3m: 31 unit + 2 browser tests; migration applied; API + website republished; live 13/13 and 27/27). Both live on the website; not yet in the APK. **Presentation maker** done and published 2026-12-07 (ADR-024; TEST_REPORT §3n: 23 unit + 2 browser tests; .pptx checked in PowerPoint; migration applied; live 14/14 and 29/29). **Voice tutor and lecture to notes** done and published 2026-12-07 (ADR-026; TEST_REPORT §3p: 18 unit + 2 browser tests; migration applied; live 19/19 and 33/33; microphone on a phone not yet tried, needs a new APK) |
| M9 V2.0 | 🟡 In progress | **Placement prep** done and published 2026-12-07 (ADR-027; TEST_REPORT §3q: 13 shared + 7 app tests + 1 browser test; migration applied, website redeployed, live 35/35; **in the APK rebuilt 2026-12-07 02:51** (also has tonight's learning order and date fixes), checked on the emulator). **Study groups** built and tested 2026-12-07 and **switched on by the owner 2026-12-07** (website published, APK rebuilt) (ADR-028; TEST_REPORT §3r and §3u: database 44/44 live, 5 shared + 8 app tests, browser test with two students). To switch on: build with `EXPO_PUBLIC_GROUPS=1`. **Mock interview with AI** done and published 2026-12-07 (ADR-036; TEST_REPORT §3ac: 6 shared + 4 API + 4 app + 2 browser tests; real AI checked; migration applied, `test:supabase` 43/43, live API 25/25) |

## Done this session (highlights)

- **Monorepo:**
  - `mobile/`: Expo SDK 58 app.
  - `backend/`: Hono Worker.
  - `packages/shared/`: learning logic.
  - `supabase/`: migration and pgTAP RLS tests.
- **All MVP screens:**
  - Onboarding and the 5 tabs.
  - Note, deck, review, quiz, document, import, create (study pack), tools hub, code mentor, Exam Rescue.
  - Progress, memory, account, privacy, about, auth callback, not-found.
- **Fixed after browser testing:**
  - Router style crash and sidebar layout.
  - Clipped home cards and nested buttons.
  - Sample content taking over the student's subjects (now attaches by name; used subjects are adopted).
  - Raw Markdown in offline excerpts.
  - Cramped AI badge.
  - The "1.5h 30m" label.
  - "A primary key" terms in offline cards.
  - Duplicate health checks.
- **Fixed by tests:**
  - The sync outbox was never cleared.
  - XP was lost when two devices earned the same reward.
- `npm run dev` now picks a free API port, because 8787 is taken by another program on this laptop.
- `npm run check` now includes lint.
- **2026-12-06:** fixed `npm run dev` dying after the laptop slept. The cause was Windows sleep killing the local Workers runtime (event log confirmed), not app code. The dev script now restarts the API automatically and keeps the web app up (ADR-014).
- **2026-12-06:** owner added a Groq key, and live AI works. Fixes found by live testing:
  - Groq had retired `llama-3.1-8b-instant` and `llama-3.3-70b-versatile` (404), so the defaults moved to `openai/gpt-oss-20b` / `openai/gpt-oss-120b`.
  - The router now falls back to the same provider's other models, including when a model is retired (404/decommissioned).
  - The Markdown renderer now handles the `\( \)` / `\[ \]` math the model emits, plus citation variants like `[ p.2 ]` and `[Source: p.3]`.
- Docs written: README, SETUP, DEPLOYMENT, ARCHITECTURE, DECISIONS, PRIVACY (with policy/terms drafts), TEST_REPORT, FEATURE_MATRIX.

## Commands and latest results

| Command | Result (2026-12-05) |
|---|---|
| `npm run check` | ✅ exit 0. Typecheck 0 errors, lint 0 problems. Tests: shared 73, backend 34, mobile 40 = **147 passing** (2026-12-06) |
| `npm run test:e2e` | ✅ 32 pass, 1 skipped (groups-only build) on 2026-12-07 02:28 (TEST_REPORT §3w). 30 pass on 01:06 after the save fix (§3s). Earlier: 15 browser tests pass (3 for mock exams, 3 for mind maps) against the production build in installed Chrome: PWA installability, offline use, cache contents, axe WCAG 2.2 AA (light/dark/desktop), 44 px targets, 320 px reflow, keyboard focus (2026-12-06) |
| `npm run test:api-live -- <url>` | ✅ 27/27 against https://learnivo-api.neevora.workers.dev (2026-12-07 23:40): chat, reused request ID refused (409), usage counted once, quiz, assignment, written answers, research, presentation, image doubt, page scan, mock interview (question and scorecard), resume review, past paper, speech to text, PDFs |
| `npm run build:apk` | ✅ BUILD SUCCESSFUL, `build/learnivo-ai-0.1.0.apk` 66 MB, installed and tested on the emulator (2026-12-06). Builds from `C:\lv` because of the Windows path limit (ADR-019) |
| `npm run export:web` | ✅ `mobile/dist` (13 MB) with manifest, sw.js and icons |
| `npm run dev` | ✅ API on 8788 (8787 busy), web on 8081, `/api/health` ok |
| `npm run test:supabase` | ✅ 21/21 against the live project with a freshly started API (2026-12-06, incl. 3 mock-exam and 2 mind-map checks). Old dev-server windows can answer with a stale API and fail the 3 API checks; close them first. Creates and deletes two throwaway `@example.test` users |
| `npm audit --omit=dev` | 20 moderate (glob/minimatch in Expo tooling), 0 high/critical |

## Next actions (in order)

1. ~~Groq key + live AI smoke tests~~ **Done 2026-12-06.** AI quality evaluation (the product spec §10) **first run 2026-12-07**: 40 original questions, 39/40 automated, 40/40 after manual review (`docs/AI_EVAL.md`, `npm run eval:ai`).
2. ~~Supabase project + migration + live RLS test~~ **Done 2026-12-06.** In-app sign-in and two-browser sync also passed. Google sign-in and in-app account deletion passed too. Emails go through Gmail SMTP (`learnivo.app@gmail.com`). Confirmation and reset links now work on any device (TEST_REPORT §3c). Later: the pgTAP tests if Docker is installed, and a domain-based sender (e.g. Resend) before public launch.
3. ~~Android emulator test~~ **Done 2026-12-06 in Expo Go** (TEST_REPORT §3g). Emulator `LearnivoTest` stays installed under `C:\Users\Neev\dev\android-sdk`. Left: a real phone and an iPhone, notification permission, PDF picker, sign-in links opening the app.
4. ~~Test PWA install and offline reload~~ **Done 2026-12-06 in desktop Chrome** (TEST_REPORT §3d). **Main website address since 2026-12-07: https://learnivo-ai.pages.dev** (Cloudflare Pages, TEST_REPORT §3aa). **Website first published 2026-12-06** at https://learnivo.neevora.workers.dev (`npm run deploy:web`, DEPLOYMENT.md §4, TEST_REPORT §3j). Left: owner signs in on it and installs it on a real phone (iPhone: Safari → Add to Home Screen).
5. ~~APK~~ **Built locally 2026-12-06:** `npm run build:apk` → `build/learnivo-ai-0.1.0.apk` (debug-signed, testing only; DEPLOYMENT.md §5, ADR-019). API published 2026-12-06 and built into the APK (DEPLOYMENT.md §3). Next: owner installs it on their phone and signs in; Play Store needs an upload key and a paid registration (owner decision).
6. ~~Accessibility audit~~ **Automated pass done 2026-12-06** (0 violations; colours retuned, see tokens.ts). Left: TalkBack/VoiceOver on a phone.
7. M7: ~~timed mock exams~~ **done locally 2026-12-06**. Mock-exam migration applied to the live database and live-tested 2026-12-06. Mind maps done locally 2026-12-06 (TEST_REPORT §3f); mind-map migration applied to the live database and live-tested 2026-12-06. ~~Assignment guidance and written-answer rubrics~~ **done locally 2026-12-07** (ADR-021). Migration applied, API + website republished and APK rebuilt 2026-12-07. Image doubts done and published 2026-12-07 (ADR-025).
8. M8: voice tutor, lecture notes, research with citations, presentations and the visual lab are done and live-tested (ADR-022–026; status per module in FEATURE_MATRIX). Camera, microphone and reminders pass on the emulator APK (2026-12-07); left: a real phone.
9. M9: placement prep published (timed aptitude mocks with section cut-offs added 2026-12-07, ADR-033); weekly goal and mastery milestone XP added the same day; study groups **switched on by the owner 2026-12-07** (website and APK, ADR-028). Not built yet: an open discussion feed and a platform-wide admin console (would need more moderation tooling first).
10. Next engineering candidates: more built-in learning-order links, a domain-based email sender before launch. Done 2026-12-08 (midnight): **OpenRouter key added by the owner and enabled on the live API as the fallback after Groq; default free models retuned from live tests; Gemini key uploaded but still off (terms switch not set); API redeployed, live test 27 of 27** (ADR-081, TEST_REPORT §3br). Done 2026-12-08 (late night, third pair): **k-means lab** (`/lab/kmeans`) and **decision-tree root lab** (`/lab/dtree`), with a 49th and 50th practice topic (ADR-079, ADR-080, TEST_REPORT §3bq); **58 labs on the website; the APK from 22:47 still has 56 and needs a rebuild to include these two**. Done 2026-12-08 (late night, second pair): **eigenvalue lab** (`/lab/eigen`) and **inode lab** (`/lab/inode`), with a 47th and 48th practice topic (ADR-077, ADR-078, TEST_REPORT §3bp); **56 labs; APK rebuilt 22:47 at b35a576 with all 56**, the six newest checked on the emulator. Done 2026-12-08 (late night): **DFT and FFT lab** (`/lab/dft`) and **multiplexer implementation lab** (`/lab/mux`), with a 45th and 46th practice topic (ADR-075, ADR-076, TEST_REPORT §3bo). Done 2026-12-08 (night): **counter design lab** (`/lab/counter`) and **Bellman–Ford and distance-vector lab** (`/lab/bellman`), with a 43rd and 44th practice topic (ADR-073, ADR-074, TEST_REPORT §3bn; **the 20:51 APK does not contain these two labs**). Done 2026-12-08 (evening): focus timer test race fixed; **APK rebuilt 20:03 with all 48 labs** and smoke-tested on the emulator; **TCP congestion control lab** (`/lab/tcp`) and **topological sort and SCC lab** (`/lab/toposort`), with a 41st and 42nd practice topic (ADR-071, ADR-072, TEST_REPORT §3bm). **APK rebuilt 20:51 at 2b761f9 with all 50 labs**, both new labs checked on the emulator. Done 2026-12-08: **pipelining lab** (`/lab/pipeline`) and **B-tree lab** (`/lab/btree`), with a 39th and 40th practice topic (ADR-069, ADR-070, TEST_REPORT §3bl; **the APK built at 18:19 has the RSA and KMP labs but not these two**); **RSA and Diffie–Hellman lab** (`/lab/crypto`) and **string matching (KMP) lab** (`/lab/strmatch`), with a 37th and 38th practice topic (ADR-067, ADR-068, TEST_REPORT §3bk); transitive closure added to the Floyd–Warshall lab (TEST_REPORT §3bj); APK rebuilt with all 44 labs and the full browser suite re-run (TEST_REPORT §3bi; one offline-cache test timed out while the APK was building and passed when rerun alone); **Channel capacity and sampling lab** (`/lab/capacity`, plus a 36th practice topic; ADR-066, TEST_REPORT §3bh); **Floyd–Warshall lab** (`/lab/floyd`, plus a 35th practice topic; ADR-065, TEST_REPORT §3bg; also fixed topic names with "/" or an apostrophe on the Progress screen); **Huffman coding lab** (`/lab/huffman`, plus a 34th practice topic; ADR-064, TEST_REPORT §3bf); **fluid mechanics lab** (`/lab/fluid`, plus two practice topics, 33 in all; ADR-063, TEST_REPORT §3be); **thermodynamics lab** (`/lab/thermo`, a 14th subject, plus two practice topics, 31 in all; ADR-062, TEST_REPORT §3bd); **link delays and sliding window lab** (`/lab/netflow`, plus a 29th practice topic; ADR-061, TEST_REPORT §3bc); **minimum spanning tree lab** (`/lab/mst`, plus a 28th practice topic; ADR-060, TEST_REPORT §3bb); **dynamic programming lab** (`/lab/dp`, plus four practice topics, 27 in all; ADR-059, TEST_REPORT §3ba); **hashing, heap and AVL tree labs** (`/lab/hashing`, `/lab/heap`, `/lab/avl`, plus three practice topics, 23 in all; ADR-058, TEST_REPORT §3az); **signals and control labs** (`/lab/routh`, `/lab/convolution`, plus two practice topics, 20 in all; ADR-057, TEST_REPORT §3ay); **memory management lab** (`/lab/memory`, plus three practice topics, 18 in all; ADR-056, TEST_REPORT §3ax); **Mohr's circle lab** (`/lab/mohr`, plus a 15th practice topic; ADR-055, TEST_REPORT §3aw); **AC circuits lab** (`/lab/ac`, plus a 14th practice topic; ADR-054, TEST_REPORT §3av); **lab practice mode** (`/lab/practice`, now 20 topics, adaptive "weakest topics" set, counts as study time and as a daily mission, linked from the lab screens, answers marked on the device and recorded as evidence; ADR-053, TEST_REPORT §3au); **Home attendance card** (only when a subject is at or below its required percentage; TEST_REPORT §3at); **beam lab** for mechanical and civil students (`/lab/beam`; ADR-052, TEST_REPORT §3as); **computer organisation labs** (`/lab/booth`, `/lab/cache`; ADR-051, TEST_REPORT §3ar); **transactions lab** (`/lab/transactions`; ADR-050, TEST_REPORT §3aq); **automata lab** (`/lab/automata`; ADR-049, TEST_REPORT §3ap); **statistics and probability labs** (`/lab/statistics`, `/lab/probability`; ADR-048, TEST_REPORT §3ao); **lab list** grouped by subject with search and subject filters (browser-tested); **grammar lab** (`/lab/grammar`: FIRST, FOLLOW, LL(1); ADR-047, TEST_REPORT §3an); **expression and recurrence labs** (`/lab/expression`, `/lab/recurrence`; ADR-046, TEST_REPORT §3am); **attendance tracker and SGPA/CGPA calculator** (`/attendance`, `/grades`, two new synced collections, migration applied; ADR-045, TEST_REPORT §3al); **engineering-maths lab** (linear equations in exact fractions, numerical methods for a typed f(x); ADR-044, TEST_REPORT §3ak); **focus timer** (`/focus`, sessions with breaks logged towards the weekly goal; ADR-043, TEST_REPORT §3aj); **digital-logic lab** (Boolean simplifier with K-map, number systems; ADR-042, TEST_REPORT §3ai); **computer-networks lab** (subnetting with VLSM, CRC, Hamming code, offline; ADR-041, TEST_REPORT §3ah). Done 2026-12-07: **normalisation lab** (DBMS keys, closure, normal forms, decomposition, offline; ADR-040, TEST_REPORT §3ag); **past-paper analyser** (All tools; AI lists the questions, the device checks and counts them; ADR-039, TEST_REPORT §3af); **operating-systems lab** (CPU scheduling, page replacement, Banker’s algorithm, disk scheduling in the Visual Lab; ADR-038, TEST_REPORT §3ae); **resume review** (Placement Prep: 12-point checklist on the device, job-description skills, AI review with honesty rules; ADR-037, TEST_REPORT §3ad); **mock interview with an AI interviewer** (Placement Prep, ADR-036, TEST_REPORT §3ac); **scan pages into a document** (OCR with the vision model, ADR-035, TEST_REPORT §3ab); **typeset maths** in notes, tutor answers and every Markdown screen (ADR-034, TEST_REPORT §3z); dark-mode scan of the group screens (0 findings), Knowledge DNA learning order (ADR-029).

## Known defects / limitations

- Groq's free vision model allows about 7,000 input tokens a minute for the whole app, so only two or three photo doubts fit in one minute; the API waits up to 20 s and retries once (ADR-030).

- XP is device-authoritative (ADR-008). Fine without leaderboards.
- Math renders as readable text/Unicode, not typeset LaTeX. Since 2026-12-07 matrices ([1 2; 3 4]), cases, aligned steps, binomials, floor/ceiling and more operator names are converted too, with fewer unneeded brackets (TEST_REPORT §3t).
- Android reminders are inexact alarms: Android may deliver them up to ~45 min late (TEST_REPORT §3h).
- Fixed 2026-12-07 (live): a reused request ID skipped the daily AI, research and audio limits; parallel audio uploads could exceed the audio allowance (TEST_REPORT §3v). If the API is killed mid-transcription, that student's remaining audio time stays held until the daily reset. Closed 2026-12-07: the API now reads a recording's length from its headers and refuses one longer than the time left before sending it (ADR-030). A deliberately forged header could still mislead it.
- Fixed 2026-12-07: on the web, finishing onboarding or changing a setting and leaving the page at once could lose it (TEST_REPORT §3s).
- Fixed 2026-12-07 (published): guests now see "Sign in for AI" instead of "AI online"; segmented labels wrap to two lines instead of truncating; switch off-track uses the slate colour.
- Web has no background reminders (browser limitation). Native uses local notifications.
- Documents sync across devices only when switched on per document, text only, up to 5 MB per student (ADR-031).
- With only OpenRouter or Gemini configured (no Groq), document Q&A stays offline-extractive, because private passages are never sent to providers that may train on data.
- The `glob`/`minimatch` moderate advisories wait for an Expo tooling update.
- Old `npm run dev` windows left running can rewrite `mobile/.expo/types/router.d.ts` with stale routes, which breaks `tsc`. Close them and start one `npm run dev`.

## Assumptions

- Provisional app ID `com.learnivo.ai`. Name and trademark not yet checked.
- Default daily caps: 40 AI requests per user, 15 per guest, 800 global. Adjustable in `backend/wrangler.jsonc`.
- Default models, checked against each provider's live model list: Groq `openai/gpt-oss-20b` (fast) and `openai/gpt-oss-120b` (general/reasoning), verified 2026-12-06 after Groq retired its Llama 3.x models. OpenRouter `:free` Gemma/Nemotron and Gemini flash-lite were checked from docs on 2026-12-05 but are untested. Override via `*_MODELS` env vars.

## Blocked (needs owner)

| Item | What's needed |
|---|---|
| Gemini | Decision on free-tier terms (18+ only, Google may use content). Default: off |
| Google sign-in for students | Done for testing. Before launch: publish the Google consent screen (may need Google verification), decide on a Supabase custom domain (paid) |
| Android APK on a real phone | The APK is built locally (`build/learnivo-ai-0.1.0.apk`, debug-signed, for testing). Owner installs it and tries the camera (photo doubts), microphone (voice, lectures) and notifications, which the emulator cannot fully test |
| GitHub | Code pushed 2026-12-07 to the private repo github.com/neevdhameliya7194-art/Learnivo-AI (branch master, no CI workflows) |
| iOS build / Sign in with Apple / TestFlight | Paid Apple Developer membership. Not purchased |
| Public deployment / store listing | Explicit approval, per DEPLOYMENT.md |
