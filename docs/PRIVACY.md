# Privacy, security and terms (drafts)

> **Drafts, not legal advice.** These describe what the code actually does today. Before a public launch in India or elsewhere, have them reviewed by a qualified professional. Points to check include India's DPDP Act 2023, app-store data-safety forms, and consent rules for users under 18.

## 1. What the code does with data (implementation facts)

| Data | Where it lives | Leaves the device? |
|---|---|---|
| Notes, cards, quizzes, tasks, progress, XP, memory entries, chats | On the device (IndexedDB on web, SQLite on phones) | Only if the student signs in: synced to their private Supabase rows, protected by row-level security |
| Imported documents and their text | On the device. **Only if the student switches on "Keep on my other devices" for a document:** its extracted text (not the file) in the student's private Supabase rows, up to 5 MB per student | A PDF is sent **once** to the Learnivo API to read its text; the server does not store it. Switching sync off or deleting the document removes the text from the cloud (deleted rows keep no text; Supabase backups may hold it until they expire) |
| Assignment briefs, drafts and written answers | On the device; synced like notes when signed in | Sent to **one** AI provider only when the student taps "Make a plan", "Get feedback" or "Mark my answer" |
| Student type and class (school, JEE, NEET, college; Class 8–12) | In the profile on the device; synced with the profile when signed in | A short level description (e.g. "School student, Class 9") goes with AI requests so answers fit the level; no name or school |
| AI answer language (English, Hindi, Hinglish) | In the profile on the device | Sent with AI requests only when not English, so the answer comes in that language |
| Progress report | Built on the device when asked | Only if the student shares, copies or downloads it |
| Starting guide progress, hidden suggestions, time per mock question | On the device (time per question is saved with the mock) | No |
| Which tools a student opens (for Home shortcuts) | Counts on the device only (wiped on sign-out) | No |
| Visualizer topics | Recent results on the device (wiped on sign-out) | The topic text only (no notes or documents) is sent to Wikipedia, Wikimedia Commons and Sketchfab searches and to **one** AI provider. Sketchfab's viewer loads only when the student taps "Load 3D model" (with do-not-track). |
| AI questions | — | Sent to **one** AI provider per request, together with recent chat, selected passages and memory entries (only if Memory is on) |
| Account | Supabase Auth (email, or Google/Apple identity) | — |
| Usage counters | Supabase (count per user per day) | Kept for quota only. `purge_old_ai_usage()` removes old rows. After an account is deleted, the last two days' counters (no content) stay until the daily purge, so deleting and re-using a still-valid session can't reset the daily limits (security review 2026-12-10) |
| Logs | Cloudflare Worker logs | Metadata only: request ID, route, provider, latency, status. **Never** prompts, documents or tokens |
| AI request outcomes (since 2026-12-09) | Supabase `ai_request_logs`, written only by the API | Route, provider, model, outcome, time taken and token counts. No question, answer, user or guest id. Kept 90 days (ADR-141) |
| Syllabi and timetable (since 2026-12-09) | On the device; synced like notes when signed in | No. Never sent to AI unless the student taps a topic's "Ask the tutor" |
| Feedback (since 2026-12-09) | Supabase `feedback_reports`, only when a signed-in student sends it | The message, and the question and answer only if the student leaves "attach" on. The team sees it **without** the account; the student can delete it. Deleted with the account |
| Usage numbers (since 2026-12-09) | Supabase `usage_days`, **only if the student switches on Privacy → Help improve Learnivo** (off by default) | Per day: number of activities, study minutes, kinds of activity, error-screen count, platform. No content or times of day. Switching off deletes all rows. The team sees totals only, and only when at least 5 students share (`docs/METRICS.md`) |

**Study groups (switched on by the owner 2026-12-07):** a student who creates or joins a group chooses a display name that other members see; email addresses are never shown to members. What they share is a copy of a note, quiz or deck, readable by every member of that group until the author or owner removes it or the group is deleted. Reports (with the reason) are visible only to the group owner. Blocks are private. When the owner removes a member, the group keeps a record of that (the name they used and when) so they cannot rejoin until the owner allows it. Deleting the account deletes the student's groups, memberships, shared items, reports and blocks.

**Which account the device's data belongs to (2026-12-10):** the app remembers which account its study data belongs to. If a different account signs in on the device, syncing pauses and the student chooses to sign out or clear the device. Unsynced work that belongs to no account yet is added to the account that signs in (students can switch on "Ask before adding this device's work" in Account & sync). Email sign-in links finish on the website, never through the app's own link scheme.

**Group reports (2026-12-10):** group owners see what was reported and why, but not who reported it. Learnivo's moderators can still see the reporter. Owners can't close reports about their own posts, or delete a group while a report is open.

