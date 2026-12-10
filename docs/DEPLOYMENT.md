# Deployment guide

> **Status (2026-12-06):** step 1 (Groq) and step 2 (Supabase, project `learnivo`) are done locally. Steps 3–5 have not been run. Every step creates accounts or public resources, so each needs the owner's go-ahead. All services below have free tiers. **Never enter payment details.** If a page asks for a card, stop and ask. Free limits change, so check the linked pricing pages first.

Recommended order:

1. AI key (local only)
2. Supabase (accounts and sync)
3. API on Cloudflare
4. Website (PWA)
5. Android APK

## 1. AI key (local, no deployment)

See [SETUP.md §5](SETUP.md#5-add-a-free-ai-key-optional). Groq first.

## 2. Supabase: accounts and cloud sync

Free plan: https://supabase.com/pricing. Free projects pause after a period of inactivity.

1. Create a project at https://supabase.com/dashboard. Choose region **Mumbai (ap-south-1)** for Indian students. Save the database password in a password manager.
2. Apply the database schema. The easiest way: open **SQL Editor**, paste the contents of `supabase/migrations/20261205000000_init.sql`, and click **Run**. The CLI alternative:

   ```powershell
   npx supabase login
   ```

   ```powershell
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```

   ```powershell
   npx supabase db push
   ```

   Later migrations in `supabase/migrations/` are applied the same way, oldest first. `20261206120000_mock_exams.sql` lets timed mock exams sync and `20261206170000_mind_maps.sql` lets mind maps sync (each only widens the list of allowed record types). Preview with `npx supabase db push --dry-run` before applying.

3. Under **Authentication → URL Configuration**, add these redirect URLs:
   - `http://localhost:*/auth/callback` and `http://127.0.0.1:*/auth/callback` (local web, any port)
   - `learnivo://auth/callback` (installed app)
   - `exp://**` (Expo Go, development only)
   - Your website URL + `/auth/callback` once it exists
4. Under **Authentication → Providers**:
   - Email is on by default.
   - For **Google** (done for project `learnivo` on 2026-12-06): in Google Cloud, create a project, set up **Google Auth Platform** (External, Testing, add test users), then create a **Web application** client whose redirect URI is the callback URL Supabase shows (`https://<ref>.supabase.co/auth/v1/callback`). Paste the client ID and secret **into Supabase**, not into this project. Google sign-in is not declared in `supabase/config.jsonc`, so `supabase config push` leaves it alone; don't add it there without an `env(...)` secret. Before launch, publish the consent screen so students other than test users can sign in.
   - **Apple**: requires a paid Apple Developer membership. Skip it for now.
   - **Emails (needed before real students sign up):** Supabase's built-in mailer only sends to project team members, 2 an hour. Set up free custom SMTP under **Authentication → Emails → SMTP Settings**. Used now: Gmail, host `smtp.gmail.com`, port `465`, username = the full Gmail address, password = a 16-letter **app password** made at https://myaccount.google.com/apppasswords **while signed in to that same Gmail** (needs 2-Step Verification). Check it first with `node scripts/check-gmail-smtp.mjs` (sends nothing). Before launch, switch to a sender on your own domain (e.g. Resend's free tier).
   - **Email templates** are in `supabase/templates/` and declared in `supabase/config.jsonc`. Their links use `token_hash` so they work on any device. Apply changes with `npx supabase config push`. Check `npx supabase config diff` first: it should list only the changes you meant to make.
5. Copy the values. The **Connect** button (top of the dashboard) shows the Project URL. Keys are under **Settings → API Keys**.
   - Into `mobile/.env`:
     - `EXPO_PUBLIC_SUPABASE_URL` = Project URL (`https://xxxx.supabase.co`)
     - `EXPO_PUBLIC_SUPABASE_ANON_KEY` = the **publishable** key (`sb_publishable_…`). It is safe in the app because RLS protects every table.
   - Into `backend/.dev.vars` (secret, never in the app):
     - `SUPABASE_URL` = Project URL
     - `SUPABASE_SERVICE_ROLE_KEY` = a **secret** key (`sb_secret_…`). The legacy `service_role` key also works, but Supabase is deprecating legacy keys in early 2027.
     - `SUPABASE_JWT_SECRET` = leave empty. Sign-in tokens are then verified with the project's public keys (JWKS). Only fill it in if your project still signs tokens with the legacy JWT secret.
   With the CLI (after `supabase link`), the keys can be written straight into these files without showing them; use `npx supabase projects api-keys --reveal -o json`, because without `--reveal` the secret key is masked and won't work.
