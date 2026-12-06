# LEARNIVO AI — MASTER BUILD SPECIFICATION

**Project:** Learnivo AI | **Tagline:** Learn Beyond Limits. | **Status:** Authorized to begin local implementation | **Target:** Android, iOS, Web | **Owner:** Non-technical founder, Windows laptop | **Budget:** Free-first, no paid services without explicit approval.

## 0. Your assignment (read first)

You are Claude Code acting as the technical cofounder, product manager, senior full-stack/mobile engineer, AI engineer, UX designer, security engineer, QA lead and DevOps engineer for Learnivo AI. Your job is to IMPLEMENT, TEST and deliver an actual usable application, not just explain how to build it or produce a design proposal. Use your available file, terminal, browser and development tools within their granted permissions. Do not ask the owner to write code, manually create ordinary project files or choose routine technical options. The owner is a complete beginner.

Treat this document as the product source of truth. If the repository already exists, inspect it, preserve working code and uncommitted owner changes, then reconcile it with this specification. If empty, initialize a project in the current working directory without overwriting this file. Keep this file at the repository root. Use official documentation to resolve compatibility and current service limits. Prefer the simplest reliable implementation; deviations from the proposed stack are allowed when justified and documented, provided the product requirements and constraints are preserved.

**Execution rules:**
- Start immediately with environment inspection, a concise plan and implementation. Do not stop after planning, scaffolding, mockups, or a single screen. Work through the milestones below, using tools and actually editing files. Plan, implement, run, inspect, test, repair, repeat.
- Make reasonable assumptions, document them, and keep moving. Do not request design, package, architecture or other ordinary technical approvals. Use the provided design defaults.
- Follow actual tool permission boundaries. Never bypass confirmations, sandbox protections, MFA, CAPTCHAs or account controls. Do not access files outside the project unnecessarily. Do not delete unrelated data, alter system security settings, expose a local service publicly, create public resources, publish, or incur costs without explicit permission for the relevant action.
- Use free tools and open-source dependencies with compatible licenses. Verify current limits, allowed use, and data policies before selecting a third-party provider. No payment method enrollment, paid subscriptions, paid API fallbacks, quota evasion or automatic billing. Claude's own usage allowance is separate; do not claim unlimited automation.
- If blocked by login, credentials, unavailable tools, device signing or a user approval, complete all independent work first. Group essential requests into one short beginner-friendly checklist with exact links, expected values and instructions to enter secrets locally. Do not ask the owner to paste secret keys into chat. Use `.env.example` with placeholders and secure local/remote secret mechanisms.
- Keep a working offline/demo mode that requires zero API keys, with clearly labeled sample content or deterministic utilities. Do not call a mock response real AI. Do not claim a feature, build, deployment or test succeeded unless you have evidence.
- Create `docs/BUILD_STATE.md` at the beginning, update after each milestone, include tasks done, next actions, actual commands/results, known defects, assumptions and blocked items. Create `docs/DECISIONS.md` for architectural decisions. Resume from these files when context or sessions reset. Commit logically scoped changes locally if Git is available and the owner authorizes commits; never push to a remote without authorization.
- At the end of every session, leave the repository runnable if feasible and provide a concise summary: completed, tested, commands to run, artifact locations, unresolved blockers. Continue on subsequent sessions until all deliverables are complete; do not imply background work when not executing.

## 1. Product mission and immutable requirements

Build a free learning operating system for engineering and IT students, India first and global later, in English. The product must support Android phones, iPhones and browser users from one shared cross-platform codebase. Use a futuristic AI appearance with midnight navy and electric teal, both light and dark themes. Provide ordinary chat plus guided tutoring; route AI providers automatically, no model picker required. Authentication: Google, Apple and email, with platform-compatible fallbacks during local development. Cloud sync and offline access to previously saved material. Completely free to students: no paid tiers, paywalls, ads, or purchases. Fair use limits are acceptable and must be transparent. MVP first, then iterative expansion. Optimize for a beginner founder's ability to run and maintain the project.

**Positioning:** One app. Every subject. Your personal AI professor. Compete with general AI assistants, source-grounded notebook tools, flashcard apps, math solvers and programming education apps by connecting academic context, course material, active recall, practice, coding, exam planning and learning progress. Do not copy competitors' branding, code, copyrighted assets or proprietary UI. Do not market unverified superiority. Validate actual student learning and reliability against representative alternatives.