**Not collected:** contacts, precise location, advertising IDs, analytics or tracking SDKs (the opt-in usage numbers above are stored in Learnivo's own database, not sent to an analytics company). There are no ads.

**Student controls:**

- Privacy & data → export all data (JSON).
- Delete data on this device.
- Delete the cloud account. This deletes the auth user, and all their cloud rows cascade.
- Memory is off by default. Each entry can be edited, switched off or deleted.
- Sample content can be removed in one tap.

**Group discussion and moderation (since 2026-12-09):** messages posted in a study group are stored in the database and shown to that group's members under the display name the author chose for the group. When a member reports a message or shared item, the report keeps a short excerpt and who wrote it, and is visible to the group owner and to Learnivo's moderators. Moderators see reported content only, never email addresses and never unreported messages. A moderator can remove reported content, suspend an account from groups, or freeze a group; each action is recorded with its reason. A suspended student sees the reason. Posts are deleted with the group or the author's account. Procedures: `docs/MODERATION.md`.

**Search by meaning (since 2026-12-09, optional, per document):** if a student switches it on for a document, that document's text is sent once, in pieces, to the Learnivo API, which passes it to Cloudflare Workers AI (the API's own host) to be turned into numbers. Cloudflare states it does not keep this content or use it for training. The API stores and logs nothing; the numbers are kept only on the student's device and are deleted with the document or when the student turns the option off. While it is on, each question asked about that document is sent the same way.

**Code checks (since 2026-12-09):** JavaScript written for DSA practice runs only on the student's device, in a locked-down sandbox with no network access. The code is saved on the device (and in the student's synced progress if they are signed in); it is never sent to an AI provider or run on a server.

**XP (since 2026-12-09):** when a signed-in student syncs, the server recalculates each XP event's amount and enforces daily caps. No new data is collected for this.

**Official NTA papers (ADR-276):** when a student opens an official JEE Main paper, the device downloads that PDF directly from NTA's file server (`cdnbbsr.s3waas.gov.in`). Nothing about the student is sent; like any website, NTA's server sees the device's IP address. The file stays on the device (removable from the papers page) and is never uploaded to Learnivo.