6. Restart `npm run dev`. Profile → Account & sync now shows the sign-in options.
7. Check it: `npm run test:supabase` creates two throwaway test users, checks that neither can see the other's data, checks sign-in tokens and account deletion, then deletes them.

**RLS tests** need Docker Desktop and the Supabase CLI:

```powershell
npx supabase start
```

```powershell
npx supabase test db
```

## 3. API on Cloudflare Workers

**Live since 2026-12-06:** https://learnivo-api.neevora.workers.dev (Cloudflare account: the owner's personal account, free Workers plan, owner approved). Secrets set: `GROQ_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `OPENALEX_API_KEY` (free key, added by the owner 2026-12-07). Guests off; 40 AI requests per student per day, 800 per day in total. Check it any time with `npm run test:api-live -- https://learnivo-api.neevora.workers.dev` (uses 3 AI requests and one throwaway account).


Free plan: https://developers.cloudflare.com/workers/platform/pricing/ (daily request limits apply).

```powershell
npx --workspace backend wrangler login
```

Store the secrets once each. Wrangler prompts for the value, so the key is never typed into a file or chat:

```powershell
npx --workspace backend wrangler secret put GROQ_API_KEY
```

```powershell
npx --workspace backend wrangler secret put SUPABASE_URL
```

```powershell
npx --workspace backend wrangler secret put SUPABASE_SERVICE_ROLE_KEY
```

