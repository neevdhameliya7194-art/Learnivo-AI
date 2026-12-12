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

## ADR-008 · XP is device-authoritative for now (superseded by ADR-134 on 2026-12-09)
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

- **Update 2026-12-09:** the list grew from 47 to 87 orderings (more DSA, OOP, OS, DBMS, networks, maths, circuits and ML) with more short forms (BFS, DFS, CNN, ER diagrams, TCP/IP, Big O, Thevenin, hash tables). Still original, still loop-free (tested), still only between the student's own topics in one subject.
## ADR-222 · Longest prefix match and wait-die / wound-wait labs (2026-12-12)
- **Context:** the scheduled lab builder continues with the subjects that have the fewest labs. Computer networks had subnetting but not how a router picks among overlapping routes; DBMS had two-phase locking (which can deadlock) and timestamp ordering, but no lab on the timestamp-based schemes that prevent deadlock under locking.
- **Decision 1, longest prefix match (194 → 195 labs):** `lpm.ts` reads a forwarding table (up to 10 prefixes such as 200.23.16.0/20 R1, with 0.0.0.0/0 as the default) and up to 8 destinations. It refuses prefixes with host bits set (naming the right network address) and duplicates. For each destination it lists every matching route, picks the longest, or reports a drop when nothing matches and there is no default; for each non-matching route it finds the first differing bit. It also gives the smallest block covering all non-default routes (aggregation) and whether the routes fill it exactly. The page shows the destination's 32 bits with one bar per route over its prefix (matches, mismatch bit, winner). Practice asks for the next hop (text) or the prefix length used, on a generated table of nested routes.
- **Decision 2, wait-die and wound-wait (195 → 196 labs):** `deadprev.ts` reads the age order (oldest first) and steps S1(A), X2(B), C1 (up to 6 transactions, 30 steps), and runs them under either scheme: on a conflict an older requester waits (wait-die) or wounds the younger holders (wound-wait); a younger requester dies (wait-die) or waits (wound-wait). Commits and roll-backs release locks; a waiting request is checked again by the same rule after every step, so every wait keeps pointing the way the scheme allows even after new shared locks are granted (without this re-check a cycle could form). Roll-backs skip the transaction's remaining steps. The result also runs the other scheme for comparison. The page draws one lane per transaction across the steps (running, waiting, rolled back, committed) with the lock table and the waits at each step. Practice asks how many transactions are rolled back in a generated crossing schedule.
- **Checks inside the tests:** LPM: the textbook /20 and /23 table, no default route (drop), four /24s aggregating exactly into a /22 and three not, and on 200 random tables the chosen route equals a brute-force comparison of bit strings; every error message. Deadlock prevention: the classic two-transaction deadlock broken by both schemes, an older requester waiting under wait-die and wounding under wound-wait, an age order that differs from the numbers, shared locks and an upgrade, and on 400 random schedules under each scheme every wait points from older to younger (wait-die) or younger to older (wound-wait), which rules out a cycle, and no finished or rolled-back transaction holds a lock; every error message.
- **Fix found while testing:** the first practice subject name "DBMS" did not match the existing "Database Management Systems", which the free-resources test caught (every practice subject must belong to one study area).
- **Limits stated on the pages:** IPv4, one route per prefix, no administrative distance; single-item S and X locks held to commit, restarts not simulated.
- **Consequences:** 196 labs, 192 practice topics. Offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-221 · Notches and weirs, and information flow metrics labs (2026-12-12)
- **Context:** the scheduled lab builder continues, adding to the subjects with the fewest labs (11 each). Thermodynamics and fluids measured flow in pipes (venturi and orifice meters) but not in open channels; Software engineering had size, cost and control-flow metrics but nothing on how modules depend on each other.
- **Decision 1, notches and weirs (192 → 193 labs):** `notch.ts` reads a rectangular, triangular (V) or trapezoidal sharp-crested notch (crest width b in m, included angle θ, C_d, head H in cm, and for a rectangle 0 to 2 end contractions). It gives Q = (2/3) C_d b √(2g) H^1.5, Q = (8/15) C_d tan(θ/2) √(2g) H^2.5, or their sum for a trapezoid (its sides form one V-notch), the water-surface width, the Francis formula 1.84 (b − 0.1 n H) H^1.5 as a check for a rectangle, and how a 1% error in H grows in Q (1.5%, 2.5%, or a flow-weighted mix). The page draws the notch to scale with the water over the crest and the discharge–head curve up to 1.5 H. Practice asks for the discharge in L/s of any of the three notches.
- **Decision 2, information flow metrics (193 → 194 labs):** `infoflow.ts` reads calls as "main > read process print; process > compute" and optional lines of code per module (up to 12 modules; self-calls refused, repeated calls counted once). For each module it gives fan-in (distinct callers), fan-out (distinct callees), (fan-in × fan-out)², the Henry–Kafura complexity length × (fan-in × fan-out)² and its level (longest chain from a top module, by Kahn's order), the most complex module, the program total, and the depth and width of the structure chart, or says the calls form a cycle when modules recurse. The page draws the structure chart top-down with calls back up dashed. Practice asks for the Henry–Kafura value of a module in a generated call graph.
- **Checks inside the tests:** notches: the textbook 2 m rectangular notch at 300 mm (0.5823 m³/s) and right-angled V-notch at 20 cm (25.36 L/s), trapezoid = rectangle + V-notch, and on 60 random notches the formula equals C_d × a 20,000-strip integration of b(y) √(2g(H − y)) with doubling H scaling Q by 2^1.5 or 2^2.5; Francis with end contractions; every error message. Information flow: a structure chart with a shared log module, a graph without lines of code, mutual recursion (no depth or width), duplicates, and on 100 random acyclic graphs fan-in and fan-out equal counts over an adjacency matrix and total fan-in equals total fan-out; every error message.
- **Limits stated on the pages:** sharp-crested notches with a free (ventilated) nappe, velocity of approach ignored, C_d given; calls only (the original Henry–Kafura metric also counts data flow through parameters and global structures).
- **Consequences:** 194 labs, 190 practice topics. Offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-220 · Successive-approximation ADC and power factor correction labs (2026-12-12)
- **Context:** the scheduled lab builder continues. Digital logic had number codes, counters and flip-flops but nothing on the boundary between analog and digital, which B.Tech digital electronics courses teach through DACs and ADCs.
- **Decision 1, successive-approximation ADC (190 → 191 labs):** `adc.ts` reads n (1 to 12 bits), Vref, Vin (0 to Vref) and the clock in kHz. The successive-approximation register tries each bit from the MSB down: the DAC turns the trial code into code × LSB (LSB = Vref/2ⁿ) and the comparator keeps the bit when Vin is at least that voltage. It reports the code in decimal and binary, the voltage it stands for, the quantisation error, the conversion time (n clocks), full scale, resolution, and the worst case of a counter ADC (2ⁿ − 1 clocks) and the comparators of a flash ADC (2ⁿ − 1). When four significant figures would make the two voltages in a comparison look equal (1.234 V < 1.234 V), the note shows just enough extra figures (1.234 V < 1.2343 V). The page shows the register with the bit being tried, the trial voltage clock by clock closing in on Vin (kept bits filled, cleared bits hollow) and a table of every trial. Practice asks for the LSB, the output code, the voltage of the code, the conversion time or the comparators of a flash ADC.
- **Checks inside the tests (ADC):** the textbook 8-bit, 5 V, 3.3 V conversion (code 168, 10101000) and a 4-bit hand example; on 400 random converters the SAR code equals the largest code whose DAC voltage does not exceed Vin (found by trying every code), the error lies in [0, 1 LSB) and each trial is the previous register with one more bit set; 0 V, full scale and a 1-bit converter; every error message.
- **Limits stated on the page (ADC):** an ideal converter (no offset, gain or linearity error, no noise) with Vin held by a sample-and-hold; truncation, not a half-LSB offset; resolution shown as 100/2ⁿ % (some books use 100/(2ⁿ − 1) %).
- **Decision 2, power factor correction (191 → 192 labs):** `pfc.ts` reads a single- or three-phase supply, P in kW, the present lagging power factor, a higher target, the (line) voltage and the frequency. It gives φ1 and φ2, Q1, Q2 and Qc = P(tan φ1 − tan φ2) in kVAR, S and the line current before and after (I = S/V or S/(√3 V)) with the per cent fall, and the capacitance: C = Qc/(2πfV²) across a single-phase load; for three phases Qc/(3 × 2πfV²) per phase of a delta bank and three times that per phase of a star bank. The page draws both power triangles on one P axis with Qc as the piece the capacitors remove. Practice asks for Qc, C (µF), the current after or S after. The card avoids the word "three-phase" so the three-phase lab's search test still finds exactly one lab.
- **Checks inside the tests (power factor):** the textbook 5 kW, 0.7 → 0.95, 230 V motor (3.458 kVAR, 208.1 µF); on 300 random loads each capacitor really supplies its share (V²ωC per phase sums to Qc for single-phase, delta and star), S² = P² + Q² before and after, and the current falls by exactly 1 − pf1/pf2; unity target; every error message.
- **Limits stated on the pages:** ideal lossless capacitors, sinusoidal supply at fixed voltage, a fixed lagging load; harmonics and switching steps ignored.
- **Consequences:** 192 labs, 188 practice topics. Offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-219 · Deadlock detection, free vibration and state-space labs (2026-12-12)
- **Context:** the scheduled lab builder continues. Operating systems had the Banker's algorithm (avoidance) but no lab on detecting a deadlock that has already happened; Mechanics and structures had statics and strength of materials but nothing on vibration.
- **Decision 1, deadlock detection with a wait-for graph (187 → 188 labs):** `waitfor.ts` reads who holds and who waits for single-instance resources (P1: R1, P2: R2 R3), rejects a resource held twice, a request for a free resource and a request for one's own resource, and draws Pi → Pj when Pi waits for something Pj holds. It reduces the graph (the lowest-numbered process that waits on no unfinished process finishes and releases what it holds), reports the finishing order or the deadlocked set, one cycle, and the processes stuck behind it. The page draws the processes on a ring with resource-labelled arrows, steps through the reduction and colours the cycle. Practice asks whether there is a deadlock, how many processes are deadlocked, or which process can finish first.
- **Decision 2, free vibration (188 → 189 labs):** `vibration.ts` solves m x″ + c x′ + k x = 0 from x₀ (mm) and v₀ (mm/s): ωn, fn, cc, ζ, ωd, the damped period, the logarithmic decrement and peak ratio, the 2 % envelope time, and the exact x(t) for undamped, underdamped, critically damped and overdamped systems. The page plots x(t) with the decaying envelope. Practice asks for ωn, fn, cc, ζ, ωd or δ.
- **Decision 3, state space (189 → 190 labs):** `statespace.ts` reads A (2 × 2 or 3 × 3), B (column) and C (row) for ẋ = Ax + Bu, y = Cx. It builds Qc = [B AB A²B] and Qo = [C; CA; CA²] with their ranks (Gaussian elimination with a relative tolerance), det(sI − A) and the numerator of G(s) = C(sI − A)⁻¹B by the Faddeev–LeVerrier method, the poles and zeros (the existing `polyRoots`), stability, and any pole a zero cancels, naming the hidden mode as uncontrollable or unobservable. The page plots poles and zeros on the s-plane with the cancelled pole marked. Practice asks whether a 2 × 2 system is controllable or observable, or for a coefficient of det(sI − A). Its types are named `StateSpace…` because the steady-state error lab already exports `SsInput` and `SsResult` (the typecheck caught the clash).
- **Checks inside the tests:** deadlock: the textbook three-process cycle with a fourth process stuck behind it, a chain that reduces, and on 200 random graphs the deadlocked set equals the processes that can reach a cycle (brute-force reachability) and the reported cycle uses real edges. Vibration: the textbook m = 5 kg, k = 2000 N/m, c = 20 N·s/m (ωn 20, ζ 0.1, δ 0.6315), x(0) = x₀ and x′(0) = v₀ in every case, a Runge–Kutta integration on 60 random systems across all four cases, and successive peaks shrinking by exactly e^δ. State space: the textbook canonical form, an uncontrollable and an unobservable mode each cancelling with a zero, a third-order system, unstable and marginal cases, and on 300 random 2 × 2 and 3 × 3 systems G(s) at s = 0.7 + 1.3j equals C(sI − A)⁻¹B solved directly with complex elimination, and G has no cancellation exactly when the system is both controllable and observable.
- **Test infrastructure:** on this laptop four older brute-force unit tests (root locus, posets, extendible hashing, floating-point addition) now take 5–12 s under the full parallel run, past vitest's 5 s default, and failed at the previous commit too. They now have explicit 30 s timeouts; no assertion changed. The Markdown speed guard (1.5 s for six crafted 60,000-character parses) failed twice under full load (1.7–2.1 s) and passes alone; it was left unchanged because it is a security check.
- **Fix found while testing:** the vibration results table was six columns wide and cut off on a phone; it is now a two-column Quantity / Value table.
- **Limits stated on the pages:** single-instance resources only (with several instances use the matrix detection algorithm); one degree of freedom with linear spring and viscous damping, no forcing; state space with one input and one output, order 2 or 3 and no D term.
- **Consequences:** 190 labs, 186 practice topics. Offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-218 · Complex numbers and backpropagation labs (2026-12-12)
- **Context:** the scheduled lab builder continues. Maths had no lab on complex numbers (only the DFT uses them), and AI / ML showed a single neuron and the perceptron but never how a multi-layer network learns.
- **Decision 1, complex numbers and De Moivre (185 → 186 labs):** `complexnum.ts` reads z as a + bi (also −2i, 4i + 3, 1 − 2j) and n from 1 to 12. It gives the modulus, the principal argument by atan2 with the quadrant, the polar and exponential forms, zⁿ by De Moivre and all n roots at (θ + 360°k)/n. The page draws two Argand planes, each scaled to its own circle: z with its angle arc, and the roots as a regular polygon (w0 highlighted). Practice asks for |z|, the argument, the real or imaginary part of zⁿ, or the real part of the principal root.
- **Decision 2, backpropagation (186 → 187 labs):** `backprop.ts` trains a 2-2-1 network of sigmoid units on one example with squared error: forward pass, δo = (t − o)o(1 − o), output-weight updates, hidden deltas with the old output weights, hidden-weight updates (biases included), and the error again with the new weights. It reuses the logistic regression lab's `sigmoid`. The page draws the network before or after the step with every weight, coloured by whether the step raised or lowered it, and lists every weight old → new. Practice asks for o, E, δo, the new v1 or the new weight from x1 to h1 (four decimal places).
- **Checks inside the tests:** complex numbers: (3 + 4i)³ = −117 + 44i, cube roots of 8, square roots of i, fourth roots of −1, (1 − i)⁸ = 16, and on 300 random cases every root raised to n gives z, the roots sum to 0 and zⁿ equals repeated multiplication. Backpropagation: the textbook x = (0.35, 0.9) example (v1 0.3 → 0.2723; the textbook's 0.272392 rounds as it goes), and on 200 random networks every one of the nine updates equals −η times a central-difference gradient of E, and a small step never raises the error.
- **Fixes found while testing:** the practice subject "AI and Machine Learning" was not one of the known subject areas (the open-resources test caught it); it is now "Machine Learning". The backprop card first said "numerical gradient", which made the gradient descent lab's search find two labs; it now says "finite differences".
- **Limits stated on the pages:** complex parts up to ±1000 and n up to 12, decimals shown to 4 significant figures; backpropagation is one example, squared error and sigmoid only.
- **Consequences:** 187 labs, 183 practice topics. Offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-217 · Putnam resource allocation model and functions labs (2026-12-12)
- **Context:** the scheduled lab builder continues. Software engineering and Discrete maths had the fewest labs (10 each). Software engineering had COCOMO, function points and use case points but no Putnam (SLIM) model with its Rayleigh staffing curve; Discrete maths had sets, relations and counting but nothing on one-one and onto functions.
- **Decision 1, Putnam model (183 → 184 labs):** `putnam.ts` takes size L, productivity parameter C and delivery time td and applies the software equation L = C·K^(1/3)·td^(4/3), so K = (L/C)³/td⁴ person-years. It gives the effort used by delivery, K(1 − e^(−1/2)) ≈ 0.39 K, the peak staff K/(td√e), difficulty K/td² and build-up K/td³, and for a second schedule the fourth-power trade-off K2 = K(td/td2)⁴, flagging a squeeze below 75% of td as impossible (Putnam's rule of thumb). The page draws both Rayleigh curves with the effort before delivery shaded. The typical C values (2,000 embedded, 10,000 systems, 28,000 business) are Pressman's textbook figures and are labelled as needing calibration. Practice asks for K, the peak staff, the effort to delivery or K for another schedule.
- **Decision 2, functions (184 → 185 labs):** `funcmap.ts` reads A, B and f as arrows (1→a, 1->a, 1 a) or ordered pairs ((1, a)). It says whether f is a function (naming elements with no image or several), one-one (naming a shared image), onto (naming elements with no preimage) or bijective, gives the range, preimages and the inverse of a bijection, and counts the functions from A to B: n^m, n!/(n − m)! one-one and the onto count by inclusion–exclusion. The page draws an arrow diagram with shared images, extra images and missed elements marked differently (colour, dashes and a legend). Practice asks yes/no for one-one or onto, the number of unmatched elements, or the number of one-one or onto functions.
- **Checks inside the tests:** Putnam: 100,000 lines with C = 10,000 in 2 years gives K = 62.5 person-years and a 1.524× effort at 1.8 years; on 200 random projects the software equation gives back L, the staffing curve peaks at td with the stated value, its trapezium-rule area equals E(t) and tends to K, and the ratio follows the fourth power. Functions: every function from sets of 1–4 elements to sets of 1–4 elements (494 in all) is classified and the counts match brute force; inverses undo f; onto functions from 6 to 3 = 540 (3!·S(6,3)).
- **Limits stated on the pages:** Putnam needs C calibrated from past projects and suits large projects; functions are finite, up to 8 elements per set.
- **Consequences:** 185 labs, 181 practice topics. Offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-216 · Lossless join test lab (2026-12-12)
- **Context:** the scheduled lab builder continues. DBMS had one of the fewest labs; the normalisation lab builds 3NF and BCNF decompositions itself but could not test a decomposition the student types, which is the usual exam question.
- **Decision (182 → 183 labs):** `lossless.ts` reuses the normalisation lab's parser and closure. For a relation, its functional dependencies and 2 to 6 relations it runs the tableau (chase) test: a row per relation, "a" where the relation has the attribute and "b" with the row number elsewhere; for each X → Y, rows that agree on X are made equal on Y (an a wins, else the lower b, renamed through the whole column) until a row is all a or nothing changes. With two relations it also states the R1 ∩ R2 key rule. Dependency preservation grows X with (X ∩ Rᵢ)⁺ ∩ Rᵢ over every relation, so F⁺ is never built, and names each lost dependency. The page draws the tableau, steps through every change and lists every dependency as preserved or lost. Practice asks whether a decomposition of R(A, B, C, D) is lossless or how many dependencies it loses.
- **Checks inside the tests:** textbook cases (AB; AC lossless, AB; BC lossy, no shared attribute), the classic five-relation example (lossless at row 3 after 9 changes, three dependencies lost), a dependency preserved only through a chain of projections, and 300 random cases where the chase agrees with the R1 ∩ R2 rule and preservation agrees with a brute-force projection of F⁺ onto every subset of every relation.
- **Limits stated on the page:** functional dependencies only (no multivalued ones), the relations must cover every attribute, up to 10 attributes, 20 dependencies and 6 relations.
- **Consequences:** 183 labs, 179 practice topics. Offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-215 · Pumping lemma and floating-point addition labs (2026-12-12)
- **Context:** the scheduled lab builder continues. Automata had finite automata, regular expressions and grammars but nothing on proving a language is not regular; Computer organisation had Booth's multiplication and hardware division but no floating-point arithmetic (Number systems only shows how one IEEE 754 number is stored).
- **Decision 1, pumping lemma (180 → 181 labs):** `pumping.ts` plays the pumping lemma for regular languages against one p. It has eight languages: aⁿbⁿ, equal numbers of a and b, palindromes, ww, a^(n²), a^prime, and two regular ones (a*b*, even length) to show that the lemma can never refute a regular language once p is large enough. For a typed p (1–8) and w in L (up to 24 letters) it tries every split with |xy| ≤ p and |y| ≥ 1 and finds the first i (0, 2, 3, … up to |w| + 1) that pumps w out of L, with the reason (counts, order, palindrome, halves, square or prime length). The page draws w and the pumped string as letter boxes coloured x, y and z, steps through the splits, and lists every split with the i that breaks it. Practice asks for the number of allowed splits or the smallest breaking i for a given split.
- **Decision 2, floating-point addition (181 → 182 labs):** `fpadd.ts` adds two single-precision numbers the way the hardware does: unpack, align the smaller significand with guard, round and sticky bits, add or subtract, normalise (one right shift after a carry, left shifts after cancellation), round to nearest even, renormalise if rounding carries out, and pack. It flags typed numbers that cannot be stored exactly (0.1 → 0.100000001), overflow to infinity and underflow below the normal range. The page draws the three 32-bit words in sign, exponent and fraction fields and lists the significands at each stage. Practice asks for the alignment shift, the result's biased exponent or the sum.
- **Checks inside the tests:** pumping: aⁿbⁿ with aaabbb at p = 3 (6 splits, all at i = 0), primes needing i = 3, the textbook strings refute every non-regular language for every p from 1 to 8, the regular languages are never refuted on 300 random strings with p ≥ 2, and on 400 random cases every split is distinct, obeys |xy| ≤ p and |y| ≥ 1, and its verdict agrees with a second, independently written membership test. Floating point: 12.375 + (−3.0625) = 9.3125 with every significand row, 0.1 + 0.2 = 0x3E99999A with GRS 110, both tie-to-even cases at 2^24, cancellation of 1 − 0.99999994, overflow and underflow, and 100 000 random pairs equal to the computer's own single-precision sum (`Math.fround(a + b)`), with "inexact" set exactly when bits were lost.
- **Fixes found while testing:** the pumping answer read "0 of 1 split break" when no split broke (browser test); it now says "No split breaks:". "All 1 split" became "The only split". The floating-point card first said "round to nearest even", which made the kNN lab's search for "nearest" find two labs; it now says "round ties to even". The floating-point test first assumed every double-precision sum is exact, which is false when the exponents differ by more than 28; the test now checks exactness only where it holds.
- **Limits stated on the pages:** one p and one w at a time, i tried up to |w| + 1, 24 letters (pumping lemma); single precision, normal numbers only, subnormal results flagged rather than worked through, no NaN or infinity inputs (floating point).
- **Consequences:** 182 labs, 178 practice topics. Both labs are offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-214 · BCD and Gray codes and least-squares curve fitting labs (2026-12-12)
- **Context:** the scheduled lab builder continues. Digital logic had number systems, K-maps and adders but no weighted or unit-distance codes; Maths had interpolation and numerical methods but no least-squares fitting beyond the two regression lines in the statistics lab.
- **Decision 1, BCD and Gray codes (178 → 179 labs):** `bincodes.ts` has three modes. A decimal number (0–65535) is shown in natural binary, Gray code (top bit copied, then gᵢ = bᵢ₊₁ ⊕ bᵢ), BCD 8421, excess-3 and the self-complementing 2421 code. A Gray code (up to 16 bits) is decoded by bᵢ = bᵢ₊₁ ⊕ gᵢ from the top bit. BCD addition (0–9999 each) adds 4-bit digits with the carry and adds 0110 whenever a digit sum is above 9 or carries out of the nibble. The page draws an XOR ladder for the Gray conversions and a column per digit for BCD addition, with corrected digits outlined. Practice asks for a Gray code, a decoded Gray value, an excess-3 code or a BCD sum. The card title is "BCD and Gray codes" so its test id (`lab-bcd`) does not clash with Binary search.
- **Decision 2, curve fitting by least squares (179 → 180 labs):** `curvefit.ts` fits y = a + bx, y = a + bx + cx², y = a·e^(bx) (as ln y = A + bx) and y = a·x^b (as ln y = A + b·ln x) to up to 20 points, with the table of sums, the normal equations, the coefficients (closed form for lines, Gaussian elimination with partial pivoting for the parabola), every error, SSE, R² on y itself, and an optional estimate that is flagged as an extrapolation outside the data. The page plots the points, the curve, each vertical error and the estimate. Practice asks for a or b of a straight line or b of an exponential, from five noisy points.
- **Checks inside the tests:** codes: 25 in every code, the 4-bit Gray sequence changes one bit at a time, encode/decode round trip and n ⊕ (n >> 1) for every value below 4096, excess-3 and 2421 self-complementing with 2421 weights giving back the digit, BCD 47 + 38 and 99 + 99 by hand, and 300 random BCD sums against ordinary addition. Curve fitting: the textbook line (2.2 + 0.6x, R² = 0.6) and Grewal's parabola (1.42 − 1.07x + 0.55x²), exact exponential and power data recovered, and on 60 random data sets the residuals satisfy the normal equations and nudging any coefficient never lowers the error.
- **Fixes found while testing:** the first card title ("Binary codes: …") gave the same test id as Binary search, so it was renamed; a hand-computed Σx²y in the parabola test was wrong (133.1, should be 130.3); "A exponential curve" in an error message became "An exponential curve"; working such as "4.343 − −1.502" now puts negative numbers in brackets; the BCD diagram's "10^0" column labels became units, tens, hundreds.
- **Limits stated on the pages:** whole numbers only, no parity/Hamming or other codes (codes); one input variable, no weighted fits or confidence intervals, log fits minimise errors in ln y (curve fitting).
- **Consequences:** 180 labs, 176 practice topics. Both labs are offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-213 · Psychrometry and root locus labs (2026-12-12)
- **Context:** the scheduled lab builder continues. Thermodynamics and fluids had cycles, refrigeration and heat transfer but no moist-air properties; Signals and control had Routh–Hurwitz, Bode and PID but no root locus.
- **Decision 1, psychrometry of moist air (176 → 177 labs):** `psychro.ts` takes the dry bulb (0–60 °C), the relative humidity or the wet bulb, and the total pressure (50–110 kPa). It uses the ASHRAE Fundamentals relations: Hyland–Wexler saturation pressure over liquid water, ω = 0.621945·pv/(p − pv), the adiabatic-saturation equation for the wet bulb, h = 1.006·T + ω·(2501 + 1.86·T) and v = 0.287042·(T + 273.15)·(1 + 1.607858·ω)/p. Dew point and wet bulb come from bisection; below 0 °C they are reported as such and not computed (that would need the over-ice equation). The page draws a psychrometric chart (saturation and 20–80 % curves, scaled to the state) with the air, the cooling line to the dew point and the wet-bulb line. Practice asks for ω, the dew point or h at 101.325 kPa, with the saturation pressure given and a tolerance that allows for steam-table rounding.
- **Decision 2, root locus (177 → 178 labs):** `rlocus.ts` takes up to 6 open-loop poles and fewer zeros (real, or conjugate pairs written "a±bj") and a gain K. It gives the construction rules: branches, real-axis segments, asymptote angles and centroid, breakaway and break-in points as roots of N′D − ND′ on the real-axis locus with K > 0, imaginary-axis crossings from the real and imaginary parts of D(jω) + K·N(jω) (including a crossing at s = 0 when an open-loop pole is unstable), and angles of departure from complex poles. The locus is traced from the roots of D + K·N (the existing Durand–Kerner `polyRoots`) over about 240 gains plus extra gains near each breakaway, with branches matched to the nearest point. The page draws the s-plane with asymptotes, poles (×), zeros (○), breakaway and crossing points and the closed-loop poles at K; the stepper walks through the rules. Practice asks for the centroid, the limiting gain, the crossing frequency or the breakaway point of K/(s(s + a)(s + b)).
- **Checks inside the tests:** saturation pressure against steam tables (0.01, 20, 25, 50, 100 °C); the 40 °C / 20 °C wet-bulb case against the formula worked by hand; saturated air gives dew point = wet bulb = dry bulb; on 80 random states the relative-humidity → wet-bulb → relative-humidity round trip agrees and Tdew ≤ Twb ≤ T. Root locus: K/(s(s+2)(s+4)) gives centroid −2, breakaway −0.8453, crossing ±2.828j at K = 48, and the closed loop is stable at K = 47.5 and unstable at 48.5; K/(s(s²+2s+2)) gives −45° departure and K = 4; K(s+2)/(s(s+1)) gives −0.586 and −3.414 with every complex locus point on the circle |s + 2| = √2; on random pole sets every traced point has K = −D/N real and positive.
- **Fixes found while testing:** the psychrometry test's remembered ASHRAE value (0.00646) did not match the textbook relation worked by hand (0.00640), so the test now checks the hand-worked relation instead of a remembered number; the root locus at first drew the break-in of the circle example with visible straight cuts, fixed by the extra gains near breakaway points; a pole at +1 at first gave "never crosses the imaginary axis" although a branch passes through s = 0 at K = 3, now reported.
- **Limits stated on the pages:** liquid-water saturation only, 0–60 °C, thermodynamic wet bulb (psychrometry); K ≥ 0 only, at most 6 poles, a numerically traced locus with exact rule values (root locus).
- **Full browser suite:** 269 passed, 1 skipped, 1 stale count fixed (the Computer Networks study path has 13 topics since ADR-211).
- **Consequences:** 178 labs, 174 practice topics. Both labs are offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-212 · Two-port network and central limit theorem labs (2026-12-12)
- **Context:** the scheduled lab builder continues (no fixed limit). Circuits had DC, AC, Thévenin, star–delta and transformer labs but nothing on two-port networks; Probability and statistics had distributions and tests but did not show why sample means become normal.
- **Decision 1, two-port network parameters (174 → 175 labs):** `twoport.ts` takes one set of real parameters (Z, Y, h, g or ABCD) and a load RL on port 2. Every set is written as two rows K·[V1, I1, V2, I2] = 0 (ABCD with −I2), and converting means solving those rows for the target set's dependent variables, so one routine covers all 20 conversions and reports a set as not existing when its 2 × 2 block is singular (a series resistor has no Z, a shunt resistor no Y). It tests reciprocity and symmetry from whichever set exists, gives the equivalent T when reciprocal, and solves the loaded network for Zin, V2/V1 and IL/I1. Very small or large values print as "2.5 × 10⁻⁴". The page draws port 1, the network (as its T when there is one) and the load; the stepper walks through the five sets with their defining equations. Practice asks for A, B, y11 or Zin of a T network.
- **Decision 2, central limit theorem (175 → 176 labs):** `clt.ts` takes a discrete population of up to 10 whole numbers with weights, a sample size n ≤ 30 and a threshold c. It convolves the population n times to get the exact distribution of the sum (so of X̄), and for every k from 1 to n gives the standard error σ/√k, the skewness γ/√k, and P(X̄ ≤ c) exactly, by the plain normal curve and with a continuity correction of half a lattice step (the gcd of the gaps between values). The page plots the exact bars and the normal curve for the current k, zoomed to where the probability is. Practice asks for σ/√n or a CLT probability for a die, coin or spinner.
- **Checks inside the tests:** two-port conversions from the 10/30/20 Ω T network match the textbook formulas; on 50 random T networks with loads Zin, V2/V1 and AD − BC = 1 match series-parallel reduction and (A·RL + B)/(C·RL + D); on 40 random networks every set converts back to the same Z and Zin; transistor h-parameter gains match the closed-form formulas. CLT: two dice give 15/36, a fair coin gives the binomial CDF exactly, a 4-value population matches brute-force enumeration of every sample for n = 1–5 with mean μ and variance σ²/n, and for a skewed population the normal error at n = 30 is below that at n = 1.
- **Limits stated on the pages:** real (resistive) parameters at one frequency only, currents into the network (two-port); independent draws from a whole-number population, n ≤ 30, normal answers labelled as approximations (CLT).
- **Consequences:** 176 labs, 172 practice topics. Both labs are offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-211 · Leaky / token bucket and composite section labs (2026-12-12)
- **Context:** the scheduled lab builder continues (no fixed limit). Computer networks had delays, sliding windows, TCP congestion control and MAC protocols but no traffic shaping; Mechanics and structures had bending stress for rectangles and round bars but no built-up (T, I, L, channel, box) sections.
- **Decision 1, leaky bucket and token bucket (172 → 173 labs):** `shaper.ts` runs up to 40 ticks of whole-packet arrivals. Leaky bucket: a queue of at most B packets; each tick the arrivals enter if there is room (the rest are dropped), then at most r leave. Token bucket: up to B tokens, r new tokens per tick, starts full; packets wait in the host without a limit and up to min(waiting, tokens, M) leave each tick, where M is the link speed (M must be faster than r). Each tick has a sentence naming what limited it. The working gives totals, the largest output in one tick, the fluid-model burst length S = B/(M − r) with M·S, and the B + r·t bound. The page plots arrivals, packets sent, drops and the bucket level per tick, with a bucket gauge for the current tick. Practice asks for a burst length in ms (MB and MB/s) or the packets a leaky bucket drops.
- **Decision 2, moment of inertia of composite sections (173 → 174 labs):** `inertia.ts` takes up to 6 rectangles as "b h x y" (mm, bottom-left corners, touching but not overlapping) and gives the area, centroid, Ixx and Iyy about the centroid by the parallel axis theorem with each rectangle's working, Ixy, radii of gyration, the section modulus for the top and bottom fibres and the principal moments with the angle of the major axis. Large values print as "3.142 × 10⁶". The page draws the section to scale with the centroid, the centroidal axes and, when tilted, the axis of I1. Practice asks for ȳ or Ixx of a T-section.
- **Checks inside the tests:** the leaky and token buckets match independent packet-by-packet and token-by-token simulations on 300 random inputs each; the token output never exceeds B + r·(L − 1) over any L ticks, and with a large backlog the number of full-speed ticks is ⌊(B − r)/(M − r)⌋ followed by r per tick; Tanenbaum's 250 KB, 2 MB/s, 25 MB/s example gives 10.87 ms. Sections: the 100 × 20 on 20 × 80 T-section (ȳ = 67.78 mm, Ixx = 3.142 × 10⁶ mm⁴), the I-section against outer-minus-cut-outs, an equal angle with principal axes at 45°, and on 120 random stacked sections area, centroid, Ixx, Iyy and Ixy match a sum over unit squares, reflecting in y = x swaps Ixx and Iyy, and no axis among 360 half-degree steps beats I1 or falls below I2.
- **Fix found while testing:** the number formatter decided between plain and "× 10ⁿ" before rounding, so 99 996 printed as "100000"; it now rounds first (test added).
- **Limits stated on the pages:** whole packets and ticks, arrivals before sending, an unlimited host queue for the token bucket, and a fluid burst formula that can differ slightly from the tick-by-tick timeline (shaping); rectangles only, no overlaps (build holes from the pieces around them), principal angle anticlockwise from x (sections).
- **Consequences:** 174 labs, 170 practice topics. Both labs are offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-210 · Real-time scheduling and PCA labs (2026-12-12)
- **Context:** the scheduled lab builder continues (no fixed limit). Operating systems had general-purpose CPU scheduling (FCFS, SJF, round robin, priority) but nothing on periodic tasks with deadlines, a standard topic in OS and embedded/real-time systems courses.
- **Decision 1, real-time scheduling: RM and EDF (170 → 171 labs):** `rtsched.ts` takes up to 6 periodic tasks as "C T" pairs (whole numbers, deadline = period, all released at t = 0) and gives the utilisation U = Σ C/T, the Liu–Layland bound n(2^(1/n) − 1), the rate-monotonic priority order, response-time analysis R = C + Σ ⌈R/Tj⌉·Cj with every iteration, and a unit-by-unit simulation over the hyperperiod (LCM of the periods, at most 120) under RM or EDF with a sentence for each time unit. A job unfinished at its deadline is counted as a miss and dropped. The answer says whether RM is guaranteed by the bound, passes only by response-time analysis, or fails (and that EDF would succeed when U ≤ 1). The page draws a timeline per task with release/deadline ticks, ✕ at misses and a stepped cursor. Practice asks for U or the lowest-priority task's worst-case response time.
- **Decision 2, principal component analysis (171 → 172 labs):** AI / ML had clustering, classifiers and gradient descent but no dimensionality reduction. `pca.ts` takes 3 to 30 points, centres them, forms the sample covariance matrix (÷ n − 1) or, if chosen, the correlation matrix (each axis scaled to unit variance), finds the eigenvalues by the closed form for a symmetric 2 × 2 matrix and unit eigenvectors (sign fixed so x is positive), with a trace and determinant check, the variance explained, PC1's angle, each point's scores and the squared distance lost by dropping PC2. Equal eigenvalues are reported as having no single principal direction. The page plots the centred points on equal axes with both principal axes (±2 standard deviations) and each point's drop onto PC1. Practice asks for λ1 or the percentage PC1 explains.
- **PCA checks inside the tests:** the well-known ten-point tutorial data set (covariance 0.6166/0.6154/0.7166, λ = 1.284 and 0.04908, PC1 = (0.6779, 0.7352), first score 0.828); correlation eigenvalues 1 ± r at 45°; on 120 random sets S·v = λ·v, orthogonality, trace, centred scores with variance λ1, loss (n − 1)λ2, and no direction among 360 half-degree steps beats PC1.
- **Checks inside the tests (scheduling):** textbook bounds (0.8284, 0.7798, 0.7568) and the fall towards ln 2; the 1/4, 2/6, 3/12 set (R = 1, 3, 10; iterations 6 → 7 → 9 → 10); 2/5, 4/7 where RM fails and EDF succeeds; on 300 random task sets the RM timeline has no miss exactly when response-time analysis passes, the EDF timeline has no miss exactly when U ≤ 1, the bound always implies RM passes, and busy time equals U when nothing is dropped.
- **Limits stated on the pages:** whole-number times, implicit deadlines, synchronous release, no blocking, jitter or context-switch cost, one processor (scheduling); two dimensions, sample covariance, eigenvector signs may differ from software, straight-line structure only and sensitive to outliers (PCA).
- **Consequences:** 172 labs, 168 practice topics. Both labs are offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-209 · One-way ANOVA, Jacobi / Gauss–Seidel, impact of jets, programmed I/O / DMA, objects into boxes and SLR(1) parsing labs (2026-12-12)
- **Context:** the scheduled lab builder continues (no fixed limit). Probability and statistics had z, t and chi-square tests but nothing for comparing more than two means; Maths had elimination and LU decomposition but no iterative solvers.
- **Decision 1, one-way ANOVA (164 → 165 labs):** `anova.ts` takes 2 to 6 groups (the page offers 5) and gives the group and grand means, SSB, SSW and SST, the ANOVA table, F = MSB/MSW, the critical value and p-value from the F distribution (through the existing regularised incomplete beta function in `ttest.ts`, so any degrees of freedom work) and the decision. Rejected: one value per group (no within-group variation) and groups with no spread at all. The page draws a dot plot with each group mean and the grand mean. Tests: the textbook three-method example (F = 9.265, F(2, 15) = 3.682), printed F-table values, the closed form for d1 = 2, F = t² against the pooled t-test on 40 random pairs of groups, SST = SSB + SSW and decision = (p < α) on random groups, shift invariance, and every error message.
- **Decision 2, Jacobi and Gauss–Seidel (165 → 166 labs):** `iterative.ts` solves 2 or 3 equations from zero by both methods, with the update formula for each unknown, every iteration and its largest change, a stop when the change is below the tolerance (at most 50 iterations), divergence detection, the strict diagonal dominance check naming the weak equations, and the exact solution by elimination with partial pivoting for comparison. The page shows the iteration table for either method and plots the largest change of both on a log scale against the tolerance. Tests: the two usual textbook systems (Gauss–Seidel 4 iterations against Jacobi 6), 80 random diagonally dominant systems checked against elimination and by substitution, a system that diverges and converges once reordered, a weakly dominant one that still converges, a singular one and a slow one that stops at the limit.
- **Decision 3, impact of jets (166 → 167 labs):** Thermodynamics and fluids had venturi meters, pipe flow and Bernoulli but no momentum equation. `jet.ts` gives the force of a water jet on a flat plate (normal) or a curved vane turning the jet through θ, held still, a single plate moving away (mass ρa(V − u)) or a series of plates on a wheel (mass ρaV), using F = mass per second × (V − u)(1 − cos θ); the work done per second, the efficiency against ½ρaV³, and the best plate speed (V/3 for a single plate, V/2 for a series) with its efficiency. The page sketches the jet, the plate or vane and the force, and plots efficiency against u/V. Tests: the 75 mm, 20 m/s textbook plate (1767 N), single and series plates at 8 m/s, a 180° vane doubling the flat-plate force and a 90° vane equal to it, an energy balance for the series of flat plates (work + kinetic energy carried away = energy supplied), and a brute-force search confirming the best speeds.
- **Decision 4, programmed I/O, interrupts and DMA (167 → 168 labs):** Computer organisation had memory, cache and pipelines but no I/O. `iotransfer.ts` gives the polls, interrupts or DMA blocks per second for a device streaming at a given rate, the CPU cycles they cost and the share of the CPU, flagging more than 100% as data that would be lost; decimal units as in the usual textbook example. The page compares the three on a bar chart. Tests: the 4 MB/s disk on a 500 MHz processor (polling 20%, interrupts 25%, DMA 0.15%), a slow 2-byte device, a case where cheap interrupts beat polling, a device too fast without DMA, and on 50 random devices the direct formula, linear scaling with rate and inverse scaling with clock, and kB/MB equivalence. The card title is "Programmed I/O, interrupts and DMA" so its card id is `lab-programmed`.
- **Decision 5, objects into boxes (168 → 169 labs):** Discrete maths had permutations, combinations and derangements but not distributions. `boxes.ts` counts n objects into k boxes in all eight cases (objects alike or different, boxes alike or different, empty boxes allowed or not) exactly with BigInt: kⁿ, k!·S(n, k), C(n + k − 1, k − 1), C(n − 1, k − 1), sums of Stirling numbers of the second kind, and partitions of n into at most or exactly k parts, each with the formula and the reason. Up to 30 arrangements are listed. The page shows all eight counts for the same n and k in a grid with the chosen case highlighted. Tests: textbook counts, Bell numbers 52 and 115,975, p(10) = 42 and p(50) = 204,226, brute-force enumeration for every case with n ≤ 6 and k ≤ 4, the identity Σ S(n, j)·k!/(k − j)! = kⁿ, and an exact 51-digit count.
- **Decision 6, SLR(1) parsing (169 → 170 labs):** Automata and compilers had LL(1) but no bottom-up parsing. `slr.ts` reuses the LL(1) lab's grammar reader, input splitter and FOLLOW sets; it augments the grammar, builds the LR(0) item sets by closure and goto (numbered in the order they are found), fills ACTION (shift, reduce under FOLLOW, accept) and GOTO, names every shift/reduce and reduce/reduce conflict, and runs a shift-reduce parse with the stack of states and symbols at every move (preferring shift on a conflict, and saying so). The page lists the item sets and the table row by row (readable on a phone) and steps through the parse with a picture of the stack and the unread input. Tests: the 12 item sets and the textbook table of the expression grammar and its 13-move parse of id + id * id, the seven item sets of S → CC, the L = R and dangling-else shift/reduce conflicts, a reduce/reduce conflict, ε-productions (aⁿbⁿ), and 400 random token strings checked against an independent recursive-descent recogniser.
- **Practice test time limit:** the "every topic for 60 seeds" practice test takes about 1 s alone but passed 5 s (the default limit) once when the whole check ran in parallel, after the SLR topic was added; it now has a 20 s limit. Its checks are unchanged.
- **Limits stated on the pages:** one factor only, assumptions (normality, equal variances) not checked and no follow-up comparisons for ANOVA; start from zero, no relaxation (SOR), and the stopping rule is the change between iterations, not the true error; water, frictionless surfaces and central impact for jets (no inclined plates or turbine velocity triangles); a continuously streaming device with no cycle stealing or cache effects for I/O; boxes without size limits and unordered contents; SLR(1) only (no LALR(1) or canonical LR(1)) and no error recovery.
- **Consequences:** 170 labs, 166 practice topics. All six labs are offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-208 · Thin cylinders, log-based recovery, use case points, sampling and aliasing, star–delta and ripple counter labs (2026-12-11)
- **Context:** continuing the no-limit lab building with standard B.Tech topics not yet covered. Mechanics of solids had buckling, torsion and bending but no pressure vessels; DBMS had schedules, locking and timestamp ordering but nothing on what happens after a crash.
- **Decision 1, thin cylinders and spheres (158 → 159 labs):** `thincyl.ts` gives the hoop stress pd/(2tηl) and longitudinal stress pd/(4tηc) of a thin cylinder (σ = pd/(4tη) for a sphere), the largest in-plane and absolute shear, strains from Hooke's law with Poisson's ratio (from the plate stresses, away from the joints), the changes in diameter, length and volume, and the least thickness for an allowable stress (the worse of the two joints). A d/t below 20 is flagged as not thin. The page draws the cross-section with the pressure and hoop arrows and bars for the stresses against the allowable. Tests: a textbook boiler shell, joint efficiencies, a sphere at half the cylinder's stress, a thick wall, the volumetric strain (pd/4tE)(5 − 4ν) and the change in volume checked against the exact volume of the stretched shell, every error. Practice asks hoop or longitudinal stress, the increase in diameter or the thickness needed.
- **Decision 2, log-based recovery (159 → 160 labs):** `recovery.ts` parses a log (`T1 start`, `T1 A 100 50`, `T1 commit`, `T1 abort`, `checkpoint T2 T3`; textbook angle brackets also accepted) and checks it: no record before a start or after a commit/abort, and a checkpoint must list exactly the running transactions. Immediate update: transactions that finished before the last checkpoint need nothing, those committed after it are redone from the checkpoint, the rest (including aborted ones) are undone backwards to their start; deferred update: committed ones are redone in full and the rest ignored. The value of every item after recovery is worked out from the log. The page draws each transaction as a bar from start to commit/abort/crash with the checkpoint and crash marked, lists the undo and redo operations in order and marks each log record. Tests: a textbook log in both modes, no checkpoint, an abort, and 300 random strict logs whose recovered values must equal "start values plus committed writes only" in both modes; that check found a real bug (a transaction rolled back before the checkpoint restored the old value of its last write instead of its first), fixed before commit.
- **Decision 3, use case points (160 → 161 labs):** Software engineering had COCOMO, function points and Halstead but not Karner's use case points. `ucp.ts` weighs simple, average and complex actors (1, 2, 3) and each use case by its transactions (5 up to 3, 10 for 4–7, 15 above 7), applies TCF = 0.6 + 0.01·Σ over the 13 technical factors and ECF = 1.4 − 0.03·Σ over the 8 environmental factors (part-time staff and a difficult language have weight −1), and gives UCP and the effort at a chosen number of hours per point. The page shows a waterfall from UUCP to UCP and every factor's weight × rating. Tests: a worked example, the TCF and ECF ranges, the weight boundaries, 200 random inputs against a direct sum, every error.
- **Decision 4, sampling and aliasing (161 → 162 labs):** Networks had the Nyquist rate inside the channel capacity lab, but nothing showed aliasing itself. `aliasing.ts` samples a sum of cosines at fs and gives the Nyquist rate, the folding frequency, the alias |f − k·fs| of every component, the components that collide, and whether fs is above, at or below the Nyquist rate (Hz, kHz or MHz). The page draws the signal, its samples and the slower alias signal through the same samples, and the frequency axis folded at fs/2. Tests: 7 Hz at 10 Hz, at/above/below the rate, far-off frequencies, 200 random signals whose samples must equal the alias signal's samples and whose aliases must match a brute-force search over multiples of fs; floating-point noise (0.3 − 3 × 0.1) is cleared.
- **Decision 5, star–delta transformation (162 → 163 labs):** Circuits had series/parallel, Thévenin and three-phase star/delta loads, but not the resistor Y–Δ conversion. `stardelta.ts` converts Δ → Y and Y → Δ and solves the five-resistor bridge between A and B: a balance check (R1·R4 = R2·R3), the delta A–C–D turned into a star, the series–parallel result, and with a supply voltage the node voltages and the current in every resistor (R5 with its direction). The page draws the triangle with both forms, or the bridge with the converted delta shaded and the currents. Tests: textbook conversions, 200 random round trips (and equal terminal-to-terminal resistance), 300 random bridges against nodal analysis by Cramer's rule with Kirchhoff's current law at C and D, a balanced bridge, every error.
- **Decision 6, ripple counters (163 → 164 labs):** Digital logic had synchronous counter design but no asynchronous counters. `ripple.ts` gives n = ⌈log₂ N⌉ flip-flops, the NAND clear inputs (the 1-bits of N) for a mod-N up counter, the worst ripple n·tpd and fmax = 1/(n·tpd) (flagging a clock that is too fast), and the last stage's frequency f/N and duty cycle. The page draws an ideal timing diagram with the clears marked and lists the count sequence. Tests: decade, mod-6, powers of two, mod-129, and for every N from 2 to 64 a bit-level simulation (toggle on the falling edge of the previous stage, clear on reaching N) that must give 0…N − 1, never trip the gate early, and match the output frequency and duty cycle.
- **Consequences:** 164 labs, 160 practice topics. All six labs are offline and deterministic. Committed locally; waiting for the owner's approval to go live.

## ADR-207 · Student's t-test, join algorithm cost, pushdown automata, groups modulo n, expanding opcodes and intermediate COCOMO labs (2026-12-11)
- **Context:** continuing the no-limit lab building, starting with the subjects that had the fewest labs. Probability and statistics had a z-test (σ known) but nothing for small samples with σ unknown, and its "What to remember" card pointed students to a t-test the lab did not have. DBMS had file and index arithmetic but no cost of join algorithms, a standard query-processing exercise.
- **Decision 1, Student's t-test (152 → 153 labs):** `ttest.ts` does one-sample (x̄, s, n), two-sample pooled, Welch (Welch–Satterthwaite degrees of freedom) and paired (from the two lists of measurements) t-tests with two- or one-tailed alternatives at 10%, 5% or 1%. The t distribution is computed from the regularised incomplete beta function (Lanczos log-gamma, continued fraction), so critical values and p-values work for any degrees of freedom, including fractional ones; critical values come from bisection. The page draws the t density with the rejection region shaded, the observed t, and the standard normal dashed for comparison. Tests: printed table values (12.706, 2.262, 2.086, 4.032 …), tail probabilities against Simpson integration of the density, the normal limit, the Cauchy case (df = 1), textbook one-sample, pooled, Welch and paired cases, paired = one-sample on the differences, 200 random samples × 3 levels (reject ⇔ p < α ⇔ μ₀ outside the interval), every error. Limits on the page: roughly normal data, independent observations, interval always two-sided, last-digit differences from printed tables.
- **Decision 2, join algorithm cost (153 → 154 labs):** `joincost.ts` counts block transfers for nested-loop (worst case), block nested-loop (M − 2 blocks of the outer at a time, or b_r + b_s when the smaller relation fits), indexed nested-loop (b_r + n_r(h + 1)), sort-merge (external sort b(2⌈log_(M−1)(b/M)⌉ + 1) for each relation plus the merge) and hash join (in memory, 3(b_r + b_s), or recursive partitioning when ⌈b_s/M⌉ > M − 1), names the cheapest and shows the nested-loop costs with the roles swapped. The page draws the costs as bars on a log scale. Tests: the textbook 5,000/100 and 10,000/400 relations with 3, 25, 120 and 402 buffers, sort passes against a run-by-run simulation, 300 random cases (every algorithm reads both relations, more memory never costs more, block nested-loop ≤ nested-loop), every error. Limits stated: block transfers only (no seeks, output writing, partially filled partitions or fudge factor), one matching tuple per index probe, unsorted inputs, equi-joins for sort-merge and hash.

- **Decision 3, pushdown automata (154 → 155 labs):** Automata and compilers had finite automata and Turing machines but nothing between them. `pda.ts` parses moves like `q0 a Z -> q0 AZ` (ε as e, bracketed `(q0, a, Z) -> (q0, AZ)` also accepted), accepts by final state or by empty stack, and runs the machine by breadth-first search over instantaneous descriptions, so non-deterministic PDAs (even palindromes) work. An accepted string shows the accepting run; a rejected one shows the run that read furthest; a search that reaches 20,000 configurations or a stack of 40 says the answer is not certain rather than guessing. It also says whether the PDA is deterministic. The page draws the input tape with the head and the stack, with a step player and the table of instantaneous descriptions. Tests: aⁿbⁿ, balanced brackets, even palindromes and wcwᴿ checked against the languages themselves for every string up to length 8 (6 for wcwᴿ), determinism of each, the furthest run, an ε-loop that hits the limit, every error.
- **Decision 4, groups of integers modulo n (155 → 156 labs):** Discrete maths had number theory but no group theory. `zgroup.ts` builds Zₙ under addition or Zₙ* under multiplication (n ≤ 60): the order and inverse of every element, generators (primitive roots), whether the group is cyclic, ⟨a⟩ for a chosen element, all distinct cyclic subgroups, Lagrange's theorem and the Cayley table (order ≤ 12). The page draws the elements on a circle with the cycle of ⟨a⟩ joined in order and generators ringed. Tests: Z₁₂, Z₇*, Z₈*, Z₁₅*, and for every n from 2 to 60: φ(n) generators of Zₙ, one subgroup per divisor, orders n/gcd(a, n), Zₙ* of size φ(n), cyclic exactly when n = 2, 4, pᵏ or 2pᵏ, φ(φ(n)) primitive roots, inverses and Lagrange; every error. Limit stated: non-cyclic subgroups of Zₙ* are not listed separately.

- **Decision 5, expanding opcodes (156 → 157 labs):** Computer organisation had addressing modes but not instruction formats. `opcodes.ts` takes the instruction length, the address field size and the number of three-, two-, one- and zero-address instructions (the last ones may be left empty for "as many as possible"); codes are handed out from the type with most addresses down, each unused code becoming 2^a codes at the next level. It says whether the counts fit, the most of the last type, the spare codes and the binary range of each type (BigInt, so 64-bit instructions are exact). The page draws each format to scale. Tests: textbook 16-bit/6-bit and 12-bit/4-bit cases, exact fits and overflow, 400 random cases against Σ n·2^(k·a) ≤ 2^w, non-overlapping ranges, 64-bit, every error.
- **Decision 6, intermediate COCOMO (157 → 158 labs):** Software engineering had basic COCOMO only. `icocomo.ts` uses Boehm's 1981 intermediate coefficients (3.2/1.05, 3.0/1.12, 2.8/1.20) and the 15 cost-driver multipliers (undefined cells refused), giving nominal effort, EAF, effort, development time, staff and productivity; the page has a chip row per driver and a "tornado" chart of the multipliers. Tests: all-nominal case, a worked embedded case checked by hand, the direction of every driver, 200 random ratings against the product, the ratio to basic COCOMO, every error. Practice picks three drivers without a random-comparator shuffle: `sort(() => r() − 0.5)` gave different questions in Node and in the browser, so the browser test failed until it was replaced by picking from a pool (another older builder still uses the shuffle; its test passes).

## ADR-206 · Reciprocating air compressor and flip-flop conversion labs (2026-12-11)
- **Context:** continuing the no-limit lab building. Thermodynamics and fluids had 8 labs (gas processes, Brayton, refrigerators, conduction, heat exchangers, fins, pipe flow, venturi meters) but nothing on reciprocating air compressors, a standard topic in applied thermodynamics and thermal engineering courses.
- **Decision:** one deterministic lab with a tested solver, page, practice questions and browser test (150 → 151 labs, same 16 subjects): reciprocating air compressor (`aircomp.ts`) with one to four stages, polytropic compression pVⁿ = C, perfect intercooling and equal stage ratios. From the suction and delivery pressures, suction temperature, index n, air drawn in (m³/min) and first-stage clearance it gives the stage pressures, mass of air, work and power, delivery temperature, isothermal work and efficiency, the saving over one stage (or of two stages over one), intercooler heat and the volumetric efficiency with the swept volume needed. The page draws a p–V diagram of the one-stage, staged and isothermal curves (log scales above a pressure ratio of 12, stated under the drawing) and bars comparing the work.
- **Checks inside the tests:** textbook two-, one- and three-stage cases; the closed-form work against numerical integration of ∫V dp for one and two stages; a brute-force search over the intermediate pressure lands on √(p1·p2); on 200 random compressors more stages always need less work but never less than isothermal, efficiencies stay in range; more clearance lowers ηv; every error message.
- **Limits stated on the page:** ideal gas (R = 0.287, cp = 1.005 kJ/kg·K), no valve or intercooler pressure drop, perfect intercooling, no mechanical or motor losses.
- **Second lab, flip-flop conversion (151 → 152 labs):** Digital logic had 8 labs; the counter lab uses excitation tables but nothing showed converting one flip-flop into another, a standard digital electronics exercise. `ffconv.ts` builds any of SR, JK, D and T from any other: the conversion table (target characteristic table → Q+, source excitation table → inputs, S = R = 1 rows as don't-cares), each source input simplified by the existing K-map minimiser in `digital.ts`, and a row-by-row simulation of the finished circuit. The page shows the table, a K-map per input with the covered cells tinted, and a block diagram with Q fed back. Tests: textbook results (J = D, K = D'; J = K = T; S = JQ', R = KQ; D = JQ' + K'Q; D = T ⊕ Q), excitation tables checked against characteristic tables for every way of filling the X's, all 12 conversions simulated, every error. Limits: edge-triggered, one clock, no preset/clear or timing.

## ADR-205 · Smoother motion, and release 0.2.15 (2026-12-11)
- **Context:** the owner asked for top-notch, then smoother, animations.
- **Decision:**
  - New motion pieces in `components/ui/motion.tsx`: `Stagger` (sections of Study, Planner and Profile appear one after another), `useCountUp`/`CountUpText` (Home's streak, level and due-card numbers), `useShake` and `usePop` (quiz: wrong answer shakes the options, right answer pops the result card, with haptics), a springy task tick in Planner (the task moves to Done 380 ms later so the spring is seen), and a shimmer sweep on loading placeholders.
  - Tab dock: one highlight glides between tabs and stretches as it moves. It lives in its own component and starts on touch-down, before the new screen is drawn. Phones run it on the native animation thread; the website runs it as a CSS transition and keyframe, which the browser keeps moving while the page is busy.
  - Progress bars slide a full-width fill with a transform (native thread on phones; the rounded end keeps its shape) instead of animating width.
  - Everything is still off with Profile → Reduce motion or the system setting.
  - Tried and dropped: CSS-run entrance fades on the website (they replay every time a kept tab is shown again); removing blur, shadows or SVG (no measurable gain). The remaining stutter on a first visit is one long frame while the new screen is drawn (about 100–300 ms with the CPU slowed 4×).
  - `deploy:web` now builds with `expo export --clear` (a reused cache once produced an old practice-topic list).
- **Consequences:** frame-rate measurements on this computer varied more between identical runs than between versions, so the gain is argued from where the animations run, not from a number. Not yet checked on a real phone.

## ADR-204 · Buckling of columns and transformer labs (2026-12-11)
- **Context:** continuing the no-limit lab building. Mechanics and structures had 8 labs covering axial stress, bending, torsion, Mohr's circle and machines, but nothing on the stability of compression members, the Euler and Rankine column theory taught in every strength-of-materials course.
- **Decision:** one deterministic lab with a tested solver, page, practice questions and browser test (148 → 149 labs, same 16 subjects): buckling of columns (`buckling.ts`) for four end conditions (both pinned, fixed–free, both fixed, fixed–pinned with Le = L/√2) and solid round, hollow round or rectangular sections. It gives the area, the least second moment (the weaker axis for a rectangle), the least radius of gyration, the effective length, the slenderness ratio, Euler's load and stress, the limiting slenderness π√(E/σc) with a clear "short column, Euler not valid" message, the crushing load, the Rankine–Gordon load and the safe load from a factor of safety. The page draws the column with its supports and first buckled mode, and a stress against slenderness chart with the Euler curve (dashed above σc), the Rankine curve, the crushing line, the limit and this column's point. Practice: Euler load, slenderness ratio or Rankine load of a solid steel column.
- **Checks inside the tests:** textbook values; Euler scales as 1/factor² across end conditions; a rectangle gives the same answer turned round; buckled shapes are zero at supports with peak 1 and the fixed–pinned root satisfies tan βL = βL; on 400 random columns Rankine never exceeds crushing, safe × FoS = Rankine, the Euler-valid flag matches σE ≤ σc, k²A = I, and with the theoretical constant a = σc/(π²E) the identity 1/P = 1/Pcrush + 1/PEuler holds; every error message.
- **Limits stated on the page:** ideal straight columns with a central load, one elastic material; eccentric loads (secant formula), initial crookedness, the Johnson parabola, code curves such as IS 800 and local buckling are not covered; with textbook Rankine constants the Rankine load can be slightly above Euler for very slender columns, and the page says so.
- **Second lab, transformer efficiency and regulation (149 → 150 labs):** Circuits had 8 labs and nothing on transformers, a core topic of basic electrical engineering and electrical machines. `transformer.ts` takes the rating, the iron loss (open-circuit test), the full-load copper loss (short-circuit test), the load as a % of full load, a lagging, unity or leading power factor and the % reactance. It gives the output, the copper loss x²Pcu, the efficiency, the load and kVA for maximum efficiency x = √(Pi/Pcu) and that efficiency, the % resistance Pcu/S and the approximate regulation x(%R cos φ ± %X sin φ), noting when a leading load makes it negative. The page plots efficiency against load (your load and the maximum marked) above the constant iron loss and the rising copper loss, which cross at the best load. Practice: efficiency at a load and power factor, or the load for maximum efficiency. Tests: textbook values; on 300 random transformers a brute-force search over the load never beats the computed maximum, copper loss equals iron loss there, and regulation is proportional to load; every error message. Limits on the page: single phase, constant iron loss, the approximate regulation formula; all-day efficiency, three-phase banks and the exact equivalent circuit are not covered.

## ADR-203 · Taylor and Maclaurin series lab (2026-12-11)
- **Context:** continuing the no-limit lab building. Maths had 8 labs; numerical methods, interpolation and LU cover approximation by iteration and by fitting points, but nothing showed how a function is approximated by its own derivatives at one point, the Taylor and Maclaurin series taught in first-year engineering mathematics.
- **Decision:** one deterministic lab with a tested solver, page, practice questions and browser test (147 → 148 labs, same 16 subjects): Taylor and Maclaurin series (`taylor.ts`) for eˣ, sin x, cos x, ln(1 + x) and 1/(1 − x) about any centre a (|a| ≤ 10), order 0 to 12, evaluated at any x. It gives every derivative f⁽ᵏ⁾(a) from its closed form, the coefficients, the polynomial in powers of (x − a), each term and the running total, the true value and the error, the Lagrange remainder bound with the reason for its derivative bound, and the radius of convergence (everywhere, inside, outside or on the edge). A plot draws f and the polynomial, breaking the polynomial where it leaves the window. Practice asks for Pₙ(x) or one Maclaurin coefficient.
- **Checks inside the tests:** textbook Maclaurin polynomials of all five functions; the geometric series error exactly 0.5⁶/0.5; closed-form derivatives against central differences; on 500 random cases the actual error never exceeds the Lagrange bound; order 12 inside the radius is close; outside the radius of ln(1 + x) the error grows with n; n = 0, x = a and every error message.
- **Limits stated on the page:** five functions, real numbers, orders up to 12, |a| and |x| up to 10, radians, 1/(1 − x) only for x < 1, values to 4 significant figures.

## ADR-202 · Musa reliability growth and z-transform labs (2026-12-11)
- **Context:** continuing the no-limit lab building. Software engineering had the fewest labs (7). The reliability lab covers availability from MTBF and MTTR, but nothing modelled how failure intensity falls during testing, the Musa execution-time models taught in every software engineering course.
- **Decision:** one deterministic lab with a tested solver, page, practice questions and browser test (145 → 146 labs, same 16 subjects):
  - **Software engineering:** Musa reliability growth models (`musa.ts`): the basic (exponential) model with λ0 and ν0, and the logarithmic Poisson model with λ0 and θ. From the failures experienced so far it gives the present intensity, the drop per failure, the extra failures and extra CPU hours to reach a target intensity (or says the target is already met), and the expected failures and intensity at a chosen execution time, with every formula filled in. The page plots intensity against execution time with the present point, the target, the extra time shaded and the chosen time marked.
- **Checks inside the tests:** the textbook program (λ0 = 20, ν0 = 200, 100 failures: λ = 10, Δμ = 50, Δτ = 10 ln 2; θ = 0.02: μ(20) = 50 ln 9, λ(20) = 20/9, and λ 10 → 5 in Δτ = 5); on 300 random programs in both models the present point lies on both time curves, running the extra time reaches the target intensity after exactly the extra failures, λ(τ) = λ(μ(τ)), intensity never rises and equals the numerical slope of μ(τ); a met target, no failures yet and time zero; every error message.
- **Second lab, Signals and control:** the z-transform had no lab (the DFT, convolution and Fourier labs cover other transforms). Z-transform: poles, zeros and impulse response (`ztrans.ts`, 146 → 147 labs): H(z) as numerator and denominator coefficients of powers of z⁻¹ (up to z⁻⁴, divided through by a0). It finds the poles and zeros in z, including those at the origin (exact) and the rest with the existing Durand–Kerner root finder from `signals.ts`, shows conjugate pairs as a ± bj and repeats as "(twice)", says whether the causal system is stable (every pole strictly inside the unit circle), FIR when the denominator is a constant, and gives the difference equation, h[n] by recursion, and the gains at ω = 0 and ω = π. The page draws the z-plane with the unit circle, poles as crosses (red when unstable) and zeros as rings, and h[n] as a stem plot.
- **Z-transform checks:** the textbook (1 + z⁻¹)/(1 − 0.75z⁻¹ + 0.125z⁻²) against partial fractions 6(0.5)ⁿ − 5(0.25)ⁿ; complex poles 0.5 ± 0.5j against the closed form; a double pole against (n + 1)(0.5)ⁿ; an unstable pole, a pole at z = 1 (unbounded DC gain), FIR filters and a0 ≠ 1; 200 random two-pole systems against partial fractions and the given poles; every error message. Limits on the page: causal systems with real coefficients up to z⁻⁴, coinciding poles and zeros are shown rather than cancelled, roots found numerically.
- **Limits stated on the Musa page:** perfect fixes that add no new faults, testing under the operational profile, execution time rather than calendar time, and λ0, ν0, θ typed in rather than estimated from failure data.

## ADR-201 · Basic blocks and average memory access time labs (2026-12-11)
- **Context:** continuing the no-limit lab building. Automata and compilers had 7 labs; the three-address code lab generates intermediate code but nothing split it into basic blocks or drew the control-flow graph, which every compiler design course covers before code optimisation.
- **Decision:** two deterministic labs with tested solvers, pages, practice questions and browser tests (143 → 145 labs, same 16 subjects). Computer organisation also had 7 labs; the cache lab covers mapping and the memory management lab covers a TLB, but nothing worked out the average access time of a multi-level hierarchy, a standard exam numerical:
  - **Automata and compilers:** basic blocks and flow graphs (`bblocks.ts`): up to 30 lines of three-address code where only `goto n`, `if … goto n` and `return` change the flow (line numbers such as `3)` or `(3)` are optional). It gives the leaders with the rule behind each, the blocks, every edge (fall-through, jump, to EXIT), predecessors, dominators by the iterative data-flow method, back edges (n → h where h dominates n), natural loops (merged by header) and blocks that can never run. The page stacks the blocks with their code, draws fall-throughs straight down, forward jumps on the right and back edges on the left, and marks loop headers and unreachable blocks.
  - **Computer organisation:** average memory access time (`amat.ts`): one to four cache levels, each with an access time and a local hit ratio (decimal or percent), in front of main memory, searched hierarchically (look-through: an access served by level i pays t1 + … + ti) or simultaneously (look-aside: it pays ti only). It gives the fraction of accesses reaching and served by each level, the cost of each, each level's share of the average, the working (t1 + m1 × (t2 + m2 × Tm), or the weighted sum), the speed-up over main memory alone and the global miss ratio. The page draws two bars per level: accesses served and share of the average time.
- **Checks inside the tests:** the textbook "set a 10×10 matrix to the identity" code (leaders 1, 2, 3, 10, 12, 13; six blocks; loops at B2, B3 and B6); if-else, a while loop, a mid-program return and dead code; on 120 random programs the blocks cover every line once in order and the dominators match a brute-force check (d dominates b exactly when b cannot be reached from B1 with d removed); every error message. Access time: textbook one- and two-level values in both organisations (30 and 28 ns; 5 and 4.6 ns); on 200 random hierarchies both match an independent nested formula and direct sum, the served fractions add to 1 and simultaneous is never slower; L1 hit ratios of 1 and 0.
- **Limits stated on the pages:** access time: reads only, one word per access, no block transfer time, write policies, TLB or page faults. Basic blocks: jumps name line numbers, not labels; no calls, switch tables or computed jumps; loops come from back edges only, so an irreducible cycle is not reported as a loop.

## ADR-200 · Joint distributions and Hasse diagram labs (2026-12-11)
- **Context:** continuing the no-limit lab building. Probability and statistics had 7 labs (single random variables, named distributions, tests, Markov chains, queues) but nothing on two variables together, which every B.Tech probability course covers (joint tables, marginals, covariance, independence). Bayes' theorem was already in the Probability lab, so it was not repeated.
- **Decision:** two deterministic labs with tested solvers, pages, practice questions and browser tests (141 → 143 labs, same 16 subjects). Discrete maths also had 7 labs; the Relations lab checks partial orders but never drew a Hasse diagram, so posets were chosen next:
  - **Probability and statistics:** joint distributions (`joint.ts`): two discrete variables with 2 to 5 values each and a joint probability table (decimals or fractions). It gives the marginals (row and column sums), E[X], E[Y], E[XY], Cov(X, Y), both variances, ρ, an independence check that names the first cell where p(x, y) ≠ p_X(x)·p_Y(y), and the conditional distribution of Y given one value of X with its mean. The page draws the table as a grid tinted by probability with the marginals, the chosen row and the offending cell marked, plus a cell-by-cell table. One example shows zero covariance without independence.
  - **Discrete maths:** posets and Hasse diagrams (`poset.ts`): 2 to 16 whole numbers (or Dn, the divisors of n) ordered by divisibility. It gives the covering pairs (the Hasse edges), each element's level, minimal and maximal, least and greatest elements, a longest chain, upper and lower bounds of two chosen elements with their join and meet, and whether the poset is a lattice (naming the first pair without a join or meet). The page draws the diagram level by level with the longest chain, the chosen pair and their join and meet marked.
- **Checks inside the tests:** textbook values; on 100 random tables the means, covariance and variance match a brute-force sum over all (x, y) outcomes, ρ stays in [−1, 1], independent tables have zero covariance and conditional rows add up to 1; ρ undefined when a variable is constant; a zero row has no conditional distribution; every error message.
- **Checks inside the tests (posets):** D30 and two textbook non-lattices; for every Dn with n up to 400 the join is the lcm, the meet the gcd and y covers x exactly when y/x is prime; on 150 random sets the reflexive-transitive closure of the Hasse edges gives back exactly the divisibility pairs, and the longest chain climbs one level per step; every error message.
- **Limits stated on the pages:** joint distributions: finite discrete variables only (2 to 5 values each); probabilities must add up to 1 within 0.000001; continuous joint densities are not covered. Posets: divisibility order only, on 2 to 16 numbers up to 10000; other orders and the complemented and distributive lattice checks are not covered.

## ADR-199 · Carry-lookahead adder and timestamp ordering labs (2026-12-11)
- **Context:** continuing the no-limit lab building. The carry-lookahead adder lab (committed and put on the website earlier today, `f76c581`) had no ADR yet; DBMS had 7 labs and two-phase locking already covered lock-based concurrency control, so timestamp ordering was chosen to complete it.
- **Decision:** two deterministic labs with tested solvers, pages, practice questions and browser tests (139 → 141 labs, same 16 subjects):
  - **Digital logic:** carry-lookahead adder (`cla.ts`): generate and propagate bits, every carry from the lookahead equations, group G* and P* (live on the website).
  - **DBMS:** timestamp ordering (`tso.ts`): a schedule of reads, writes and commits runs under basic timestamp ordering or with the Thomas write rule. Each step shows the test (TS(T) against R-TS and W-TS of the item), whether it runs, is ignored, rolls the transaction back or is skipped, and the item timestamps after it. The timestamp order can be chosen (default T1, T2, …). The page draws the operations as a strip coloured by outcome and R-TS / W-TS bars per item, with a step player and a full table.
- **Checks inside the tests:** textbook schedules (late write after a younger read, late read after a younger write, Thomas rule ignoring an obsolete write); on 600 random schedules basic ordering finishes without rollback exactly when every conflicting pair is in timestamp order (checked by brute force over all pairs), the Thomas rule never rolls back when basic ordering does not, and timestamps never decrease; every error message.
- **Limits stated on the page:** a rolled-back transaction's later operations are skipped instead of restarting it with a new timestamp; commits do not change timestamps; there is no recoverability check (reads of uncommitted data are allowed, as in the basic protocol); multiversion ordering is not covered.

## ADR-198 · Sharing mind map pictures and notes on phones (2026-12-11)
- **Context:** the owner could not export or share a mind map picture or a note from the phone. The PNG export only worked in a web browser (it drew the SVG on an HTML canvas), so phones had no picture option, and notes had no Share button.
- **Decision:** phones draw the mind map with react-native-svg's own `toDataURL` from a hidden copy (`SvgSnapshot.tsx`, up to 4096 px a side, 15 s timeout) and hand the PNG to the system share sheet. XML entities (`&amp;`, `&#39;`) are decoded first because the library's parser leaves them as text. Touch browsers use the Web Share API with the file; computers keep the download. Notes get a Share button: the system share sheet on phones, Web Share on touch browsers, copy to clipboard on computers.
- **Consequences:** no new packages. Sharing a picture depends on the phone's share targets; if Web Share is unavailable the browser downloads the file instead.

## ADR-197 · In-app Android updates; APK published as a GitHub release (2026-12-11)
- **Context:** the owner asked for updates to download and install inside the app instead of opening the browser. Android never lets an app outside the Play Store install itself silently, so one tap on Android's own install screen stays. The 0.2.14 APK (25.1 MiB) also went over the website host's 25 MiB per-file limit.
- **Decision:**
  - The app downloads the APK itself (`expo-file-system` download with progress, Cancel), checks its size and SHA-256 against `/app-version.json` and only then opens Android's install screen (`expo-intent-launcher`, owner approved: ACTION_VIEW on a content:// URI with read permission). Manifest adds `REQUEST_INSTALL_PACKAGES`; Android asks once to "Allow from this source". A verified file is kept so "Install update" reopens the screen without downloading again; old update files are deleted at start-up. On any failure: a plain message and "Download in browser instead".
  - The APK is now a GitHub release file (`v<version>/Learnivo-AI.apk`); the website serves only `app-version.json`, which carries the size and SHA-256. The app accepts a download only from Learnivo's own website or exactly `https://github.com/neevdhameliya7194-art/Learnivo-AI/releases/download/…apk`. Android itself also refuses an update not signed with the release key.
  - `release-android.mjs` no longer stops at 25 MiB; order is commit → push → `gh release create` → `deploy:web`.
- **Consequences:** apps on 0.2.13 or older can't use the new file (their rule only allowed the website), so those phones update once by hand from the website or GitHub. A GitHub outage stops downloads but not the app.

## ADR-196 · Free resources library, study paths and "Why Learnivo?" (2026-12-11)
- **Context:** the owner asked for study material from sites such as Scribd and for a clear reason to use Learnivo instead of a general chatbot. Copying Scribd content is refused: most of it is other people's copyrighted work and Scribd's terms forbid scraping. The app is public (website, GitHub APK), so anything bundled would be redistributed.
- **Decision:** `packages/shared/src/openResources.ts` holds 79 hand-checked free courses and textbooks in 16 study areas that match the Visual Lab subjects: NPTEL courses (licence stated on nptel.ac.in: CC BY-NC-SA), MIT OpenCourseWare (CC BY-NC-SA 4.0), OpenStax books (licence per book from OpenStax's own API) and other textbooks whose licence was read on the author's site; where no open licence is stated the entry says "Free to read online". Learnivo only links to them (in-app browser) and copies nothing. Every URL returned 200 with the expected title on 2026-12-11.
  - `/resources`: search, area chips (the student's own subjects first, matched by name), licence badge on each item, Open and Add to planner (an undated "Study: …" task).
  - `/path/[id]`: a study path per area — read or watch (one course and one textbook, openly licensed first), see it in the area's labs, practise (lab practice, weakest topics first when measured), remember (due cards in the matching subject, make flashcards), check progress. Mastery shown is from the student's own practice evidence; with too few answers it says "Not measured yet", never 0%.
  - `/why`: nine plain comparisons with a chatbot, each describing something the app does today and opening that feature (spaced repetition, measured mastery, exact labs, unlimited practice, mistake notebook, answers from the student's own PDF with pages, Exam Rescue, free resources, offline). No claims about other products' internals.
  - Entry points: Home card (study path for the first matching subject, plus "Why Learnivo?"), Study tab (Free resources button and study-path chips), All tools (two entries), Profile (Why Learnivo?).
- **Consequences:** links can break or licences change; the list needs an occasional re-check (the unit test enforces https, unique ids, a licence on every item and at least one openly licensed item per area). Subject-name matching is keyword based, so unusual subject names may not get a path; the full library is always reachable.

## ADR-195 · Long-document reader: whole PDFs through Google Gemini, opt-in only (2026-12-11)
- **Context:** the owner asked for notes and flashcards from PDFs and pasted content "like any other AI", and allowed the Gemini key. Until now one request carried at most 24,000 characters (about 8–10 textbook pages) and the rest of a document was dropped without saying so. Groq, the only provider approved for private material, allows 8,000 tokens a minute on the free tier (measured 2026-12-11), so it cannot read a whole book in one request. Gemini's free tier reads about a million tokens, but Google may use free-tier content to improve its products, people may review it, and the free API is for people aged 18 or over.
- **Decision:**
  - A student setting, "Read whole documents with Google Gemini" (Privacy screen), off by default. Turning it on shows the disclosure and asks the student to confirm they are 18 or over. The Create screen offers it only when a source is cut off.
  - With it on, one request may carry 300,000 characters (`LIMITS.longSourceChars`, about 75,000 tokens). Requests over 24,000 characters go only to Gemini (`longContext`); shorter ones still try Groq first and use Gemini only as the backup.
  - The server enforces it: a source over 24,000 characters without `allowGemini` is refused (413) before any provider is called, and Gemini is never a candidate for a student who has not opted in, for any request (`eligibleCandidates`).
  - Long requests get up to 12,000 output tokens and 90 s more time; the prompt asks the model to cover every chapter in order and to cite `[p.N]` page markers as "(p. N)". Notes may now hold up to 40 key concepts, 30 formulas and 12 examples; quizzes up to 25 questions, card decks up to 40.
  - The Create screen always says what one request reads ("Reads pages 1–9 only (9 of 180 pages)…" or "Reads all 38 pages."), and generated items repeat it when anything was left out.
- **Consequences:** a student who opts in sends their document to Google under the free-tier terms; the app says so in plain words before and after. Gemini's free tier has its own rate limits, so a busy period gives a clear error and the student can pick fewer pages. Students who do not opt in keep the 24,000-character limit, now stated on screen.

## ADR-194 · Fins lab (2026-12-11)
- **Context:** continuing the no-limit lab building; Thermodynamics and fluids had 7 labs (the existing Thermodynamics lab already covers Otto and Diesel efficiency, so a new heat-transfer topic was chosen).
- **Decision:** one more deterministic lab with a tested solver, a page, practice questions and a browser test (138 → 139 labs, same 16 subjects):
  - **Thermodynamics and fluids:** heat transfer from fins (`fin.ts`): pin (round) or plate (rectangular) fins with an insulated tip, a convective tip, the insulated tip with the corrected length Lc = L + Ac/P, or an infinitely long fin. It gives P, Ac, m = √(hP/kAc), √(hPkAc)·θb, the heat flow, fin efficiency, effectiveness (flagged below 2), the tip temperature, and the length beyond which a fin acts as infinitely long (mL ≥ 2.65). The page draws the fin shaded by temperature over its temperature profile, with the infinitely long fin dashed for comparison. A fin colder than the air is reported as taking heat in.
- **Checks inside the tests:** the textbook long copper rod (D = 5 mm, k = 398, h = 100, 100 °C into 25 °C) gives 8.31 W; on 120 random pin and plate fins with all three finite tips the heat flow matches a finite-difference solution of θ″ = m²θ (4,000 nodes) within 0.1%; insulated-tip heat flow rises with length and stays below the long-fin value; efficiency equals tanh(mL)/mL; the corrected length is within 0.5% of the exact convective tip on the example plate fin; the profile starts at Tb and falls.
- **Limits stated on the page:** steady one-dimensional conduction, uniform cross-section, constant k and h, no radiation or contact resistance; tapered and annular fins are not covered.

## ADR-193 · LU decomposition and PID controller labs (2026-12-11)
- **Context:** continuing the no-limit lab building; Maths and Signals and control had 7 labs each.
- **Decision:** two more deterministic labs, each with a tested solver, a page, practice questions and a browser test (136 → 138 labs, same 16 subjects):
  - **Maths:** LU decomposition (`ludecomp.ts`) by Doolittle (1s on L's diagonal, row k of U then column k of L) or Crout (1s on U's diagonal), 2×2 to 4×4, every entry with its formula and numbers, det A from the diagonal, and Ax = b by forward then back substitution. A step player highlights the entry being worked out and the products it uses. A zero pivot is reported as "no LU factorisation without row swaps"; a singular A factorises but gives no unique solution.
  - **Signals and control:** PID controller (`pid.ts`) on G(s) = K/((τ1s + 1)(τ2s + 1)) in unity feedback with a unit step; the derivative acts on the measurement (no derivative kick). The closed-loop characteristic polynomial and the Routh test decide stability; an RK4 simulation gives rise time (10–90%), peak, overshoot and 2% settling time; without Ki the page also gives ωn, ζ, the steady-state error 1/(1 + K·Kp) and the textbook overshoot formula as a check. An unstable response is drawn only until it leaves the chart, with the time it does.
- **Checks inside the tests:** L·U rebuilds A, L and U are triangular, det A equals cofactor expansion and Ax = b holds on 300 random 2×2–4×4 matrices for both methods (zero pivots must give the error); the textbook system 2x + y + z = 5, 4x − 6y = −2, −2x + 7y + 2z = 9 gives x = (1, 1, 2) and det −16. PID: on 120 random loops the Routh verdict matches the simulation (stable ones settle at the predicted value, unstable ones run away), and P-only overshoot is within 0.2% of e^(−ζπ/√(1 − ζ²)).
- **Found while testing:** the first PID version stored 4,000 points and read the peak from them, which the random check showed could miss the true peak of a fast loop by several percent. The step size now comes from the fastest closed-loop pole (about 0.1 rad per step, at most 400,000 steps; beyond that the page asks for smaller gains or a shorter time), and rise, peak and settling are read at full resolution. The first unstable plot clipped into a misleading square wave; it now stops where the output leaves the chart.
- **Limits stated on each page:** no row swaps (no partial pivoting), decimals to four significant figures; ideal linear loop with no actuator limits, wind-up, noise or dead time.

## ADR-192 · Halstead, random variable, three-address code and recurrence labs (2026-12-11)
- **Context:** continuing the no-limit lab building; Software engineering, Probability and statistics, Automata and compilers and Discrete maths had 6 labs each.
- **Decision:** four more deterministic labs, each with a tested solver, a page, practice questions and a browser test (132 → 136 labs, same 16 subjects):
  - **Software engineering:** Halstead metrics (`halstead.ts`) from n1, n2, N1 and N2: vocabulary, length, estimated length, volume, difficulty, level, effort, time (E/18 s) and delivered bugs (V/3000), with a bar drawing of real against estimated length.
  - **Probability and statistics:** discrete random variables (`randvar.ts`): a PMF typed as values and probabilities (decimals or fractions such as 1/6) is checked to add up to 1, then the CDF, E[X], E[X²], variance, standard deviation, median, mode and P(a ≤ X ≤ b), with a bar chart that marks the range and the mean.
  - **Automata and compilers:** three-address code (`tac.ts`): a recursive-descent parser for + − * /, unary minus and brackets with an optional `x =`, then the instructions, quadruples and triples, and an option that reuses identical subexpressions as a DAG would. The syntax tree is drawn with each operator's temporary; reused subtrees are faded.
  - **Discrete maths:** homogeneous linear recurrences (`linrec.ts`): aₙ = c1·aₙ₋₁ + c2·aₙ₋₂ solved by the characteristic equation with distinct real, repeated or complex roots (written as ρⁿ(A cos nθ + B sin nθ)), the constants from a0 and a1, the closed form, every term from both the recurrence and the closed form, and a stem plot of the terms.
- **Checks inside the tests:** Halstead volume equals the bit count summed token by token on 200 random programs, and volume grows with length; variance equals E[(X − μ)²] and is unchanged by a shift on 150 random PMFs, and the CDF never falls; on 300 random expressions the generated code, with and without reuse, gives the same value as the expression evaluated directly, and reuse never adds instructions; the recurrence closed form matches term-by-term iteration on 400 random recurrences covering all three root cases, with Fibonacci, (1 + 2n)·2ⁿ and a period-4 sequence as textbook checks.
- **Card IDs:** "Discrete random variable" would have shared `lab-discrete` with "Discrete convolution", so the title starts "Random variables" (`lab-random`). The count script now also reports duplicate card IDs and routes.
- **Limits stated on each page:** Halstead counting rules vary by course and tool and the constants are empirical; finite PMFs of at most 12 values; three-address code covers arithmetic only (no control flow or arrays) with at most 10 operators, and reuse matches identical text only (a + b differs from b + a); recurrences are second order, homogeneous and constant-coefficient only.

## ADR-191 · Two-phase locking and memory chip labs (2026-12-11)
- **Context:** continuing the no-limit lab building; DBMS and Computer organisation had 6 labs each.
- **Decision:** two more deterministic labs, each with a tested solver, a page, practice questions and a browser test (130 → 132 labs, same 16 subjects):
  - **DBMS:** two-phase locking (`twopl.ts`) on a schedule typed like the transactions lab (`R1(A) W2(B) C1`, reusing `parseSchedule`): basic, strict or rigorous 2PL with S and X locks and upgrades. A transaction that cannot get a lock waits and its later steps wait with it; the one that waited longest goes first when locks are released. Each event keeps the lock table and the wait-for edges, drawn step by step; a wait-for cycle is reported as a deadlock and the run stops (no victim is chosen). Basic 2PL knows each transaction's remaining steps, so it can release an item once its lock point has passed.
  - **Computer organisation:** memory chips and decoders (`memchip.ts`): a W × b memory from w × c chips (sizes like 16K × 16): chips, banks, address and data lines, the n-to-2ⁿ bank decoder and every bank's address range in hex, with a decoder-and-chip layout drawing.
- **Checks inside the tests:** on 400 random schedules no two transactions ever hold clashing locks (replayed from the events), no transaction locks after its first unlock, each transaction's steps run in its own order, and every finished run is conflict serializable; strict and rigorous runs are also strict schedules, while basic 2PL is shown reading uncommitted data. Memory: on 200 random memories the banks cover every address exactly once, total bits are conserved, and the high address bits equal the bank's decoder input.
- **Found by the full browser suite:** the new lab was first titled "Memory chips and decoders", so its card got the same test ID as the existing "Memory management" card (`lab-memory`) and memlab.spec.ts failed on an ambiguous click. It is now "RAM chips and decoders" (`lab-ram`); a check found no other duplicate card IDs.
- **Limits stated on each page:** steps tried in the typed order with first-come wake-ups and no deadlock victim; word-addressable, power-of-2 sizes, no byte addressing, interleaving or partial decoding.

## ADR-190 · Venturi meter and belt drive labs (2026-12-11)
- **Context:** continuing the no-limit lab building; Thermodynamics and fluids had 6 labs and Mechanics and structures 7.
- **Decision:** two more deterministic labs, each with a tested solver, a page, practice questions and a browser test (128 → 130 labs, same 16 subjects):
  - **Thermodynamics and fluids:** venturi and orifice meters (`venturi.ts`): head difference from a U-tube manometer (heavier liquid, or a lighter liquid in an inverted U-tube), pressure drop, theoretical and actual discharge with C_d, mass flow and the velocities, with a side-view drawing of the meter and manometer.
  - **Mechanics and structures:** flat belt drives (`belt.ts`), open or crossed: driven speed with slip, exact belt length and the textbook approximation, angle of contact on the pulley that slips first, T1/T2 = e^(μθ), centrifugal tension and power, and the speed for the most power. The drawing puts both pulleys to scale with the belt's real tangent points and arcs.
- **Checks inside the tests:** the textbook 20 cm × 10 cm venturi with 20 cm of mercury gives 55.9 L/s; on 200 random meters the discharge equals Bernoulli with continuity solved for V2 = √(2gh ÷ (1 − β⁴)), and four times the reading gives twice the flow. The textbook crossed belt (450 and 200 mm, 1.95 m) gives 4.975 m and 199.2°; on 200 random drives the exact length equals a tangent-point coordinate calculation, a crossed belt's length depends only on r1 + r2, and power with belt mass peaks at v = √(Tmax/3m).
- **Found while testing:** the driven pulley's label ran off the right edge when the small pulley sat at the edge; labels are now kept inside the drawing.
- **Limits stated on each page:** a given C_d (not predicted from the Reynolds number), g = 9.81 m/s²; flat belts of negligible thickness with the same μ on both pulleys (no V-belts, creep or initial tension).

## ADR-189 · Bode plot and shift-register counter labs (2026-12-11)
- **Context:** continuing the no-limit lab building; Signals and control and Digital logic had 6 labs each.
- **Decision:** two more deterministic labs, each with a tested solver, a page, practice questions and a browser test (126 → 128 labs, same 16 subjects):
  - **Signals and control:** Bode plot (`bode.ts`) of K(1 + s/z)… ÷ [sⁿ(1 + s/p)…] with 0–2 poles at the origin and up to 6 real corners: straight-line and exact magnitude, exact phase, gain and phase crossover, gain and phase margins and a stability verdict (marginal when a margin is 0). Repeated corners are merged (a triple pole changes the slope by −60 dB/decade at once).
  - **Digital logic:** shift-register counters (`shiftreg.ts`): ring, Johnson and Fibonacci LFSR, clock by clock until the seed returns; period against the best possible (n, 2n, 2ⁿ − 1), the feedback polynomial and the maximal-length check, all-zero lock-up, and a note when a ring or Johnson seed is outside the normal sequence.
- **Checks inside the tests:** Bode magnitude and phase match complex arithmetic of G(jω) on 200 random loops, the straight line stays within 3.01 dB per factor of the exact curve, |G(jω_gc)| = 1 and the phase at ω_pc is −180°; the textbook K/(s(1 + s/2)(1 + s/10)) gives ω_pc = √20 and the Routh limit K = 12. LFSR periods match an integer bit model on 300 random registers; known primitive polynomials of degree 3, 5, 6, 8 and 10 give 2ⁿ − 1 and x⁴ + x² + 1 gives 6.
- **Limits stated on each page:** minimum-phase real corners only (no quadratic factors, dead time or right-half-plane zeros), the first crossover from 10⁻⁴ to 10⁶ rad/s; right-shifting Fibonacci LFSRs of 2 to 12 bits with the last bit tapped (no Galois or XNOR forms).

## ADR-188 · Gear train lab (2026-12-11)
- **Context:** continuing the no-limit lab building; Mechanics and structures had 6 labs.
- **Decision:** a deterministic gear train lab (`gears.ts`), 125 → 126 labs. Meshing pairs are typed as driver-driven teeth; each driven gear shares a shaft with the next driver, so the same notation covers simple trains, idlers (20-40, 40-60) and compound trains (20-60, 15-45). It gives the train value, every shaft's speed, direction and torque, and power with a fixed efficiency per mesh. The drawing shows pitch circles to scale by tooth count.
- **Checks inside the tests:** the textbook 9 : 1 compound reduction; an idler changes direction only; on 200 random trains N × T is equal across every mesh, power out ÷ power in = η^meshes, and the direction alternates with each mesh.
- **Limits stated on the page:** external spur gears of one module, no shaft or bearing losses; internal and epicyclic trains are not covered.

## ADR-187 · Sequence detector and addressing mode labs (2026-12-11)
- **Context:** the owner asked for lab building to continue without a two-lab limit. Automata and compilers and Computer organisation had the fewest labs (5 each).
- **Decision:** two more deterministic labs, each with a tested solver, a page, practice questions and a browser test (123 → 125 labs, same 16 subjects):
  - **Automata and compilers:** Moore and Mealy sequence detectors (`seqdet.ts`) for a 2–6 bit pattern, overlapping or not. State k means the last k bits match the first k bits of the pattern (the KMP idea); the Mealy machine has n states and the Moore machine n + 1. State diagrams with the current state and transition highlighted, state tables and a clock-by-clock trace.
  - **Computer organisation:** addressing modes (`addrmode.ts`): effective address and operand in nine modes (immediate, direct, indirect, register, register indirect, autoincrement, autodecrement, relative, indexed) from A, PC, R1, XR and listed memory words, with a register-to-memory drawing.
- **Checks inside the tests:** detector matches equal a direct scan of the input on 400 random patterns and inputs (with and without overlap), and the textbook 1011 tables. Addressing modes reproduce the standard two-word LOAD table (A = 500, PC = 202, R1 = 400, XR = 100) and agree with each other on 300 random machines (indirect EA = direct operand, relative = indexed with XR = PC, and so on).
- **Found while testing:** a negative address field (fine for relative branches) gave a negative effective address in other modes, shown as if memory held 0. Those modes now say the address "is not a memory address".
- **Limits stated on each page:** binary patterns only and no state assignment or flip-flop design; one word per address, unlisted memory holds 0, and real processors differ in byte addressing and PC timing.

## ADR-186 · Boundary value analysis and refrigerator labs (2026-12-11)
- **Context:** the owner asked for labs to keep being built while the assistant is open. Software engineering and thermodynamics had the fewest labs (5 each).
- **Decision:** two new deterministic labs, each with a tested solver in `packages/shared`, a page under `/lab`, practice questions and a browser test. The lab list goes from 121 to 123 in the same 16 subjects:
  - **Software engineering:** boundary value analysis (`bva.ts`): 1 to 3 whole-number inputs, normal (4n + 1), robust (6n + 1), worst case (5^n) and robust worst case (7^n) test cases, with equivalence classes and a plane or number-line drawing of the test points (spaced so neighbouring values can be told apart, not to scale).
  - **Thermodynamics and fluids:** refrigerators and heat pumps (`refrig.ts`): power, heat rejected, Carnot COP limits, second-law efficiency and tonnes of refrigeration from the temperatures, cooling load and actual COP. A COP above the Carnot limit is refused with a plain message.
- **Checks inside the tests:** every BVA variant matches its count formula with no duplicate cases on 1 to 3 inputs, validity matches a direct range check, single-fault cases differ from the nominal case in at most one input, normal cases are a subset of worst-case cases, and robust worst case has 7^n − 5^n invalid cases. The refrigerator energy balance, heat-pump COP = COP_R + 1 and second-law efficiency = W_min ÷ W hold on 200 random machines.
- **Practice:** BVA asks for the five test values or a case count (a list of numbers is marked like the other list answers); the refrigerator asks for the Carnot COP, power or heat rejected.
- **Limits stated on each page:** independent whole-number inputs with one valid range each; fixed reservoir temperatures and no refrigerant property tables (vapour compression is not covered).

## ADR-185 · Twelve more visual labs (2026-12-11)
- **Context:** the owner asked for the paused lab work to continue overnight (2026-12-11, until 04:00).
- **Decision:** twelve new deterministic labs, each with a tested solver in `packages/shared`, a page under `/lab`, practice questions and a browser test. The lab list goes from 109 to 121 in the same 16 subjects:
  - **Circuits:** RC and RL transients (`transient.ts`); Thévenin and Norton equivalents with maximum power transfer (`thevenin.ts`).
  - **AI / ML:** minimax with alpha-beta pruning (`alphabeta.ts`); A* on a grid against uniform-cost search (`astar.ts`); one-feature logistic regression by gradient descent (`logistic.ts`).
  - **DSA:** Bloom filter with double hashing (`bloom.ts`); segment tree range queries and point updates (`segtree.ts`).
  - **Operating systems (distributed topics live here):** Lamport and vector clocks (`clocks.ts`); consistent hashing with virtual nodes (`consistent.ts`); producer–consumer with counting semaphores (`semaphore.ts`).
  - **Signals and control:** Fourier series of square, triangle and sawtooth waves with Parseval and Gibbs (`fourier.ts`).
  - **Thermodynamics and fluids:** the Brayton cycle with component efficiencies (`brayton.ts`).
- **Checks inside the tests:** A* matches breadth-first distances on 60 random grids and its f never falls; alpha-beta matches plain minimax on random trees; segment-tree queries match a direct scan for every range; Thévenin matches nodal analysis of the full circuit; logistic regression's loss never rises at a small rate and its gradient is near zero after training; semaphore runs keep empty + full = size; Fourier partial sums approach the wave and the square-wave overshoot stays near 9%.
- **Consistent hashing:** plain FNV-1a placed similar names (A#0, A#1…) close together, so one server held 17 of 20 keys. The ring hash now runs FNV-1a through the MurmurHash3 finaliser; the spread test checks no server is empty or holds most keys.
- **Limits stated on each page:** a 360-position teaching ring, one-feature logistic regression without regularisation, four-way grid moves only, a fixed Thévenin circuit shape, ideal-gas Brayton without regeneration, and whole-operation semaphore steps.

## ADR-184 · Light header panels in light mode and easier-to-read code (2026-12-11)
- **Context:** the owner said the dark navy header panels looked out of place in light mode, and that code in the Code mentor was hard to read.
- **Decision:**
  - **Header panels:** `useHeroSkin()` in `PageHero.tsx` gives a light teal-to-lavender wash with navy text in light mode; dark mode keeps the navy panel. Home, Study, Planner, Profile and the sign-in card use it.
  - **Code colours:** brighter colours, each at least 7:1 contrast on the code background.
  - **Android code editor:** a rich-text text box laid lines out wrongly on Android (blank space, merged lines). The editor is now a plain text box whose own text matches the background, with the coloured code drawn on top of it and ignoring touches, so the cursor and selection still come from the real text box.

## ADR-183 · Real blur behind the tab dock on phones (2026-12-11)
- **Context:** in 0.2.10 phones could not blur, so the dock was solid there. The owner approved adding the blur component.
- **Decision:**
  - **Component:** `expo-blur` 58.0.6, the official Expo module (MIT licence, version matched to the app's Expo SDK).
  - **Android:** the tab screens sit inside a `BlurTargetView`, and a `BlurView` (`dimezisBlurViewSdk31Plus`, intensity 70) under the dock blurs them, with a light or dark tint on top. On Android 11 and older the module draws the tint only, which avoids that method's slowness on old phones.
  - **iPhone:** uses the system blur.
  - **Web:** keeps the CSS `backdrop-filter` from ADR-182.
- **Structure:** the blur layer is a separate, untouchable view drawn just under the tab list, and the tab list stays a direct child of `<Tabs>`. expo-router only registers tabs from a tab list that is a direct child: the first attempt wrapped the list in the blur view, and on Android no tab showed as selected and tapping did nothing.
- **Fix found while testing:** for the same reason, on wide screens (the website on a desktop, or tablets) the sidebar's tab list was not registered, so clicking the sidebar tabs did not switch pages. This was in the released 0.2.10 as well. A hidden tab list that is a direct child of `<Tabs>` now registers the five routes. The new `tests/e2e/tab-navigation.spec.ts` checks the sidebar at desktop width and the dock at phone width.
- **Not used:** blur on every card. Each live blur costs GPU time on Android, so only the dock (always on screen) is blurred; cards stay translucent.

## ADR-182 · Code colouring, glass surfaces and smoother motion (2026-12-10)
- **Context:** the owner asked for code to be coloured "like the code editors do", and for animations that feel "buttery smooth" with "glass effects", less boxy (they cited ColorOS 17 as the feel they like; nothing is copied from it).
- **Code colouring:**
  - **Engine:** `packages/shared/src/syntax.ts` is a small hand-written scanner rather than a library (no new dependency). It colours keywords, function names (definitions and calls), types and class names, strings (escapes, Python triple quotes, JS template strings), numbers (hex, binary, exponents, underscores), comments, constants, preprocessor lines and annotations. Languages: Python, C, C++, Java, JavaScript, TypeScript, SQL, Go, Rust, Kotlin, C# and shell; anything else uses shared rules.
  - **Guarantees:** the token texts always join back to the input exactly. Input beyond 20,000 characters stays plain, so typing stays fast. Covered by 13 tests.
  - **Colours** (`SYNTAX_COLORS` in `mobile/src/components/ui/Code.tsx`): an original palette on the dark code background, every colour at least 4.5:1. Keywords lavender, functions gold, types teal, strings green, numbers and constants coral, comments slate italic, preprocessor lines and annotations pink.
  - **Where:** code blocks in tutor answers and notes (Markdown), and the Code mentor's editor.
  - **Editor on phones:** the text box holds coloured spans itself (React Native's rich text input), so the cursor, selection and keyboard are unchanged. A first attempt with a coloured layer behind see-through text did not show on Android.
  - **Editor on the web:** a text area cannot hold colours, so the see-through text area sits exactly over a coloured copy in the same font and spacing. The copy also sets the height, so the box grows instead of scrolling.
- **Glass and softer shapes:**
  - New `glass`/`glassBorder` colour tokens. Cards are frosted glass: translucent everywhere, and blurred on the web (`backdrop-filter`). Phones have no blur without a new native module, so they stay translucent only.
  - Corners are rounder (radius 10/14/20/26).
  - The tab bar is now a floating rounded dock above the content: frosted on the web and solid on phones (see-through without blur let text show through). It still hides while typing. Tab screens leave room for it (`useDockSpace`; the AI Tutor composer lifts above it).
  - Sheets have a grabber and a blurred backdrop on the web.
- **Motion:**
  - Screens open with the iOS-style slide on Android (`ios_from_right`, 320 ms).
  - Switching tabs fades and lifts the new screen with a damped spring.
  - Sheets now fade their backdrop and spring the panel up, instead of sliding the whole modal.
  - All of it is skipped with Reduce motion.

## ADR-181 · A premium look across the whole app (2026-12-10)
- **Context:** after the new setup screens, the owner asked for "the rest of the app" to look premium too. The app has about 45 screens, so most of the change goes into the shared building blocks in `mobile/src/components/ui/core.tsx`, where every screen picks it up.
- **Decision (shared blocks):**
  - Every `Screen` now has two soft brand glows at the top (teal and indigo; weaker in light mode) unless a screen draws its own background (`Ambient`).
  - The Back button sits in a round outlined well.
  - Cards have rounder corners. Light mode adds a soft shadow and dark mode a faint top highlight.
  - Buttons are pill-shaped. The primary button has a two-tone teal fill (`accentGradient` token) and a soft teal shadow. Its text keeps AA contrast at both ends of the gradient (dark: navy on #25E8C0 → #38D3E8; light: white on #076F63 → #0A6E86).
  - Text boxes show a teal focus ring.
  - Section titles get a small teal-to-indigo bar.
  - Empty states show their icon in a glowing tile.
  - Segmented switches are pill-shaped, with a selection pill that slides between options (springs; jumps instantly with Reduce motion).
- **Decision (screens):**
  - **`PageHero` (new):** the midnight-navy header panel from Home, always dark and rendered in `DarkScope`, with glass number tiles (`HeroStat`).
  - **Study:** shows subjects, notes and cards due, plus the offline/sync line.
  - **Planner:** shows due today, overdue and cards due, plus the Task button.
  - **Profile:** shows the name, details, Edit, a gradient-ringed initial and the level/XP bar.
  - **AI Tutor:** gets the same top glow.
  - **Flashcard review:** each side turns in with a 3D flip (spring on `rotateY`; none with Reduce motion), with a soft indigo glow on the question side and teal on the answer side. Rating buttons are rounder.
- **Kept:** the colours, fonts, layout and every label and test ID. Headings keep their text, so screen-reader names and tests are unchanged.

## ADR-180 · A premium first-run experience (2026-12-10)
- **Context:** the owner found the first-run setup after sign-in "very plain, simple and boring" and asked for something that makes a new student "shocked and amazed… both in functionality and look".
- **Decision:** `mobile/src/app/onboarding.tsx` was rebuilt.
  - **Look:** always dark, whatever the app theme (`DarkScope` in `ThemeProvider`). The stage is a midnight-navy gradient with two slowly drifting teal and indigo glows and a faint dot grid, drawn as one SVG pattern. It uses glass cards, large display headings with a teal step label, animated step dots, a round Back button and Skip on the optional steps. The main action is a full-width teal pill; on the website it has a soft breathing halo, which phones leave out because they cannot blur it.
  - **Welcome:** the logo sits in a glass well with a widening ripple. Below it, "Learn beyond limits." and a live, typed-out tutor exchange that cycles through three questions. The exchange is labelled **Example**, so it is never presented as a real AI reply. Feature pills and "Get started" follow.
  - **Steps:**
    1. Account: a white Google button, "Continue with email", the sample-material toggle and the 18+ notice.
    2. About you: name, branch as icon tiles, year, college, semester, country.
    3. Subjects: glass chips with a live count, plus your own subjects.
    4. Goals: four illustrated tiles.
    5. Tutor style: picking a style shows a preview of how "What is a deadlock?" would be explained.
  - **Finale ("Build my study space"):** the setup work itself, shown as it happens. It adds the subjects, loads the sample material if chosen, saves the profile and tutor style, and ticks each item off. Then confetti and a success vibration (`Celebrate`), "You're all set, <name>!", chips for the branch, year and goals, and "Enter Learnivo". The work is real; only the pacing (about 0.5 s per item, none with Reduce motion) is for the eye.
  - **Removed:** the daily study time question (as decided earlier that day, ADR-179).
- **Accessibility:** tiles are radios or checkboxes with checked state, step dots are announced as "Step n of 5", and every target is at least 44 px. The finale heading is a polite live region. All looping animations stop with Reduce motion.
- **Testing note:** while the welcome animations run, Android's `uiautomator dump` cannot reach an idle state. Emulator checks of this flow use screenshots and coordinates instead.

## ADR-179 · Keyboard handling, Home redesign and motion polish (2026-12-10)
- **Context:** the owner reported that "in many places when my keyboard opens the bar in which I am writing hides behind my keyboard", that the app "looks very incomplete", and asked for a refined, professional look with good animations and no daily study target during sign-up.
  - Cause of the keyboard bug: Android 15+ draws apps edge-to-edge, so the system no longer shrinks the window for the keyboard. React Native's `KeyboardAvoidingView` measures itself against its parent, not the window, so it under-padded screens below a header. The AI Tutor turned it off on Android entirely, and screen footers and sheets had none.
- **Decision:**
  - New `KeyboardAvoider` (`mobile/src/components/ui/keyboard.tsx`): it measures its own bottom edge in window coordinates (`measureInWindow`) and pads exactly the part the keyboard covers (`keyboardOverlap`, unit-tested). Keyboard state comes from one shared subscription (`useSyncExternalStore`).
  - Every `Screen` (footer bars included), the tutor composer and every `Sheet` use it. A scrolling screen also scrolls the focused field above the keyboard. The bottom tab bar is hidden (kept mounted) while the keyboard is open. No new dependency, so Expo Go compatibility is kept.
  - Home: a brand-gradient hero (always midnight navy to teal in both themes, text contrast checked) holds the greeting, an AI status pill and the ask field. Streak, level and due cards sit in three tiles, the daily mission has a progress bar, and the sections enter in a short stagger.
  - Gradients and glows are drawn with `react-native-svg` (already installed): `GradientFill` and `SoftGlow`. The header glow (`Aurora`) no longer shows hard-edged circles on phones.
  - Coloured `IconBubble`s on Home and All tools, a branded header on the sign-in screen, and a redesigned tutor start screen. The duplicate Sign in button on Feedback was removed.
  - Onboarding no longer asks for daily study time. The planner keeps its default budget, which is still changeable in Profile.
  - The offline cache skips `/.well-known/` files (the App Links file is not part of the app).
- **Accessibility:** the new tiles and status pill use their visible text as the accessible name, with the action as a hint, and every touch target is at least 44 px. All animations stay off with Reduce motion.

## ADR-178 · Sign-in finishes inside the Android app (2026-12-10)
- **Context:** 0.2.5 (ADR-177) moved every sign-in return address to the https website. For email links that was the safe choice. But Google sign-in used the same address, so the in-app sign-in browser ended on the website and the app was never signed in. The owner reported "the login experience is not good… the direct website link in app".
- **Decision:**
  - Google sign-in on Android and iOS returns to `learnivo://auth/callback` again. This is safe because the PKCE code is useless without the verifier that only the app holds.
  - Email links (confirm, reset password, sign-in) keep the https address `https://learnivo-ai.pages.dev/auth/callback`, which is now a verified Android App Link:
    - `app.json` sets an intent filter with `autoVerify` for that path;
    - the website serves `/.well-known/assetlinks.json` with the release signing certificate's SHA-256.
  - The link then opens the app itself, and only the app signed with Learnivo's key can claim it. On a computer it opens the website as before.
- **One-step email sign-in (owner: "it asks first sign up for new users and then again sign in"):**
  - "Continue with email" sends a 6-digit code (`signInWithOtp`, `shouldCreateUser: true`). Typing it in the app signs in (`verifyOtp`, type `email`). New addresses get an account in the same step. The email's button still works.
  - Password sign-in stays as a secondary option for existing password accounts. The separate "Create account" form is gone.
  - Email templates `magic_link` and `confirmation` show `{{ .Token }}`; `otp_length` went from 8 to 6 (pushed with the owner's OK, 2026-12-10). Wrong or used codes are refused (403), and Supabase rate-limits sends and checks.
- **Device work at sign-in (owner: "remove that sync page… make it default and the person can change it later"):**
  - Unsynced work on a device that belongs to no account now joins the account that signs in, automatically.
  - Account & sync has "Ask before adding this device's work" (default off) for students who want the old prompt.
  - The prompt remains only when a *different* account signs in on a device that still holds someone else's data. That protects the other person.
  - Signing out with "Remove my data" now also clears the device's owner, so the next account isn't asked.
- **Consequence:** if the signing key ever changes, `mobile/public/.well-known/assetlinks.json` must change with it, or email links open in the browser again. On iPhone, email links still open the website: Universal Links need a paid Apple membership.

## ADR-177 · Security review fixes (2026-12-10)
- **Context:** the owner asked for security checks before wider use. Three independent reviews (API, database rules, app and website) plus live probes (TEST_REPORT §4a). None found a way to read or change another student's private data.
- **Decision:** fixed every exploitable finding.
  - AI quota is refunded only when no provider answered. A cancel after sending, or an answer that failed our checks, still counts.
  - Server PDF reading is capped at 30 PDFs per student per day.
  - Document text is always routed as private.
  - JWT verification accepts only HS256 (legacy secret) or ES256/RS256 (JWKS).
  - Email links finish on the https website: any phone app can claim `learnivo://`, and these links have no PKCE.
  - An email link opened while signed in asks before switching accounts. Error text from the link is never shown.
  - Local data is tied to one account (`syncOwner`). A different account pauses sync until the student chooses. A first upload of unsynced work asks first.
  - `?q=` in a link only pre-fills the tutor. Only questions asked inside the app send automatically.
  - Markdown looks at most 1,000 characters ahead: a crafted 60,000-character note took ~0.6 s per parse, now ~30 ms.
  - Links whose text names a different site ask before opening.
- **Database (additive migration `20261210100000_security_review.sql`, pgTAP `supabase/tests/security_review_test.sql`):**
  - A sync record's key can't change (it bypassed the XP and document checks).
  - `my_xp` totals come from the rules. XP inserts take a per-day lock.
  - Each student gets 30 MB / 100,000 records of cloud data.
  - An author can have at most 300 shared group items.
  - Uploads to the unused `user-files` bucket are off.
  - Group owners read reports without the reporter, through `owner_group_reports`. They can't close reports about themselves, or delete a group with open reports or a frozen group.
  - Old posts under an open report are never trimmed.
  - Account deletion keeps the last two days' usage counters.
  - The website allows the microphone on its own pages: voice input was blocked by `microphone=()`.
- **Not changed, documented:**
  - Android `allowBackup` stays on. Since Android 12, `adb backup` excludes this app's data, and Google backup is the only way a local-only student keeps notes on a new phone.
  - Owner actions remain (see BUILD_STATE "Blocked"):
    - a per-account signup captcha (Supabase + free Turnstile);
    - a Cloudflare rate-limit rule;
    - re-authentication before account deletion.
  - Lower risk, later:
    - a signed update manifest;
    - `search_path=''` on older functions;
    - judge self-reporting.

## ADR-176 · Search within a deck
- **Context:** imported decks can hold dozens of cards; finding one to edit meant scrolling.
- **Decision:** decks with more than 10 cards show a search box. Every typed word must appear on the card's front or back (case-insensitive), the same rule as Search everything. It combines with the "keeps slipping" filter. A "No cards match" line shows when nothing does.
- **Consequences:** local filtering only; no index needed at deck sizes.

## ADR-175 · Export the planner to a calendar (.ics)
- **Context:** students live in Google Calendar or their phone's calendar; the planner was only in Learnivo.
- **Decision:**
  - "Add to my calendar (.ics)" in the planner saves open, dated tasks as an iCalendar file. It downloads on the website and opens the share sheet on phones. Nothing is sent anywhere; no calendar account or permission is needed.
  - Tasks with a time become timed events lasting the task's estimate. Those without a time become all-day events. Exams are titled "Exam: …".
  - Repeats map to RRULEs (daily, weekdays, weekly, monthly). Monthly on day 29–31 uses the last day of shorter months, as in the app.
  - Times are floating (no time zone), so they appear at the same clock time.
  - A repeating task uses the first task of its chain as its UID, so re-importing can update rather than duplicate in calendars that match by UID.
  - Text is escaped and lines are folded per RFC 5545.
- **Consequences:**
  - It is a one-time export, not a live sync; changes need another export.
  - Not yet opened in a real calendar app; the format is checked by unit tests only.

## ADR-174 · Links between notes
- **Context:** concepts depend on each other (paging → TLB), but notes were isolated.
- **Decision:**
  - Writing [[Note title]] in a note makes a link. In the note view, tapping it opens the note with that title (case doesn't matter).
  - If no note has that title, the link starts a new note with the title filled in.
  - Each note lists "Linked from": the notes that link to it.
  - Elsewhere (tutor replies, shared material) the title shows as plain text, so AI output can't create navigation.
  - The parser keeps page citations ([p.3]) and ignores empty, nested or unclosed brackets.
- **Consequences:** links are by title, so renaming a note breaks links to it; the "write it now" flow makes that easy to fix.
  - The browser accessibility audit's inline-link exception (WCAG 2.5.8) now also covers React Native Web's inline `role="link"` spans.

## ADR-173 · Pin notes
- **Context:** a few notes (formula summaries, exam to-dos) are opened again and again but sink as newer notes arrive.
- **Decision:** a pin button on the note screen. Pinned notes come first in Study → Notes with a "Pinned" badge; the rest keep newest-first order. Pinning is an ordinary synced edit.
- **Consequences:** an optional `pinned` field in the synced note payload; older app versions ignore it.

## ADR-172 · Practise hardest cards
- **Context:** before an exam, students want to drill the cards they struggle with, not only the ones due.
- **Decision:**
  - Once a deck has at least 5 reviewed cards, it shows "Practise hardest".
  - The session holds up to 20 of the deck's reviewed, unpaused cards, ordered by ease (lowest first), then times forgotten, then shortest interval.
  - Ratings count as normal reviews, as with "Practice all".
- **Consequences:** reviewing cards early shortens or lengthens their schedule like any review; the button says nothing about due dates.

## ADR-171 · Keyboard shortcuts list
- **Context:** the website gained many shortcuts (search, review, quiz, undo), but nothing showed them.
- **Decision:** pressing "?" outside a text box opens a "Keyboard shortcuts" screen, also listed in Tools. It covers every shortcut: anywhere, tutor, flashcard review, quiz and calculator. It is static text, kept next to the code that handles the keys.
- **Consequences:** a new shortcut must be added to `mobile/src/app/shortcuts.tsx` as well.

## ADR-170 · Flashcards from mistakes
- **Context:** the mistake book could only be practised as a quiz; spaced repetition fixes mistakes for longer.
- **Decision:**
  - "Make flashcards" in the mistake book adds one card per open mistake to a deck called "My mistakes — cards".
  - Each card has the question on the front, and the right answer in bold plus the explanation on the back.
  - Questions whose options refer to each other ("Both A and B") keep their lettered options on the front.
  - Pressing it again adds only mistakes not already in the deck; with none new, it says so and opens the deck.
- **Consequences:** ordinary cards, so they sync, can be edited, and leave the deck only when the student deletes them.

## ADR-169 · Move all overdue tasks to today
- **Context:** after a missed day, students had to open every overdue task to change its date.
- **Decision:** the planner's Overdue heading has "Move all to today". Each task keeps its time, repeat and other details. A toast confirms the count. Past reminders are not rescheduled.
- **Consequences:** each change is an ordinary synced edit; one task's date can still be changed on its own.

## ADR-168 · Checklists in notes
- **Context:** students keep lab-prep and revision lists in notes, but "- [ ]" showed as literal brackets.
- **Decision:**
  - The Markdown parser recognises "- [ ]" and "- [x]" items in bulleted lists. Numbered lists stay plain.
  - In a note's view, tapping a box ticks or unticks it by rewriting only that line of the note. It saves and syncs like any edit.
  - Elsewhere (tutor replies, shared material) the boxes are shown but not tappable.
  - Boxes are real checkboxes for screen readers (role, checked state, the item's text as the name) with a 44-point tap area.
- **Consequences:** no data change. Older app versions show the brackets as text.

## ADR-167 · Type the answer in flashcard review
- **Context:** flipping a card makes it easy to think "I knew that". Typing the answer first is stronger recall practice.
- **Decision:**
  - A "Type answers" chip on the review screen, remembered on the device. With it on, the student types an answer, then checks it.
  - The check runs on the device with no AI:
    - text is normalised (case, punctuation, Markdown);
    - short answers within about 15% edits count as right, with swapped neighbouring letters counted as one edit;
    - longer answers are scored by the share of key words covered: 80%+ right, 40%+ partly, else not quite.
  - The result is shown with a suggested rating, but the student still chooses. The screen says that right answers in different words can score low.
  - Leaving the box empty just shows the answer.
  - Fixed on the way: the rating buttons' screen-reader names now match their visible text; the interval is in the hint.
- **Fixed after a code review:** numbers and maths symbols must match exactly, and answers under 5 characters get no typo tolerance. O(1) vs O(n), 1024 vs 1025 and ROM vs RAM were being suggested as Good.
- **Consequences:** word matching, not meaning. It is a nudge, never an automatic grade.

## ADR-166 · Pause a flashcard
- **Context:** a card that keeps slipping, or one not needed before the exam, could only be deleted.
- **Decision:**
  - The card editor has "Pause card" / "Resume card". A paused card keeps its text, schedule and history, but is left out of everything due: review queues (including "Practice all"), due counts on Home, Study, the deck, Focus, the planner and the forecast. It is also left out of the "keeps slipping" list.
  - The deck shows a "Paused" badge on it.
- **Consequences:** an optional `suspended` field in the synced card payload; no database change. Older app versions ignore it, so a paused card can still come up there.

## ADR-165 · Undo the last flashcard rating
- **Context:** a mis-tap on "Again" adds a lapse, shortens the interval and records a wrong answer in Knowledge DNA, with no way back.
- **Decision:**
  - After each rating, review shows "Undo “Again”" (also on the finished screen; Z on the website). It goes back one step only.
  - Undo restores the card's previous schedule, removes the review record and its Knowledge DNA evidence (synced as deletions), puts the card back with its answer showing, and fixes the session counts and relearn queue.
  - XP already earned stays. Its event keys are once-only, so redoing the review cannot earn it twice.
- **Fixed after a code review:** undoing the 10th review of the day also removes the 10-minute study session it logged, so redoing it no longer adds a second one.
- **Consequences:** one level of undo keeps the logic simple and auditable.

## ADR-164 · Recall rate per deck
- **Context:** students had no measure of whether a deck was sticking, apart from how they felt.
- **Decision:**
  - The deck shows "Recall N% · last 30 days": the share of its reviews in that window not rated Again.
  - It appears only after 10 reviews, so a handful never looks like a score.
  - Tones: 85%+ accent, 70%+ neutral, lower amber. These are cues, not grades.
- **Consequences:** uses stored review events. It measures recall during reviews, not exam performance.

## ADR-163 · Daily study nudge, and word counts on notes
- **Context:** reminders existed only per task. Students who want a daily habit had nothing gentle to rely on.
- **Decision:**
  - With Study reminders on (phone app only), Profile offers one daily nudge at a chosen time: 07:00, 13:00, 18:00, 20:00 or 21:30. The default is off.
  - It is a local repeating notification with a non-coercive message ("A few minutes of study?"); skipping a day costs nothing. No push server; nothing leaves the device.
  - Turning Study reminders off cancels the nudge. Changing the time replaces it.
  - Notes also show their word count and reading time (about 200 words a minute), using the existing `wordCount`.
- **Consequences:** the nudge is scheduled per device, so it doesn't follow the account to a new phone. The notification text is fixed (no streak pressure, no counts that could be stale).

## ADR-162 · Review forecast
- **Context:** students couldn't see how many flashcard reviews were coming, so the load arrived as a surprise.
- **Decision:**
  - Progress shows reviews due on each of the next 7 days, using the same day rule as the review screen. Overdue cards count for today.
  - Includes a plain summary and a "Review N now" button.
  - Hidden when the student has no cards.
  - Fixed after a code review: days are counted by calendar date, so a daylight-saving change can no longer skip a day (outside India).
- **Consequences:** read-only; uses existing card schedules.

## ADR-161 · Cards that keep slipping (leeches)
- **Context:** some cards are forgotten again and again; more reviews of a badly shaped card waste time.
- **Decision:**
  - A card is flagged once it has been forgotten (rated Again) `LEECH_LAPSES` = 5 times. Anki's default is 8; lower means students hear sooner.
  - The deck shows how many cards keep slipping, a filter to see only those, a "Forgotten N times" badge, and one suggestion chosen from the card's shape:
    - a list answer → one card per item;
    - a long answer → split it;
    - a very short question → add context;
    - otherwise → rewrite in your own words, add an example, or reverse it.
  - Nothing is suspended automatically; the student decides.
- **Consequences:** uses the existing `lapses` count, so no data change.

## ADR-160 · Exam countdown on Home
- **Context:** exam dates lived in Exam Rescue plans and exam-type tasks, but Home only listed this week's deadlines.
- **Decision:**
  - Home shows up to three exams within 60 days, from Exam Rescue plans and open exam-type tasks, soonest first.
  - Each shows "Today", "Tomorrow", "In N days", or weeks plus days.
  - A task with the same title and date as a plan is folded into the plan.
  - Counting uses calendar days in the student's own date (`countdown.ts`), so clock changes can't shift it. The card is hidden when no exam is near.
- **Consequences:** no new data.

## ADR-159 · Quiz keyboard shortcuts on the website
- **Context:** flashcard review already had keys (Space, 1–4); quizzes needed the mouse.
- **Decision:**
  - On the website, 1–4 or A–D choose the option shown in that place, so they still work with shuffled retakes.
  - Enter checks the answer, then moves on by pressing the visible Next / See results button, keeping that logic in one place.
  - Keys are ignored while typing, with Ctrl/Alt/⌘, and when Enter lands on a focused button that already activates itself.
  - A one-line hint shows the keys.
- **Consequences:** web only; phones are unchanged.

## ADR-158 · Planner quick add
- **Context:** adding a task meant opening a form with several fields; students jot tasks the way they say them.
- **Decision:**
  - A one-line box at the top of the Planner. `parseQuickTask` (packages/shared/src/quickAdd.ts) reads, anywhere in the line:
    - dates: today, tomorrow, weekdays, next Mon, in 3 days, 15 Dec, 12/1 (day first, as in India), 2026-12-31;
    - times: 5pm, 5:30 pm, 17:30, "at 4" (1–7 are read as afternoon);
    - repeats: daily, weekdays, weekly, every Mon, monthly;
    - !high or !low; a length such as 45m or 1.5h;
    - exam, viva, midsem or endsem (exam), and revise (revision).
  - Everything else becomes the title. "test" is deliberately not an exam word: CS students write test cases.
  - A dateless day or month rolls into next year once passed. Impossible dates (31/2) are ignored.
  - A preview shows the title and what was understood before anything is saved; nothing is sent anywhere.
- **Consequences:** a title word that looks like a date ("sat") can be misread; the preview shows it, and the full form is still there.

## ADR-157 · Shuffled options on quiz retakes
- **Context:** on a retake, students could remember that the answer was "C" rather than the answer itself.
- **Decision:**
  - The first try shows the options in the written order. Every retake shows them in a new order.
  - Each question's order comes from the attempt's start time (a seeded Fisher–Yates shuffle using the existing `seededRandom`), so it stays fixed during the attempt.
  - Answers are still saved as the original option index, so scoring, history, before-and-after comparison and the Mistake book are unchanged. Letters A–D follow the displayed order.
  - Questions whose options refer to positions ("All of the above", "Both A and B", "Only (b)", "A or B") are never shuffled. Ambiguous wording errs towards not shuffling.
- **Consequences:** the "before and after" comparison note already says retakes reuse the same questions; the new order makes rises a little more meaningful. Mock exams keep their own fixed papers.

## ADR-156 · Reversed flashcards
- **Context:** recalling a term from its definition (443 → "port of HTTPS") is a separate skill from the usual direction, and students had to type the reverses by hand.
- **Decision:**
  - "Add reversed cards" on a deck adds back → front copies, using `reversedCards` in packages/shared/src/cloze.ts.
  - Skipped: fill-in-the-blank cards; answers longer than 120 characters ("explain X" doesn't work backwards); cards whose two sides match; cards whose reverse already exists, compared ignoring case and spacing. Running it twice adds nothing.
  - Reversed cards are ordinary new cards with their own schedule.
  - Also fixed: deck card rows used a screen-reader label that didn't contain their visible text (found by the audit). Rows now read their text, with a hint that they open the card.
- **Consequences:** no model change. A reversed card that is later edited is treated as its own card.

## ADR-155 · Study calendar
- **Context:** Progress showed only the last 7 days, so students couldn't see consistency over a semester.
- **Decision:**
  - Progress shows the last 12 weeks as Monday-first week columns, one square per day, using logged study sessions in the student's time zone.
  - Shades use fixed thresholds (none, under 15 min, 15–29, 30–59, 60+), never relative to the student's best day, with a text legend so colour is not the only cue.
  - A plain summary: days studied, total time, longest run.
  - Screen readers get a single summary label, not 84 separate squares.
- **Consequences:** reuses existing session data; no new storage. No public comparison, and nothing is lost for a gap (flexible streak policy, the product spec §7).

## ADR-154 · Repeating planner tasks
- **Context:** weekly lab records, assignments and daily practice had to be re-entered by hand.
- **Decision:**
  - A task can repeat: daily, on weekdays, weekly or monthly. Ticking it off creates the next copy, which keeps the title, subject, time, estimate, priority, kind and repeat. If the task had a reminder, the copy gets one with the same lead time.
  - The copy is due on the first occurrence strictly after today, and at least one step after the old due date, so finishing an overdue task never creates a backlog of overdue copies.
  - Monthly tasks keep their day of the month (`repeatAnchor`): 31 Jan → 28 Feb → 31 Mar.
  - Idempotent: each copy records `repeatFrom`. Any copy made from a task, even a deleted one, stops another being made, so un-ticking and re-ticking is safe.
  - Calendar arithmetic is on YYYY-MM-DD keys (`packages/shared/src/repeat.ts`), so daylight saving can't shift dates.
- **Consequences:** the new fields are optional and live in the synced JSON payload, so no database change was needed. Two devices completing the same task while offline could each add a copy; the student can delete one.

## ADR-153 · Unit converter
- **Context:** unit mistakes (psi vs kPa, kWh vs J, KB vs KiB) are common in engineering answers.
- **Decision:**
  - `packages/shared/src/units.ts` lists 13 quantities. Each unit is a factor to the SI base unit; temperature adds an offset.
  - Exact definitions are used: inch, pound, calorie (thermochemical), atm, mmHg, mechanical horsepower.
  - Decimal (KB, MB) and binary (KiB, MiB) sizes are separate units, with a note that systems disagree.
  - The screen shows the value in every unit of the quantity at once, rather than making the student pick "to".
  - Temperatures below absolute zero are refused with an explanation.
- **Consequences:** offline. Round-trip tests run every unit pair. No compound-unit arithmetic (that would need a units-aware calculator).

## ADR-152 · Scientific calculator
- **Context:** engineering students constantly switch to a separate calculator app for trigonometry, combinations, constants and powers of ten.
- **Decision:**
  - `calculate` (packages/shared/src/calc.ts) is a recursive-descent parser. It never uses eval or Function, and runs no code.
  - Precedence: ^ is right-associative and binds tighter than unary minus, so -2^2 = -4.
  - Supported: implicit multiplication (2pi, 3(4)); factorial; % as ÷100; 28 named functions; 11 SI constants (CODATA 2018); `ans`; degree/radian mode.
  - In degree mode, sin/cos results that are whole numbers within 1e-14 snap to them, so sin(180°) shows 0. tan(90°) reports "undefined".
  - Errors are plain language. Input is capped at 300 characters and nesting at 60 levels.
  - Results show 12 significant digits, plus engineering notation with an SI prefix (4.7 × 10^-3 = 4.7 m).
- **Consequences:** offline and instant. History lasts only while the app is open. No units arithmetic yet (constants show their units for reference).

## ADR-151 · Mistake book
- **Context:** quiz results listed misses per attempt, but nothing collected wrong answers across quizzes for revision.
- **Decision:**
  - `mistakeBook` (packages/shared/src/mistakes.ts) follows each question by id across all attempts, oldest first. A question is open when its latest answer was wrong; skipped answers count for nothing. Questions missed most often come first, then the most recent.
  - `/mistakes` shows each open question with the student's answer, the right one and the explanation.
  - "Practise my mistakes" fills one quiz, "My mistakes — practice", with up to 20 of them, keeping the original question ids, so a right answer there closes the question.
  - Quiz attempts now save `questionIds` (the order answered), so refilling the practice quiz never re-labels its old answers. Older attempts fall back to the quiz's current order.
  - Ways in: the tools hub, and a button on quiz results when something was missed.
- **Consequences:** offline and local; synced like other records. Mock exams keep their own copied papers and are not included yet.

## ADR-150 · Note templates and reading notes aloud
- **Context:** students write the same structures again and again (lecture notes, lab records, worked problems, programs), and some revise by listening.
- **Decision:**
  - A new, empty note offers five templates (Lecture notes, Cornell notes, Lab record, Problem & solution, Program), with original wording. The lab record follows the usual Indian lab-manual order: Aim, Apparatus, Theory, Procedure, Observations table, Calculations, Result, Viva questions.
  - Notes get the existing read-aloud button (device voice, nothing sent).
  - `speak()` now queues sentence-sized pieces of at most 1,200 characters. Android's speech engine rejects text over about 4,000 characters, and Chrome stops long single utterances early, so long notes would otherwise fail silently.
- **Consequences:** templates disappear once the note has text, so they never overwrite work. Reading uses the phone's or browser's own voices; quality varies by device.

## ADR-149 · Fill-in-the-blank cards and the formula sheet, offline
- **Context:** the offline card maker only made "What is X?" cards from definitions. Students revising for exams also need recall in context, and one place with every formula.
- **Decision:**
  - `clozeFromText` (packages/shared/src/cloze.ts) blanks one key term out of a sentence the student wrote. It uses **bold** terms first, then words the note repeats (`keyTerms`, at least 4 letters), matching whole words only. It skips headings, tables, code and maths blocks. Each sentence is used once and each term at most twice, and a card needs at least 15 letters of context besides the blank.
  - The note screen's "Fill-in-the-blank cards" button makes or extends one deck per note, labelled offline and never duplicated.
  - `formulaSheet` gathers `formulaLines` from every note of a subject (or all subjects), grouped by note, with repeats across notes removed. Earlier formula sheets saved as notes are not read back in.
  - `/formulas` (tools hub) shows the sheet with maths rendered, and offers Save as note (updated in place), Copy and Export .md.
- **Consequences:** both are rules, not AI, and are labelled "Offline extract (not AI)". Notes without bold terms or repeated words produce fewer cards; the error says how to get more.

## ADR-148 · Search everything
- **Context:** Study's search box filtered the current tab by title (and note text). Students asked "where did I read about X?" across notes, card answers, document pages and old tutor chats.
- **Decision:**
  - `searchAll` (packages/shared/src/searchAll.ts) is pure and runs on the device. Every query word must appear in the title or the text, ignoring case and accents and keeping code words like C++ and C#. Title matches score most, then the whole phrase, then word frequency (capped at 5 per word so long documents don't win by length).
  - Results show a snippet around the match with the words highlighted, and ties go to the newer item.
  - `/search` covers notes, flashcards (front and back), quizzes (questions, options, explanations), document pages (opening at that page), tutor messages and tasks. It filters by kind and shows the best 60.
  - Ways in: the tools hub, a "Search everything for …" button under Study's search, and on the website Ctrl+K (⌘K) or "/" outside a text field.
- **Consequences:** nothing leaves the device and it works offline. The search list is rebuilt from memory when saved data changes; speed on a very large library (thousands of document pages) is not yet measured. A filter whose kind has no results for new words falls back to all results; a browser test caught that case hiding everything.

## ADR-147 · Daily housekeeping on the Worker's free cron trigger
- **Context:** the owner asked that running the app and website cost nothing. Supabase's free plan pauses a project after one week of inactivity (pricing page, checked 2026-12-09), which would stop sign-in and sync during holidays with no students. Separately, `purge_old_ai_usage()` (35-day retention promised in PRIVACY.md) existed but nothing called it.
- **Decision:** `backend/src/cron.ts` runs once a day at 02:00 IST (`triggers.crons` in `backend/wrangler.jsonc`; cron triggers are included in the Workers Free plan) and calls `purge_old_ai_usage()` with the server key. Real database work every day keeps the project active, and the retention promise is now enforced.
- **Consequences:** one request a day out of the free 100,000. A failure is thrown, so it appears in the Worker's logs. Supabase does not define "activity" publicly; if a pause still happens, the dashboard's Restore button brings the project back for free.

## ADR-146 · Updating the app from inside the app
- **Context:** the owner wants to update the installed Android app from the app itself, with no paid service. Each APK was signed with the template's shared debug key, which anyone can use, and Android installs an update only when the key matches.
- **Decision:**
  - A private release key is created once outside the project and OneDrive, in `C:\Users\<owner>\dev\learnivo-signing`. Its password is random, and the key is never in Git. `scripts/build-apk.mjs` signs every APK with it and compresses native libraries (`expo.useLegacyPackaging`) so the download is smaller.
  - `npm run release:android` raises the version (`mobile/app.json`: `version`, `android.versionCode`), builds a phones-only APK, and writes `build/release/app-version.json` with the version, size, SHA-256 and notes.
  - `npm run deploy:web` copies both files to the website, at `/app-version.json` and `/download/…apk`. Cloudflare Pages allows files up to 25 MiB; the script refuses anything larger.
  - The app (`services/appUpdate.ts`) checks at most every 12 hours and from Help & about → Check for updates. It accepts only an https `.apk` on Learnivo's own site. When a newer build exists, Home shows a banner. Tapping it opens the download, and Android's own install screen does the rest: no install permission inside the app, nothing installed silently.
  - The website already updates its service worker in the background. A page that was running the old version now shows "A new version of Learnivo is ready · Reload", and the service worker never stores downloads, the version file or non-HTML responses as the offline page.
- **Consequences:**
  - The first APK with the new key cannot install over an older debug-signed copy: uninstall the old test copy once.
  - Losing the key folder means no future update can install over the app, so the owner must back it up.
  - Anyone with the link can download the APK, like the website itself.
  - Over-the-air JavaScript updates (expo-updates) were not chosen: they need EAS or a custom update server, and full APKs are simpler.

## ADR-145 · Students 18 and over only; Gemini stays off
- **Context:** the owner first asked to admit students under 18 too, then decided (same evening, 2026-12-09) that users are 18+ only and no age check is needed. The provider terms were checked first:
  - Google's Gemini API terms (effective 2026-03-23) forbid apps "likely to be accessed by individuals under the age of 18", and its free tier may use inputs, with human review.
  - Groq's agreement (2026-06-22) does not train on inputs.
  - OpenRouter's free models may log or train, depending on the model provider.
  - The Groq and OpenRouter accounts themselves must belong to someone 18 or older.
- **Decision:**
  - Onboarding states "Learnivo is for students aged 18 and over. By continuing, you confirm you are 18 or older." There is no age question and nothing is stored.
  - An age selector with stricter AI routing for minors was built, then removed before release at the owner's instruction.
  - Gemini stays off, decided by the development assistant as the owner delegated ("turn on gemini key if it helps, u decide"). Two providers already back each other up, and the free tier's data use (training, human review) is a worse privacy trade than the small reliability gain.
- **Consequences:** a stated rule, not verification. Opening Learnivo to under-18s later would need DPDP parental consent, no behavioural monitoring of children, and another look at Gemini's terms.

## ADR-144 · Smaller bundles: import single icons and single shared modules; no Reanimated on the website
- **Context:** the website's first download was about 1.35 MB compressed (5.5 MB shared file plus 1.1 MB entry), heavy on Indian mobile data. Measured from source maps: 2.3 MB was the whole Lucide icon set (Metro keeps every export of an index file it imports), 0.83 MB our own shared logic loaded through `@learnivo/shared`'s 135-line index, and 0.69 MB Reanimated and Worklets, which only react-native-gesture-handler loads, as optional extras inside try/catch.
- **Decision:** `mobile/babel-plugins.js` (used by `mobile/babel.config.js`) rewrites `import { A, B } from 'lucide-react-native'` or `'@learnivo/shared'` into imports of the single files that define A and B. Name→file maps are read from the packages' own index files at build time; unknown names and type-only imports stay unchanged, so a miss costs size, never correctness. `mobile/metro.config.js` makes gesture handler's two optional requires resolve to a file that throws, on the website only, so its try/catch skips them (pinch-zoom runs on the JS thread with `runOnJS(true)`). Phones keep Reanimated installed because Expo packages list it.
- **Consequences:** first download about 0.92 MB compressed (−32%); service-worker precache 9.9 → 7.1 MB; the Android bundle gets the same icon and module savings. `mobile/test/babel-plugins.test.ts` checks that every value the shared index exports is mapped and identical to the file's export, and that icon aliases map to existing files. Jest keeps the original imports (its icon mock). Lab files shared by several lab screens still sit in the common file; splitting further would need restructuring.

## ADR-143 · Slide tables: typed as rows, written as native PowerPoint tables
- **Context:** the master spec asks for "editable slide content" and an actual PPTX. Engineering slides often compare things (TCP vs UDP, sorting complexities), and tables in a student's notes were silently dropped by the notes-to-slides converter.
- **Decision:** a slide may carry an optional `table` (header plus up to 8 rows, up to 6 columns, 60 characters a cell). Students type it as Markdown rows (`| a | b |`) or paste from a spreadsheet (tabs); `parseDeckTable` returns a plain-language error instead of guessing, and the editor keeps the typed text while only valid tables (or an empty box) change the slide. `buildPptx` writes an `<a:tbl>` graphic frame (header row in the accent colour, banded rows) (standard DrawingML, so it stays an editable table). Opened and rendered by Microsoft PowerPoint and read by python-pptx on 2026-12-09 (both themes, 3×4 with points and a full 6×9 table); Google Slides and LibreOffice not yet tried. Notes-to-slides turns each Markdown table into its own slide. Slides sync as JSON, so no database change.
- **Consequences:** no merged cells, charts or images (images stay the student's own to add, with attribution). A broken table in a note is left out rather than half-shown.

## ADR-142 · Motion and website finishing: React Native Animated, off with Reduce motion
- **Context:** the owner asked for smooth, "buttery" animations and attention to small details; the product spec §3 asks for subtle motion with a reduced-motion option.
- **Decision:** one small layer, `mobile/src/components/ui/motion.tsx`, on React Native's built-in `Animated` (native driver on phones, only opacity and transforms animated): screen entrances (fade and 8–14 px rise), press scale on buttons, chips and cards, hover states on the web, an animated tab indicator, an accent glow on the Home ask field, a slow two-blob "aurora" behind Home and onboarding, an animated progress bar and skeleton pulse, a bottom toast that rises in, and a short, quiet burst of dots for real achievements only (quiz ≥ 90%, a finished review, mock ≥ 80%). The burst is hidden from screen readers and never blocks taps. Everything is off when Profile → Reduce motion is on **or** the phone/browser asks for reduced motion (`theme/reducedMotion.ts`). `theme/webStyles.ts` adds website details: visible keyboard focus rings, themed thin scrollbars, accent text selection, smooth scrolling, 160 ms colour fades on theme change (off with reduced motion) and the browser's theme colour. Reanimated stays installed but unused (one animation system is easier to maintain). The mind map gains pinch-to-zoom (gesture handler, live scale, committed to the zoom steps) and a PNG picture export on the web.
- **Consequences:** browser tests run with reduced motion by default (`playwright.config.ts`) and the accessibility check waits for animations to finish, so contrast is measured on final colours; `tests/e2e/polish.spec.ts` turns motion on to test the animations themselves, and the key specs were also run once with motion fully on (14/14). Haptics: the existing light tap on buttons stays; since 2026-12-09 the celebration also gives one success vibration on phones when Profile → Haptic feedback is on (`haptic()` moved into `motion.tsx`).

## ADR-141 · AI request outcomes are recorded by the API, counts only
- **Context:** the product spec §10 sets a 98% target for successful AI requests, but nothing measured it: `ai_request_logs` existed since the first migration and nothing wrote to it.
- **Decision:** `backend/src/aiLog.ts` records one row per AI request after it ends (`waitUntil`, never delays or breaks the answer): route, provider, model, outcome (`ok`, `busy`, `invalid`, `failed`, `interrupted`, `stopped`), time taken and token counts. No question, answer, user or guest id. Writes go through `log_ai_request()` (migration `20261209140000_ai_request_outcomes.sql`), callable only with the API's secret key; a retried request keeps only its latest outcome; rows older than 90 days are swept. `admin_metrics()` adds 30-day counts and the median answer time. Success rate = ok ÷ (all − stopped by the student).
- **Consequences:** requests refused before reaching a provider (400, 401, 413, daily limit) are not counted, because they are not provider reliability. A Worker killed mid-write loses that row.

## ADR-140 · Feedback and opt-in usage numbers, with no tracking service
- **Context:** the product spec asks students to be able to report errors, and sets retention and satisfaction goals that need real, privacy-respecting measurement. Paid or third-party analytics are ruled out (free only, no advertising tracking).
- **Decision:** two tables in the existing database (`20261209130000_syllabus_timetable_feedback_usage.sql`). **Feedback** (`feedback_reports`): wrong answer, bug, idea, other, or a 1–5 rating; the student can attach the question and answer they are reporting; a trigger fixes owner, status and time, and limits to 10 a day, no repeat within 10 minutes, one rating a week. Moderators see reports without the account (`admin_feedback`) and close them with an optional reply the student sees. **Usage numbers** (`usage_days`): **off by default**, switched on per account in Privacy; one row per day with counts only (activities, minutes, kinds of activity from a fixed list, error screens, platform); switching off deletes every row at once. Team totals (`admin_metrics`) are shown only when at least 5 students share, and never per student. Definitions are in `docs/METRICS.md`.
- **Consequences:** numbers cover only students who opt in, so they are biased towards engaged students; this is stated on the team screen. Guests cannot send feedback (no account to rate-limit), and are pointed to sign in.

## ADR-139 · Syllabus tracker and class timetable on the device
- **Context:** students work from a university syllabus and a weekly timetable; the product spec asks to support uploaded syllabuses without assuming one curriculum.
- **Decision:** `packages/shared/src/syllabus.ts` turns pasted syllabus text (or a library document) into units and topics with deterministic rules: it drops outcomes, book lists and hour counts, splits on dashes, commas and semicolons, and capitalises only plain lower-case words (so "iOS", "pH", "x86" stay). Each topic cycles To do → Learning → Done and links to the tutor, a study pack, and an Exam Rescue plan of what is left. `timetable.ts` reads times typed many ways ("9", "2:15", "14:30", "9 am"; an unmarked 1–6 is afternoon), warns about overlaps but saves them, and shows the next class. Marking a class Present/Absent/Cancelled updates the attendance tracker exactly once (re-marking applies the difference), up to 30 days back. Both are synced collections; no AI.
- **Consequences:** an unusual syllabus layout may need hand edits (add, rename, remove topics). No recurring-exception calendar (holidays): a cancelled class is marked per day.

## ADR-138 · Appeals inside the app, and a waiting-work alert for moderators
- **Context:** `docs/MODERATION.md` listed two gaps: appeals came only by email, and moderators learned about reports only by opening the console. The owner added a second moderator on 2026-12-09, which makes a second opinion on appeals possible.
- **Decision:** `20261209120000_appeals_and_moderator_alerts.sql`. A suspended student can send **one appeal per suspension** (20 to 1,000 characters) from Study groups; only they can read it, and only database functions can write it. Moderators see appeals in the console's Suspended tab with the reason for the suspension, and accept (which lifts that suspension) or decline, always with a written reply the student sees; both go in the record. The console marks appeals against the reader's own suspension and asks them to leave it to another moderator where possible, but does not block it, because there may be only one moderator available. `moderator_alerts()` returns the number of open reports and appeals to moderators and `null` to everyone else; the app shows it as a card on Home and on the Moderator console button. For a student the question is asked once per app start and then dropped.
- **Why not email or push notifications:** sending email from the database needs a paid or rate-limited mail service wired to a trigger, and push needs device tokens stored on a server. Both add personal data and moving parts for two moderators. An in-app count costs nothing and holds no new personal data.
- **Limits:** a moderator who does not open the app is not told anything. An appeal cannot be edited or withdrawn, and there is no further appeal after a decline except by email. Appeal text is kept until the account is deleted.

## ADR-137 · CI on GitHub Actions, Maestro flows, and where database rule tests run
- **Context:** the product spec §4 asks for a CI configuration "if appropriate" and lists Maestro as optional for native flows. The owner asked for both on 2026-12-09, free only. The repository is private, so Actions minutes come from GitHub's free monthly allowance; with no payment method on the account, workflows stop when it runs out, nothing is charged.
- **Decision:** `.github/workflows/ci.yml` runs on every push and pull request that changes code: typed routes, `npm run check`, the production web build, and two offline browser tests (code check, search by meaning) in the runner's own Chrome. No secrets, no deploy, documentation-only changes skipped, a newer push cancels an older run. A second job, **Database rules**, is manual only: it starts a throwaway Postgres in the runner, applies every migration and runs the pgTAP file `supabase/tests/rls_test.sql` (this computer has no Docker, so it could never run here). `.maestro/` holds five flows for the installed app.
- **Consequences:** the full 150+ browser suite and all live tests still run from the build computer, because they need Supabase keys that are deliberately not given to CI. The Maestro flows are written but not executed (Maestro is not installed here); the same paths are checked in the browser and by hand on the emulator.
- **Update 2026-12-09 (later):** the owner agreed to install Maestro (2.13.0, official release, checksum verified, outside the project, usage reporting off). All five flows pass on the emulator via `npm run test:native`. They stay out of CI because they need an emulator, which would use far more free minutes.

## ADR-136 · Verified coding challenges run on the student's device, JavaScript only
- **Context:** the XP table has "verified coding challenge +30", and the product spec forbids running untrusted code on Learnivo's infrastructure. Until now DSA problems were self-marked. A JavaScript interpreter written in JavaScript (sval) was tried and rejected: it exposed `fetch` and `process` to the code and could be escaped through the Function constructor.
- **Decision:** `packages/shared/src/dsaJudge.ts` has tests and a trusted reference for all 24 DSA problems. The student's code runs only on their own device: in a Web Worker created from a blob on the web, and inside a hidden WebView (with a content security policy of `default-src 'none'`) on phones. Before the code runs, the worker removes network, storage, timers and messaging functions; the page stops it after 4 seconds. Results come back as plain messages. Passing every test marks the problem solved and awards the reward once (`dsa:<id>:verified`). Self-marking stays for other languages and earns only ordinary practice evidence.
- **Honesty:** the screen says the tests check answers on these inputs, not speed or memory, and that only JavaScript can be checked. Nothing is sent to any server (the browser test fails if any request is made).
- **Limits:** JavaScript only; no per-test time measurement; a determined student could still fake a pass on their own device, which is acceptable because XP has no public ranking and the server caps this reward at 5 a day (ADR-134).

## ADR-135 · Search by meaning: free embeddings from Cloudflare Workers AI, vectors kept on the device
- **Context:** document search was keyword-only (BM25), so a question worded differently from the textbook found nothing. the product spec §4 makes vector search optional after MVP and §5 forbids paid services and sending private documents to providers without consent. Checked 2026-12-09 in Cloudflare's docs: Workers AI gives 10,000 "neurons" a day free; on the free Workers plan requests beyond that fail with an error (no billing); `@cf/baai/bge-small-en-v1.5` costs about 1,841 neurons per million input tokens, returns 384 numbers, and Cloudflare states it does not train on customer content and does not retain inputs or outputs. The Learnivo API already runs on Cloudflare, so no new company receives data.
- **Decision:** `POST /api/documents/embed` embeds up to 32 passages (1,500 characters each) or one question, quantizes each vector to 384 signed bytes and returns it; nothing is stored or logged. Allowance: 150 requests a day per student (30 for guests) and 250 for the whole service, counted in the existing research-usage table and refunded on failure. In the app it is **off until the student switches it on for a document**, with a plain explanation of what is sent. Vectors live only on that device (`vec:<document id>` in local storage, about 0.5 KB per passage), are deleted with the document or with "Turn off", and are not synced. Search and the tutor blend keyword and meaning results by reciprocal-rank fusion; a passage with no shared word needs similarity ≥ 0.55 to appear and ≥ 0.62 to count as evidence.
- **Measured 2026-12-09 (`npm run test:embed`, live):** the passage that answers a reworded question was ranked first 6 of 6 times (0.59–0.72); a wrong passage from the same field scored at most 0.59; questions about cooking, football and plants at most 0.46.
- **Consequences:** English model, so other languages fall back to keywords. Each question asked of a prepared document is sent to the API to be embedded. Another device has to prepare the document again. Local development servers have no embedding model, so the option is simply not offered there. If Cloudflare changes the free allocation the feature stops answering and keyword search carries on.

## ADR-134 · XP is checked by the server (supersedes ADR-008)
- **Context:** ADR-008 left XP device-authoritative: the server only refused the same event twice. the product spec §7 asks for server-authoritative idempotent events when synced.
- **Decision:** migration `20261209110000_xp_server_checks.sql` adds a trigger on synced XP events. The server accepts only the nine known kinds, writes the amount itself from its own table (whatever the device sent), refuses days in the future or more than 60 days old, enforces each kind's daily cap across all of a student's devices, and never lets a stored event be rewritten. `my_xp()` returns the server's total. The app drops events the server refuses. A unit test keeps the database table identical to `XP_RULES` in the app.
- **Consequences:** a modified app can no longer invent amounts, kinds or unlimited events. What the server still cannot know is whether the activity happened: quizzes and reviews are scored on the device so they work offline. A cheater is therefore limited to the normal daily caps. Still acceptable with no public ranking; revisit before any leaderboard or reward.

## ADR-133 · Group discussion with platform moderation
- **Context:** study groups (ADR-028) could share notes, quizzes and cards but had no discussion, and reports went only to the group owner. the product spec §7 requires report/block, anti-spam, moderation, member privacy, clear rules and administrator tools before a community is enabled.
- **Decision:** migration `20261209100000_group_discussion_admin.sql`. Text-only posts with one level of replies inside private groups; no links rendered, no images, no direct messages, no public feed. The database enforces: members only, 2,000 characters, 6 posts a minute and 200 a day per student, no repeated post within 10 minutes, 2,000 posts kept per group. The app refuses phone numbers and email addresses before sending. Reports can point at a message and the server records an excerpt and the author, so removing the message does not erase the evidence. Learnivo moderators (`platform_admins`, changeable only with the service key: `npm run moderator`) see **reported content only**, by group display names, never emails; they can remove it, close the report, suspend an account from groups (7 days or until lifted) or freeze a group. Every action needs a written reason and is recorded. Suspended students are told why and can still read. Procedures: `docs/MODERATION.md`.
- **Consequences:** no automatic detection of abusive text; moderators are not notified of new reports; appeals come by email. The owner must add at least one moderator before relying on this beyond the group owners' own tools.

## ADR-132 · Earned value analysis lab
- **Context:** the software engineering labs covered estimation (function points, COCOMO) and scheduling (CPM/PERT) but not tracking a project in progress, which is a standard project-management exam topic.
- **Decision:** `packages/shared/src/evm.ts` and `/lab/evm` under Software engineering. Budget, planned %, actual % and actual cost give PV, EV, SV, CV, SPI, CPI, EAC, ETC and VAC, each with its formula and numbers, and a plain verdict on schedule and budget. One practice topic.
- **Honesty:** when nothing has been earned the lab says no forecast is possible instead of dividing by zero. The screen states that EAC = BAC/CPI is one of several forecasting formulas and that schedule variance is in money, not days.
- **Limits:** one overall percentage, not a task-by-task breakdown; no other EAC formulas, no TCPI, no S-curve chart.

## ADR-131 · Regular expression to NFA lab
- **Context:** the automata lab converts a typed NFA to a DFA, but students could not start from a regular expression, which is how most exam questions begin.
- **Decision:** `packages/shared/src/regexlab.ts` and `/lab/regex` under Automata and compilers. Thompson's construction builds the ε-NFA; the lab lists each construction step, every move, which typed test strings are accepted, and the shortest strings of the language. Union is + or |, as in textbooks. One practice topic.
- **Honesty:** the simulation is tested against the JavaScript regular expression engine on 3,200 random strings. The screen says that programming extras (character classes, ?, {n}, anchors, back-references) are not supported and that + means "or" here.
- **Limits:** up to 40 characters and 80 states; no drawn state diagram; no direct DFA or minimisation from this screen (the automata lab does that from a typed machine).

## ADR-130 · Chi-square test lab
- **Context:** the statistics labs had the z-test for a mean; the chi-square goodness-of-fit test is the other hypothesis test in most engineering statistics syllabuses.
- **Decision:** `packages/shared/src/chisq.ts` and `/lab/chisq` under Probability and statistics. Observed counts for 2 to 12 categories, with equal shares or a typed ratio, give the expected counts, each contribution, χ², degrees of freedom, the table critical value at 10%, 5% or 1%, the p-value and the decision in words. One practice topic.
- **Honesty:** the printed critical values are tested against the computed tail probability. An expected count below 5 shows a warning that the test is not reliable. A result that is not rejected says this does not prove the pattern.
- **Limits:** goodness of fit only: no test of independence for a two-way table, no Yates correction, no loss of degrees of freedom for estimated parameters.

## ADR-129 · Markov chain lab
- **Context:** Markov chains appear in probability, queueing and machine learning courses; the app had queueing formulas but nothing that steps a chain or finds its stationary distribution.
- **Decision:** `packages/shared/src/markov.ts` and `/lab/markov` under Probability and statistics. A transition matrix of 2 to 5 states (decimals or fractions), a starting distribution and up to 50 steps give the distribution after each step with the first step written out, and the stationary distribution from πP = π. One practice topic.
- **Honesty:** the lab says whether the chain is regular (so every start converges), warns when it is not, and says plainly when there is more than one stationary distribution instead of showing one of them.
- **Limits:** no absorption probabilities or expected hitting times, no state classification diagram, no continuous-time chains.

## ADR-128 · Steady-state error lab
- **Context:** the control labs covered Routh–Hurwitz stability and the second-order step response; system type, the error constants and steady-state error are the next standard control systems numerical.
- **Decision:** `packages/shared/src/sserror.ts` and `/lab/sserror` under Signals and control. The numerator and denominator coefficients of G(s) with unity feedback give the system type (after cancelling common factors of s), Kp, Kv and Ka, and the error for step, ramp and parabolic inputs of a chosen size. The closed-loop polynomial is checked with the existing root finder. One practice topic.
- **Honesty:** when the closed loop is not stable the answer line says so and the errors are marked as not applying, because the final value theorem does not hold there. The notes say unity feedback only.
- **Limits:** no non-unity feedback, no disturbance inputs, no time delay, no factored (zero-pole-gain) entry.

## ADR-127 · Hardware division lab
- **Context:** computer organisation had Booth multiplication but no division; restoring and non-restoring division with register contents is a standard exam trace.
- **Decision:** `packages/shared/src/division.ts` and `/lab/division` under Computer organisation. Unsigned dividend and divisor up to 8 bits; A has one more bit than Q and M. Every shift, subtraction, restore and quotient bit is listed with A and Q, then the quotient, remainder and a check line. One practice topic asks for A and Q at the end.
- **Honesty:** both methods are tested against ordinary division for every pair of 6-bit numbers. The notes say a left shift can push the sign bit of A out for a moment, as in the real circuit.
- **Limits:** unsigned numbers only, no signed or floating-point division, no SRT or array dividers.

## ADR-126 · Reliability and availability lab
- **Context:** availability from MTBF and MTTR and the reliability of series and parallel systems are standard software engineering and system design numericals; the subject had estimation and scheduling labs only.
- **Decision:** `packages/shared/src/reliability.ts` and `/lab/reliability` under Software engineering. MTBF and MTTR give the availability of one unit, its expected downtime in a year and its failure rate; an optional mission time gives R = e^(−λt); 2 to 20 identical units in series or in parallel give the system availability, downtime and mission reliability. Percentages keep enough decimals to show what is missing from 100% (99.9902%, not 100%). One practice topic (single unit or a series chain).
- **Honesty:** the notes say the units are identical and independent with a constant failure rate, that MTBF here means the mean up time (some books call that MTTF), and that a year is 8,760 hours. Parallel mission reliability is labelled "with no repair".
- **Limits:** no mixed series-parallel block diagrams, no k-out-of-n systems, no Weibull or bathtub-curve failure rates, no software reliability growth models.

## ADR-125 · Heat exchanger (LMTD) lab
- **Context:** the thermodynamics and fluids subject had gas processes, pipe flow and wall conduction; sizing a heat exchanger by the log mean temperature difference is the next standard heat transfer numerical.
- **Decision:** `packages/shared/src/hx.ts` and `/lab/hx` under Thermodynamics and fluids. Four terminal temperatures, a heat duty and an overall coefficient U give the temperature difference at each end, the LMTD and the area for parallel or counter flow, plus a line comparing the other arrangement (or saying that parallel flow cannot do the job when the temperatures cross). One practice topic.
- **Honesty:** impossible temperature sets are refused with the physical reason. The notes say U and the specific heats are taken as constant, that no heat is lost and that shell-and-tube and cross-flow exchangers need a correction factor that is not applied.
- **Limits:** no effectiveness-NTU method, no correction factor F, no energy balance from flow rates and specific heats, no fouling, no phase change.

## ADR-124 · Bending stress lab
- **Context:** the beams lab finds the bending moment but stops there; the next step in every strength of materials course is the flexure formula and the section modulus.
- **Decision:** `packages/shared/src/flexure.ts` and `/lab/flexure` under Mechanics and structures. A bending moment and a rectangular, solid round or hollow round section give the second moment of area, the distance to the outer fibre, the section modulus and the greatest bending stress with the numbers in; with an allowable stress, also the largest moment the section can carry and whether it is safe. One practice topic.
- **Honesty:** the notes say this is pure elastic bending about the centroidal axis and that shear stress, stress concentrations and sideways buckling are not checked.
- **Limits:** three section shapes only (no I, T or channel sections), no composite beams, no shear stress distribution, no link that carries the moment over from the beams lab.

## ADR-123 · Hypothesis test (z-test) lab
- **Context:** testing a claimed mean with a z-test and writing the confidence interval is a standard probability and statistics numerical; the subject had descriptive statistics, distributions and queueing only.
- **Decision:** `packages/shared/src/ztest.ts` and `/lab/ztest` under Probability and statistics. Sample mean, claimed mean, σ and n with a two-tailed, right-tailed or left-tailed alternative at 10%, 5% or 1% give the hypotheses, standard error, test statistic, critical region, p-value, the decision in words and the matching confidence interval. One practice topic.
- **Honesty:** critical values are the usual table values, so the decision matches what a student gets from tables. A result that is not rejected says plainly that this does not prove H₀. The notes say when a z-test is valid and that the t-test for small samples is not done here.
- **Limits:** one-sample test of a mean only: no t-test, no proportions, no two-sample tests, no power or type II error.

## ADR-122 · Internet checksum lab
- **Context:** the 16-bit one's complement checksum of IPv4, TCP and UDP is a standard networks numerical; the error detection lab covered CRC and Hamming codes only.
- **Decision:** `packages/shared/src/checksum.ts` and `/lab/checksum` under Computer networks. Up to 20 hexadecimal words of 16 bits (or 8 bits for textbook questions) are added, the carry is wrapped round and the complement taken, for the sender (the checksum to send) and the receiver (accept or discard), with the running sum after every word. One practice topic.
- **Honesty:** the notes say the checksum is weak (it misses swapped words and changes that cancel) and that the TCP and UDP pseudo-header and odd-byte padding are not added for the student.
- **Limits:** hexadecimal input only, no pseudo-header, no Fletcher or Adler checksums.

## ADR-121 · Axial stress and strain lab
- **Context:** stress, strain and elongation of a bar (δ = PL/AE), including stepped bars, is the opening numerical of strength of materials; the Mechanics subject had beams, Mohr's circle, torsion and projectiles.
- **Decision:** `packages/shared/src/axial.ts` and `/lab/axial` under Mechanics and structures. An axial force (negative for compression), E and up to five round segments in series (length and diameter per line) give the area, stress, strain and change of length of every segment with the numbers in, the total change of length, the highest stress and where it is, and, when a yield strength is typed, the factor of safety. One practice topic.
- **Honesty:** when the factor of safety is below 1 the lab says the bar yields and the changes of length are not valid. The notes say buckling in compression, self-weight and stress concentration at the steps are not checked.
- **Limits:** round sections only, the same force in every segment (no intermediate loads), no thermal stress, no composite bars in parallel.

## ADR-120 · Rectifier lab
- **Context:** DC output, ripple factor, efficiency and PIV of half-wave and full-wave rectifiers are standard basic electronics numericals and follow naturally from the transistor lab.
- **Decision:** `packages/shared/src/rectifier.ts` and `/lab/rectifier` under Circuits. Half-wave, centre-tap and bridge circuits with a resistive load: peak, average and RMS load voltage, DC current and power, ripple factor, rectification efficiency, PIV and ripple frequency, with ideal diodes or the 0.7 V approximation (two drops in a bridge). One practice topic.
- **Honesty:** efficiencies are computed exactly (40.53% and 81.06%) and the notes say books often print 40.6% and 81.2% from rounded figures; the 0.7 V results are labelled as the usual approximation. A supply too small to turn the diodes on is refused.
- **Limits:** no filter capacitor, no transformer or diode resistance, no TUF or form factor, no drawn waveform.

## ADR-119 · Function point analysis lab
- **Context:** counting function points is the standard size-estimation numerical in software engineering beside COCOMO, which the software metrics lab already covers.
- **Decision:** `packages/shared/src/fpoints.ts` and `/lab/fpoints` under Software engineering. Counts of the five function types (one number for all-average, or three for simple, average and complex) are weighted by the standard Albrecht and IFPUG table to give UFP; the total of the 14 ratings (or the 14 ratings themselves) gives VAF = 0.65 + 0.01 × ΣFi and FP = UFP × VAF, with the working for every row and the range the ratings can move the count over. One practice topic.
- **Honesty:** the screen says that deciding whether an item is simple, average or complex needs the counting rules and is left to the student, and that some books call the factor CAF.
- **Limits:** no data-element or file-type counting rules, no conversion to lines of code or effort.

## ADR-118 · Transistor biasing lab
- **Context:** finding the Q-point of a BJT circuit is the first numerical of every basic electronics course; the Circuits subject had DC, AC, op-amp and three-phase labs but no transistor.
- **Decision:** `packages/shared/src/bjt.ts` and `/lab/bjt` under Circuits. Fixed bias, emitter-stabilised bias and voltage-divider bias (exact Thevenin method) give IB, IC, IE, the node voltages and VCE with the numbers in, the DC load line and where the Q-point sits on it. Saturation and cut-off are detected and explained instead of printing an impossible answer. For the divider the lab says whether the quick approximate method (βRE at least 10 R2) would be fair. One practice topic.
- **Honesty:** the notes state the model: fixed VBE, VCE(sat) taken as 0 V, no leakage or Early effect, IE = (β + 1)IB used exactly (so VCE can differ in the last figure from books that take IE ≈ IC), and that saturated values are the usual estimate rather than an exact solution.
- **Limits:** npn only, no collector-feedback bias, no small-signal (AC) analysis, no drawn circuit or load-line graph.

## ADR-117 · Line coding and bit stuffing lab
- **Context:** drawing a bit stream in Manchester or NRZ-I and stuffing an HDLC frame are standard physical and data link layer questions; the networks labs had neither.
- **Decision:** `packages/shared/src/linecode.ts` and `/lab/linecode` under Computer networks. Up to 24 bits are encoded in NRZ-L, NRZ-I, Manchester (IEEE 802.3), differential Manchester and AMI as two half-bit levels per bit, with the reason for every bit, the number of level changes, the longest stretch with no change, whether the code is self-clocking, its signal rate and whether this signal has a DC component. The bit stuffing tool stuffs data for the sender (marking each inserted 0 and showing the frame with flags) and unstuffs for the receiver. Two practice topics.
- **Honesty:** the rule and the assumed starting level are printed with every answer, and the notes say books disagree on polarity (NRZ-L levels, the G. E. Thomas form of Manchester). Six 1s in a row in received data are refused as a flag or an error rather than decoded.
- **Limits:** levels as letters in a table rather than a drawn waveform, no 4B/5B, B8ZS or HDB3, no byte stuffing.

## ADR-116 · Adder flags lab
- **Context:** "does this addition overflow, and what are the carry, zero and sign flags" is a standard digital logic and microprocessor question; the number systems lab converts values but does not add them.
- **Decision:** `packages/shared/src/flags.ts` and `/lab/flags` under Digital logic. Two operands (decimal, binary or hexadecimal), add or subtract, in 4, 8 or 16 bits give the result bits, the unsigned and signed readings and the carry, overflow, zero and sign flags, each with the reason. Subtraction is shown as adding the two's complement. One practice topic.
- **Honesty:** the screen says carry on subtraction means "no borrow" here (the ARM convention) and that x86 shows the opposite bit.
- **Limits:** no auxiliary or parity flag, no multi-word arithmetic, no gate-level adder drawing.

## ADR-115 · ALOHA and CSMA/CD lab
- **Context:** ALOHA throughput and the Ethernet minimum frame size are standard computer networks numericals; the networks labs had no medium access control.
- **Decision:** `packages/shared/src/mac.ts` and `/lab/mac` under Computer networks. For ALOHA: frame size, bit rate and frames offered per second give the frame time, the load G, the throughput S for pure and slotted ALOHA and the frames delivered per second, with the vulnerable time. For CSMA/CD: bit rate, propagation time and frame size give the minimum frame, whether this frame can detect every collision, a and the efficiency 1 / (1 + 6.44a). Two practice topics.
- **Honesty:** delivered frames per second are S divided by the frame time; the screen says some books multiply S by the offered frames instead and so print a different number. The efficiency formula is labelled as the usual textbook approximation.
- **Limits:** no CSMA persistence strategies, no backoff simulation, no CSMA/CA.

## ADR-114 · File organisation and indexing lab
- **Context:** "how many blocks does this file need and how many block accesses does a search cost with a multilevel index" is a standard DBMS numerical; the B+ tree lab shows the structure but not the arithmetic.
- **Decision:** `packages/shared/src/dbindex.ts` and `/lab/dbindex` under DBMS. Records, record size, block size, key and pointer sizes give the blocking factor, the data blocks, the index entries and blocks for a primary (sparse) or secondary (dense) index, every level of the multilevel index, and the block accesses for a linear search, a binary search of the file, a single-level index and the multilevel index. One practice topic.
- **Honesty:** the notes say records are fixed-length and unspanned and every block is taken to be full, and that binary search needs the file ordered on the search field.
- **Limits:** no clustering index, no spanned records, no hashing.

## ADR-113 · CPU performance equation lab
- **Context:** "find the average CPI, CPU time and MIPS for this instruction mix" is the first numerical question of a computer organisation course; the pipeline lab covered stalls and Amdahl only.
- **Decision:** `packages/shared/src/cpuperf.ts` and `/lab/cpuperf` under Computer organisation. An instruction mix (name, share, CPI per line), the clock rate and the instruction count give the average CPI, cycle time, CPU time and MIPS rating with the numbers in, and a table of where the time goes, naming the class that costs most. One practice topic.
- **Honesty:** the notes say MIPS compares machines fairly only for the same instruction set and program, and that cache misses and I/O are outside this equation. Shares that do not add to 100% are refused with their sum.
- **Limits:** one machine at a time (no side-by-side comparison), no benchmarks or means.

## ADR-112 · Projectile motion lab
- **Context:** projectile motion is the standard kinematics question in first-year engineering mechanics and physics; the Mechanics subject had beams and torsion only.
- **Decision:** `packages/shared/src/projectile.ts` and `/lab/projectile` under Mechanics and structures. Speed, angle (−90° to 90°), launch height and g give the velocity components, time to the top, greatest height, time of flight, range and landing speed and direction, with the working, the level-ground range formula and complementary angle where they apply, and the path at eleven times. One practice topic.
- **Honesty:** the notes say air resistance, wind and spin are ignored, so real ranges are shorter and the best angle is below 45°.
- **Limits:** flat ground only (no inclined plane), no drag, a table rather than a drawn path.

## ADR-111 · Transportation problem lab
- **Context:** finding an initial basic feasible solution by NWCR, least cost and VAM is a standard operations research question; the Maths subject had the graphical LP method only.
- **Decision:** `packages/shared/src/transport.ts` and `/lab/transport` under Maths. A cost table with supplies and demands (up to 5 × 6) is balanced with a dummy row or column if needed, then solved by the chosen method with every step explained (for VAM, every penalty). The lab shows the allocation table, the total cost, whether the start is degenerate (cells against m + n − 1), and the true minimum cost, found exactly by successive cheapest augmenting paths, so the three methods can be compared with the optimum. One practice topic.
- **Honesty:** the tie-breaking rule is stated, with the warning that books break ties differently so a different table can be equally correct. The screen says the MODI steps that reach the optimum are not shown.
- **Limits:** no MODI or stepping-stone iterations, no assignment problem, whole-number data only.

## ADR-110 · Three-phase lab
- **Context:** balanced star and delta loads are the standard three-phase question in basic electrical engineering; the Circuits subject had DC circuits, single-phase AC and op-amps only.
- **Decision:** `packages/shared/src/threephase.ts` and `/lab/threephase` under Circuits. Line voltage and the resistance and reactance of each phase, in star or delta, give the phase voltage, phase and line currents, power factor (lagging, leading or unity) and real, reactive and apparent power with the numbers in, a cross-check by 3·Iph²·R, and what the same impedances would draw connected the other way. One practice topic.
- **Honesty:** the notes say the results hold only for a balanced load on a balanced supply with no line impedance, and that unbalanced loads, neutral current and the two-wattmeter method are not covered.
- **Limits:** magnitudes only (no phasor diagram), impedance entered as R and X rather than as components and frequency.

## ADR-109 · Trie lab
- **Context:** tries are in every data structures syllabus and are the standard answer to prefix search and autocomplete questions; the lab had no string data structure.
- **Decision:** `packages/shared/src/trie.ts` and `/lab/trie` under DSA. Up to 16 words are inserted in the order typed; each insertion says which prefix it reuses and how many nodes it creates. The lab shows the node count against the total letters, the height, the tree as an indented outline in alphabetical order, and a lookup that walks from the root and reports both whether the text is a stored word and which stored words start with it. One practice topic (count the nodes).
- **Honesty:** the notes state the memory cost and that deletion, compressed tries and suffix trees are not covered.
- **Limits:** letters only, case-insensitive, outline rather than a drawn tree.

## ADR-108 · RAID lab
- **Context:** RAID levels (capacity, fault tolerance, parity) are a standard storage question in operating systems and computer organisation courses.
- **Decision:** `packages/shared/src/raid.ts` and `/lab/raid` under Operating systems, with two tools. Array calculator: level, number of disks and disk size give usable capacity, storage efficiency, failures survived (guaranteed and best case for RAID 10) and the disk operations of a small write, plus a table of every level those disks allow. XOR parity: the blocks of a stripe give the parity bit by bit, and a stripe with one block marked ? is rebuilt from the rest. One practice topic.
- **Honesty:** the screen says equal disks are assumed, that RAID is not a backup, and that RAID 6 uses a second, different check that is not shown. Levels that cannot be built from the disks typed are refused with the reason.
- **Limits:** no RAID 2, 3, 4 or nested levels other than 10, no reliability (MTTF) estimate, no performance figures beyond the small-write count.

## ADR-107 · Software metrics lab: basic COCOMO and cyclomatic complexity
- **Context:** the two numerical questions every software engineering paper asks are a basic COCOMO estimate and the cyclomatic complexity of a flow graph.
- **Decision:** `packages/shared/src/swmetrics.ts` and `/lab/swmetrics` with two tools. COCOMO: size in KLOC and one of the three modes gives effort, development time, average staff and productivity with the numbers in, plus the same size in all three modes. Cyclomatic complexity: the edges of a control-flow graph give V(G) as E − N + 2P, as decisions + 1 and as the number of regions, the size of a basis-path test set and the usual risk band. Two practice topics.
- **Honesty:** the screen says basic COCOMO is a rough 1981 estimate from size alone and that real projects vary widely; the "decisions + 1" shortcut is shown only for a connected graph with a single exit, and a graph with several exits is told to join them first rather than given a misleading test count; the risk bands are called a rule of thumb.
- **Limits:** no intermediate or detailed COCOMO, no COCOMO II, no function points; the graph is typed as edges, not drawn, and is not derived from code.

## ADR-106 · Critical path lab: CPM and PERT (new subject: Software engineering)
- **Context:** the product spec lists software engineering as a core topic, but the lab had no simulation for it. Network scheduling (CPM/PERT) is its standard numerical question and is also taught in operations research.
- **Decision:** `packages/shared/src/cpm.ts` and `/lab/cpm` under a new subject tag, Software engineering (16 subjects). Activities are typed one per line as name, duration and predecessors, in any order. The lab runs the forward and backward passes and shows ES, EF, LS, LF, total float, free float and every critical path. With three estimates per activity (optimistic-likely-pessimistic) it uses PERT expected times and variances, and an optional deadline gives the z value and the chance of finishing in time. One practice topic.
- **Honesty:** the notes say the PERT chance uses only the critical path and a normal distribution, so the real chance is lower when another path is nearly as long. Loops, unknown predecessors and mixed one- and three-estimate input are rejected with a plain explanation.
- **Limits:** activity-on-node only, up to 20 activities, no network drawing, crashing or resource levelling.

## ADR-105 · Second-order step response lab
- **Context:** reading ζ and ωn off a transfer function and quoting rise time, peak time, overshoot and settling time is the most common time-response question in a control course; the Signals and control subject had Routh, convolution and the DFT only.
- **Decision:** `packages/shared/src/secondorder.ts` and `/lab/secondorder` under Signals and control. Input is either c/(s² + as + b) or ζ, ωn and K. The lab names the kind of damping, gives the poles, and for an underdamped system the damped frequency, rise time, peak time, overshoot, peak value and both settling times with the numbers in; undamped, critically damped and overdamped systems get the quantities that make sense for them. A table samples the response at eleven times. One practice topic.
- **Honesty:** the settling times are labelled as the usual envelope approximation (and "about" for critical and overdamped systems); the notes say the formulas assume no zeros and that some books define rise time as 10% to 90%.
- **Limits:** standard form only (no zeros, no higher order), unit step only, no plot.

## ADR-104 · Fenwick tree lab
- **Context:** the binary indexed tree is a standard range-query structure in DSA courses and placement interviews; students find the lowest-set-bit walk hard to picture.
- **Decision:** `packages/shared/src/fenwick.ts` and `/lab/fenwick` under DSA. Up to 16 whole numbers and 20 typed operations (sum, range, add). The tree is shown with every index in binary, its lowest set bit, the positions the cell covers and the sum it stores; each query and update lists the cells it visits and how the index moves, and the tree is shown again after updates. One practice topic (the value of a cell).
- **Limits:** point update and prefix sum only, positions from 1; no range updates, two-dimensional trees or segment tree.

## ADR-103 · Heat conduction lab
- **Context:** the composite wall with thermal resistances is the first problem of every heat-transfer course; the Thermodynamics and fluids subject had no heat-transfer lab.
- **Decision:** `packages/shared/src/heat.ts` and `/lab/heat` under Thermodynamics and fluids. Up to 6 named layers (thickness in mm, conductivity), an area, a temperature on each side and an optional convection coefficient on each side. Every resistance with its formula, the total, the heat flow rate with its direction, the flux, the overall coefficient U, the temperature at each surface and interface, and which element controls the heat flow. One practice topic.
- **Honesty:** the notes say this is steady one-dimensional conduction through flat layers in perfect contact with constant conductivity, and list what is left out.
- **Limits:** no cylinders or spheres, contact resistance, radiation, heat generation or transient conduction.

## ADR-102 · Torsion of shafts lab
- **Context:** the torsion equation is a core strength-of-materials topic for mechanical and civil students; the Mechanics subject had only beams and Mohr’s circle.
- **Decision:** `packages/shared/src/torsion.ts` and `/lab/torsion` under Mechanics and structures. A solid or hollow round shaft with the torque given, or found from power and speed: the polar moment of area, the largest shear stress, the stress at the inner surface, the angle of twist in radians and degrees and the torsional stiffness, each with the numbers and units in. A hollow shaft is compared with the solid one of the same outer diameter (share of strength against share of material). One practice topic.
- **Honesty:** the screen says the result holds for straight round shafts of one material below the elastic limit, and lists what is left out.
- **Limits:** no stepped or composite shafts, stress concentration, non-circular sections or combined bending and torsion. Values are shown to five significant figures.

## ADR-101 · Op-amp circuits lab
- **Context:** the standard op-amp amplifiers are in every basic electronics course; the Circuits subject had only DC and AC circuits.
- **Decision:** `packages/shared/src/opamp.ts` and `/lab/opamp` under Circuits. Inverting, non-inverting, follower, inverting summing (two or three inputs) and difference amplifiers: the gain or output formula with the numbers in, the currents that follow from the virtual ground or virtual short, and the output limited by the supply. Switching circuit keeps what was typed and fills only the fields the new circuit needs. One practice topic.
- **Honesty:** when the ideal answer is beyond the supply the screen says the output saturates and that the formulas no longer hold; the notes say this is the ideal model and that a real op-amp saturates inside the supply and loses gain at high frequency.
- **Limits:** no integrator, differentiator, comparator, finite gain, offset or frequency response; the difference amplifier assumes matched resistor pairs.

## ADR-100 · Disjoint sets (union-find) lab
- **Context:** union-find is asked on its own and is the data structure behind Kruskal; students are asked to draw the parent array after a list of unions and finds.
- **Decision:** `packages/shared/src/unionfind.ts` and `/lab/unionfind` under DSA. Up to 16 elements and 30 typed operations; union by rank and path compression can each be switched off, so the tall tree of the plain method can be compared with the flat one. Every find shows the path it climbs, every union says which root goes under which and why, and the parent array is shown after each operation. One practice topic (how many sets remain), chosen because its answer does not depend on a book’s tie-breaking rule.
- **Honesty:** the screen says that books differ on ties and on plain union, so a student’s array may mirror this one with the same sets.
- **Limits:** no union by size, path halving or deletion.

## ADR-099 · Extendible hashing lab
- **Context:** extendible hashing is a standard DBMS file-organisation question (insert these keys, show the directory); the Hashing lab covers only in-memory collision methods.
- **Decision:** `packages/shared/src/exthash.ts` and `/lab/exthash` under DBMS. Up to 24 keys and a bucket size of 1 to 4; the directory uses the last bits of the key. Each insert is explained sentence by sentence (which bits, which bucket, split only or double first, which keys move), with the state after it, and the final directory and buckets are shown as tables. One practice topic.
- **Honesty:** the screen says some books use the first bits instead, that only inserts are shown, and that the lab stops at a 6-bit directory where a real system would use an overflow page.
- **Limits:** no deletion, bucket merging or overflow pages; the hash is the key itself.

## ADR-098 · Queueing theory lab
- **Context:** M/M/1 and its relatives appear in probability, operations research, computer networks and performance courses.
- **Decision:** `packages/shared/src/queueing.ts` and `/lab/queueing` under Probability and statistics. M/M/1, M/M/1/K and M/M/c: utilisation, the chance of an empty system, the Erlang C chance of waiting or the chance of being turned away, L, Lq, W and Wq, each with its formula and the numbers in, the first few state probabilities, and a check by Little’s law. An overloaded queue is refused with the reason and, for M/M/c, the number of servers that would be enough. One practice topic, named "Single-server queue" because topic names must not contain a slash.
- **Honesty:** the screen says these are long-run averages for random arrivals served in order, that bursty traffic waits longer, and that values are rounded to 4 decimal places.
- **Limits:** no M/G/1, priorities, networks of queues or transient behaviour.

## ADR-097 · Turing machine lab
- **Context:** tracing a Turing machine on an input, and writing its instantaneous descriptions, is a standard theory-of-computation question.
- **Decision:** `packages/shared/src/turing.ts` and `/lab/turing` under Automata and compilers. A deterministic single-tape machine typed as rules (state read -> state write move), its accepting states and an input. The run is shown move by move (state, tape with the head cell marked, rule used) and as instantaneous descriptions, ending in accepted, rejected or still running. One practice topic (what is on the tape when a small machine halts).
- **Honesty:** the run stops after 300 moves and then says "not decided", explaining that no program can tell in general whether a machine halts; it never claims a machine loops for ever.
- **Limits:** deterministic, one tape, tape symbols of one character; no multi-tape or non-deterministic machines; the table shows the first 60 configurations.

## ADR-096 · Interpolation lab
- **Context:** Lagrange and Newton divided-difference interpolation are in every numerical-methods syllabus; the Numerical methods lab covers roots, integration and differential equations but not interpolation.
- **Decision:** `packages/shared/src/interp.ts` and `/lab/interpolation` under Maths, reusing the exact fractions of the linear-equations lab. 2 to 7 points and an x: the divided-difference table, the Newton form, the expanded polynomial, every Lagrange basis value with the numbers in, and the value as a fraction and a decimal. Notes say when the points lie on a polynomial of lower degree, when the x is outside the points (extrapolation) and when the points are equally spaced. One practice topic; it and linear programming now sit under a practice subject called Engineering Mathematics.
- **Honesty:** the screen warns that a polynomial through many points can swing widely, and says splines and the forward and backward difference formulas are not here.
- **Limits:** polynomial interpolation only; no error bound, no splines, no inverse interpolation.

## ADR-095 · Linear programming lab
- **Context:** the graphical method for a two-variable linear programme is in engineering maths and operations research papers; the Maths labs had nothing on optimisation.
- **Decision:** `packages/shared/src/lp.ts` and `/lab/lp` (card "Optimisation: linear programming") under Maths. An objective (max or min) and up to six constraints typed as text, with x ≥ 0 and y ≥ 0 always included. Every intersection of two boundary lines is found; the feasible ones are the corner points, each with its value of z; the others are listed with the constraint they break. Infeasible problems, unbounded problems, open regions that still have an optimum, and a whole optimal edge are each named. One practice topic.
- **Honesty:** the screen says this is the graphical method only and that three or more variables need the simplex method, which is not here; values are shown to 4 decimal places.
- **Limits:** two variables; no drawn graph of the region yet; no simplex tableau, duality or sensitivity analysis.

## ADR-094 · Graph theory lab
- **Context:** the handshake lemma, Euler and Hamiltonian graphs, bipartite graphs and colouring are a full unit of discrete maths. The existing Graphs lab covers traversal and shortest paths, not these.
- **Decision:** `packages/shared/src/graphprops.ts` and `/lab/graphtheory` under Discrete maths. A simple undirected graph of up to 10 vertices typed as edges. Degrees with the handshake lemma; components; whether it is complete, a cycle, a tree or regular; an Euler trail or circuit by the degree test with one found by the Hierholzer method; a Hamiltonian cycle by exhaustive search; bipartite with the two sides or an odd cycle as proof; the chromatic number with one colouring. One practice topic (handshake lemma), whose questions are built from a real random graph so that the degrees always belong to some graph.
- **Honesty:** the screen says the Hamiltonian cycle and chromatic number are found by trying every possibility, which works only because the graph is small, and that only one trail, cycle and colouring is shown.
- **Limits:** no directed graphs or multigraphs, no planarity test, no drawing of the graph.

## ADR-093 · CYK parsing lab
- **Context:** "use the CYK algorithm to decide whether w is in L(G)" is a standard theory-of-computation question, and the automata labs stopped at LL(1).
- **Decision:** `packages/shared/src/cyk.ts` and `/lab/cyk` under Automata and compilers. A grammar typed in Chomsky normal form and a string of up to 8 symbols: the triangular table (longest substring on top), the rule and split behind every variable in every cell, the verdict, and one leftmost derivation when the string is accepted. One practice topic (which variables generate a short string), the first topic under a new practice subject, Theory of Computation.
- **Honesty:** a grammar that is not in Chomsky normal form is refused with the offending rule named; the screen says it does not convert grammars and that only one derivation is shown for an ambiguous grammar.
- **Limits:** no conversion to CNF, no ε-rule for the start symbol, no parse-tree drawing.

## ADR-092 · IP fragmentation lab
- **Context:** "a 4000-byte datagram crosses a link with MTU 1500: give the fragments, offsets and MF bits" is asked in almost every networks paper.
- **Decision:** `packages/shared/src/ipfrag.ts` and `/lab/ipfrag` (card "Fragmentation of IP datagrams") under Computer networks. Total length, header length and up to three link MTUs in order, with the do-not-fragment flag. For each link: the largest data size (rounded down to a multiple of 8) and a table of fragments with data bytes, total length, offset field, MF flag, the byte range carried and, after the first link, which fragment each piece came from. One practice topic.
- **Honesty:** with DF set and a datagram that is too big the lab reports the drop and the ICMP message instead of fragmenting; the screen says it assumes equal headers in all fragments and that options can make later headers shorter.
- **Limits:** IPv4 only; no reassembly simulation with lost fragments, no path-MTU discovery walk-through.

## ADR-091 · SQL joins lab
- **Context:** "how many rows does this left outer join return?" is a standard DBMS exam and placement question, and the DBMS labs had nothing on queries.
- **Decision:** `packages/shared/src/joins.ts` and `/lab/joins` under DBMS. Two small typed tables (up to 5 columns and 8 rows) are joined on the column names they share: inner, left, right and full outer joins, the natural join and the cross product. The screen shows the result table with NULL padding, the SQL, the relational-algebra form, which rows found no partner, and the size of every kind of join side by side. One practice topic (size of a join).
- **Honesty:** NULL never matches (not even NULL) and the screen says so when it matters; it also says values are compared exactly as typed and that a real database does not guarantee row order without ORDER BY.
- **Limits:** equality on shared column names only (no free ON condition, no theta join); two tables; no selection, projection, grouping or a general SQL interpreter.

## ADR-090 · Number theory lab
- **Context:** the Euclidean algorithm, Euler totient and the Chinese remainder theorem are asked in discrete maths and again in cryptography. The RSA lab uses them but does not teach them on their own.
- **Decision:** `packages/shared/src/numtheory.ts` and `/lab/numtheory` (card "Primes and GCD") under Discrete maths. Three parts on one screen: Euclid with every division, the lcm and the Bézout coefficients; prime factorisation with the number of divisors, their sum, the totient and the divisors themselves when there are at most 48; and the Chinese remainder theorem for two to four congruences with every step and a check. Exact whole numbers up to 1,000,000,000 (BigInt where products could overflow). Two practice topics (gcd / lcm, totient).
- **Honesty:** the screen says Bézout coefficients are not unique; moduli that are not coprime are refused with the shared factor named, not solved silently by another method.
- **Limits:** no general (non-coprime) CRT, no modular exponentiation here (it is in the RSA lab), no primality tests beyond trial division.

## ADR-089 · Counting lab
- **Context:** permutations and combinations are in every discrete maths, probability and aptitude paper.
- **Decision:** `packages/shared/src/counting.ts` and `/lab/counting` under Discrete maths. For n and r: nPr, nCr, both with repetition, circular arrangements and derangements, each with when to use it, the formula and the numbers put in. A second part counts the arrangements of a word with repeated letters. All values exact (BigInt) with digit grouping. One practice topic mixing word arrangements, committees (nCr) and prizes (nPr).
- **Honesty:** when r is bigger than n the no-repetition rows say 0 ways and why; the screen notes that circular counts treat mirror images as different.
- **Limits:** n up to 30; no multinomial selection with constraints, no pigeonhole or generating functions.

## ADR-088 · Sets lab
- **Context:** set operations, De Morgan and inclusion-exclusion open every discrete maths course.
- **Decision:** `packages/shared/src/sets.ts` and `/lab/sets` under Discrete maths. Two sets and an optional universal set: union, intersection, both differences, symmetric difference, complements, the subset / equal / disjoint facts, inclusion-exclusion with the numbers in, De Morgan checked on the given sets, the power set (listed up to 4 elements) and the Cartesian product (listed up to 16 pairs). One practice topic (inclusion-exclusion word problems).
- **Honesty:** without a universal set no complement is shown, and the screen says so instead of guessing one.
- **Limits:** two sets only (no three-set Venn regions), no drawn Venn diagram, no set-builder notation.

## ADR-087 · Relations and closures lab
- **Context:** "is R reflexive, symmetric, transitive? find its transitive closure" is in every discrete-maths paper, and the lab list had no discrete-maths subject.
- **Decision:** `packages/shared/src/relations.ts` and `/lab/relations` under a new subject, Discrete maths. A set of up to 8 elements and a list of pairs. It checks reflexive, irreflexive, symmetric, antisymmetric, asymmetric and transitive, each with the first counterexample when it fails; names equivalence relations (with their classes), partial orders and strict partial orders; and gives the reflexive, symmetric and transitive closures (Warshall) with the pairs added and both matrices. One practice topic.
- **Honesty:** only the first counterexample is shown and the screen says so.
- **Limits:** no Hasse diagram, no composition or inverse of relations, no functions (injective, surjective) yet.

## ADR-086 · Propositional logic lab
- **Context:** truth tables, tautologies and logical equivalence open every discrete-maths course.
- **Decision:** `packages/shared/src/proplogic.ts` and `/lab/proplogic` under Discrete maths. A small parser accepts symbols (~ & | -> <-> xor, and the printed ¬ ∧ ∨ → ↔ ⊕) and words; it builds the truth table with one column per sub-formula in textbook row order, classifies the formula, compares it with an optional second formula (with the first row where they differ), and for an implication gives the converse, inverse and contrapositive. One practice topic.
- **Mistake caught by the tests:** the screen was first written to `lab/logic.tsx`, which is the existing Logic circuits lab. The lab-list browser test failed at once; the original file was restored from Git unchanged and the new lab moved to `/lab/proplogic`. Rule from now on: check that a route file does not exist before writing it.
- **Limits:** up to 5 letters; no predicate logic, no normal forms (CNF / DNF), no rules-of-inference proofs.

## ADR-085 · Gradient descent lab
- **Context:** "perform two iterations of gradient descent" for a straight line is a standard machine-learning numerical.
- **Decision:** `packages/shared/src/gradient.ts` and `/lab/gradient` under AI / ML. Data points, starting w and b, learning rate, number of steps, and a choice of cost form ((1/2n) or (1/n), which differ by a factor of 2 in the gradients). A table of every step, the first three steps in full, the least-squares line for comparison, and a warning when the cost rises. One practice topic.
- **Honesty:** the screen says values are rounded for display only and that this is batch gradient descent.
- **Limits:** one feature only; no stochastic or mini-batch variants, no plot of the cost.

## ADR-084 · Classification metrics lab
- **Context:** accuracy, precision, recall and F1 from a confusion matrix are asked in every AI / ML paper and viva.
- **Decision:** `packages/shared/src/confusion.ts` and `/lab/metrics` under AI / ML. The matrix is typed as four counts or built from two lists of actual and predicted labels. Seven measures with formula and fraction; undefined values are named instead of shown as 0; a note explains the accuracy trap on unbalanced data. One practice topic.
- **Honesty:** the screen warns that some books draw the matrix the other way round.
- **Limits:** two classes only; no ROC curve, no macro or micro averages.

## ADR-083 · k-nearest-neighbours lab
- **Context:** "classify the new point with k = 3" on four to eight examples is a standard machine-learning exam question.
- **Decision:** `packages/shared/src/knn.ts` and `/lab/knn` under AI / ML, no AI model and no internet. Training examples with 1 to 4 numbers and a class, a new point, k, Euclidean or Manhattan distance. It shows every distance with its working, the rank, the k nearest and the vote. One practice topic.
- **Honesty:** the screen says features are used exactly as typed (no normalisation), votes are unweighted, a tied vote goes to the class of the nearest tied example and equal distances keep the typed order, and that a book may break ties differently.
- **Limits:** up to 16 examples; no weighted kNN, no regression, no normalisation, no plot.

## ADR-082 · Naive Bayes lab
- **Context:** Naive Bayes on the play-tennis table is one of the most repeated AI / ML exam questions.
- **Decision:** `packages/shared/src/naivebayes.ts` and `/lab/bayes` under AI / ML, no AI model and no internet. It reuses the table reader of the decision-tree lab. For the typed example it shows the prior, every conditional probability as a fraction, the product for each class, the share of each and the winner, with optional Laplace (add-one) smoothing. One practice topic.
- **Honesty:** a zero factor, a value never seen, all-zero products and ties are each named on screen; the screen says products are shown to 3 significant figures and that only categories are handled.
- **Limits:** no Gaussian or numeric attributes, no m-estimate other than add-one, no log-probabilities.

## ADR-081 · OpenRouter enabled as the fallback; default models retuned
- **Context:** on 2026-12-08 the owner added an OpenRouter key and a Gemini key to the live API. Until then Groq was the only provider, so one Groq outage or rate limit stopped all AI.
- **Decision:** OpenRouter is now enabled on the live API as the fallback after Groq, free models only, never for private documents (unchanged policy). Its default models were chosen by testing every free model with the real key (chat, a JSON quiz, numericals): fast `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`, general `meta/muse-ember-1.1:free`, reasoning `nvidia/nemotron-3-ultra-550b-a55b:free`. The earlier free Gemma defaults returned 429 on every try. Gemini reasoning default changed from `gemini-3.8-flash` (timeouts and 503) to `gemini-3.5-flash`.
- **Gemini stays off:** its key is uploaded, but `GEMINI_TERMS_ACK` is not `true` on the live API, so no student content goes to Google. Turning it on remains the owner decision in PRIVACY.md (18+ free tier, content may be used by Google).
- **Rejected:** FreeLLMAPI (a self-hosted proxy pooling many free tiers; personal experiments only, and pooling for a public app is quota evasion) and NVIDIA NIM free keys (NVIDIA FAQ: prototyping and testing only; serving real end users needs a paid AI Enterprise licence).
- **Rejected key no longer stops all AI:** before, a 401 from the first provider ended the request. Now a provider that answers 401 or 403 is skipped for the rest of that request and the next provider is tried (`backend/src/ai/router.ts`); other non-retryable errors (400) still stop at once, and the cap of 3 attempts is unchanged.
- **Limits:** free model availability changes without notice; these picks reflect one evening of tests. `OPENROUTER_MODELS` and `GEMINI_MODELS` can override them without a code change.

## ADR-080 · Decision-tree root lab
- **Context:** "find the root of the decision tree using information gain" on a small table is a standard AI / ML exam question; the AI / ML subject had only the single-neuron lab.
- **Decision:** `packages/shared/src/dtree.ts` and `/lab/dtree` under AI / ML, no AI model and no internet. The student types a table (column names, then rows; the last column is the class). The lab shows the class entropy, and for every attribute the entropy after the split, information gain, split information, gain ratio and weighted Gini index, with the working, and says which attribute ID3, C4.5 and CART would each pick. One practice topic (entropy of a set, or the gain of a two-way split).
- **Honesty:** values are rounded to 3 decimals and the screen says the last digit can differ from a book; it says only the root is chosen and that Gini here is the multi-way weighted index, not the two-way splits CART uses.
- **Limits:** categories only (numbers must be grouped into ranges first), up to 24 rows, 5 attributes and 6 values per column; no full tree, no pruning, no missing values.

## ADR-079 · k-means clustering lab
- **Context:** k-means by hand on six to nine points with given starting centroids is asked in every data-mining and machine-learning paper.
- **Decision:** `packages/shared/src/kmeans.ts` and `/lab/kmeans` under AI / ML, no AI model and no internet. Points in one or two dimensions, starting centroids chosen by point number, Euclidean or Manhattan distance. Every pass shows the distance table, the cluster of each point, the new centroids and which points moved, until no point changes cluster; the result card gives the clusters, centroids and SSE. One practice topic (1-D values, k = 2, final centroids).
- **Honesty:** the screen says the answer depends on the starting centroids, that a tie goes to the lower-numbered cluster and a book may break ties differently, and that the centroid is the mean even with Manhattan distance.
- **Limits:** up to 12 points and 4 clusters, at most 12 passes; no k-medoids, no k-means++, no elbow plot, no scatter drawing yet.

## ADR-078 · Inode and file-size lab
- **Context:** "largest file with 12 direct, one single, one double and one triple indirect pointer" is a routine operating-systems numerical; the OS labs had no file-system lab.
- **Decision:** `packages/shared/src/inode.ts` and `/lab/inode` under Operating systems, no AI and no internet. From the block size, pointer size and the number of each kind of pointer it shows pointers per block, the data blocks each level reaches and the largest file; a second card takes a file size and gives its data blocks, index blocks, the deepest pointer used and the disk reads to reach the last byte. One practice topic.
- **Honesty:** sizes are in binary units and the screen says so; a note appears when the pointer width, not the inode, is the real limit; the screen says real file systems add other limits.
- **Limits:** no FAT or extent-based allocation, no bitmap or free-list sizing, no directory lookups.

## ADR-077 · Eigenvalues and eigenvectors lab
- **Context:** eigenvalues and eigenvectors of 2×2 and 3×3 matrices are in every engineering maths paper; the maths labs had matrices, linear equations and numerical methods only.
- **Decision:** `packages/shared/src/eigen.ts` and `/lab/eigen` under Maths, no AI and no internet. It builds the characteristic equation from the trace, principal minors and determinant, finds the roots, and gives an eigenvector for every real eigenvalue in smallest whole-number form where one exists, with the trace and determinant check. Repeated, defective, singular and complex cases are named. One practice topic.
- **Honesty:** the screen says an eigenvector is fixed only up to a multiple, that values are rounded to 4 decimals, and that for a repeated eigenvalue a book may list a different pair of vectors. Complex eigenvectors are not shown, and the screen says so.
- **Limits:** numerical roots (snapped to exact values when they satisfy the equation), so no surds like (1 + √5)/2 in exact form; no 4×4, no diagonalisation matrix P, no Cayley–Hamilton inverse yet.

## ADR-076 · Multiplexer implementation lab
- **Context:** "implement F with a 4:1 or 8:1 multiplexer" is a standard digital logic question, answered with an implementation table.
- **Decision:** `packages/shared/src/mux.ts` and `/lab/mux` under Digital logic, no AI and no internet. For a function of 2 to 4 variables given as minterms and optional don't-cares, the student chooses which variable goes to the data inputs (or none, for a 2ⁿ:1 multiplexer) and sees the implementation table and each data input as 0, 1, the variable or its complement, with the reason. One practice topic; answers may be typed with a plain apostrophe.
- **Honesty:** the screen says books differ on which variable goes to the data inputs and that both choices work. Don't-cares are chosen to give a constant where possible, and that is written in the steps.
- **Limits:** one multiplexer only: no multiplexer trees, no decoder or ROM implementation, no circuit drawing.

## ADR-075 · DFT and FFT lab
- **Context:** the 4-point and 8-point DFT, the inverse DFT and the radix-2 FFT flow graph are routine signal-processing questions; the signals labs had convolution and Routh–Hurwitz only.
- **Decision:** `packages/shared/src/dft.ts` and `/lab/dft` under Signals and control, no AI and no internet. Three tabs: the N-point DFT (N up to 16, zero-padded) with every term for N ≤ 8, twiddle factors, magnitude and phase; the inverse DFT; and the radix-2 decimation-in-time FFT with bit-reversed input and every butterfly. One practice topic (4-point DFT values).
- **Honesty:** values are rounded to 4 significant figures and the screen says so; inputs are real numbers only, and for the inverse tab that limit is in the field label.
- **Limits:** no complex inputs, no decimation-in-frequency FFT, no circular convolution, no spectrum plot, no windowing.

## ADR-074 · Bellman–Ford and distance-vector routing lab
- **Context:** Bellman–Ford with negative edges and distance-vector routing tables are routine algorithms and networks questions; the graph labs had Dijkstra and Floyd–Warshall only.
- **Decision:** `packages/shared/src/bellman.ts` and `/lab/bellman` under DSA, no AI and no internet, reusing the graph reader from the Floyd–Warshall lab. Tab one: distances from a chosen source after every pass, each relaxation written out, the paths, early stopping and negative-cycle detection. Tab two: every router's table (distance and next hop) after each synchronous exchange round until nothing changes. One practice topic.
- **Honesty:** the screen says edges are relaxed in the order typed (the numbers after each pass depend on it, the final distances do not), and that the routing tab assumes simultaneous exchanges and no link failures, so count-to-infinity is not shown.
- **Limits:** no link-cost changes or failures, no poisoned reverse or split horizon, no link-state (OSPF) tab yet.

## ADR-073 · Synchronous counter design lab
- **Context:** designing a counter for a given sequence with D, T or JK flip-flops is a standard digital logic question and needs the state table, excitation table and one K-map per input.
- **Decision:** `packages/shared/src/counter.ts` and `/lab/counter` under Digital logic, no AI and no internet. It reuses the existing K-map minimiser for each flip-flop input, treats unused states as don't-cares, then works out where each unused state actually goes and reports whether the counter is self-starting or locks out. One practice topic (T inputs for one step).
- **Honesty:** the screen says that where two groupings are equally small a book may choose the other, which is also correct but can send unused states elsewhere.
- **Limits:** up to 4 flip-flops; no SR flip-flops, no asynchronous (ripple) counters, no circuit drawing, no timing diagram.

## ADR-072 · Topological sort and strongly connected components lab
- **Context:** topological ordering, cycle detection and strongly connected components are standard graph questions; the graph labs covered traversal, shortest paths and spanning trees only.
- **Decision:** `packages/shared/src/toposort.ts` and `/lab/toposort` under DSA, no AI and no internet. Three tabs on one typed directed graph (up to 10 nodes): Kahn's algorithm with the in-degrees after every pick, depth-first search with discovery and finishing times, and Kosaraju's two passes. A cycle is named instead of an order. One practice topic (Kahn's order on a six-vertex graph).
- **Honesty:** the screen says ties are broken by the smallest label and that other orders are equally correct; it says when the order is the only one. The practice question states the tie-break rule so it has one answer.
- **Limits:** the graph is typed as edges and not drawn; no Tarjan's algorithm, no condensation graph drawing, no count of all topological orders.

## ADR-071 · TCP congestion control lab
- **Context:** "find the congestion window in round n" for TCP Tahoe and Reno is a routine networks question; the networks labs had no transport-layer lab.
- **Decision:** `packages/shared/src/tcp.ts` and `/lab/tcp` under Computer networks, no AI and no internet. From a starting threshold, a number of rounds (up to 40) and a list of losses (round plus timeout or three duplicate ACKs) it shows the window and threshold in every round, with the reason for each change, for Tahoe or Reno. One practice topic.
- **Honesty:** the conventions are on screen: the window is in segments and starts at 1; slow start stops at the threshold; a loss sets the threshold to half the window, rounded down, never below 2; Reno continues from the new threshold after three duplicate ACKs, with a note that some books use threshold + 3.
- **Limits:** a textbook model only: no byte-level windows, receiver window, fast-recovery inflation, delayed ACKs, CUBIC or BBR, and no throughput formula.

## ADR-070 · B-tree lab
- **Context:** B-tree insertion and "find the order that fits a block" are standard DBMS indexing questions, and the DBMS labs covered only normalisation and transactions.
- **Decision:** `packages/shared/src/btree.ts` and `/lab/btree` under DBMS, no AI and no internet. Tab one inserts up to 24 keys into a B-tree of order 3 to 6 and shows the tree after every key, with each split and the key that moves up written out. Tab two works out the largest order of a B-tree node, a B+ tree internal node or a B+ tree leaf from the block, key and pointer sizes. One practice topic (the keys in the root after a run of insertions).
- **Honesty:** conventions are stated on screen: order m means at most m children; on an even split the left-middle key moves up, and other books' choices give a different but valid tree. Practice questions use only orders 3 and 5, where the middle key is never in doubt. The block-size answer is the largest that fits, with a note that some books then take one less.
- **Limits:** trees are shown as text, level by level, not drawn; no deletion, no B+ tree insertion and no search-cost (levels × block accesses) calculation yet.

## ADR-069 · Pipelining and speedup lab
- **Context:** pipeline speedup, stall CPI and Amdahl's law are routine computer organisation numericals; the subject had only Booth's multiplication and cache mapping.
- **Decision:** `packages/shared/src/pipeline.ts` and `/lab/pipeline` under Computer organisation, no AI and no internet. Three tabs: speedup, efficiency and throughput from stage delays, a latch delay and an instruction count; average CPI and speedup with a fraction of instructions stalling; Amdahl's law with its ceiling. One practice topic covering all three.
- **Honesty:** the assumption is written on screen: the non-pipelined time is the sum of the stage delays with no latches, and a question that gives its own non-pipelined time should use that instead. The stalls tab says it assumes equal stages.
- **Limits:** no pipeline timing diagram, no hazard detection on a typed instruction sequence, no forwarding or branch prediction model yet.

## ADR-068 · String matching (KMP) lab
- **Context:** the KMP prefix table is a standard algorithms exam question, and the DSA labs had nothing on strings.
- **Decision:** `packages/shared/src/strmatch.ts` and `/lab/strmatch` under DSA, no AI and no internet. From a text and a pattern it builds the prefix (LPS) table with a reason for every entry, runs the search with each mismatch and shift written out, marks every match (overlapping ones too) under the text, and counts character comparisons against the naive method. One practice topic (the prefix table of a 6 to 8 character pattern, typed as a list).
- **Honesty:** positions are counted from 0 and the screen says so; it also says that books name and index this table differently (π, failure function, a shifted "next" table).
- **Limits:** 16-character patterns and 60-character texts, so the tables fit a phone; no Rabin–Karp, Boyer–Moore or Z-algorithm yet.

## ADR-067 · RSA and Diffie–Hellman lab
- **Context:** RSA key generation, encryption and the Diffie–Hellman shared key are routine numericals in network security and cryptography papers, and the app had no security content in the lab.
- **Decision:** `packages/shared/src/crypto.ts` and `/lab/crypto` under Computer networks, no AI and no internet. Four tabs: RSA (n, φ, the check on e, d by extended Euclid, encrypt, decrypt back), Diffie–Hellman (both public values and the shared key, with whether g is a primitive root), a power mod n by square-and-multiply bit by bit, and a modular inverse by the extended Euclidean algorithm line by line. One practice topic (find d, find the ciphertext, or find the Diffie–Hellman key).
- **Honesty:** the screen and the RSA result both say the numbers are for learning only and must not be used to protect real information; a non-prime p is refused with its factors, and an e that shares a factor with φ is refused with that factor. It runs entirely on the device and sends nothing anywhere.
- **Limits:** primes up to 3000 and moduli up to 9,000,000 (exact in ordinary floating-point arithmetic, checked against big-integer arithmetic in the tests); messages are numbers, not text; no padding, signatures, ElGamal, elliptic curves or symmetric ciphers yet.

## ADR-066 · Channel capacity and sampling lab
- **Context:** the Shannon and Nyquist bit-rate numericals and the PCM bit rate are asked in every computer networks and communication paper, and the networks labs had nothing on the physical layer.
- **Decision:** `packages/shared/src/comm.ts` and `/lab/capacity` under Computer networks, no AI and no internet. Three tabs: Shannon capacity from bandwidth and signal-to-noise ratio (as a power ratio or in dB, with the conversion shown), the Nyquist maximum bit rate for a noiseless channel from bandwidth and signal levels, and the PCM bit rate from the highest frequency and the number of quantisation levels. Bandwidths accept Hz, kHz, MHz and GHz. Every answer comes with numbered steps. One practice topic (a Shannon, Nyquist or PCM bit rate in kbps).
- **Honesty:** a level count that is not a power of 2 is worked with the exact logarithm and a note says so; PCM rounds the bits per sample up and also gives the 6.02n + 1.76 dB quantisation signal-to-noise ratio; a unit that is not a frequency ("3 kbps") is refused by name rather than guessed; the Shannon result is described as an upper limit, not a rate a real modem reaches.
- **Limits:** no noise power from N₀ and bandwidth, no Eb/N₀, no line coding or modulation (baud against bit rate) yet.

## ADR-065 · Floyd–Warshall lab
- **Context:** the graph labs had single-source shortest paths (Dijkstra) and spanning trees, but the all-pairs matrix question was not covered, and nothing accepted directed or negative edges.
- **Decision:** `packages/shared/src/floyd.ts` and `/lab/floyd` under DSA, no AI and no internet, with its own small parser for directed edges (A->B 3) and an option to make every edge two-way. It shows D⁰ and the matrix after each intermediate node with the cells that got smaller marked and each improvement written out, the final matrix, and the path and distance between any two chosen nodes. One practice topic (a shortest distance on a 4-node directed graph whose best route has at least one stop).
- **Honesty:** a negative cycle is detected from a negative diagonal entry and reported as "no shortest paths", with the path finder removed, instead of showing the matrix as if it were distances; the screen notes that a different node order changes the stages but not the final matrix.
- **Limits:** 6 nodes (so the matrices fit a phone) and whole-number weights; no predecessor matrix display or Johnson's algorithm yet.
- **Added later the same day:** Warshall's transitive closure of the same graph (`transitiveClosure`), shown as a 0/1 matrix with the pairs the closure adds and whether the graph is strongly connected. The convention is stated on screen: paths of one or more edges, so a 1 on the diagonal means the node is on a cycle; books that put 1 on the whole diagonal are mentioned.

## ADR-064 · Huffman coding lab
- **Context:** Huffman coding is the standard greedy-algorithm numerical in algorithms and in information theory papers.
- **Decision:** `packages/shared/src/huffman.ts` and `/lab/huffman` under DSA, no AI and no internet. From a table of symbols and frequencies (or probabilities), or from a typed message that is counted, it lists every merge, gives each symbol its code, the total bits, the average per symbol, the cost of a fixed-length code, the saving and the entropy, and shows the encoded message. One practice topic that asks for the total bits, which does not depend on how ties are broken.
- **Honesty:** the tie rule is stated, and the screen tells the student to compare code lengths and the total with their own answer rather than the bit patterns, because another tie rule gives different but equally correct codes.
- **Limits:** 12 symbols; no tree drawing, decoding, or adaptive or canonical Huffman codes yet.

## ADR-063 · Fluid mechanics lab
- **Context:** mechanical, civil and chemical students meet pipe-flow and Bernoulli numericals in the same year as thermodynamics; neither was covered.
- **Decision:** `packages/shared/src/fluid.ts` and `/lab/fluid`, grouped with thermodynamics as the subject "Thermodynamics and fluids", no AI and no internet. Pipe flow: from density, viscosity (preset fluids fill both), diameter, length and either velocity or discharge, it gives the Reynolds number and regime, the Darcy friction factor, head loss, pressure drop and friction power. Bernoulli: continuity velocities at two sections and the pressure at the second from diameters, discharge, P₁ and two heights. Two practice topics.
- **Honesty:** the turbulent friction factor is the Blasius smooth-pipe formula and the screen says so, says when Re is beyond its range and points to the Moody chart for rough pipes; in the transitional range the screen says no formula is reliable; a Bernoulli result below a perfect vacuum is flagged as impossible rather than presented as an answer; the Darcy-versus-Fanning convention is stated.
- **Limits:** no pipe roughness (Colebrook or Moody), minor losses, pipes in series or parallel, venturi or orifice coefficients, or open-channel flow yet.

## ADR-062 · Thermodynamics lab
- **Context:** mechanical, chemical and first-year students had beams and Mohr's circle but nothing for thermodynamics, where gas-process and cycle-efficiency numericals are in every paper.
- **Decision:** `packages/shared/src/thermo.ts` and `/lab/thermo`, a 14th subject, no AI and no internet. Gas process: for air, nitrogen, oxygen, carbon dioxide or helium, from the mass, P₁, T₁ and one property of the final state, the isothermal, isobaric, isochoric, reversible adiabatic and polytropic processes give both states, work, heat, ΔU, ΔH and ΔS with the working and a P–V sketch. The final-state choices that a process cannot use are removed. Cycle efficiency: Carnot (with the refrigerator and heat pump COP), air-standard Otto and Diesel. Two practice topics.
- **Honesty:** the sign convention and the assumptions (closed system, ideal gas, constant specific heats, reversible processes) are on the screen; the sketch is labelled as showing the shape only; cycle results are labelled air-standard, with a note that a real engine is well below them.
- **Limits:** kelvin and kPa only; no steam tables, open-system (steady-flow) work, variable specific heats, dual cycle, Brayton or Rankine cycle yet.

## ADR-061 · Link delays and sliding window lab (computer networks)
- **Context:** the networks labs covered subnetting, CRC and Hamming codes, but not the data link numericals on delay and ARQ efficiency.
- **Decision:** `packages/shared/src/netflow.ts` and `/lab/netflow`, no AI and no internet. From a frame size, bit rate, distance and signal speed (typed with units such as 125 bytes, 10 Mbps, 2000 km, 2e8 m/s) it gives transmission time, propagation time, a = Tp/Tt, the efficiency and throughput of stop-and-wait, Go-Back-N and Selective Repeat for a typed window, the sequence-number bits each needs, the window that fully uses the link, and the CSMA/CD minimum frame. One practice topic.
- **Honesty:** the model (no lost frames, negligible acknowledgements, no processing delay) is stated on the screen with the correction for an error probability; an efficiency above 100% is capped and explained; kb and Mb are stated to be decimal.
- **Limits:** no error probability input, piggybacking, queueing or multi-hop store-and-forward delay, and no token ring or ALOHA throughput yet.

## ADR-060 · Minimum spanning tree lab
- **Context:** the graph lab had traversals and Dijkstra but no spanning trees, which are asked alongside them in every algorithms course.
- **Decision:** `packages/shared/src/mst.ts` and `/lab/mst` under DSA, no AI and no internet, reusing the typed-graph parser of the graph lab. Kruskal: the sorted edge list, then one frame per edge with the reason it is taken or skipped (cycle), plus a table of every edge and its decision. Prim: from a chosen start, every edge leaving the tree is listed and the cheapest is taken. The graph is drawn with taken, skipped and undecided edges told apart by line style as well as colour. One practice topic (total weight on a random connected 5-node graph with distinct weights).
- **Honesty:** a graph that is not connected is reported as having no spanning tree (Kruskal shows the forest it found, Prim only the part it could reach); the screen says that equal weights can give more than one tree with the same total, and that ties are broken alphabetically.
- **Limits:** undirected graphs of up to 12 nodes and 30 edges; weights of 0 or more only, because the shared parser was written for Dijkstra and its message for a negative weight still mentions Dijkstra. No union–find forest drawing, Borůvka or second-best tree.

## ADR-059 · Dynamic programming lab
- **Context:** filling a DP table by hand is one of the most common algorithm questions in exams and placement tests, and no lab covered it.
- **Decision:** `packages/shared/src/dp.ts` and `/lab/dp` under DSA with four tabs, no AI and no internet: longest common subsequence (table, traceback, one LCS), 0/1 knapsack (table, which items are taken and why), edit distance (table and one shortest list of edits) and matrix-chain multiplication (cost and split tables, every candidate split written out, the best order in brackets). Cells on the traceback are marked with a dot in the text table, so the mark does not depend on colour. Four practice topics.
- **Honesty:** the LCS screen says that a tie can be broken the other way to give a different subsequence of the same length; the knapsack screen says the method is for whole items only; the edit list is called "one shortest list", not the only one.
- **Limits:** strings up to 12 characters, 8 items, capacity 30, 7 matrices. No fractional knapsack, longest increasing subsequence, coin change, Floyd–Warshall or optimal BST yet.

## ADR-058 · Hashing, heap and AVL tree labs (data structures)
- **Context:** the data structures labs covered sorting, searching, graphs, binary search trees, expressions and recurrences, but not hashing or heaps, which are in every DSA syllabus and placement test.
- **Decision:** `packages/shared/src/dslab.ts`, and `avl.ts`, screens `/lab/hashing`, `/lab/heap` and `/lab/avl` under DSA, no AI and no internet. AVL: values inserted one at a time, the balance factor shown above every node, the first unbalanced node named with its case (LL, RR, LR, RL), and every single rotation as its own step, with the height compared against a plain binary search tree. Hashing: keys inserted in order with h(k) = k mod m using separate chaining, linear probing, quadratic probing or double hashing, with the probe sequence and collision count of every key, the final table, the load factor and the average probes of a successful search. Heaps: bottom-up build of a max-heap or min-heap, insert (sift up) and remove-root (sift down), one swap per step, drawn as a tree and as an indexed array. Three practice topics: the slot a colliding key lands in, the array after build-heap, and the level order of an AVL tree after insertions that need at least one rotation.
- **Honesty:** the second hash is stated on the screen (h₂(k) = R − (k mod R), R the largest prime below m) with a note that another course convention gives other slots; a key that finds no free slot is listed as not inserted, and the screen says whether the table was really full or the probe sequence simply never reached a free slot; quadratic probing in a non-prime table carries a warning.
- **Limits:** only the division hash; no deletion with tombstones, rehashing, or search for an absent key. The heap drawing holds 15 values (four levels) so that it stays readable on a phone; no heap sort animation or decrease-key yet. AVL: insertion only (no deletion), 15 values, duplicates skipped.

## ADR-057 · Signals and control labs: Routh–Hurwitz and discrete convolution
- **Context:** electronics, electrical and instrumentation students had only the circuits labs. The Routh array and discrete convolution are the two most mechanical numericals in control systems and signals and systems.
- **Decision:** `packages/shared/src/signals.ts`, screens `/lab/routh` and `/lab/convolution`, new subject "Signals and control", no AI and no internet. Routh: the array for a polynomial up to degree 10, a zero in the first column handled with ε, a row of zeros handled with the auxiliary polynomial and its derivative, the verdict (stable, unstable with the count of right half-plane roots, or marginal), and the roots found numerically (Durand–Kerner) as a check. Convolution: sequences that can start at any n, every output sample written as its sum of products, the multiplication table, the position of n = 0 marked, and the sum check. Two practice topics (20 in all).
- **Honesty:** with ε in the table, elements that grow without limit are shown as +∞ or −∞ with a note that only their sign matters, instead of a huge meaningless number; a row of zeros with no sign change is called "marginally stable at best" because repeated imaginary roots would make it unstable; the roots are labelled as a numerical check, not the exam method.
- **Limits:** no gain-range (K) problems, root locus, Bode plots, circular convolution, DFT or z-transform yet.

## ADR-056 · Memory management lab (operating systems)
- **Context:** the OS labs covered CPU scheduling, page replacement, Banker's algorithm and disk scheduling, but not the memory-management numericals that sit beside them in every syllabus.
- **Decision:** `packages/shared/src/memlab.ts` and `/lab/memory` with three tabs, no AI and no internet. Allocation: first, best, worst and next fit over typed hole and process sizes, with shrinking holes or fixed partitions, the reason for every placement, the free list at the end, and all four algorithms compared. Paging: page-number, offset and frame bits, page and frame counts, minimum page-table size, and a logical address translated through a typed page table. TLB: effective access time for a single-level page table. Three practice topics (18 in all).
- **Honesty:** a waiting process is labelled external fragmentation only when the total free memory would have been enough; a page marked "not in memory" gives a page fault and an address beyond the table is called invalid, instead of a made-up physical address; the TLB model (one extra access on a miss, no page faults) is stated on the screen.
- **Limits:** no compaction, buddy system, segmentation, multi-level or inverted page tables yet.

## ADR-055 · Mohr's circle lab
- **Context:** a second lab for mechanical and civil students after beams; principal stresses are a standard numerical in mechanics of solids.
- **Decision:** `packages/shared/src/mohr.ts` and `/lab/mohr`, no AI and no internet. Plane stress σx, σy, τxy and an optional plane angle. Output: centre and radius, σ1 and σ2 with their planes, maximum in-plane shear and its plane, the stresses on the chosen plane, the circle drawn with the reference points and a text legend, and the working. A 15th practice topic (σ1, σ2 or maximum shear).
- **Honesty:** the sign conventions are stated on the screen (tension positive, τ drawn downward on the circle); when both principal stresses have the same sign the screen adds that the largest shear in the material is out of the plane, which the in-plane circle alone would hide; equal stresses with no shear are reported as "every direction is principal" instead of an arbitrary angle.
- **Limits:** plane stress only (no 3-D state, strain rosettes or failure theories yet).

## ADR-054 · AC circuits lab (electrical and electronics)
- **Context:** the Circuits subject had only DC resistor networks. Single-phase RLC circuits are a standard numerical in basic electrical engineering for every branch.
- **Decision:** `packages/shared/src/ac.ts` and `/lab/ac`, no AI and no internet. Series or parallel R, L and C (any of them may be absent) on an RMS supply at one frequency. Values are typed with prefixes (`100 mH`, `100 uF`, `4.7 k`, `1 kHz`). Output: reactances, impedance, current, phase angle, power factor with lagging/leading, P, Q and S, element voltages or branch currents, resonant frequency, Q factor and bandwidth, a phasor diagram with a text legend, and the working. A 14th practice topic (series AC circuits: current, impedance or power factor, marked within about 0.6%).
- **Honesty:** ideal elements are stated on the screen; the two singular cases (no resistance exactly at resonance) are refused with the physical reason instead of showing infinity or zero.
- **Limits:** one frequency at a time (no frequency sweep plot), no series-parallel combinations, no three-phase.

## ADR-053 · Lab practice: generated numericals marked on the device
- **Context:** the labs show the working for numbers the student types, which helps understanding but is not practice. The product loop needs Practise after Understand, and a solver that only shows answers is what other apps already do.
- **Decision:** `packages/shared/src/labPractice.ts` builds random exam-style questions in 13 topics across 7 subjects (CPU scheduling, page replacement, disk scheduling, subnetting, CRC, Booth, cache bits, cache misses, two's complement, base conversion, infix to postfix, binomial probability, beam reactions and bending moment). The answer and the working come from the same engines as the Lab screens, so there is no AI and nothing to hallucinate. Same topic and seed give the same question. `/lab/practice`: choose topics or a mix, 5 questions, type the answer, optional hint (method only), marked at once with the working and a link to that lab.
- **Marking:** numbers within a stated tolerance (exact for counts; 0.01 for averages; 4 decimal places for probabilities), fractions and trailing units accepted; text answers ignore spacing and case; fixed-width bit patterns keep their leading zeros. Text that cannot be read as an answer is not marked at all.
- **Learning record:** every marked answer is Knowledge DNA evidence (source `practice`, with the topic's difficulty and whether a hint was used); "show the answer" counts as missed. A finished set gives the ordinary +10 session XP once (idempotent key `labpractice:<seed>`, daily cap applies). Nothing is awarded per correct answer, so guessing cannot farm XP.
- **Adaptive (added the same day):** the setup screen shows the student's mastery of each topic they have tried (the ordinary Knowledge DNA formula; "not enough answers yet" below 3 answers, never 0%) and a "Practise my weakest topics" set: measured topics below 80%, lowest first, then tried-but-unmeasured topics. Topics never tried are not guessed at.
- **Part of the daily loop (added the same day):** a finished set logs the time actually spent (1 to 30 minutes) as a study session, so it counts towards the weekly goal and the streak; "Solve 3 lab practice questions" fills a spare daily-mission place before the tutor question, counted from today's practice evidence. Finishing the same set twice logs nothing twice (the XP event key guards it).
- **Limits:** one attempt per question; no timed mode; topics limited to those with a single checkable answer.

## ADR-052 · Beam lab: the first lab for mechanical and civil students
- **Context:** the spec asks for other engineering branches through configurable subjects; until now every lab was for computer science, maths or electronics. Shear force and bending moment diagrams are a first-year question in mechanics of solids and structural analysis, and fully mechanical.
- **Decision:** `packages/shared/src/beam.ts` and `/lab/beam` under a new subject "Mechanics and structures", no AI and no internet. Simply supported beams (supports anywhere, so overhangs work) and cantilevers fixed at either end; point loads, uniform loads, linearly varying loads and couples typed one per line. Output: reactions with the moment equation written out, a sketch of the beam, both diagrams, values just left and right of every section, the largest sagging and hogging moments and shear, zero-shear points and points of contraflexure. Shear and moment are evaluated exactly from the loads at any x; only the zero crossings are found numerically (bisection).
- **Honesty:** only statically determinate beams are offered (no fixed-fixed, propped or continuous beams), the sign conventions are stated on the screen, and self-weight is not assumed.
- **Limits:** no deflection, stresses or section properties yet; units are fixed to kN and m in the labels.

## ADR-051 · Computer organisation labs: Booth's multiplication and cache mapping
- **Context:** two of the most common numerical questions in computer organisation and architecture are "multiply with Booth's algorithm, showing the registers" and "find the tag, index and offset bits, then count hits and misses". Both are mechanical, so they are done on the device with no AI.
- **Decision:** `packages/shared/src/coa.ts`, screens `/lab/booth` and `/lab/cache`, new subject "Computer organisation" in the Lab list. Booth: n-bit two's complement (2 to 16 bits, the fewest that fit by default), A, Q and Q₋₁ after every add, subtract and arithmetic shift. Cache: sizes typed as `64 KB`, `4 GB`, `16` or `2^20`; direct, 2/4/8-way and fully associative; the working for every field; tag directory size; an address split in binary; a run of byte addresses or block numbers with LRU or FIFO replacement, the hit ratio and the final contents.
- **Honesty:** the most negative multiplicand is refused with the reason (it cannot be negated in that width) instead of giving a wrong product; sizes that are not powers of 2 are refused with the reason; the last valid answer stays on screen while a mistake is corrected.
- **Limits:** no restoring/non-restoring division, no modified (radix-4) Booth, no multi-level caches, write policies or access-time formulas yet.

## ADR-050 · Transactions lab (DBMS): serializability and recoverability of a schedule
- **Context:** "is this schedule conflict serializable / view serializable / recoverable?" is a standard DBMS exam question decided by a mechanical method (precedence graph, read-from relation, commit order).
- **Decision:** `packages/shared/src/txn.ts` and `/lab/transactions`, no AI and no internet. A schedule is typed as `R1(A) W2(A) C1 A2`. The screen shows it as a table with one column per transaction; the precedence graph with the pair of operations behind every edge; a cycle, or the equivalent serial orders; view serializability by comparing initial reads, read-from pairs and final writes against every serial order (at most 6 transactions, 720 orders), naming the blind writes when a schedule is view but not conflict serializable; and the strongest of strict / cascadeless / recoverable with the operation that breaks each stronger class.
- **Honesty:** recoverability depends on commit order, so without commits the screen says "not classified" and asks for them instead of guessing; aborted transactions are left out of the serializability tests and the screen says so; an operation after its own transaction's commit is refused.
- **Limits:** no lock-based protocols (2PL), timestamps or deadlock detection yet.

## ADR-049 · Automata lab: string trace, subset construction and DFA minimisation on the device
- **Context:** converting an NFA to a DFA and minimising a DFA are standard theory-of-computation exam problems with a mechanical method and many places to slip (a missed ε-closure, a forgotten dead state, an unreachable state kept).
- **Decision:** `packages/shared/src/automata.ts` and `/lab/automata`, no AI and no internet. A machine is typed as text (one transition per line, `start:` and `accept:` lines, `eps` for ε). The screen says whether it is a DFA, NFA or ε-NFA and why, shows the transition table, traces a string as the set of possible states after each symbol, builds the equivalent DFA by subset construction (states named A, B, C… with a legend, each δ step listed, the dead state named), and minimises by partition refinement showing every round.
- **Honesty:** minimisation first removes unreachable states and adds a named trap state to a partial DFA, and says so; a missing start line is allowed but the assumption is shown; a DFA with more than 32 states is refused rather than shown truncated.
- **Verification:** for three machines, every string up to length 7 is run through the NFA, its DFA and the minimised DFA, and the three must agree; the textbook six-state DFA minimises to three with the expected rounds.
- **Limits:** no regular-expression conversion, no pushdown automata or Turing machines, no drawn state diagram (tables only).

## ADR-048 · Statistics and probability labs: the working, exact where it can be
- **Context:** probability and statistics is a core paper in every engineering branch; the standard problems (mean and standard deviation, correlation and regression lines, binomial/Poisson/normal probabilities, Bayes' theorem) are arithmetic with a fixed method, where the marks are for the working.
- **Decision:** `packages/shared/src/statlab.ts` and two lab screens, no AI and no internet.
  - `/lab/statistics`: summary of typed data (mean, median, mode, range, population and sample variance and standard deviation, quartiles) with each step; Pearson's r, both regression lines, a prediction with an extrapolation warning, and the table of sums.
  - `/lab/probability`: binomial and Poisson (P(X = k), ≤, ≥, mean, variance; computed in logarithms so n = 1000 does not overflow; C(n, k) exact in BigInt), normal probabilities by standardising (Φ from an erf series with a continued fraction for the tails, checked against table values to 9 places), and Bayes' theorem for up to 8 cases in **exact fractions** (reusing the BigInt fractions of ADR-044), accepting 0.3, 3/10 or 30%.
- **Honesty:** population and sample formulas are both shown and labelled, since using the wrong one is the usual mistake; the quartile method is stated because textbooks differ; r is "not defined" (not 0) when a variable does not vary; "correlation does not show cause" is on the screen; priors that do not add up to 1 are refused with their actual sum; tiny probabilities switch to scientific form instead of showing 0.
- **Limits:** no grouped-frequency data, hypothesis tests or other distributions yet.

## ADR-047 · Grammar lab (compiler design): FIRST, FOLLOW and LL(1) on the device
- **Context:** FIRST and FOLLOW sets and the LL(1) table are the most common compiler-design exam problems, and small slips (a missed ε, a missed FOLLOW through a vanishing suffix) are easy for people and language models alike.
- **Decision:** `packages/shared/src/grammar.ts` and `/lab/grammar`, no AI and no internet. Fixed-point computation of nullable, FIRST and FOLLOW; the predictive table with every conflict named as FIRST/FIRST or FIRST/FOLLOW and explained; detection of left recursion (direct or through other nonterminals) and of alternatives needing left factoring; one-tap left-recursion removal (standard substitution method) and left factoring that rewrite the grammar in the box; a table-driven parse of an input string with stack, remaining input and action.
- **Reading the grammar:** written with spaces, words (`id`, `while`) and punctuation runs stay whole; written with no spaces at all (`S->aSb`), each character is a symbol. The screen always shows how it read the grammar ("nonterminals …; terminals …") so a misreading is visible. An upper-case symbol with no production is refused rather than silently treated as a terminal.
- **Honesty:** left-recursion removal is re-checked and refused with a reason where the standard method does not apply (recursion through ε-productions, or a nonterminal with no non-recursive alternative); parsing is offered only when the table has no conflicts; the dangling-else example shows a grammar that stays non-LL(1) after factoring.
- **Limits:** LL(1) only (no LR/SLR tables yet); 20 nonterminals, 60 productions.

## ADR-046 · Expression and recurrence labs: the stack trace and the deciding comparison, on the device
- **Context:** infix-to-postfix conversion, postfix evaluation and the master theorem are standard data-structures and algorithms exam questions where the marks are for the working (the stack after each symbol; which case applies and why).
- **Decision:** `packages/shared/src/exprlab.ts` and two lab screens, no AI and no internet.
  - `/lab/expression`: shunting-yard with the stack and output recorded after every symbol; prefix and the fully bracketed form come from the expression tree built from the postfix (so the three forms cannot disagree); numbers are also evaluated. Typed postfix or prefix is evaluated with its stack trace (prefix scanned from the right) and converted to the other forms. `^` groups from the right; `* / %` before `+ -`.
  - `/lab/recurrence`: the extended master theorem for T(n) = a·T(n/b) + Θ(n^k log^p n) (three cases, with the p > −1, p = −1, p < −1 sub-cases) and subtract-and-conquer T(n) = a·T(n − b) + Θ(n^k), each showing the comparison that decides the case.
- **Honesty:** unary minus is refused with a way to write it instead of being guessed; expressions with names are converted but not evaluated; the recurrence screen says which shapes it does not cover (unequal splits, Fibonacci) instead of giving an answer for them.
- **Verification:** conversions are checked against textbook answers, and for several expressions the postfix, prefix, tree and re-converted bracketed form are compared with each other and with the value computed directly.

## ADR-045 · Attendance tracker and grade book: exact arithmetic, the college's rule stays the college's
- **Context:** Indian engineering colleges commonly require a minimum attendance (often 75%) per subject, and report results as SGPA/CGPA on a 10-point credit system. Students work both out by hand or in separate apps. Both are plain arithmetic, so they belong on the device, not in a language model.
- **Decision:** `packages/shared/src/academics.ts` plus two screens, no AI and no internet.
  - `/attendance`: one card per subject with Present / Absent (one-step undo), current percentage, and the exact number of classes that can be missed, or must be attended in a row, to stay at the required percentage. All comparisons are in whole numbers (`attended × 100 ≥ target × total`), never floating-point percentages, and a test checks every case up to 40 classes for off-by-one errors. When the student gives the classes left this term, it also says how many of those can be missed, or says plainly that the requirement can no longer be met.
  - `/grades`: a semester is entered course by course (credits and a letter grade O/A+/A/B+/B/C/P/F, or grade points 0–10 typed directly) or as the SGPA and credits from a marksheet. Shows the working, the CGPA (from unrounded grade points, not from rounded SGPAs), a percentage by a rule the student picks (× 9.5, (CGPA − 0.75) × 10, × 10), and the SGPA needed next semester for a target CGPA, including "out of reach" with the highest reachable value.
- **Storage:** two synced collections, `attendance` and `semesters` (additive migration `20261208120000_attendance_grades_sync.sql`), under the same row level security as other study records. The percentage rule is a device setting.
- **Honesty:** grade scales, rounding, percentage conversion and attendance rules (per subject or overall, medical leave) differ between universities; both screens say so and call the result a calculator, not an official record. No "safe to bunk" encouragement: the wording is about staying above the requirement.
- **Consequences:** no timetable, so classes are marked by hand; no per-date history (only counts and one-step undo), which keeps the record small and private.

## ADR-044 · Engineering-maths lab: exact linear algebra and numerical methods with a safe f(x)
- **Context:** linear systems and numerical methods are in the maths syllabus of every engineering branch (not only computer science), and exams mark the working: row operations, iteration tables. Language models make arithmetic slips in exactly these tables.
- **Decision:** two lab screens backed by `packages/shared/src/mathlab.ts`, no AI and no internet.
  - `/lab/linear`: equations typed naturally (`2x + 3y - z = 5`, terms on either side) or as an augmented matrix; Gauss–Jordan elimination in **exact fractions (BigInt)** so there is no rounding; classifies one / none / infinitely many solutions with rank A and rank [A | b], writes the general solution with free parameters, and lists every row operation with the matrix after it. Inverse and determinant of a square matrix (up to 5×5) by the same elimination.
  - `/lab/numerical`: the student types f(x) (or f(x, y)); a small recursive-descent parser builds a tree that is evaluated directly (**no eval, no generated code**). Roots by bisection, regula falsi, Newton–Raphson and secant with the iteration table; Newton–Raphson shows f′(x) found by **symbolic differentiation** of the tree. Integration by trapezoidal, Simpson 1/3 and 3/8 with the table of ordinates and the substituted formula, plus a fine-grid value for comparison. First-order ODEs by Euler, modified Euler and RK4 with k₁…k₄.
- **Honesty:** each method refuses inputs it cannot handle and says why (no sign change, odd n for Simpson 1/3, f′ = 0, a point where f is undefined, non-whole number of steps); a run that does not settle in 50 steps is labelled "Did not settle"; values are shown to 6 decimals while the working keeps full precision.
- **Verification:** the symbolic derivative is compared with a numerical derivative for 18 functions, and its printed form is parsed back and compared; solutions of a 4×4 system are substituted back exactly.
- **Not covered:** complex roots, systems of non-linear equations, interpolation, eigenvalues, higher-order ODEs, degrees mode.

## ADR-043 · Focus timer: wall-clock state, honest logging, nothing starts by itself
- **Context:** students already use separate Pomodoro apps while studying; inside Learnivo the time can count towards the weekly goal, link to a planner task and lead to a next action. The specification asks that engagement reward learning, not screen time, with no coercive mechanics.
- **Decision:** `/focus` (Home quick tools and All tools). Presets 25/5, 50/10, 15/3 or custom (focus 5–120 min, break 1–30). Optional label or a planner task.
  - **State** is a small object in local settings (`settings.focus`) with the wall-clock end time, so the timer is right after a reload, a locked phone or the app being closed. `advance(timer, now)` in `packages/shared/src/focus.ts` is pure and safe to call any number of times; Home and the focus screen call it.
  - **Logging rules** (shown on the screen): a period that runs to the end is logged in full as a `focus` study session and, from 15 minutes, earns the existing "learning session" +10 XP once (event key `focus:<id>`, inside the existing 6-a-day cap). Ending early logs whole minutes done from 5 up, with no XP. Paused time and breaks are never counted.
  - **No auto-chaining:** after the break the timer waits ("Nothing starts by itself"). No streak pressure, no sounds, no penalties.
  - **Task link:** a task finished from the result card is marked done without logging its estimate again (`setTaskDone(..., { timeAlreadyLogged: true })`).
  - **Notification** at the end of a period only on the phone app and only if the student has already turned reminders on; the web says to keep the tab open.
- **Not synced:** the running timer stays on the device; the logged sessions sync like all study sessions (no migration needed, session kinds are not constrained in the database).
- **Not covered:** background sound, lock-screen controls, blocking other apps, a floating timer on other screens.

## ADR-042 · Digital-logic lab: Boolean simplifier with K-map, and number systems
- **Context:** K-map simplification and base/two's-complement/IEEE 754 conversions are standard digital-logic and computer-organisation questions with exact answers; general AI assistants regularly produce a non-minimal or simply wrong expression.
- **Decision:** two more lab screens backed by `packages/shared/src/digital.ts`, no AI and no internet.
  - `/lab/kmap`: input as an expression (AND by adjacency or dot, + OR, ' or ! NOT, ^ XOR, brackets; up to 4 variables) or as minterms with don't-cares (2–4 variables; cells can be tapped 0 → 1 → X). Prime implicants by Quine–McCluskey, essential groups named with the cell that makes them essential, the rest chosen by exhaustive search for the fewest groups then fewest literals. Shows the simplest SOP and POS, the map in Gray-code order with a selectable group, the working and the truth table.
  - `/lab/numbers`: conversion between bases 2, 8, 10 and 16 including fractions (repeated division and multiplication shown; a non-ending fraction is marked … after 12 digits); two's complement in 4/8/16/32 bits with one's complement and sign-magnitude, and reading a pattern back; IEEE 754 single precision with sign, exponent and fraction and the stored value when the input is not exactly representable.
- **Verification:** the simplifier is checked against all 256 three-variable functions and several hundred four-variable ones with don't-cares by reading its own SOP and POS answers back through the expression parser.
- **Limits stated:** when several answers are equally simple the lab shows one of them; 5+ variables, multi-output minimisation and double precision are not covered.
- **Accessibility:** map cells are buttons named "Cell 5: 1, in group BD"; the minterm number and group dot are decoration layered on top, so the button's name matches its visible text (axe label-content-name-mismatch).

## ADR-041 · Computer-networks lab: subnetting, CRC and Hamming code on the device
- **Context:** subnetting, CRC and Hamming-code numericals are in every computer-networks paper. They are pure arithmetic, where a language model's slip (one wrong bit, one wrong block boundary) ruins the answer.
- **Decision:** two lab screens backed by `packages/shared/src/netlab.ts`, no AI and no internet.
  - `/lab/subnet`: any IPv4 address with a prefix or a mask → network, broadcast, host range, masks, class, kind (private, loopback, link-local, …), the AND shown in the octet where the network part ends, and the block-size shortcut; **equal subnets** (borrowed bits, at most 64 listed); **VLSM** by hosts needed, largest first, with spare addresses and what is left over.
  - `/lab/errors`: **CRC** for sender and receiver with the modulo-2 long division laid out as on paper, generator typed as bits or as a polynomial; **Hamming code** encoding for 1–16 data bits and single-bit correction, with even or odd parity.
- **Two textbook conventions:** Hamming position 1 can be on the left (Tanenbaum, most GATE questions) or on the right (Forouzan). The screen offers both rather than choosing one silently.
- **Honesty:** CRC "no error detected" is stated as not being a proof of no error; the Hamming screen says that two wrong bits make it "correct" an innocent bit; /31 and /32 are explained instead of showing a negative host count.
- **Not covered:** IPv6, supernetting/route summarisation, checksum, extended Hamming (double-error detection).

## ADR-040 · Normalisation lab (DBMS) is worked out on the device
- **Context:** candidate keys, closure, minimal cover, "which normal form is this relation in" and decomposition are asked in every DBMS exam, and language models often get them wrong (a missed key, a wrong form). These have exact answers.
- **Decision:** `/lab/normalisation` uses pure functions in `packages/shared/src/dblab.ts`, no AI and no internet. Up to 10 attributes and 20 dependencies, so candidate keys are found by trying every subset (simple and certainly right at this size). It shows: every candidate key, prime and non-prime attributes, the highest normal form with the dependency that breaks the next one, closure of any set with one line per dependency used, a minimal cover with the reason for each removal, 3NF synthesis, and BCNF decomposition which names any dependency it loses.
- **Limits stated in the product:** values are assumed atomic (1NF is not checked); 4NF/5NF and multivalued dependencies are not covered; a relation can have more than one valid minimal cover or BCNF decomposition and the lab shows one.

## ADR-039 · Past-paper analyser: AI lists the questions, code does the counting
- **Context:** before every exam, students in India work through previous years' question papers ("PYQs") by hand to guess what matters. No general assistant does this reliably: asked for "important topics" it answers from general knowledge, not from the student's own university papers.
- **Decision:** `/papers` (All tools → Past-paper analyser). The student names a subject and picks up to 8 documents from their library that are question papers (PDF, pasted text, or photos read by "Scan pages"). Each paper is one request to `POST /api/ai/paper`, which only lists the questions with a topic name, the printed marks and the exam session. Then, on the device:
  - **Grounding:** a question is kept only when at least 70% of its content words are in that paper's text (`groundedQuestions`); the rest are left out and the count is shown ("1 left out (not found in the text)").
  - **Counting** (`analysePapers`): topics are merged by a normalised name (case, punctuation, "and"/"&", plural endings), ranked by number of papers that asked them, then questions, then marks; each shows its share of questions and total marks (only when marks were printed for at least half the questions). Questions with nearly the same content words in two or more papers are listed as repeated.
  - **Consistent topic names:** each later request carries the topic names found so far; the prompt asks for syllabus-unit level topics (6–12 per subject).
- **Next actions:** "Practise" opens written-answer practice with that question; "Plan revision from these topics" opens Exam Rescue with the topics filled in (most asked = highest priority).
- **Honesty:** the screen states how many papers the numbers rest on and that past papers show what was asked, not what will be asked; one paper never gets the "asked in most papers" label. A paper longer than 14,000 characters is cut there and marked "only the first part was read". Failed papers say why (scan with no text, too short, nothing confirmed).
- **Privacy and rights:** papers come from the student's own documents, so only providers approved for private material (Groq) are used; the paper text is sent as untrusted data. The screen asks students to use papers they are allowed to keep; nothing is shared with other students.
- **Storage:** collection `papers` on the device, synced when signed in (additive migration `20261208090000_papers_sync.sql`).
- **Not covered:** diagrams and tables inside questions, predicting marks, and comparing across universities.

## ADR-038 · Operating-systems lab: the four standard numericals, worked on the device
- **Context:** OS is a core subject in every CS/IT syllabus, and its exam numericals (CPU scheduling, page replacement, Banker's algorithm, disk scheduling) are where students lose marks to arithmetic and tie-break slips. General AI assistants often get these wrong because they do the arithmetic by prediction.
- **Decision:** four new Visual Lab screens backed by `packages/shared/src/oslab.ts`, deterministic and offline (no AI):
  - `/lab/scheduling`: FCFS, SJF, SRTF, round robin (quantum 1–20), priority and preemptive priority for up to 8 processes typed as "arrival burst priority". Gantt chart (with idle time), finish/turnaround/waiting/response per process, averages, context switches, CPU utilisation, one sentence per decision, and the same input under all six algorithms.
  - `/lab/paging`: FIFO, LRU, optimal and second chance (clock) for up to 30 references and 1–7 frames; frames after every reference with the step player, faults and hits, and all four algorithms side by side.
  - `/lab/bankers`: Need matrix, the safety algorithm step by step with the safe sequence (or which processes cannot finish), and the resource-request check for any process.
  - `/lab/disk`: FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK with either head direction, a head-movement chart, the working as a sum, and all six totals.
- **Conventions (stated on screen, because textbooks differ):** a lower priority number is more urgent; ties go to the earlier arrival, then the order listed; a running process keeps the CPU on a tie; in round robin a process arriving at the instant a quantum ends joins the queue ahead of the stopped one; the Banker's safety check passes over processes in order repeatedly (so the sequence matches textbook worked examples); a newly loaded page starts with reference bit 1; C-SCAN and C-LOOK count the jump back as head movement.
- **Checked against textbook answers** (Silberschatz, Operating System Concepts): FCFS 17, SJF 7, SRTF 6.5, RR(q=4) 5.67, priority 8.2 average waiting; page faults 15/12/9 for FIFO/LRU/optimal on the standard 20-reference string, Belady's anomaly 9 → 10; safe sequence P1, P3, P4, P0, P2 and the three request cases; head movement 640/236/236/382/299/322.
- **Not covered:** multilevel queues, I/O bursts, LFU and working-set page replacement, deadlock detection with multiple instances, segmentation and address translation.

## ADR-037 · Resume review: a checklist on the device, then an optional AI review that cannot invent facts
- **Context:** FEATURE_MATRIX listed resume review as not built. Students send the same weak resume to every campus drive; common resume tools either score with a hidden formula or let AI rewrite freely, which puts invented numbers and skills into a resume the student then has to defend in an interview.
- **Decision:** `/placement/resume`. The student pastes the resume text or picks a PDF/text file (PDF text is extracted by the existing `/api/documents/extract`; a scanned PDF is refused with a clear message). Two layers:
  1. **Checklist on the device (no AI, no internet):** 12 fixed rules in `packages/shared/src/resume.ts`: length, contact details, profile links, standard sections, action verbs, measurable results, vague phrases, first-person wording, long points, empty claims, dates, and personal details that are not needed (date of birth, father's name, declaration and so on, common in Indian resumes). Each failed rule shows the lines that caused it. A pasted job description is compared against a list of about 150 skill names (with other spellings) to show which of its skills the resume names.
  2. **AI review (one request, `POST /api/ai/resume`):** four scores 1–5 (impact, clarity, relevance, structure), up to 6 rewrites of weak lines, top fixes, strengths and a summary.
- **Privacy:** before sending, the app removes the name line, email addresses, phone numbers and links (`redactResume`), and the server runs the same removal again on whatever arrives. Only providers approved for private material (Groq) are used. The screen says exactly what was removed and what is sent.
- **Honesty rules (enforced in code, not only in the prompt):** a rewrite is shown only if its "before" is one line that really is in the resume, and its "after" adds no number and no skill name the resume does not contain (`honestRewrites`). Placeholders such as `[X] users` are allowed for the student to fill in. In the first real-AI run the model added "Django (learning), Docker (basic)" and an invented achievement; those are now dropped. The prompt also tells the model to say "if you have used X, add it" rather than telling students to list skills.
- **Using a rewrite:** "Use this line" replaces the old line in the saved text, keeping its bullet mark; if the line is no longer there as one line, nothing is changed and the student is told to copy it. After any edit the review is marked as older than the text.
- **Storage:** collection `resumes` on the device, synced when signed in (additive migration `20261208080000_resume_sync.sql`). An AI review logs a 10-minute placement session; there is no XP for it (nothing to verify).
- **Not covered:** layout and design of the actual file (only text is read), scanned resumes, cover letters, and any prediction of a shortlist.

## ADR-036 · Mock interview with an AI interviewer, one question per request
- **Context:** Placement Prep had a fixed bank of interview questions marked one at a time, but no live interview: no follow-up questions, no mixing of topics, no overall feedback. FEATURE_MATRIX listed "mock interviews with a live AI interviewer" as not built.
- **Decision:** `/placement/mock-interview`. The student picks topics (OOP, DBMS, OS, networks, DSA, HR), a length (3, 5 or 8 main questions) and optionally what they are preparing for. Each interviewer turn is one request to `POST /api/ai/interview` (phase `turn`) carrying the transcript so far; the reply is one question plus a short neutral reaction (no marks or hints during the interview). The student answers by typing or with the microphone, or skips. At the end, one request (phase `report`) returns a scorecard: four skills scored 1–5 (technical accuracy, depth and examples, clarity, reasoning under follow-up), a verdict and feedback per main question with the points a strong answer covers, strengths, next steps and a summary.
- **The app is in charge, not the model:** the app decides when the interview ends (after the chosen number of main questions, or when the student taps "End and get feedback"; an open question then counts as skipped). The server rejects and retries a turn that uses a topic not chosen, asks a follow-up after a skipped answer or two follow-ups in a row, repeats a question, or goes past the chosen count; and a scorecard that misses a question or a skill. At most one follow-up per main question, so an interview uses at most 2 × questions AI requests (shown before starting, with the student's remaining allowance).
- **Privacy:** HR answers can be personal, so only providers approved for private material (Groq) are used; with none configured the request fails with a clear message and nothing is sent. Answers are wrapped as untrusted data in the prompt; the model is told to ignore instructions inside them and not to ask for personal details. The transcript and scorecard are kept on the device and synced (collection `interviews`, additive migration `20261208070000_interview_sync.sql`) when signed in. Older answers are shortened in requests past 12,000 characters.
- **Rewards and evidence:** finishing logs a placement study session; +100 XP (the mock-exam reward) once per interview when at least half the main questions were answered (event key `interview:<id>`). Technical questions that were answered add Knowledge DNA evidence for their topic ("weak" counts as incorrect); HR answers do not.
- **Honesty:** the scorecard says it is practice feedback from an AI, not a hiring prediction; the overall label is the average of the four skills. Questions can be read aloud with the device voice.
- **Not covered:** no voice-only "call" mode (the student taps to speak each answer), no company-specific interviewers, no video or body-language feedback.

## ADR-035 · Scan pages into a document with the vision model, one page per request
- **Context:** scanned PDFs, printed books and handwritten class notes had no usable text, so tutor answers, notes, quizzes and flashcards could not use them. FEATURE_MATRIX listed OCR as planned. A local OCR engine (for example Tesseract compiled to WebAssembly) would add megabytes to the app and offline cache, and reads formulas and handwriting poorly. The Groq vision model is already approved for private material and used by the doubt scanner (ADR-025).
- **Decision:** a new screen `/scan-pages` (linked from Import, the tool hub and the scanned-PDF warning). The student adds up to 20 page photos (camera, or several at once from the gallery), reorders or removes them, and taps Read. Each photo is shrunk on the device (≤ 1600 px JPEG, as for doubts) and sent alone to `POST /api/ai/page-scan`. The model is told to copy the page exactly, as Markdown with LaTeX, never summarise, correct or solve, and write `[unclear]` instead of guessing. The student can check and correct each page, then saves it as an ordinary document (kind `photos`) with page numbers, so search, cited answers and study packs work as for PDFs.
- **One page per request:** each call stays within the model's limits, progress is shown page by page, and one bad photo does not lose the others. A page that fails can be read again on its own.
- **Free limits:** each page is one AI request from the student's daily allowance (40), shown on the screen before reading. The free vision model allows only about two pages a minute (measured 2026-12-07: the third request in a minute got "busy"). The app waits as long as the server asks (at most a minute, up to 4 times per page) and continues by itself; Stop works during the wait. The reply limit is 2,000 tokens (a dense printed page measured about 650).
- **Honesty:** unreadable photos are saved as empty pages so page numbers still match the paper; the summary says how many pages were read, handwritten, unreadable or not read. The document shows "Text read by AI" and a note to check important pages against the paper. Photos are never stored; only the text is kept.
- **Not covered:** no on-device OCR, so this needs internet. Handwriting is read less reliably. PDF pages are not turned into images automatically: the student photographs or screenshots them.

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
