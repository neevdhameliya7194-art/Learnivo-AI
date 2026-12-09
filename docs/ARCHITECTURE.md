# Architecture

## Overview

```
┌────────────────────────── Student device ──────────────────────────┐
│  Expo app (mobile/) — Android · iOS · Web/PWA                      │
│   ├─ Screens: expo-router (src/app)                                │
│   ├─ Zustand store (src/stores/db.ts) — one typed repository       │
│   │     └─ storage backend: IndexedDB (web) · expo-sqlite (native) │
│   ├─ Learning logic from @learnivo/shared (SRS, mastery, XP,       │
│   │     planner, BM25 retrieval, offline generators)               │
│   ├─ Sync engine (src/services/sync.ts) — outbox + cursor pull     │
│   └─ API client (src/services/api.ts) — fetch + streaming          │
└──────────────┬──────────────────────────────┬──────────────────────┘
               │ HTTPS (Bearer JWT or guest)  │ HTTPS (anon key + user JWT, RLS)
               ▼                              ▼
┌──────── Learnivo API (backend/) ──────┐   ┌────────── Supabase ───────────┐
│ Cloudflare Worker + Hono              │   │ Auth (email, Google, Apple)   │
│  ├─ auth middleware (JWT verified via │──▶│ Postgres: profiles,           │
│  │   JWKS/secret; guest only if       │   │   sync_records (RLS: owner),  │
│  │   ALLOW_GUEST=true)                │   │   ai_usage (service only)     │
│  ├─ quota manager (per-user, global)  │   │ Storage: private user-files   │
│  ├─ Intelligence Engine router        │   └───────────────────────────────┘
│  │   Groq → OpenRouter(:free) → Gemini│
│  ├─ PDF text extraction (unpdf)       │──▶ Groq · OpenRouter · Gemini APIs
│  └─ zod validation of all I/O         │
└───────────────────────────────────────┘
```

**Offline-first:** the app never needs the API to read or edit saved material. The API is used for AI, PDF extraction, usage info and account deletion. Supabase is used for sign-in and sync.

## API (backend/src/app.ts)

All routes return JSON errors of the form `{ error: { code, message }, requestId }`, with meaningful 400/401/403/409/413/415/422/429/5xx statuses. Every response carries `X-Request-Id`. CORS is limited to `ALLOWED_ORIGINS`.