Optional secrets, the same way: `OPENALEX_API_KEY` (free at https://openalex.org/settings/api; without it OpenAlex shares a tiny daily budget per network address and Crossref carries the search), `OPENROUTER_API_KEY`, `GEMINI_API_KEY` (plus a `GEMINI_TERMS_ACK` var only after the owner's decision), and `SUPABASE_JWT_SECRET`. Optional plain setting (not secret): `GROQ_VISION_MODEL` (default `qwen/qwen3.8-27b`, used by the image doubt scanner; check `GET /openai/v1/models` if Groq retires it), `GROQ_STT_MODEL` (default `whisper-large-v3-turbo`, used by voice and lectures), and the daily audio allowances in seconds `DAILY_AUDIO_SECONDS` (1800), `DAILY_GUEST_AUDIO_SECONDS` (300), `DAILY_GLOBAL_AUDIO_SECONDS` (21600; Groq's free tier is about 28,800 a day).

Set `ALLOWED_ORIGINS` to the website's URL, using `vars` in `backend/wrangler.jsonc` or a secret. `ALLOW_GUEST` stays `"false"` in production.

Deploy:

```powershell
npm run deploy --workspace backend
```

Wrangler prints the URL, e.g. `https://learnivo-api.<your-subdomain>.workers.dev`. Put it in `mobile/.env` as `LEARNIVO_API_URL`: `npm run build:apk` builds installed apps against it, while `npm run dev` keeps using the API on this PC. (Setting `EXPO_PUBLIC_API_URL` instead would point every build, including local development, at the published API.)

A deploy can also take all secrets at once from a JSON file kept outside the project and deleted afterwards: `npx --workspace backend wrangler deploy --secrets-file <file>`. That is how the first deploy was done, so the API was never live without its keys.

**Search by meaning (since 2026-12-09):** `backend/wrangler.jsonc` has an `ai` binding, so a normal deploy also gives the API Cloudflare Workers AI for document embeddings. It needs no key and no paid plan: the free allocation is 10,000 neurons a day, and on the free Workers plan anything beyond it fails with an error instead of being billed (checked in Cloudflare's pricing page on 2026-12-09). The API keeps its own smaller daily allowance (`DAILY_EMBED_LIMIT`, `DAILY_GUEST_EMBED_LIMIT`, `DAILY_GLOBAL_EMBED_LIMIT`). To switch the feature off, remove the `ai` line and deploy; the app then stops offering it. Check it after a deploy with `npm run test:embed`. A local `npm run dev` server has no embedding model, so the option is not offered there.

**Rollback:** list versions, then roll back:

```powershell
npx --workspace backend wrangler deployments list
```

```powershell
npx --workspace backend wrangler rollback
```

## 4. Website and installable PWA (free iPhone option)

**Main address since 2026-12-07:** https://learnivo-ai.pages.dev (Cloudflare Pages project `learnivo-ai`, free plan; static files only). The first address, https://learnivo.neevora.workers.dev (since 2026-12-06), keeps serving the same build: `npm run deploy:web` publishes to both. The Pages project was created with `npx wrangler pages project create learnivo-ai --production-branch main --force` (without `--force`, wrangler turns Pages commands into a Workers deploy, and a workers.dev address always contains the account name). The name `learnivo` was taken on pages.dev.

To publish a new version after changes:

```powershell
npm run deploy:web
```

`scripts/deploy-web.mjs` builds the site against the published API (`LEARNIVO_API_URL` in `mobile/.env`), adds `mobile/dist/_headers` (security headers and a Content Security Policy that only allows this site, the API and the Supabase project), then runs `wrangler deploy` with `mobile/wrangler.jsonc` (Worker `learnivo`, static assets, single-page-app fallback so links like `/mindmap/…` open the app). Cloudflare now hosts Pages-style sites as Workers static assets; static file requests are free and unlimited.

The website address must also be allowed in two places (done for both addresses above on 2026-12-07; `site_url`, used in sign-in emails, is the Pages address):

- the API's `ALLOWED_ORIGINS` in `backend/wrangler.jsonc`, then `npx wrangler deploy` in `backend/`;
- Supabase sign-in addresses: `site_url` and `additional_redirect_urls` in `supabase/config.jsonc`, then `npx supabase config push` (it shows the changes and asks first).

To test the production build on this PC without publishing:

```powershell
npm run export:web
```

```powershell
npm run preview:web
```

(http://localhost:4173, uses the local API.)

On iPhone, open the site in Safari, then **Share → Add to Home Screen**. On Android Chrome, use **Install app**.

**Rollback:** `npx wrangler deployments list --name learnivo`, then `npx wrangler rollback <version-id> --name learnivo` (or in the Cloudflare dashboard: Workers → learnivo → Deployments).

## 5. Android APK

The app ID `com.learnivo.ai` is **provisional**. Finalise it before any store upload, because it can't be changed later.

**Option A: EAS cloud build** (free Expo account, limited monthly builds; https://expo.dev/pricing):

```powershell
npx --workspace mobile eas-cli login
```

```powershell
npx --workspace mobile eas-cli build --platform android --profile preview
```

`preview` produces an installable **APK**. `production` produces an **AAB** for the Play Store, which requires a one-time paid Play Console registration. That needs owner approval.

**Option B: local build on this PC (free, no account; verified 2026-12-06).**

Needs Java 17 or 21 (`JAVA_HOME`) and the Android SDK. This PC has Microsoft OpenJDK 21 and the SDK in `C:\Users\Neev\dev\android-sdk` (the script finds it there; elsewhere, set `ANDROID_HOME`). Android Studio is not required.

```powershell
npm run build:apk
```

The APK appears in `build/learnivo-ai-<version>.apk` (for 64-bit phones and the emulator; add `-- --all-abis` for old 32-bit phones). The first build takes 15–25 minutes, later ones about 10.

What the script does, and why:
- Windows limits paths to 260 characters, and building inside OneDrive goes over it. So the script copies the source (not secrets such as `supabase/.db-password` or `backend/.dev.vars`) to `C:\lv` (change with `LEARNIVO_BUILD_DIR`), builds there and copies the APK back. `C:\lv` is only a build cache and can be deleted at any time.
- The config plugin `mobile/plugins/withShortCmakePaths.js` sets `CMAKE_OBJECT_PATH_MAX=250` so CMake shortens over-long object folder names (ADR-019).

**Signing (since 2026-12-09, ADR-146).** APKs are signed with Learnivo's private release key in `C:\Users\Neev\dev\learnivo-signing\`. It holds `learnivo-release.jks` and `keystore.properties` (with the password), and it is outside the project, OneDrive and Git. **Back this folder up** (for example to a USB stick or a password manager), because without it no future version can install over the app. Without the folder the script falls back to the debug key, for testing only. An APK signed with the old debug key must be uninstalled once before the first release-key APK installs. A Play Store upload would still need the AAB from Option A's `production` profile.

**Email links open the app (since 2026-12-10, ADR-178).** `mobile/public/.well-known/assetlinks.json` holds the SHA-256 of the release signing certificate (check it with `apksigner verify --print-certs build/learnivo-ai-<ver>.apk`). If the key ever changes, update that file and redeploy the website first. Check on a phone or emulator with `adb shell pm get-app-links com.learnivo.ai` (should say `verified`).

### Publishing an update that installed apps pick up (free)

```powershell
npm run release:android -- --notes "What changed|Another change"
```

This raises the version in `mobile/app.json` (for example 0.2.0 → 0.2.1, build 2 → 3) and builds a phones-only APK signed with the release key. It also writes `build/release/` (the APK plus `app-version.json`). Commit `mobile/app.json`, then:

```powershell
npm run deploy:web
```

The website then serves `/app-version.json` and `/download/learnivo-ai-<version>.apk` (free; Cloudflare's limit is 25 MiB per file, and the script stops if the APK is bigger). Installed apps check at most every 12 hours, or when a student taps Help & about → Check for updates. They show **Update available**, and the download opens Android's own install screen; notes, cards and progress stay. The website updates itself and shows a Reload button.

**Rollback:** run `npm run release:android` from the previous good code; it produces a higher build number with the old behaviour. Android never installs a lower build number over a higher one.

**Install on an Android phone:** copy the APK to the phone (USB, Google Drive or email it to yourself), open it, and allow "Install unknown apps" for the app you opened it with when Android asks. With the phone connected by USB and USB debugging on, you can instead run `adb install -r buildlearnivo-ai-0.1.0.apk`.

**AI in the installed app** needs the API online (section 3). Until it is deployed, the APK runs in honest offline mode: offline tools, sample content, accounts and cloud sync work; AI answers and PDF reading say the server is unreachable.

## 6. iOS

- Expo Go on an iPhone works for development.
- A standalone iOS build, TestFlight or the App Store needs an **Apple Developer Program membership (paid)** and EAS or macOS. Config is ready in `mobile/eas.json` and `app.json` (`bundleIdentifier: com.learnivo.ai`). **Blocked pending the owner's decision.**
- The free alternative for iPhone users is the PWA (step 4).

## Running costs: ₹0 (checked 2026-12-09)

| Part | Free plan used | Limit to watch | If it is reached |
|---|---|---|---|
| Website + APK downloads | Cloudflare Pages / Workers static files | 25 MiB per file, 20,000 files | Static requests are free and unlimited |
| API | Cloudflare Workers Free | 100,000 requests a day (resets 05:30 IST) | Requests fail with an error until the reset; nothing is billed |
| Database, sign-in, sync | Supabase Free | Pauses after 1 week without activity; 2 free projects | The daily job (ADR-147) keeps it active; if it pauses anyway, press Restore in the dashboard (free) |
| AI | Groq / OpenRouter free models, with Learnivo's own daily caps | Provider free quotas | Students see "today's free AI capacity is used"; offline tools keep working |
| Document search by meaning | Workers AI free allowance | 10,000 neurons a day | Falls back to word search |

None of these free plans needs a payment method. On the free plans, reaching a limit stops the service until it resets instead of billing. Never add a card or switch to a paid plan without a deliberate decision.

## Release checklist (before sharing publicly)

- [ ] Owner approves the public launch and the app ID.
- [ ] Privacy policy and terms reviewed (docs/PRIVACY.md), with a support email added.
- [ ] RLS tests executed and passing.
- [ ] `ALLOW_GUEST=false` and `ALLOWED_ORIGINS` set in production.
- [ ] Provider free-tier terms re-checked and the Gemini decision recorded.
- [ ] `npm run check` passes and the APK is installed and tested on a real phone.
- [ ] Trademark and domain availability for "Learnivo" checked.