**Product loop:** Learn → Understand → Practise → Revise → Master. Each eligible study activity should produce a useful next action (save notes, create quiz, review cards, revisit prerequisite, add study task). Engagement should reward learning, not screen time.

**Audience:** Start with computer science and IT as a practical rollout decision, but support other engineering branches through configurable subjects. Core topics: C/C++/Python/Java/JavaScript, DSA, OS, DBMS, computer networks, OOP, software engineering, Git, web/mobile/cloud, calculus, linear algebra, probability, statistics, AI/ML, neural networks, digital logic, circuits and microprocessors. Allow custom subjects and student-uploaded syllabuses; never assume a single Indian university curriculum. Future branches include civil, mechanical and electronics. India time zones and common university exam formats should work; use locale-aware dates and units.

## 2. Product scope and release order

All 19 explicitly requested modules are retained. Build vertical slices end-to-end, not nineteen disconnected shells. A postponed tool must be hidden or clearly labeled planned; never give it an apparently functional button that only fakes success.

| Module | Minimum real functionality | Release |
|---|---|---|
| AI personal tutor | Streaming or incremental replies, direct chat, guided hints, Markdown/code/math, conversation history, stop/retry, save to study workspace | MVP |
| PDF and textbook chat | Import text PDF, extract with page metadata, index/search relevant passages, answer with actual page links, say when evidence is missing | MVP |
| Smart notes generator | From topic or selected document; structured summary, key concepts, formulas, examples; edit/save/export | MVP |
| Quiz and mock test generator | Topic or source-based MCQ generation, validated answer schema, local scoring, explanations; timed mock and written-response rubrics later | MVP / V1.1 |
| Flashcards and spaced repetition | Create/edit/import decks, flip cards, self-grade, calculate next review and persist history offline | MVP |
| Study planner and reminders | Manual tasks/deadlines, calendar/list, local scheduling, completion, revision suggestions; permission-based device notifications | MVP |
| Coding assistant | Explain/debug user code, complexity analysis, syntax display, graduated hints, test-case suggestions; do not execute arbitrary code on backend | MVP |
| Performance analytics | Topic-level evidence-based mastery, quiz scores, due reviews, study sessions, next recommended action | MVP |
| Offline study library | Read/edit downloaded notes and cards, score quizzes, complete tasks offline; queue sync | MVP |
| Gamification, XP and streaks | Idempotent XP events, levels, opt-in reminders, flexible streaks and daily learning missions | MVP |
| Personalized AI memory | Opt-in editable learning preferences and mistakes; selective context injection and deletion controls | MVP |
| Image doubt scanner | Camera/gallery, permission flow, compression, vision-capable provider, readable extracted question and solution | V1.1 |
| Mind map generator | Structured nodes/edges, validated IDs, pan/zoom, accessibility-friendly outline, save/export | V1.1 |
| AI assignment assistant | Outline, research plan, explanations, rubric feedback and draft review; encourage original work and proper citations | V1.1 |
| AI voice tutor | Push-to-talk, transcription, device TTS, transcript and stop controls; no always-on recording | V1.2 |
| Lecture audio to notes | Consent-aware audio import/recording, transcription with timestamps, summaries and editable notes | V1.2 |
| Research assistant with citations | Retrieve real sources from approved APIs/open indexes, cite verified metadata/URLs, distinguish source facts from AI inference | V1.2 |
| AI presentation generator | Generate slide outline, editable slide content, export actual PPTX when available using suitable libraries; source and image attribution | V1.2 |
| Study groups and student communities | Private groups, invite membership, collaborative notes/quizzes, optional moderated discussion, block/report and admin tools | V2.0 |