| Method & path | Auth | Purpose |
|---|---|---|
| `GET /api/health` | none | `{ ok, version, time, aiConfigured, guestsAllowed }` (the app shows "Sign in for AI" to guests when `guestsAllowed` is false) |
| `GET /api/usage` | user/guest | Today's AI allowance and provider list with privacy notes |
| `POST /api/ai/chat` | user/guest | Tutor chat (streamed text). Body: mode, messages, optional passages and memory |
| `POST /api/ai/code` | user/guest | Code mentor (streamed). Code is never executed |
| `POST /api/ai/generate` | user/guest | `kind`: notes, quiz, flashcards or mindmap. Output must pass the zod schema. Invalid output counts as a failure, so the next eligible provider is tried; if none succeed the response is `502 invalid_ai_output` |
| `POST /api/ai/notes` · `/quiz` · `/flashcards` · `/mindmap` | user/guest | Aliases of generate |
| `POST /api/ai/assignment` | user/guest | `action: "plan"` (brief, optional marking scheme and word limit → outline, research plan) or `"feedback"` (brief, marking scheme, draft ≤24,000 chars → marks and comments per criterion). Feedback is accepted only if every criterion is marked within its maximum; plans with links or DOIs are rejected. Never writes assignment text |
| `POST /api/research/search` | user/guest | Search words (3–200 chars, optional from-year) → up to 10 merged works from Crossref and OpenAlex plus which index answered. Separate daily search allowance (`consume_research_quota`), refunded if both indexes fail. Sends only the words, no identity |
| `POST /api/documents/embed` | user/guest | `kind` passage or query, up to 32 texts of 1,500 characters → one base64 vector of 384 signed bytes per text (`bge-small-en-v1.5` on Workers AI). Separate daily allowance per student and for the whole service, refunded on failure. Nothing stored or logged. 503 `embed_unavailable` where the server has no embedding model (ADR-135) |
| `POST /api/ai/doubt` | user/guest | Photo as a JPEG/PNG/WebP data URL (≤ 4 MB, real type checked from the file signature), mode `solve`/`hint`, optional note (≤ 500 chars, untrusted) → legible flag, question as read, topic, steps, final answer (empty in hint mode), confidence, unclear parts, self-checks. Sent only to providers approved for private material (Groq vision model, one bounded retry). The photo is not stored or logged |
| `POST /api/ai/transcribe?purpose=voice\|lecture&requestId=…&language=xx` | user/guest | Raw audio bytes (WebM, Ogg, M4A, MP3, WAV or FLAC, real type checked from the file signature; voice ≤ 3 MB, lecture ≤ 24 MB) → text, duration, language, timed segments, seconds left today. Sent only to Groq Whisper; audio is not stored or logged. Separate daily audio allowance in seconds (429 `audio_limit`): the rest of the day's time is held while a recording is transcribed, then settled to its real length |
| `POST /api/ai/presentation` | user/guest | Topic, slide count (3–15), optional talk length, audience and source text (the student's own note, ≤ 24,000 characters, marked untrusted) → deck title, subtitle and slides of title + ≤ 6 points + speaker notes. Rejected if any text has links/DOIs or the deck is far shorter than asked. The .pptx is built on the device |
| `POST /api/ai/research` | user/guest | Question + up to 8 chosen sources (label, title, year, authors, abstract) → reading-guide points tagged `source`/`inference` with labels. Rejected if any label wasn't sent, if no point is grounded in a source, or if the text contains links/DOIs |
| `POST /api/ai/written` | user/guest | Marks one written answer (question, marks, optional marking points). Points marked above their maximum are rejected; the app rescales and totals the marks itself |
| `POST /api/documents/extract` | user/guest | PDF (≤10 MB) → per-page text, scanned flag. Nothing is stored |
| `POST /api/account/delete` | signed-in user | Deletes the Supabase auth user. Cascades to all their rows |

Input limits live in `packages/shared/src/schemas.ts` (`LIMITS`). Examples: message 8,000 chars, source text 24,000 chars, code 12,000 chars, at most 8 passages and 10 memory items.

### AI request flow

1. Authenticate the user (or guest, in local dev only).
2. Validate input with zod.
3. Classify the task to a model tier (fast, general or reasoning).
4. Atomically reserve quota: per-user daily cap and global daily cap. Each request ID can be spent once; a repeated ID is refused with 409 `duplicate_request` (no provider call), so it can never bypass the caps.
5. Filter providers: configured, free-only, and private-doc policy.
6. Call the provider with a timeout and abort-on-cancel.
7. Fall back (to the same provider's other models, then the next provider) only on 429, timeouts, 5xx or a retired model, and only before any streamed text was sent.
8. Validate the output.
9. Refund quota if every provider failed.
10. Log metadata only: latency, provider, status. Prompts are never logged.

## Data model

**Server (`supabase/migrations/20261205000000_init.sql`):**

- `profiles`: one row per auth user. RLS lets users read and update only their own row.
- `sync_records(user_id, collection, id, payload jsonb, version, deleted, server_updated_at)`: a generic versioned envelope for every synced collection. RLS allows select, insert and update of own rows only. A trigger forbids changing `user_id` and stamps `server_updated_at` (used as the pull cursor). A partial unique index on XP `eventKey` prevents duplicate awards.
- `ai_usage`, `ai_usage_global`: quota counters. No client policies. Only the service role can call `consume_ai_quota`, `refund_ai_quota` and `ai_usage_today`.
- `ai_request_logs`: one row per AI request outcome, written by the API through `log_ai_request()` (secret key only; counts, no text or user; 90 days; ADR-141).
- Feedback and usage numbers (`20261209130000_syllabus_timetable_feedback_usage.sql`): `feedback_reports` (own rows; trigger enforces limits; team reads through `admin_feedback()` without the account), `usage_days` (opt-in, one row per student per day, counts only), `admin_metrics()` (totals only, ≥ 5 students). Syllabi and timetable are synced collections (`syllabi`, `timetable`). ADR-139, ADR-140.
- Storage bucket `user-files`: private. Each user can access only their own folder.
- Deleting an auth user cascades everything.
- Study groups (`20261208030000_study_groups.sql`, switched on by the owner 2026-12-07): `study_groups`, `group_members`, `group_items` (validated copies of notes/quizzes/decks, 200 per group), `group_reports`, `user_blocks`, `group_join_failures`, and `group_bans` (owner removals; `20261208040000_groups_moderation.sql`). RLS via `is_group_member` / `is_group_owner`; RPCs `create_study_group`, `join_study_group`, `regenerate_group_invite`, `resolve_group_report`. The app calls these directly (`mobile/src/services/groups.ts`); no API route.
- Group discussion and moderation (`20261209100000_group_discussion_admin.sql`): `group_posts` (text, one level of replies, members read, author or owner delete, never edited; a trigger enforces suspension, frozen groups, rate limits and duplicates), `group_reports` with a server-recorded excerpt and author, `platform_admins` (no client policies; service key only), `user_suspensions`, `moderation_actions`, and `admin_*` functions that refuse anyone who is not a moderator (ADR-133).
- Appeals and moderator alerts (`20261209120000_appeals_and_moderator_alerts.sql`): `suspension_appeals` (one per suspension, own read only, written only by `submit_appeal` and `admin_decide_appeal`), `admin_appeals`, and `moderator_alerts()` which returns counts to moderators and null to everyone else (ADR-138).
- XP checks (`20261209110000_xp_server_checks.sql`): a trigger on `sync_records` rows of collection `xp` writes the amount from the server's own table, refuses unknown kinds, bad days and events beyond the daily cap, and blocks rewrites; `my_xp()` returns the server total (ADR-134).

**Client collections (`mobile/src/types/models.ts`):**

- Synced: subjects, topics, notes, decks, cards, reviews, quizzes, attempts, tasks, sessions, evidence, memory, xp, conversations, messages, exams.
- Local-only (never uploaded): documents and their text chunks/search index. Imported material stays on the device that imported it.
- Local-only, outside the collections: search-by-meaning vectors, one entry per prepared document (`vec:<document id>` in device storage), never synced (ADR-135).
- Append-only (union by id, never edited): reviews, xp, evidence, sessions.
- Records have a UUID, createdAt, updatedAt, version and deletedAt (tombstone). Sample records are marked `demo: true` and are never synced.

## Sync (mobile/src/services/sync.ts)

- **Push:** the outbox holds one compacted op per record. Ops are retried with exponential backoff and are kept until the server accepts them.
- **Pull:** pages are fetched by `server_updated_at` cursor. Merging uses the version with last-writer-wins.
- **Notes conflict:** the local edit is kept and pushed with a higher version. The server's version is saved as a "(conflict copy)" note, so no work is silently lost.
- **Append-only records** (reviews, evidence, sessions, XP) never conflict. Duplicate XP for the same `eventKey` from two devices is resolved to one.
- Sign-out with "remove data from this device" clears local data and the sync cursor.

## Learning logic (packages/shared)

| Module | Summary |
|---|---|
| `srs.ts` | SM-2 with Again/Hard/Good/Easy. Ease is never below 1.3. Due times are in UTC; day keys use the student's time zone. |
| `mastery.ts` | Weighted accuracy of recent independent attempts. Weights decay with a 21-day half-life; hints and difficulty adjust them. Fewer than 3 attempts → "insufficient evidence". Bounded 0–100, tested for monotonicity and decay. |
| `xp.ts` | XP schedule from the spec. Idempotent by `eventKey`, with per-kind daily caps. Reaching level L needs 25·L·(L−1) XP in total (50, 150, 300…). |
| `streak.ts` | Flexible streak: one rest day per 7 doesn't break it. |
| `planner.ts` | Today's plan from tasks, due reviews and the time budget. `planExam` builds learn/revise/practice blocks, flags infeasible plans and never promises a score. |
| `retrieval.ts` | BM25 over page chunks with stable chunk IDs (`documentId:pN:cI`). Documents are de-duplicated by content hash. |
| `localgen.ts` | Offline extractive notes, cards and MCQs, labelled "Not AI". |
