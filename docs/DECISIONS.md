# Architecture decisions (ADR log)

Each entry: context → decision → consequences. Newest decisions are appended at the end.

## ADR-001 · npm workspaces monorepo
- **Context:** the app and the API share schemas and learning logic (SRS, mastery, XP, planner, retrieval). The owner needs one-command setup on Windows.
- **Decision:** use npm workspaces with `mobile/` (Expo), `backend/` (Worker) and `packages/shared/` (pure TypeScript, no platform APIs). Root scripts use Node `.mjs` helpers rather than Bash, so they work in PowerShell.
- **Consequences:** a single `npm install`. Shared logic is tested once with Vitest and used by both sides.

## ADR-002 · Expo SDK 58, expo-router, custom tabs
- **Decision:** start from the official Expo scaffold (SDK 58, React Native 0.88, React 19, React Compiler, strict TypeScript, typed routes). Tabs use `expo-router/ui` headless Tabs, so the same routes render a bottom bar on phones and a sidebar at ≥ 900 px.
- **Consequences:** Expo Go compatible (no custom native modules). Styles must go on `TabList` itself; Slot children can't receive style arrays.

## ADR-003 · Local storage: IndexedDB on web, expo-sqlite on native, one interface
- **Context:** expo-sqlite on web needs WASM plus cross-origin-isolation headers, which are fragile for a PWA on free hosting.
- **Decision:** a `StorageBackend` interface (`storage/backend.ts`) with `indexeddb.ts` (web), `sqlite.ts` (native) and `memory.ts` (tests). Records are stored as JSON rows keyed by (collection, id). The whole library is hydrated into a Zustand store on launch.
- **Consequences:** simple and fast for a student-sized library (thousands of records). For very large libraries, query-level loading is a later optimisation.

## ADR-004 · Sync: generic versioned envelope + outbox
- **Decision:** one Postgres table, `sync_records(user_id, collection, id, payload jsonb, version, deleted, server_updated_at)`, protected by RLS. Clients push compacted outbox ops (with retry/backoff) and pull by `server_updated_at` cursor. Conflict policy:
  - Last writer wins by version for independent records.
  - **Notes** keep both versions: the server copy is saved as "(conflict copy)".
  - Append-only collections union by id.
  - XP is de-duplicated by `eventKey`, enforced with a server unique index.
- **Consequences:** adding a collection needs no migration. Server-side queries over payloads are limited, which is acceptable because analytics are computed on the device.