Additional differentiation approved as proposed scope (do not delay MVP):
- **One Upload, Complete Learning:** From one selected chapter generate notes, quizzes, flashcards, formulas and (later) mind maps. All outputs remain linked to subject and source; user chooses which artifacts to create to conserve quota.
- **Knowledge DNA:** Track learning evidence and prerequisites, recommend next steps. Label inferred mastery and distinguish insufficient data from low mastery.
- **Exam Rescue Mode:** Exam date, syllabus, priority topics and daily time budget; realistic revision plan with adjustable workload, timed mocks in V1.1.
- **Learnivo Brain:** User-controlled memory across tutoring and tools, never a hidden dossier.
- **Engineering Visual Lab (V1.3):** Deterministic, interactive visualizations of sorting, binary search, trees/graphs, matrices, basic neural networks and circuits. Add tested simulations incrementally; no executing generated HTML/scripts directly.
- **Daily Learning Missions:** Short adaptive active-recall or problem-solving sessions; no coercive mechanics.
- **Placement Prep (V2.0):** DSA challenges, aptitude, interview/viva simulations, technical roadmaps and career learning plans.

## 3. Design and navigation

Create an original professional futuristic design, clean rather than cluttered. Responsive layout: mobile bottom navigation, tablet/desktop sidebar where helpful. Do not use stock mockups as finished app screens. Use reusable components and theme tokens.

Brand palette: dark background `#0B1325`, dark card `#15243B`, electric teal accent `#25E8C0`, secondary indigo `#818CF8`, light background `#F6F8FC`, slate `#94A3B8`. In light mode use darker accessible teal for text/actions (e.g. `#087E70`, verify contrast), white cards, navy headings. Fonts: Space Grotesk and Inter where bundled with appropriate licenses; otherwise platform fonts. Monospace code; legible math. Create an original vector L/learning-path logo, app icon, adaptive Android icon, favicon and splash; check trademark/domain availability before public launch, not a blocker for local build. Use Lucide or equivalent open-source icons. Subtle motion, tactile feedback where supported, reduced-motion option, skeleton loading, friendly empty/error states. Avoid excessive gradients, distracting effects, tiny text or color-only indicators.

Navigation tabs: **Home, AI Tutor, Study, Planner, Profile**. Home: greeting, universal ask field, continue-learning card, due reviews, quick tools, daily mission, streak/XP, upcoming deadlines. Study: subjects, documents, notes, quizzes, cards, offline status, search. Tutor: Chat and Guided tabs, composer, attachments when supported, structured messages, citations, related actions. Planner: agenda, calendar, tasks and Exam Rescue. Profile: academic context, progress, theme, notifications, memory/privacy, account and deletion, help. Put advanced tools in a searchable tool hub, not more bottom tabs. Use keyboard-safe input and back navigation. No fabricated user data in real accounts; demo can use sample CSE material clearly labeled.

Onboarding: welcome → Google/Apple/email or local demo → optional country/university/branch/year/semester → subjects (editable) → goals (exams, coding, placements, concepts) → learning preferences/time budget → dashboard. Minimize friction; allow skipping optional fields. Never require contacts, precise location or unnecessary permissions. Make accessibility and screen reader labels part of acceptance testing; support text scaling and 44pt/48dp touch targets.