**Chapter-wise PYQs (ADR-278):** which official questions a student got right or wrong, and their bookmarks, stay on their device (not synced, cleared on sign-out). To sort NTA's public question pictures into chapters, Learnivo's developer sent those pictures (NTA's papers, no student data) to Google's Gemini API once, at build time.

**Students' solutions (ADR-277):** if a signed-in student shares a solution under an official question, the text, their optional final answer and their chosen community name are visible to every signed-in Learnivo student, and stored in Learnivo's Supabase database. Their email is never shown. Helpful marks and reports are stored with the account but shown to others only as counts. A student can delete their own solution at any time; deleting the account deletes their name, solutions, marks and reports. A report keeps a short excerpt of the reported text for moderators even if the solution is later deleted, so a moderator can act on it. Blocks are private. Students who never post share nothing.

## 2. AI providers (verify again before launch; terms change)

| Provider | Used when | Data notes (checked 2026-12-05) | Private documents? |
|---|---|---|---|
| Groq | First choice | No retention of inference data by default; may keep up to 30 days for reliability/abuse | Yes |
| OpenRouter (`:free` models only) | If Groq is unavailable | Free models are run by third parties that may log or train on prompts | **Never** |
| Cloudflare Workers AI (`bge-small-en-v1.5`, embeddings only; checked 2026-12-09) | Only for search by meaning, when the student switches it on for a document | Cloudflare states it does not train on customer content and keeps inputs and outputs only as long as needed to answer. It writes no text, only numbers | Yes, with the student's per-document choice |
| Google Gemini (free tier) | Only for a student who turns on "Read whole documents with Google Gemini" in Privacy (off by default; confirms 18+), and only if the owner sets `GEMINI_TERMS_ACK=true` | Google may use free-tier content to improve products, and humans may review it. The free API is for users 18+ | **Only with that student's opt-in** (ADR-195): their long documents and pasted text, and as the backup when Groq is busy |

**Image doubt scanner:** the camera is used only when the student taps "Take a photo" (permission asked then; no microphone). The photo is shrunk on the device (which also drops location data), sent once over HTTPS to the Learnivo API and forwarded only to Groq, the provider approved for private material (no retention by default; up to 30 days of abuse/reliability logs). Learnivo does not store or log the photo; only the question text the AI read and its answer are saved (and synced when signed in). The last three photos stay in app memory so a hint can become a full solution, and are dropped on sign-out or when the app closes. Students are told to crop out names and roll numbers.

**Attendance and grades:** the attendance counts and the grades a student types are worked out on the device and are never sent to any AI service. They are stored on the device and, when the student is signed in, in their own private rows of the Learnivo database like other study records; they are included in account export and removed by account deletion.

**Past-paper analyser:** the text of each question paper the student chooses (the first 14,000 characters), with the subject name they typed, is sent to the Learnivo API and forwarded only to Groq, the service approved for private material, to list its questions. Counting and ranking happen on the device. The list of questions is kept on the device and, when signed in, in the student's own synced records; nothing is shared with other students.

**Resume review:** the checklist and the job-description skill comparison run on the device and send nothing. Choosing a PDF sends the file to the Learnivo API only to extract its text; it is not stored there. The AI review is optional: before sending, the app removes the name line, email addresses, phone numbers and links, and the server removes them again; the remaining text, the target role and the job description (if given) go only to Groq, the service approved for private material. Other details in the text (college, city, an address) are sent as written, and the screen says so. The resume and its review are kept on the device and, when signed in, in the student's own synced records; deleting the resume or the account deletes them.

**Mock interview with AI:** each answer the student gives (typed, or spoken and turned into text first) is sent with the interview so far to the Learnivo API and forwarded only to Groq, the service approved for private material; the optional "preparing for" text is sent too. The screen asks students not to share personal details, and the interviewer is told not to ask for them. The transcript and scorecard are kept on the device and, when signed in, in the student's own synced records; deleting the account deletes them. Each interviewer question and the scorecard use one AI request from the daily allowance.

**Scan pages into a document:** works the same way. Page photos are chosen or taken only when the student taps a button (on Android the system photo picker is used, so Learnivo gets only the photos picked). Each photo is shrunk on the device, sent once to the Learnivo API and forwarded only to Groq. Photos are kept in app memory until the student leaves the screen and are never stored or logged; only the text read from them is saved, as a private document on the device (synced only if the student switches on "Keep on my other devices" for it). Each page uses one AI request from the daily allowance.

**Voice tutor and lecture to notes:** the microphone is used only while the student is recording (permission asked at the first tap; no background recording; spoken questions stop after 90 seconds, lectures after 60 minutes). Lectures need the student to confirm they have permission to record. The audio is sent once over HTTPS to the Learnivo API and forwarded only to Groq's Whisper speech-to-text service (approved for private material: no retention by default; up to 30 days of abuse/reliability logs). Learnivo does not store or log the audio; recordings are deleted from the device after they become text. Only the transcript text is saved (and synced when signed in). Reading answers aloud uses the device's own voice and sends nothing.

**Placement prep:** aptitude sets, DSA progress and the roadmap are made and kept on the device (synced when signed in); nothing is sent to an AI service. Marking an interview answer with AI sends the question, its points and the student's answer, exactly like written-answer practice; offline it is checked against the points on the device. Speaking an answer uses the voice rules above.

**Presentation maker:** drafting slides with AI sends the topic, the slide count and, only if the student picks one, the text of that note to the AI provider above. Making slides from a note and exporting the .pptx or Markdown happen on the device; the file is not uploaded.

**Scholarly indexes (Research with citations):** the API sends only the student's search words (and an optional year) to Crossref (`api.crossref.org`) and OpenAlex (`api.openalex.org`): no account, email, name, IP forwarding or document text. Crossref metadata is free to reuse (mostly not copyrightable; some abstracts may be publisher-copyrighted, so they are shown as excerpts with a link to the source and not redistributed in bulk). OpenAlex data is CC0. Checked 2026-12-07. The AI reading guide sends the question and the chosen sources' public titles/abstracts to the AI provider above; it never sends private documents.

The app's Privacy screen lists the configured providers with these notes, fetched live from `/api/usage`.

**Status 2026-12-08:** OpenRouter is enabled on the live API as the fallback after Groq. A Gemini key is uploaded but Gemini is off.

**Update 2026-12-18 (ADR-273, ADR-275): Class 8–12 students are now welcomed (owner request, 2026-12-17).** Onboarding no longer says 18+; it says "Under 18? Use Learnivo with a parent’s or guardian’s permission. Without an account, your work stays on this device." That is a statement, not verifiable parental consent. School profiles never reach Gemini (the long-document reader is hidden and refuses). Before a public school-age launch a qualified professional must review DPDP parental consent, cloud accounts for under-18s, the on-device tool-use counts behind the personalised Home, and the AI providers’ terms for minors.

**Superseded: Audience: 18 and over (owner decision, 2026-12-09).** Learnivo is for students aged 18 and over. Onboarding says so, and continuing confirms it. This is a stated rule, not age verification. If Learnivo is ever opened to under-18 students, India's DPDP Act needs verifiable parental consent and forbids behavioural monitoring of children; that would need new work and professional advice first (ADR-145).

**Update 2026-12-11 (ADR-195):** the owner allowed Gemini for long documents. It is used only for students who opt in on the Privacy screen; nobody else's requests can reach it.

**Gemini (2026-12-09): stays off, by the development assistant's choice as delegated by the owner.** Groq and OpenRouter already back each other up. Gemini's free tier may use inputs to improve Google's products, with human review, and it is unavailable to apps serving the EEA, Switzerland or the UK without paying. `GEMINI_TERMS_ACK` stays unset.

**Retention, enforced:** since 2026-12-09 a daily scheduled job (02:00 IST) deletes AI usage counters older than 35 days (`purge_old_ai_usage()`, ADR-147).

## 3. Security measures in place

- No secrets in the app bundle. Only `EXPO_PUBLIC_SUPABASE_URL` and the anon/publishable key are bundled; both are safe because every table has RLS.
- Provider keys and the service-role key live only in `backend/.dev.vars` (git-ignored) or Worker secrets.
- JWTs are verified for signature, issuer, audience and expiry. Guest access is disabled in deployed config.
- RLS lets each student read and write only their own rows: `profiles`, `sync_records`, and storage folders. `user_id` can't be changed. Quota tables have no client access.
- Request size limits: 10 MB per PDF, plus text limits on every field. CORS allowlist. Request IDs. Timeouts. Meaningful 4xx/5xx errors.
- Markdown is rendered with React Native text components, so no HTML is ever injected. Only `http(s)` links open. Untrusted documents are passed to the AI as quoted data, with instructions to ignore any commands inside them.
- Code from students is never executed anywhere.
- The service worker never caches `/api` requests or other origins, and never stores app downloads or the version file.
- In-app updates (ADR-146) open only an https `.apk` on Learnivo's own website; installing is always Android's own screen after the student's tap. Releases are signed with a private key kept outside the project.

**Not yet done:**

- A formal threat-model review.
- Executing the pgTAP RLS tests against a real database.
- A dependency audit triage. `npm audit` reports advisories in dev tooling; see TEST_REPORT.
- Rate limiting per IP beyond the daily quotas.

## 4. Privacy policy (draft)

**Learnivo AI Privacy Policy (draft, 2026-12-05)**

- **What we collect:**
  - If you create an account: your email (or Google/Apple sign-in identity) and the study material you choose to sync.
  - If you use AI: the questions and material you send, which pass through our server to an AI provider.
  - We count how many AI requests you make each day, to share the free allowance fairly.
  - If you send feedback: your message, and the question and answer you report if you choose to attach them.
  - Only if you switch it on: daily counts of how much you used the app (no content), to see whether Learnivo helps students. You can switch it off, which deletes them.
  - For each AI request, whether it worked and how long it took (no content, not linked to you).
- **What we don't collect:** we don't sell data, show ads, track you across apps, or access your contacts or precise location.
- **Where it goes:**
  - Synced data is stored with Supabase.
  - The API runs on Cloudflare.
  - AI requests go to the provider shown in the app (Groq, OpenRouter free models, or Google Gemini if enabled).
  - Your uploaded documents are only sent to providers that don't train on data.
  - If you switch on search by meaning for a document, its text is sent once to our server's host (Cloudflare) to be turned into numbers that stay on your device.
  - If you use study groups: what you post or share is seen by that group's members; anything reported is also seen by Learnivo's moderators. If you appeal a suspension, your appeal and the moderators' reply are stored with your account, read only by you and the moderators, and deleted with your account.
- **Your choices:** use the app without an account; turn Memory on or off; export your data; delete local data or your whole account at any time from Privacy & data.
- **Retention:**
  - Account data is kept until you delete it.
  - Daily usage counters are deleted after a short period.
  - AI providers' own retention is described in the app and in their policies.
- **Age:** Learnivo is for students aged 18 and over. By using it you confirm you are 18 or older.
- **Contact:** *(owner to provide a support email before launch)*.

## 5. Terms of use (draft)

- Learnivo AI is free for students. There are no paid tiers, ads or purchases.
- AI usage is subject to fair-use daily limits, which may change as free provider quotas change. **Unlimited use is not promised.**
- AI answers can be wrong. Check important information. Code suggestions are untested unless stated.
- **Academic integrity:**
  - Use Learnivo to learn.
  - Don't use it during live or proctored exams.
  - Don't submit AI-generated work as your own where that isn't allowed. Cite sources.
- Only upload material you have the right to use. Your uploads are private to you and are not redistributed.
- Record lectures only with permission (when audio features arrive).
- We may suspend accounts that abuse the service, for example by automated scraping or by trying to get around limits.
