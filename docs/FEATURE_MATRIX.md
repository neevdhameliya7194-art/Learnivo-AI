# Feature matrix

Status key:

- **Live-tested**: verified against a real external service.
- **Locally tested**: automated tests and/or checked by hand in the local web build.
- **Demo/offline**: works without AI, using deterministic on-device logic labelled "Not AI".
- **Planned**: hidden or shown as "Planned" in the tools hub, with no fake buttons.
- **Blocked**: needs an owner account or credential.

Last updated: 2026-12-07.

> **Live-tested with Groq on 2026-12-06** (owner's free key, local API): tutor chat (Quick, Guided, Deep), document Q&A with page citations, AI notes/quiz/flashcards and the code mentor. OpenRouter and Gemini are not configured, so those paths are covered only by mocked tests. **Supabase live-tested 2026-12-06** (database isolation, tokens, account deletion; see TEST_REPORT §3c).

| # | Module | Release | Status | What works today | Not yet / limits |
|---|---|---|---|---|---|
| 1 | AI personal tutor | MVP | **Live-tested (Groq)** · Demo/offline | 8 modes (Quick, Deep, Guided, Exam, Coding, Viva, Feynman, Revision). Streaming client with Stop and Retry. History, Markdown/code/math rendering, save answer as note. Offline answers search your own library with [p.N] citations. | Live: Quick, Guided (one hint, then a question), Deep and Code modes verified. Exam/Viva/Feynman/Revision use the same path but were not individually checked. Math (incl. `\( \)`/`\[ \]` from the model) renders as legible text/Unicode, not typeset LaTeX. |
| 2 | PDF and textbook chat | MVP | **Live-tested (Groq)** | PDF text extraction per page on the API (unpdf). Text-file and paste import. BM25 search with page citations. Page reader. Scanned PDFs are flagged honestly. Private-document passages are only sent to providers allowed for private docs (Groq). | Documents stay on the device that imported them (not synced, by design). OCR for scanned PDFs is planned. Real-PDF upload was tested via API unit tests, not with a large textbook. |
| 3 | Smart notes generator | MVP | **Live-tested (Groq)** · Demo/offline | From topic (AI), document pages or pasted text. Edit, save, copy, export .md. Offline extract labelled "Not AI". | — |
| 4 | Quiz and mock test generator | MVP / V1.1 | **Live-tested (Groq)** · Demo/offline | AI MCQs validated by schema (correct option exists, no duplicates, explanation). Offline quiz from definitions. Local scoring, explanations, attempt history, XP once per attempt. **Timed mock exams (V1.1, locally tested 2026-12-06):** paper built from chosen quizzes (balanced across topics, duplicates removed), 5–100 questions, 5–180 min timer that keeps running across reloads and submits itself, mark for review, question palette, optional negative marking (−¼, −⅓), results by topic, answer review, evidence for Knowledge DNA, +100 XP once (needs 10+ questions, half answered). Works offline. | **Written-answer practice (V1.1, 2026-12-07):** question + marks + optional marking points (hidden while answering); AI marks per point, scaled to the question's marks; offline key-word check against the student's points, labelled "not AI". Mock-exam sync: migration applied to the live database 2026-12-06 (live checks 19/19); syncing between two real devices not yet tried. |
| 5 | Flashcards and spaced repetition | MVP | Locally tested · AI generation live-tested (Groq) | Decks, add/edit/import (`term :: meaning`, tab, `Term: meaning`). Flip, Again/Hard/Good/Easy (SM-2), due dates, history, CSV export. Keyboard shortcuts on web. | — |
| 6 | Study planner and reminders | MVP | Locally tested | Tasks with due dates, priority, subject. Day strip, today's plan within your daily time budget, overflow notice, completion XP. Local reminders after permission (native). | Notifications unverified on a real phone. Web has no background reminders. |
| 7 | Coding assistant | MVP | **Live-tested (Groq)** | Explain, debug, Big-O, test ideas, hint, for Python, C, C++, Java, JavaScript, TypeScript, SQL and others. Code is never executed. Output labelled "Untested suggestion". | Live debug test found the empty-list division bug correctly. |
| 8 | Performance analytics | MVP | Locally tested | Knowledge DNA: evidence-based mastery with a 21-day half-life, and "not enough evidence" below 3 attempts. 7-day study chart, quiz average, XP sources, recommended next step. | — |
| 9 | Offline study library | MVP | Locally tested | Everything except remote AI and PDF extraction works offline (IndexedDB on web, SQLite on native). Sync outbox queues edits. | Airplane-mode test on a real phone not yet done. |
| 10 | Gamification, XP and streaks | MVP | Locally tested | Idempotent XP events with daily caps, levels (Beginner → Mastermind), flexible streak (one rest day a week), 3 daily missions, gentle toasts. No leaderboards. | XP is device-authoritative until a server XP ledger exists (see DECISIONS ADR-008). |
| 11 | Personalized AI memory | MVP | Locally tested | Learnivo Brain: off by default, user-written entries only, per-entry on/off, edit, delete all. At most 10 entries are sent, and only when enabled. | — |
| 12 | Image doubt scanner | V1.1 | Planned | Shown as "Planned · V1.1". | Needs a vision-capable free provider plus camera flow. |
| 13 | Mind map generator | V1.1 | **Live-tested (Groq)** · Offline | From a topic or document via the study pack (AI, validated node/edge IDs, converted to a tree), or instantly from any note with no AI (headings and lists become branches). Zoomable map that fits the screen, fold/unfold branches, add/rename/explain/reorder/delete ideas, text outline view with the same actions (screen-reader friendly), export as Markdown outline or SVG image. Saved offline. Live Groq map checked 2026-12-06 (21 ideas, valid tree). | Pinch-to-zoom on phones (buttons and scrolling for now). PNG export. |
| 14 | AI assignment assistant | V1.1 | **Live-tested (Groq, published API)** · Demo/offline | Brief + marking scheme (parsed from pasted text; a labelled general rubric when none) → AI plan: outline of guiding questions with word budgets, research questions, search terms, kinds of sources, pitfalls; plans containing links or DOIs are rejected. Offline: outline template from the marking scheme (labelled "not AI"). Draft checks on the device: words vs limit (±10%), paragraphs, in-text citations and references, outline sections not yet written; self-check list. AI feedback per criterion: marks clamped to each maximum and totalled on the device, evidence quotes kept only if they appear word for word in the draft, next step per criterion; shown as an estimate. Deadline → planner task. Export plan as Markdown. Never writes assignment text. | Feedback has no offline version (by design). Cloud sync migration applied 2026-12-07 (live checks 25/25); syncing between two real devices not yet tried. |
| 15 | AI voice tutor | V1.2 | Planned | — | — |
| 16 | Lecture audio to notes | V1.2 | Planned | — | Needs a free transcription provider check. |
| 17 | Research assistant with citations | V1.2 | **Live-tested (Crossref + OpenAlex + Groq, local API)** · Demo-free | `/research`: question → search words → real works from Crossref and OpenAlex (merged by DOI; title, authors, year, venue, DOI link, open-access link, abstract, citation count all copied from index records). Student ticks up to 8 sources; chosen ones survive new searches. AI reading guide sees only the chosen titles/abstracts and must cite them by label; invented labels are removed and unsupported "source" points relabelled "AI inference"; links/DOIs in AI text are rejected. IEEE and APA 7 reference lists formatted on the device from metadata (missing fields stay missing). Save to notes, copy. Searches use a separate daily allowance (40 signed in / 15 guests), not AI quota. Saved research opens offline. | Searching and the guide need internet (by design). OpenAlex without a key shares a tiny daily budget per network address; Crossref still answers if OpenAlex doesn't, and the app says which index answered. Full text is never fetched or stored. |
| 18 | AI presentation generator | V1.2 | **Locally tested** (AI path tested with recorded replies; live Groq check pending publish) · Offline from notes | `/slides`: draft from a topic (3–15 slides, optional talk length, optionally built from one of the student's notes) with one AI request, or make a deck from a saved note on the device (one slide per section, labelled "not AI"), or start blank. Editor: title/subtitle, dark or light slides, per-slide title, points (one per line) and speaker notes, move/add/delete slides, live 16:9 preview, readability tips (too many points or words). Export a real `.pptx` built on the device (fflate, MIT; 16:9, title slide, slide numbers, speaker notes in the notes pages; opened and rendered by Microsoft PowerPoint and read by python-pptx) or Markdown. AI drafts with links/DOIs are rejected; no images are generated or embedded. | Text-only slides (no images, charts or tables yet). Checked in PowerPoint only; Google Slides/Keynote/LibreOffice not yet tried. Sync migration `20261207230000_presentations.sql` not yet applied. |
| 19 | Study groups and communities | V2.0 | Planned | — | Requires moderation, report/block and admin tools first. |

## Approved differentiators

| Feature | Status | Notes |
|---|---|---|
| One Upload, Complete Learning | **Live-tested (Groq)** | `/create`: choose notes, quiz and/or flashcards from a topic, document page range or pasted text. All linked to subject and source. |
| Knowledge DNA | Locally tested | See #8. Prerequisite links between topics are planned. |
| Exam Rescue Mode | Locally tested | Exam date, topics with priority and confidence, daily minutes. Builds learn/revise/practice blocks, warns when the plan doesn't fit, adds tasks to the planner (deduplicated). |
| Learnivo Brain | Locally tested | See #11. |
| Daily Learning Missions | Locally tested | 3 per day, derived from due cards, quizzes and tasks. |
| Engineering Visual Lab | Locally tested (offline, no AI) | `/lab` (also in All tools): step-by-step sorting (bubble, insertion, selection, merge, quick), binary search, BFS/DFS on a sample graph, binary search tree insertion and traversals, matrix multiplication / transpose / determinant with working, logic gates with truth tables, full adder and 4-bit ripple-carry adder, a neuron forward pass and a perceptron that learns AND/OR but never XOR. Every frame comes from tested deterministic code (`packages/shared/src/visuallab.ts`); nothing is AI-generated or executed from text. Play/pause/step/speed; with Reduce motion on, stepping is manual only. Not yet: circuits beyond adders, custom graphs. |
| Placement Prep | Planned · V2.0 | — |

## Platform and account features

| Item | Status |
|---|---|
| Web (Expo web, responsive sidebar and bottom tabs, light/dark) | Locally tested in the built-in browser at phone and desktop widths |
| PWA (manifest, service worker, icons) | **Locally tested** in desktop Chrome: no installability errors, whole app works offline including unvisited screens (`npm run test:e2e`). Not yet installed on a real phone |
| Accessibility (WCAG 2.2 AA automated) | **Locally tested**: 0 axe violations on all screens in light, dark and desktop layouts; 44 px targets; 320 px reflow; visible keyboard focus. Screen-reader pass on a phone not done |
| Android (Expo Go) | **Unverified**: no device test performed in this session |
| iOS (Expo Go) | **Unverified**: no device test. Native build needs EAS/macOS |
| Android APK / AAB | **Blocked**: EAS profiles ready. Needs an Expo account (free) or local Android SDK |
| Email / Google sign-in, cloud sync | **Live-tested** in the web app: email sign-in, automatic upload, two-browser sync of a note and its edit, sign-out wipe. **Google sign-in live-tested** (Testing mode, owner as test user). **Confirmation and password-reset emails live-tested** via Gmail SMTP; links work in any browser or device (token_hash), with a set-new-password screen |
| Sign in with Apple | **Blocked**: requires paid Apple Developer membership. Button appears on iOS only |
| Account export and deletion | Local export/delete tested. In-app "Delete my Learnivo account" **live-tested** (cloud account removed, device cleared) |
| RLS policies | **Live-tested** on the real project (`npm run test:supabase`, 16/16). pgTAP file not executed (needs Docker) |