## ADR-005 · Learnivo Intelligence Engine: providers and policy (checked 2026-12-05)
- **Decision:** OpenAI-compatible adapters for Groq, OpenRouter and Gemini (via Gemini's OpenAI-compatible endpoint), tried in privacy-first order: **Groq → OpenRouter (free) → Gemini**.
  - **Groq:** no data retention by default; allowed for private-document passages.
  - **OpenRouter:** only model IDs ending in `:free`. A non-free ID disables the provider at config time, so a paid fallback is impossible. Never receives private documents.
  - **Gemini free tier:** Google may use content to improve products, and the free tier is for users 18+. It is **off until the owner sets `GEMINI_TERMS_ACK=true`**, and never receives private documents.
  - Model IDs are defaults in `backend/src/ai/providers.ts`, overridable via `*_MODELS` env vars, because names change often.
- **Update 2026-12-06:** Groq retired its Llama 3.x models (HTTP 404 "model does not exist"). The defaults are now `openai/gpt-oss-20b` (fast) and `openai/gpt-oss-120b` (general/reasoning), taken from the live `GET /openai/v1/models` list. Each provider's other configured models are now backups after the preferred one, and a retired-model response (404/decommissioned) counts as a reason to try the next model.
- **Consequences:** with only Groq configured, everything works. Without Groq, document Q&A falls back to offline extractive answers rather than sending private text to a provider that may train on it.

## ADR-006 · Quotas and fair use
- **Decision:**
  - Per-user (40/day), guest (15/day) and global (800/day) caps, set by Worker vars.
  - With Supabase, counters live in Postgres and are updated atomically by service-role-only RPCs (`consume_ai_quota`, single use per request ID: a repeat is refused, not served free, since 2026-12-07; `refund_ai_quota` when all providers fail).
  - Without Supabase, an in-memory counter is used (local dev only).
  - Every AI request is bounded by `LIMITS`.
- **Consequences:** shared free quotas can't be drained by one user. The students' daily allowance is shown in Privacy & AI usage.

## ADR-007 · PDF extraction on the API, documents stay on the device
- **Decision:** the app uploads the PDF once to `/api/documents/extract`. unpdf (a PDF.js build for serverless use) returns per-page text, and nothing is stored on the server. Pages with no text are flagged as scanned, and the app says so instead of pretending. Text import and paste are offline alternatives. Documents and chunks are **local-only collections** (not synced) to minimise data held in the cloud.
- **Consequences:** works on web and native without heavy native parsers. OCR is a later feature. Cross-device sync of the extracted text was added as an opt-in per document (ADR-031).

## ADR-008 · XP is device-authoritative for now
- **Context:** the spec prefers server-authoritative XP when synced.
- **Decision:** XP events are created on the device with deterministic `eventKey`s (e.g. `quiz:<attemptId>`, `mission:<date>`) and daily caps. The server's unique index on `(user_id, eventKey)` prevents duplicates across devices.
- **Consequences:** replay and farming across devices are blocked, but a modified client could still award itself XP. Acceptable while there is no public ranking (none by default). Revisit before any leaderboard or reward is added.

## ADR-009 · Offline generators are labelled "Not AI"
- **Decision:** without AI, notes, cards and quizzes come from deterministic extraction of the student's own text (`packages/shared/src/localgen.ts`), always shown with a "Not AI" / "Offline extract" badge. A topic-only request without AI fails honestly instead of inventing content.

## ADR-010 · Worker entry module exports only the default handler
- **Context:** wrangler treats named exports of the entry module as entrypoints, and failed to start with "Incorrect type for map entry 'VERSION'".
- **Decision:** `backend/src/app.ts` holds the Hono app (and is what the tests import). `backend/src/index.ts` only does `export default app`.

## ADR-011 · Auth: Supabase with verified JWTs, guest only in local dev
- **Decision:** the API verifies Supabase access tokens (JWKS, or the legacy HS256 secret) including issuer, audience and expiry. Guest access (random `X-Guest-Id`) is allowed only when `ALLOW_GUEST=true`: on in `.dev.vars`, **off** in `wrangler.jsonc` for deployments. The app stores sessions in SecureStore on native and localStorage on web (Supabase default). Apple sign-in is wired for iOS but blocked on a paid developer membership.

## ADR-012 · Sample content never syncs and never owns the student's work
- **Decision:** sample records carry `demo: true`, are excluded from the outbox, and can be removed in one tap. They attach to the student's own subjects by name instead of creating duplicates. A sample subject that the student files their own work under is converted to a normal subject before cleanup or sync (`data/adopt.ts`).

## ADR-013 · Dev script picks a free API port
- **Context:** port 8787 (wrangler's default) is used by another program on the owner's laptop.
- **Decision:** `npm run dev` probes from 8787 upward, starts the API on the first free port, and passes `EXPO_PUBLIC_API_PORT` to the app.

## ADR-015 · Offline worker precaches the whole web build
- **Context:** Expo splits each screen into its own file, loaded on first use. A runtime-only cache left unvisited screens blank offline.
- **Decision:** after `expo export`, `scripts/build-sw.mjs` writes every build file (7.6 MB) and a content hash into `dist/sw.js`. The worker downloads them on install, and the new hash replaces the old cache on each release. Navigations go network-first with a 4 s fallback to the saved app. `/api/`, other origins and requests with credentials are never cached; student data stays in IndexedDB.

## ADR-016 · Accessible names come from visible text
- **Context:** pressable cards had short labels ("Open DBMS") that replaced their visible content for screen readers, so they hid details (counts, the flashcard question) and failed WCAG 2.5.3.
- **Decision:** pressable cards and rows are named by their visible text. `Card`'s `label` becomes a phone hint, `SrOnly` adds screen-reader-only context (e.g. the full date behind "Sun 6"), and on/off cards use `checked` (checkbox role). Text colours must reach 4.5:1 on every surface they appear on, including tinted chips; `tests/e2e/a11y.spec.ts` enforces this.

## ADR-017 · Timed mock exams are local and snapshot the paper
- **Context:** students need exam-condition practice (V1.1) that works offline and can't be gamed for XP.
- **Decision:** a mock exam stores a copy of its questions (later quiz edits don't change a sat paper), the answers as they are given, and `endsAt`. Time left is always computed from `endsAt`, so reloads, crashes and closed apps don't pause the clock; on reopening after the deadline the exam is submitted with `submittedAt = endsAt`. Selection is seeded, round-robin across topics, with duplicate prompts removed. Scoring is one mark per question with optional negative marking (0, ¼, ⅓). Submission is idempotent. Answered questions count as quiz evidence; skipped ones say nothing. +100 XP once per exam (key `mock:<id>`) only with 10+ questions and half answered, at most 2 a day.
- **Sync:** mocks are a new `sync_records` collection, which the database's check constraint must allow (migration `20261206120000_mock_exams.sql`). When a push batch fails, the app retries it one record type at a time, so a type the server refuses can't block the others.

## ADR-018 · Mind maps are stored as trees
- **Context:** AI returns a node/edge graph that can have reversed edges, extra links or loose nodes. Students also need to edit maps, read them with a screen reader and use them offline.
- **Decision:** every map is stored as a tree (`parentId` per node, one root, at most 80 ideas). `mindTreeFromGraph` turns AI output into a tree: the root is the node named like the title (else the one with no incoming links), edges are followed in either direction, extra links are dropped and loose nodes are attached to the root. Notes become maps on the device with no AI (headings and nested lists become branches). A tree gives a natural outline (the accessible view and the Markdown export), simple editing and a deterministic left-to-right layout shared by the screen and the SVG export. Boxes are real buttons drawn over an SVG of the connecting lines, so they get focus, names and keyboard support; the outline offers the same actions at full touch size. Zoom uses buttons and scrolling; pinch-to-zoom is left for later.
- **Sync:** a new `mindmaps` collection, allowed by migration `20261206170000_mind_maps.sql`.

## ADR-019 · Local Android builds run from a short folder outside OneDrive
- **Context:** the project lives in OneDrive (`C:\Users\Neev\OneDrive\Neev\Learnivo-AI`). Native Android compilation creates object paths of 280+ characters (react-native-worklets, and React Native's generated code for react-native-gesture-handler). Windows' 260-character limit made Ninja fail with "mkdir … No such file or directory". A drive-letter alias (`subst`) did not help, because the build tools resolve it back to the long path. Turning on Windows long paths would need an admin registry change and a newer CMake.
- **Decision:** `npm run build:apk` (scripts/build-apk.mjs) mirrors the source to `C:\lv` with robocopy (excluding `.git`, `node_modules`, build output and local secrets), runs `npm ci` when the lockfile changes, `expo prebuild` and `gradlew assembleRelease`, then copies the APK to `build/`. The config plugin `mobile/plugins/withShortCmakePaths.js` passes `-DCMAKE_OBJECT_PATH_MAX=250` to the app's CMake build so CMake hashes over-long object folder names (a limit of 200 was too tight for the hashed name to fit). No system settings are changed. The native `android/` folder stays generated and git-ignored; Expo Go keeps working.
- **Consequences:** the release APK is signed with the debug key (testing only). Builds use ~3 GB in `C:\lv` plus the Gradle cache in the user profile.

## ADR-020 · Website hosted as static files on Cloudflare Workers
- **Context:** the web app is a static Expo export with a service worker. Current wrangler turns `pages project create` into a Workers deploy; Cloudflare now recommends Workers static assets for new sites.
- **Decision:** a second Worker `learnivo` with only `assets` (`mobile/wrangler.jsonc`, `not_found_handling: single-page-application`), deployed by `npm run deploy:web`. The build points at the published API; `_headers` adds a strict CSP and security headers and is written after the service-worker build so it is never cached. Same Cloudflare account as the API, free plan, no server code.
- **Consequences:** `npm run dev` still uses the local API. Changing the website address means updating the API's `ALLOWED_ORIGINS` and Supabase's redirect list.

## ADR-021 · Assignment guide: guidance and feedback, never the assignment
- **Context:** the product spec asks for outlines, research plans, rubric feedback and draft review while encouraging original work and proper citation. AI can invent references and quotes, and models are generous or inconsistent with marks.
- **Decision:** two AI actions only: a plan (headings, purposes, guiding questions, research questions, search terms, kinds of sources) and feedback on the student's own draft. Prompts forbid writing submittable text and naming specific sources; plans containing URLs/DOIs fail validation. Feedback is accepted only if every rubric criterion is marked within its maximum; the app then clamps to half marks, computes the total itself, and keeps an evidence quote only if it appears in the draft word for word. Marks are labelled estimates. Without AI: an outline template from the marking scheme and on-device draft checks; there is deliberately no fake offline "feedback". Written-answer practice uses the same approach: AI points are rescaled to the question's marks; offline, a key-word check against the student's own marking points, labelled as unable to judge correctness. AI marks are not counted as Knowledge DNA evidence (they are estimates); XP is one learning-session award per item per day.
- **Sync:** new collections `assignments` and `written` (migration `20261207090000_assignments.sql`).

## ADR-022 · Engineering Visual Lab: precomputed frames from tested code
- **Context:** the product spec asks for deterministic interactive visualisations (sorting, binary search, trees/graphs, matrices, basic neural networks, circuits) and forbids running generated HTML or scripts.
- **Decision:** each simulation is a pure function in `packages/shared/src/visuallab.ts` that returns a list of frames (state + a plain-language note + counters). The app only draws frames with React Native views and `react-native-svg`; a shared step player (`mobile/src/components/lab/StepPlayer.tsx`) handles play/pause/step/speed. Inputs are bounded (≤ 16 numbers in ±999, matrices ≤ 4×4, ≤ 2,000 frames) so every step stays readable. No AI, no network, no storage: the lab works offline and has nothing to sync.
- **Accessibility:** each step's note is a polite live region; markers carry a text symbol as well as a colour (?, ↕, P, ✓, #, “out”); diagrams have an image role and a full text description; Reduce motion turns off auto-play.
- **Consequences:** adding a simulation means adding a tested frame generator plus a screen; nothing else changes.

## ADR-023 · Research: metadata from scholarly indexes, AI only as a cited reading guide
- **Context:** the product spec requires real retrieved sources with verified metadata/URLs, distinguishing source facts from AI inference, and never inventing references. Free options checked 2026-12-07: Crossref REST (no key, metadata free to reuse), OpenAlex (CC0; no key needed but keyless calls share $0.10/day per IP, about 100 searches, so a free key is optional), Semantic Scholar (shared keyless limits; not added).
- **Decision:** the Worker queries Crossref and OpenAlex in parallel (8 s timeout each), normalises and merges by DOI/title+year, keeps only http(s) links, and reports which index answered. Everything shown about a source comes from those records. The AI step is optional and limited to the chosen sources' titles and abstracts with S1… labels; the server rejects output citing labels it didn't send or containing links/DOIs, and the app maps labels back to source ids and downgrades unsupported points to "AI inference". References (IEEE, APA 7) are formatted deterministically on the device. Searches have their own allowance table (`research_usage`, migration `20261207200000_research.sql`) so they never consume AI quota; failed searches are refunded.
- **Consequences:** no full-text retrieval or PDF downloading (copyright and size); abstracts are often missing for Crossref-only records, and the guide then works from titles only and says so. Results quality depends on the indexes' relevance ranking.

## ADR-024 · Presentations: the .pptx is written on the device
- **Context:** the product spec asks for editable slide content and an actual PPTX export with source and image attribution, at zero cost. Options: a server-side PPTX library (heavy for a Worker, and the file would pass through the server), PptxGenJS (large, browser/Node oriented), or writing the Office Open XML parts directly and zipping them.
- **Decision:** `packages/shared/src/presentation.ts` writes a minimal, standard PresentationML package (content types first, one master/layout, two themes, 16:9 slides, notes master and notes pages, docProps) and zips it with fflate (MIT, ~30 KB). The deck is plain data (title, subtitle, theme, slides of title/points/notes) synced like other records (migration `20261207230000_presentations.sql`). The AI route `POST /api/ai/presentation` only returns validated text (3–16 slides, ≤ 6 points, no links/DOIs); a deck far shorter than asked is retried. A deck can also be made from a note with no AI. No images are generated or embedded, so there is nothing to attribute yet.
- **Consequences:** works offline on web and phones and nothing is uploaded to export. The file was validated by python-pptx and by opening and rendering it in Microsoft PowerPoint; other viewers are untested. Layout is simple text; images/tables/charts would need more parts and tests.

## ADR-025 · Image doubts: Groq vision only, photo never stored, hint first
- **Context:** the product spec asks for camera/gallery with a permission flow, compression, a vision-capable provider, a readable extracted question and a solution, and academic-integrity care. Checked 2026-12-07: Groq's model list for this key includes `qwen/qwen3.8-27b`, which its docs list as accepting images (3 per request, 20 MB); Groq keeps no inference data by default. A live probe read a generated circuit question exactly and solved it correctly in 1.3 s with JSON mode. OpenRouter/Gemini free tiers may log or train on prompts, so they are not approved for private photos.
- **Decision:** `expo-image-picker` + `expo-image-manipulator` (MIT, Expo SDK 58) pick/take the photo and re-encode it as JPEG ≤ 1600 px. `POST /api/ai/doubt` checks the data URL's real file signature and size, then sends it only to providers with `privateDocsAllowed` and a configured vision model (`GROQ_VISION_MODEL` override), allowing one retry on the same model. Replies are validated (`AiDoubtSchema` + `acceptDoubt`): unreadable photos may not carry a solution; hint mode may not reveal the final answer. Hint is the default mode. Only text is stored (`doubts` collection, migration `20261208000000_doubts.sql`).
- **Consequences:** no offline OCR; a single vision model is a single point of failure (honest error, retry later). The Android build gains the camera permission (microphone explicitly not requested).

## ADR-029 · Learning order: curated suggestions between the student's own topics, editable, no loops
- **Context:** the product spec §7 asks for a prerequisite graph that recommends weak foundational concepts. Topic names are free text (from notes, quizzes and documents), and there is no single curriculum to copy.
- **Decision:** `packages/shared/src/prereqs.ts` holds a short original list of widely taught orderings (e.g. recursion before dynamic programming, process synchronisation before deadlocks, limits before derivatives) with name folding for case, punctuation, plurals and common short forms (DP, BST, K-maps). A suggestion applies only when the student already has both topics in the same subject, so it never invents topics. Students add their own links and switch suggestions off on Progress → Learning order; a link that would close a loop is refused (and dropped if one arrives through sync). Links are stored per topic in the synced `topics` collection (`key`, `requires`, `ignored`; no migration: sync payloads are JSON). `recommendNext` follows weak or unmeasured prerequisites down the chain (unmeasured first, then lowest mastery) and says which weak topic the foundation is for.
- **Consequences:** suggestions cover only names on the list; other topics need the student's own links. Mastery itself is unchanged: links only change what is recommended next.
- **Implementation note (React Compiler):** screens pass the data they subscribed to into helpers (`prereqLinks(topics, keys)`, `dueCards(now, data, tz)`, `streak(data, tz)`, `documentChunks(id, chunks)`). The compiler memoizes on a function's arguments, so a no-argument call that reads the store inside a compiled component keeps its first value. The first version of the Learning order list had exactly this bug (found by the browser test). Components with suppressed hook warnings were skipped by the compiler, which had hidden the same pattern in Planner, Document and Progress; those suppressions are removed. Dates: `useToday()` (re-checked every minute and when the app returns to the foreground) replaces direct `todayKey()` calls in screens, because tabs stay mounted for days on a phone.

## ADR-034 · Typeset maths with native views, not a WebView or HTML
- **Context:** tutor answers, notes and scanned doubts contain LaTeX. Until now it was shown as readable Unicode (`(a+b)/2`, `[1 2; 3 4]`), which is hard to read for fractions, roots, sums and matrices. KaTeX or MathJax would need HTML: a WebView on Android and iOS, and injected HTML on the web. That conflicts with the rule against rendering AI output as HTML (the product spec §5, XSS), and it would add weight to the offline bundle.
- **Decision:** `packages/shared/src/mathLayout.ts` parses LaTeX into a small layout tree: fractions, roots, scripts, big operators with limits, `\left…\right` brackets, matrices, cases, aligned lines, accents and `\text`. `mobile/src/components/ui/MathView.tsx` draws it with ordinary views. Brackets and root signs are SVG paths that stretch to their contents. Display formulas scroll sideways when wider than the screen.
- **Inline maths:** short inline formulas stay as Unicode text, so they wrap inside the sentence and remain selectable. A paragraph or bullet with a tall inline formula (fraction, matrix, sum with limits) is laid out word by word so the formula sits centred on the line. That paragraph is not selectable.
- **Android:** stretched SVGs (brackets, root signs, vector arrows) are positioned absolutely inside their box. Drawn in the normal layout, they fed their height back into it on Android, and a formula grew to fill the screen.
- **Accessibility:** each formula is one image to screen readers (web `role="img"`, a single accessible view on native), with a spoken form such as "x equals the fraction minus b plus or minus …, end fraction" or "2 by 2 matrix: row 1: …". The glyphs inside are hidden from screen readers.
- **Safety:** input over 2,000 characters, nested deeper than 30 levels or with more than 1,500 parts is refused and shown as Unicode text instead. Unknown commands stay visible as typed. Nothing in a formula is ever run.
- **Not covered:** this is a presentation parser, not TeX. No macros (`\newcommand`), colours or font metrics. `\overbrace` and `\underbrace` show only their contents. Mind maps, quiz option text and note previews in lists use Unicode text. A very wide inline formula inside a bullet does not scroll and can overflow; display formulas do scroll.

## ADR-033 · Weekly goal, mastery milestones and aptitude mocks with section cut-offs
- **Context:** the XP schedule (the product spec §7) lists a weekly goal (+150) and mastery milestones (+75), which were defined but never awarded. Placement Prep had aptitude practice but no timed test like a campus screening round.
- **Decision (weekly goal):** the goal is study minutes Monday–Sunday in the student's time zone, counted from logged study sessions. Default: five days of the daily time budget, so two days a week are free; adjustable in 30-minute steps (30 min – 25 h) on Progress. Event key `week:<Monday>`: once per week, also after lowering the goal. It is device-local like the daily budget (the profile does not sync).
- **Decision (milestones):** +75 XP when a topic's measured mastery first reaches Proficient (70%) and again at Mastered (85%). Event key `mastery:<topic>:<level>` has no date, so a topic that fades and recovers never earns twice, and "not enough evidence" never earns one. Checked after every evidence event.
- **Decision (aptitude mocks):** the paper is generated on the device, section by section, and stored as a mock exam (`kind: 'aptitude'`, `cutoff`) so the existing timer, autosave, single submission and XP rules apply. Cleared only when every section reaches the cut-off (marks after negative marking). Cut-offs are a practice setting; no real company's numbers are claimed. Evidence goes to `aptitude/arithmetic`, `aptitude/money` and `aptitude/reasoning`. Separate per-section timers are left out for now.
- **Consequences:** every reward in the schedule except "verified coding challenge" (needs safe code execution, not built) is now earned. Callers that log sessions or record evidence add any goal or milestone XP to their toast.

## ADR-032 · Visual lab: typed graphs, Dijkstra and DC resistor networks
- **Context:** the lab (ADR-022) used one fixed graph and had no circuits beyond logic gates. The spec lists circuits and graphs for the Engineering Visual Lab.
- **Decision:** students type their own graph as an edge list ("A-B 4") and their own resistor network as an expression ("10 + (20 || 30)": + is series, || parallel, parallel binds tighter as in circuit notation, brackets allowed). Both are parsed by small hand-written parsers in `packages/shared` with plain-word errors and limits (12 nodes / 30 edges, 12 resistors, 1000 V); nothing typed is ever run as code. Dijkstra breaks ties alphabetically so every run gives the same steps. Circuits are limited to what series/parallel reduction can solve exactly; networks that need mesh or nodal analysis (bridges, several sources) are left out rather than solved approximately.
- **Consequences:** results are checked by tests against hand calculation, brute force (triangle rule on every edge) and Kirchhoff's laws and energy balance on every example. Everything stays offline.

## ADR-031 · Optional document sync: text only, opt-in per document, 5 MB per student
- **Context:** ADR-007 kept documents on the device that imported them. Students use the website and the phone, so a textbook imported on one was missing on the other.
- **Decision:** a "Keep on my other devices" switch per document, **off by default**. When on, the document record and its extracted text (the `documents` and `chunks` records) sync through the same `sync_records` table and RLS as notes. The original PDF is never stored. Switching off sends tombstones one version higher: the cloud copy and the copies on other devices are removed, this device keeps its own. Deleted document and chunk rows keep no text: the app sends content-free tombstones and a database trigger empties them anyway. The database counts each student's synced document bytes (`sync_doc_usage`, trigger `sync_doc_guard`) and refuses more than 5 MB; the app checks the same limit first and explains it. Sample documents never sync. Pending cloud removals win over older server copies during pull, so deleted text cannot come back.
- **Why 5 MB:** the free database is 500 MB for everyone; 5 MB holds a few textbooks' worth of text per student. Raise it with a migration if the project moves to a larger plan.
- **Consequences:** documents now appear on every signed-in device when the student chooses. Text sent to the cloud is private to the student (RLS, tested live). Supabase's own backups may keep deleted rows for their retention period (PRIVACY.md).

## ADR-030 · Audio length read from file headers; vision rate limits waited out; doubt follow-ups use text
- **Audio:** the API reads a recording's real length from its container headers (WAV, FLAC, M4A, MP3 frame walk, Ogg granule, WebM Duration or last cluster for browser recordings) and refuses one longer than the student's remaining minutes **before** sending it to the provider. A crafted file can still lie about its length; the provider's reported length is still settled afterwards. Bounded loops keep it to a few milliseconds of CPU on a 24 MB file.
- **Vision:** Groq's free vision model allows about 7,000 input tokens a minute for the whole app (measured 2026-12-07), about two or three photos a minute. A 429 with a Retry-After of up to 20 s is waited out once instead of failing. A "full solution" after a hint is solved from the question text already read, by a text model, so each doubt reads the photo once.

## ADR-028 · Study groups: private, invite-only, enforced by the database, off until approved
- **Context:** the product spec (V2.0) asks for private groups, invite membership, collaborative notes/quizzes and optional moderated discussion, and requires report/block, anti-spam, member privacy, clear rules and admin tools before public enablement, with separate owner authorization for anything public.
- **Decision:** Six tables (migration `20261208030000_study_groups.sql`): `study_groups`, `group_members`, `group_items`, `group_reports`, `user_blocks`, `group_join_failures`. Row level security does all access control, through security-definer helpers `is_group_member`/`is_group_owner` (no recursive policies). Joining, creating, new codes and closing reports go through RPCs with limits: 10 owned groups, 20 memberships, 50 members, 200 items per group (trigger), and 20 wrong codes an hour per student (`too_many_attempts`). Codes are 8 characters without look-alike letters. Members see only the display name they type (emails and phone-number-like names are refused). Shared items are copies, not live links; every payload is validated with Zod (`packages/shared/src/groups.ts`) before it is shown or copied, and copies are credited and marked `origin: 'import'`. Owners review reports, remove items or members and make new codes; anyone can block someone, which hides that person's items for them. The app talks to Supabase directly (no new API route; no AI involved). The whole feature is behind `EXPO_PUBLIC_GROUPS=1` and `cloudConfigured()`; normal builds show it as Planned.
- **Update 2026-12-07 (code review):** migration `20261208040000_groups_moderation.sql` keeps a report when its item is removed (`item_id` set to null), records owner removals in `group_bans` (with the display name they used) so a removed student cannot rejoin with the code until the owner allows them back, and sets `group_items.created_at` on the server.
- **Consequences:** no discussion feed yet (moderation tools would need to grow first); no platform-wide admin console beyond the Supabase dashboard; reports go only to the group owner. Turning it on is the owner's decision. **Switched on by the owner on 2026-12-07** (`EXPO_PUBLIC_GROUPS=1` in `mobile/.env`; set it to 0 and rebuild to hide groups again).

## ADR-027 · Placement prep reuses the quiz player, written-answer marking and planner
- **Context:** the product spec (V2.0) asks for DSA challenges, aptitude, interview/viva simulations, technical roadmaps and career plans, with XP only for verified coding challenges, and forbids running untrusted code on our infrastructure.
- **Decision:** No new API endpoints. Aptitude questions are generated on the device by seeded generators (`packages/shared/src/aptitude.ts`) with exact answers checked independently in tests, saved as ordinary quizzes (`origin: 'offline'`). Interview questions (original wording, with key points) open as written-answer practice, so the existing AI marking and offline key-point fallback apply; the voice button there makes it viva practice. DSA problems are original, with examples verified by reference solutions in tests; progress is a new synced collection `dsa` (migration `20261208020000_placement.sql`). Because code is not executed, a solve is self-marked and earns session XP once, never `coding_challenge`. The roadmap is deterministic and writes planner tasks, de-duplicated by title and due date.
- **Consequences:** works fully offline except AI marking; no company-specific or copied questions; "verified" coding challenges wait for a real sandbox.

## ADR-026 · Voice and lectures: Groq Whisper, audio never stored, device voice for reading aloud
- **Context:** the product spec asks for push-to-talk with transcription, device TTS and stop controls (no always-on recording), and consent-aware lecture recording/import with timestamped transcripts and notes. Checked 2026-12-07: this Groq key lists `whisper-large-v3` and `whisper-large-v3-turbo` (25 MB per file; free tier about 2 h of audio an hour and 8 h a day; minimum 10 s billed per request; `verbose_json` gives timed segments). Groq keeps no inference data by default. A live probe transcribed the 24 s test lecture word for word in 575 ms.
- **Decision:** `expo-audio` records mono AAC 32 kbps (WebM on the web) only while the student holds a recording; `expo-speech` reads answers aloud on the device. `POST /api/ai/transcribe` takes raw bytes, checks the real audio signature, caps voice clips at 3 MB and files at 24 MB, and sends them only to Groq Whisper (`GROQ_STT_MODEL`, default turbo). Audio has its own daily allowance in seconds (`audio_usage` table, migration `20261208010000_audio.sql`; reserve 10 s, settle the real duration, refund on failure): 1,800 s per signed-in student, 300 s per guest, 21,600 s for everyone (6 of the free 8 hours). Lectures need an explicit permission switch; only the text transcript is saved (`lectures` collection). Spoken questions go into the message box, never straight to the tutor.
- **Consequences:** no offline speech to text; one provider, so a busy Whisper means "try later". A single long file can overshoot a student's daily allowance once (bounded by 24 MB). Android now requests RECORD_AUDIO (asked at the first tap).

## ADR-014 · Dev script supervises the local API (sleep/wake recovery)
- **Context:** on 2026-12-05 the laptop went to sleep at 23:42 IST (Windows event 42), and the local Workers runtime (`workerd`) died: "The Workers runtime crashed unexpectedly". Wrangler did not recover by itself, and `npm run dev` then stopped. A 440-request load test (valid and malformed requests) did not crash the API, so the app code was not the cause.
- **Decision:** `scripts/dev.mjs` now supervises the API:
  - A health watchdog runs every 10 s. Three missed checks restart the API, and sleep/wake (timer jump) is logged.
  - If the API process exits, it restarts on the same port with backoff. Restarts pause after 5 within 5 minutes.
  - Child process trees are stopped with `taskkill /T /F` on Windows, so no orphan wrangler/workerd processes keep ports busy.
  - The web app keeps running throughout. Only the app server stopping, or Ctrl+C, ends `npm run dev`.