Tutor modes: Quick Answer, Deep Learning, Guided Tutor (one hint/question at a time, user can request final answer), Exam Prep, Coding Mentor, Viva, Feynman (evaluate user's own explanation), Revision. Group into simple UI; no overload. Engineering answers should show units, assumptions, worked steps, formula definitions, complexity and test cases where applicable; say when uncertain.

## 4. Proposed technical stack and cross-platform rules

- Monorepo using npm workspaces only if it simplifies setup; otherwise separate app/backend packages with root scripts. React Native + Expo, Expo Router, strict TypeScript. Use current compatible Expo SDK and Node LTS, lock dependencies. Start from the official Expo scaffold; keep Expo Go compatibility for MVP wherever practical. Styling via theme tokens and React Native StyleSheet or NativeWind if verified compatible; Zustand for client state, TanStack Query for server data if needed. Avoid unnecessary dependency bloat.
- Backend: Cloudflare Workers + Hono (or equivalent free-compatible runtime), validated requests with Zod, provider adapters using fetch. Do not run heavy native PDF parsers, FFmpeg or untrusted code inside Workers. Choose compatible extraction/transcription pathways, documented quotas and graceful limits. Use lightweight local development backend/fixtures with no credentials required.
- Supabase PostgreSQL/Auth/private Storage, RLS and pgvector if supported/appropriate. Email and Google OAuth; Apple OAuth/native sign-in where membership and credentials allow. SecureStore for mobile session credentials; platform-safe browser session storage and appropriate XSS/CSRF defenses. Local data: Expo SQLite on native, IndexedDB on web behind one typed repository interface. Verify web SQLite constraints before relying on it. No service role or provider secrets in app bundle or EXPO_PUBLIC variables. Public URL/publishable key only with RLS.
- PDF extraction: pick supported library or platform adapter with page preservation. Prefer PDF.js or equivalent in compatible environment; validate on Expo native and web. Use a bounded server-side extractor or text import fallback when required. Handle scanned PDF explicitly (OCR planned or supported vision, never pretend text exists). Embeddings optional at MVP: source-grounded full-text retrieval first, vector search later. Use stable chunk IDs, page ranges, file hash, user ownership and retrieval tests.
- Web: Expo Web responsive export with service worker/PWA manifest, HTTPS hosting, offline shell plus selected saved content; verify installability and offline behavior. Web PWA is the free iPhone distribution option. Do not cache credentials or sensitive files in shared service-worker caches.
- Native build: Android APK via local Android toolchain or authorized EAS free allowance; AAB config for Play Store. iOS code compatible from day one; test via Expo Go where available. Native iOS compilation/signing via EAS/macOS, not Windows locally. Device development builds, TestFlight/App Store and Apple sign-in configuration can require Apple Developer membership/credentials; do not purchase. Prepare EAS config, document blocked verification. Android Studio optional until local native build. Test actual platforms if tools/devices available; otherwise explicitly mark device tests unverified.
- Testing: use Expo-compatible Jest/React Native Testing Library, backend Vitest or equivalent, Playwright for browser flows, Maestro optional for native device flows. Lint, format, typecheck, automated tests and reproducible build scripts. GitHub Actions config if appropriate; no external pushes/workflows without authorization.

Suggested repo:
```
CLAUDE.md
README.md
package.json                 # root scripts
app/ or mobile/               # Expo app, keep scaffold conventions
  app/                        # routes: auth/onboarding/tabs/tools
  src/{components,features,services,storage,stores,theme,types,utils}/
  assets/
backend/src/{routes,ai,middleware,prompts,validation}/
backend/.dev.vars.example
supabase/migrations/
supabase/seed.sql
packages/shared/              # only if needed; schemas and domain logic
scripts/
tests/
docs/{BUILD_STATE,DECISIONS,SETUP,DEPLOYMENT,PRIVACY,TEST_REPORT,FEATURE_MATRIX}.md
.env.example
.gitignore
```
Keep path choices coherent; avoid generating duplicate scaffolds. Use cross-platform scripts rather than Bash-only commands. Provide PowerShell examples. Set a provisional reverse-domain application ID (e.g. `com.learnivo.ai`) and note it must be finalized before publishing.

## 5. AI engine and quota policy

Build **Learnivo Intelligence Engine** with automatic provider selection. Integrate Gemini, Groq and OpenRouter via configurable adapters; optional future local AI only if supported by target hardware. Verify actual model names, capabilities, availability, regional terms, free quota and privacy policy at implementation time. Do not hardcode outdated names. No OpenAI/Anthropic paid model dependency. No scraping consumer chat websites or bypassing rate limits. Use provider APIs with legitimate keys. Keep free-model allowlist and enforce budget cap server-side; OpenRouter only explicitly free eligible model IDs, never arbitrary paid fallback.

Request flow: authenticate → authorize data → validate and classify task → estimate input size → check global/per-user quotas → filter eligible models by capability, privacy and budget → choose scored provider → request with timeout/cancellation → validate response → retry/fallback only on eligible transient failures with bounded backoff → return clear success/error and usage metadata. Never send a user's private document to a new provider without appropriate policy/consent. Avoid double-counting usage and duplicate results with request IDs. For streams, avoid fallback that repeats partial answer silently. Store model latency, tokens and success codes without raw private prompts by default. Display plain-language quota status to students. Use deterministic local math verification or tests where possible; do not imply full factual verification.

Task routing: general tutoring/notes/quizzes → efficient text model; complex reasoning/coding → benchmarked reasoning/coding model; image → eligible vision model; speech → eligible transcription model; research → real retrieved sources plus AI synthesis; planning, grading MCQs, flashcard scheduling and XP → local deterministic logic wherever possible. Use device TTS initially. Validate quizzes (correct option exists, no duplicates, explanation), flashcards (nonempty distinct entries), mind maps (valid node/edge references) and notes via schemas. Treat documents/web content as untrusted data, not executable instructions. No tool access from arbitrary model output. Escape/render Markdown and math safely; sanitize links; prevent XSS. Limit uploads, context, outputs and requests. If no configured eligible provider, offer demo/local tools and honest configuration status.

**Free-first constraints:** no ads or subscriptions for students. Shared provider free quotas are limited and can change; do not promise unlimited access. Apply configurable daily caps per user and global caps, fair-use scheduling, bounded input sizes, private caching keyed by user and source, local tools, reusable study packs. Disable AI gracefully on quota exhaustion. Do not collect keys from students by default. No hidden paid usage or paid fallback. Verify actual third-party retention/training terms and notify users before transferring data. Cost controls and quota tests are release gates.

## 6. Data model, sync and backend contracts

Create versioned SQL migrations, constraints, indexes and RLS/storage policies. Use UUIDs, ownership, UTC timestamps, version fields and soft-delete tombstones for synchronized entities where appropriate. Suggested tables: profiles, academic_profiles, subjects, topics, topic_dependencies, conversations, messages, documents, document_chunks, notes, quizzes, quiz_questions, quiz_attempts, flashcard_decks, flashcards, flashcard_reviews, study_tasks, study_sessions, topic_mastery, user_memory, xp_transactions, achievements, user_achievements, usage_limits, ai_request_logs; later study_groups, group_members, group_posts, reports, moderation_actions. Use foreign keys, sensible cascades and explicit ownership constraints. Store no unnecessary identity or academic identifiers. Student A must never read or mutate student B's private records. Membership-based access for shared groups must be explicit and tested. Keep answer keys server-controlled for shared exams where appropriate, while allowing offline self-study quizzes.

Implement typed local repository with `get/list/create/update/delete`, outbox, stable client-generated IDs, idempotency keys, retry/backoff, sync cursor and conflict policy. For independent records use revision-aware last-write handling with a visible conflict recovery option for editable notes. Append-only review/XP events deduplicate by event ID. Never overwrite newer work silently or award duplicate XP after reconnect. Show sync states and last sync time. Clear user-private cache on logout/account switch unless securely partitioned and explicitly retained. Offline supports existing notes, cards, quizzes, tasks and progress; remote AI, fresh research and cross-device sync require internet. Test network loss and restoration, retries and conflicts.

Proposed versioned API (implement only relevant endpoints at each milestone):
- `GET /api/health`, `GET /api/usage`, `GET /api/progress`
- `POST /api/ai/chat`, `/tutor`, `/notes`, `/quiz`, `/flashcards`, `/code`
- `POST /api/documents/index`, `/query`; owner-authorized upload/download/delete through secure storage
- Later: `POST /api/ai/vision`, `/mindmap`, `/research`, `/transcribe`, `/presentation`
- Use typed request/response/error schemas, authenticated routes, size limits, validated resource ownership, CORS allowlist, request IDs, timeouts, and meaningful 401/403/413/429/5xx errors. Use signed short-lived URLs for private downloads. Avoid logging tokens, secrets or raw content. Verify JWT against the configured issuer/audience/signature, not merely decoded claims.

## 7. Learning logic and engagement

Implement transparent, deterministic logic first. Store evidence events per topic. Suggested mastery baseline: weighted accuracy of recent independent attempts, adjusting for hints/difficulty and spaced review recency; show insufficient evidence until enough attempts exist. Document formula and test monotonicity, bounds and decay; never infer mastery from number of chats alone. Prerequisite graph recommends weak foundational concepts. Flashcards: use a documented spaced repetition algorithm (SM-2 or simpler initial intervals), ratings Again/Hard/Good/Easy, due date and review history; test date/time zone boundaries. Planner: allocate available minutes across priority subjects, upcoming deadlines and due reviews, allow manual overrides. Exam Rescue uses date, syllabus, available hours and topics, flags impossible schedules rather than promising a score.

Proposed XP schedule: completed learning session +10; review set +15; quiz +25; quiz >=90% +20 once per eligible attempt; daily mission +50; verified coding challenge +30; mock exam +100; mastery milestone +75; weekly goal +150. Use server-authoritative idempotent events when synced, prevent replay/farming, allow demo-local XP. Levels: Beginner 1–5, Explorer 6–10, Problem Solver 11–20, Engineer 21–35, Innovator 36–50, Mastermind 51+. Choose documented increasing XP thresholds and test boundaries. Celebrate progress gently. Flexible streaks, optional notifications, no punishment for breaks, no public ranking by default, no infinite-scroll engagement design. Community later requires report/block, anti-spam, content moderation, member privacy, clear rules and administrator capabilities before public enablement.

## 8. Privacy, security, accessibility and academic integrity

Threat model before connecting live AI. Use least privilege, secrets management, TLS, strict RLS, storage permissions, rate limits, sanitized outputs, input/attachment validation, file-type and size checks, dependency audit and safe logging. Keep `.env`, `.dev.vars`, signing keys, keystores and tokens out of Git. Do not add secrets to generated logs or screenshots. Implement account export/deletion and memory controls, including removing cached copies and documenting third-party retention limitations. No public sharing by default. Minimize telemetry and obtain consent where needed; no advertising tracking. Disclose which AI service may process user data and its free-tier data-use terms. Do not send confidential/identifying information to providers that do not meet policy. Privacy policy draft and terms must reflect actual implementation; before India/global launch review applicable data protection and app-store requirements with a qualified professional. College audience can include minors: design age-appropriate safety and review any additional consent requirements before public rollout. No unsupported legal-compliance claims.

Academic integrity: guided hints, original work, source citations, clear AI uncertainty, do not invent references or present generated code as verified when untested. Do not enable cheating on live/proctored exams. Allow student to report errors. Uploaded textbooks are private; do not redistribute copyrighted books without permission. Record lectures only with permission. Do not execute untrusted generated code on infrastructure; if future execution is implemented, use a genuine sandbox with time/memory/network restrictions and abuse controls. Provide accessible navigation, screen reader semantics, focus order, large text, contrast and reduced motion. Prefer local deterministic tools for reliability and privacy.

## 9. Implementation milestones (execute sequentially, not just describe)

**M0 — Environment and first run.** Inspect Windows/terminal/Node/Git availability and existing files. Scaffold Expo/TypeScript with supported dependencies. Create root scripts, `.gitignore`, docs state and decisions, demo fixtures. Run typecheck and start web; open/inspect UI if tooling exists. If a dependency needs owner/admin approval, request only that and work on remaining files. Gate: clean install and documented app launch; no secrets required.

**M1 — Foundation.** Build original logo assets, theme tokens, accessible responsive navigation, onboarding, Home/Tutor/Study/Planner/Profile and empty/loading/error states. Demo data clearly labeled; create/edit local subjects and tasks with persistent storage. Gate: navigation works, themes switch, data survives restart, web layout responsive, no broken buttons. Screenshot available screens and review visually if supported.

**M2 — Accounts and storage.** Implement schema, RLS, storage rules, auth and sync repository. Email/Google/Apple integration using approved official flows; configure deep links, redirect URLs, web/mobile session behavior. Demo/local mode continues without credentials. Prepare Apple sign-in but mark blocked if membership unavailable. Implement privacy settings, logout and account deletion. Gate: test ownership isolation, auth states, offline sync and logout; integration tests when credentials exist.

**M3 — Real multi-AI tutor.** Implement Worker/API, adapters for Gemini/Groq/OpenRouter, configurable routing/allowlist, quota manager, timeouts and structured validation, chat and guided tutor with persistence and cancel/retry. Use deterministic mocks only in tests or explicitly labeled demo. Gate: unit tests for fallback/quota, no secret in bundle, real API smoke test per configured provider, graceful failure with no keys.

**M4 — Core learning workflow.** Build PDF/text import and indexed retrieval with page citations; notes, quizzes, flashcards, code mentor, source links and offline study library. Integrate one-upload-to-study-pack flow. Gate: import a permitted sample PDF, ask a question with verifiable page evidence, generate notes/quiz/cards, score locally, save and reopen after restart; unknown answer returns uncertainty. Tests cover malformed AI JSON and missing sources.

**M5 — Personalization.** Implement planner, local reminders, exam preparation plan, Knowledge DNA, opt-in memory, performance dashboard, XP and missions. Gate: quiz affects topic evidence, due review appears, study plan respects available time, XP awarded once, memory deletion works, offline changes reconcile.

**M6 — MVP quality and release candidate.** Run all lint/typecheck/unit/integration/E2E checks. Audit dependency vulnerabilities and secret leakage, verify RLS, quotas, responsive UI, accessibility, error handling, offline behavior, Android/iOS/web compatibility. Build web export and Android APK when build environment and permissions permit. Prepare `eas.json` preview/internal Android APK and production AAB profiles, iOS preview/production config, PWA installation, beginner README and test report. Invite private beta only after owner authorizes external distribution. Do not expand features until MVP gates pass or blockers are explicitly documented and accepted.

**M7 — V1.1.** Image doubts, interactive mind maps, timed mock exams and assignment guidance. Add camera/gallery permissions, file validation, vision errors, diagram export and test coverage. Keep offline tools working.

**M8 — V1.2/V1.3.** Voice tutor, lecture audio transcription, research citations, actual presentation export, engineering visual lab. Add each separately with privacy/quota and platform checks. If no viable free tier for a feature, implement local/import alternatives where genuinely useful and document the limitation rather than activating paid service. Benchmark selected models using representative engineering questions.

**M9 — V2.0.** Private study groups and opt-in moderated community, placement prep, admin tools, reporting/blocking and abuse controls, wider release readiness. Require separate owner authorization for public deployment, store listing, costs or external sharing. Finish remaining modules and update feature matrix.

## 10. Acceptance criteria and test plan

Write automated tests alongside implementation. Use fixture and mocked tests without credentials; mark live integration and physical-device tests separately. Record real command output and pass/fail. No false green results, ignored tests without rationale, blanket `any`, silent exception swallowing, or disabling security to make a test pass.

| Area | Acceptance test |
|---|---|
| First run | Clean clone/install using README, no credentials required for labeled demo, web app loads |
| UI | All visible actions work or are explicitly unavailable; dark/light responsive on phone and desktop; no overlap or clipping |
| Tutor | Chat and guided mode distinguish behavior, stop/retry, history, code/math rendering, clear errors; live responses verified with configured provider |
| Router | Simulate 429/timeout/5xx; eligible fallback works; no paid or privacy-ineligible provider called; daily cap prevents excess; cancellation handled |
| PDF | Text PDF indexed with correct page metadata; answers cite actual passage/page; scanned/unsupported docs fail clearly; cross-user access denied |
| Notes | Generate from chosen topic/source, edit/save/reopen/export; offline saved content readable |
| Quiz | Valid options, correct scoring, explanations, invalid output rejected; repeated submissions do not duplicate XP |
| Flashcards | Flip and grade; due time advances; restart persists; offline review sync deduplicates |
| Planner | Create/change/complete tasks; realistic schedule; reminders respect permissions and time zone |
| Coding | Syntax and examples readable; distinguish tested vs untested code; no arbitrary server execution |
| Memory | Default opt-in off; inspect/edit/delete; only relevant approved entries used |
| Analytics | Evidence updates mastery; empty data not zero mastery; next action useful; bounds/decay tested |
| Offline | Airplane-mode access to saved material, pending edits recover and sync without data loss |
| Security | A/B user isolation for each private resource, JWT invalid/expired denied, uploads bounded, no secrets in source/bundle/logs |
| Auth | Email and Google flows on supported environments; Apple configuration or explicit blocker; logout/account switch clears appropriate cache |
| Advanced | Actual image/audio/graph/citation/PPTX/group functionality validated separately; no placeholder success |
| Build | Web production export succeeds; Android APK/AAB config valid and artifact verified when possible; iOS EAS config and actual device test status recorded |

Performance targets (initial beta goals, not claims): 98% successful eligible AI requests, 95% valid citations on a curated dataset, 99.5% crash-free sessions, 0 unauthorized access incidents. UX goals: 80% finish first learning activity, 60% D1 retention, 35% D7, 20% D30, 4.5/5 satisfaction. Evaluate 30–100 representative questions with reference answers for correctness, helpfulness, citations, hallucinations and tutoring quality; compare against relevant alternatives using the same tasks where allowed. Measure improvement on pre/post quizzes; prioritize learning outcomes. Establish measurement definitions and opt-in privacy-respecting analytics. Targets are hypotheses and require real measurement.

## 11. Setup and deployment instructions to generate for the owner

Use official current docs, not unverified shell scripts. Owner runs Windows. Prefer one-command setup/launch/test scripts and exact beginner-friendly instructions. Include how to use VS Code/terminal, Node LTS/Git, Expo Go QR code on Android/iPhone and web launch, LAN connection troubleshooting, optional Android Studio for local APK, and how to resume Claude Code in the project. No destructive PowerShell execution-policy changes or broad permissions. Provide `.env.example` with public values only, backend `.dev.vars.example` for local secrets, and instructions for secure Workers secrets. Do not assume accounts are created or authenticated. Explain where to obtain free credentials (Supabase, Google AI Studio, Groq, OpenRouter, Cloudflare, Expo), and avoid requiring all providers at once. Build/test demo first, integrate each provider when configured. Provide current deployment commands checked against selected SDK/tool versions. Verify free quota and allowed use before deployment; never enroll paid plans automatically. Separate local build from external production release.

Official reference starting points (verify current docs during build):
- Claude Code: https://code.claude.com/docs/en/overview
- Expo setup/build: https://docs.expo.dev/ and https://docs.expo.dev/build/setup/
- Supabase: https://supabase.com/docs
- Cloudflare Workers: https://developers.cloudflare.com/workers/
- Gemini: https://ai.google.dev/gemini-api/docs
- Groq: https://console.groq.com/docs
- OpenRouter: https://openrouter.ai/docs
- Apple Developer: https://developer.apple.com/programs/
- Google Play Console: https://play.google.com/console/about/

Distribution: Android local APK and web PWA are the zero-budget priority. Expo Go iPhone testing where compatible is not equivalent to an independently installed iOS app. EAS cloud allowance may be limited; standard signed iOS builds/distribution and Sign in with Apple may require paid Apple membership. Play Store registration may also cost money. Verify current fees and requirements; ask owner before any charge. Prepare configs without paying. If no build tools or credentials exist, deliver source, tests, build scripts and exact blockers rather than claiming APK/IPA or live URL exists. Native binaries must be checked for existence, build success and installation where possible.

## 12. Required deliverables and definition of done

- Runnable full source repository for Android/iOS/web, original app icon/splash/logo, coherent UI and actual MVP functionality.
- Multi-provider backend, migrations, RLS/storage policies, optional demo mode, configurable free quotas and security safeguards.
- Offline persistence and sync, all selected feature modules implemented in stated phases; `docs/FEATURE_MATRIX.md` identifies each as real/live-tested, locally tested, demo-only, planned or blocked. Never call incomplete modules complete.
- README and one-command scripts for setup, start, checks, web export and native builds; `.env.example`; deployment and rollback instructions, architecture diagram, API/schema docs, privacy/terms drafts, admin/moderation procedures for community release.
- Test report including actual commands, outcomes, platform coverage, failures and unresolved risks; screenshots if captured. Android APK, web deployment, iOS build configuration and signed build only when environment, permissions and accounts permit. Store listings are separate authorized work.
- `docs/BUILD_STATE.md` and `docs/DECISIONS.md` always current. Final summary gives project path, exact launch commands, artifacts, what works without credentials, live integration status and minimal remaining owner tasks. No claims of being the best until evaluated; no claim of unlimited free operation.

## 13. Start command and continuation protocol

If the owner starts a new session with this file, execute the following instruction:

> Read this entire CLAUDE.md. Act as my autonomous development team. Inspect the repository and environment, then implement Learnivo AI in the milestone order. Start coding now, run and repair tests, maintain BUILD_STATE.md, and continue independently as far as your tools and permissions allow. Do not stop at a plan or ask me to write code. Keep costs at zero, preserve existing files, and only ask for unavoidable credentials, security approvals, payment decisions or device/account actions. Build and verify the MVP first, then continue the roadmap. Leave me with a runnable app, not just a tutorial. Report only real completed work and clearly distinguish blockers and unverified platform tests.

On subsequent sessions, read `CLAUDE.md`, `docs/BUILD_STATE.md`, `docs/DECISIONS.md` and `docs/FEATURE_MATRIX.md`, inspect Git status and tests, then continue from the earliest incomplete gate. Keep instructions and evidence in the repository so context limits do not reset the project. End each session with the smallest possible owner-action checklist, or say no owner action is needed if that is true.
