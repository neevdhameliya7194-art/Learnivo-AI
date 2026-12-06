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

Optional secrets, the same way: `OPENROUTER_API_KEY`, `GEMINI_API_KEY` (plus a `GEMINI_TERMS_ACK` var only after the owner's decision), and `SUPABASE_JWT_SECRET`.

Set `ALLOWED_ORIGINS` to the website's URL, using `vars` in `backend/wrangler.jsonc` or a secret. `ALLOW_GUEST` stays `"false"` in production.

Deploy:

```powershell
npm run deploy --workspace backend
```

Wrangler prints the URL, e.g. `https://learnivo-api.<your-subdomain>.workers.dev`. Put it in `mobile/.env` as `EXPO_PUBLIC_API_URL`.

**Rollback:** list versions, then roll back:

```powershell
npx --workspace backend wrangler deployments list
```

```powershell
npx --workspace backend wrangler rollback
```

## 4. Website and installable PWA (free iPhone option)

```powershell
npm run export:web
```

```powershell
npm run preview:web
```

The preview runs at http://localhost:4173. The output folder `mobile/dist` is a static site and needs **HTTPS**, which service workers require. Free options: Cloudflare Pages, Netlify or Vercel hobby tiers. With Cloudflare Pages (`wrangler login` already done):

```powershell
npx wrangler pages deploy mobile/dist --project-name learnivo
```

Configure it as a single-page app so unknown paths serve `index.html`. Cloudflare Pages does this automatically when there is no `404.html`.

On iPhone, open the site in Safari, then **Share → Add to Home Screen**. On Android Chrome, use **Install app**.

**Rollback:** in the Pages dashboard, pick a previous deployment and click **Rollback**.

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

**Option B: local build.** Install Android Studio and the SDK, then:

```powershell
npx --workspace mobile expo run:android --variant release
```

## 6. iOS

- Expo Go on an iPhone works for development.
- A standalone iOS build, TestFlight or the App Store needs an **Apple Developer Program membership (paid)** and EAS or macOS. Config is ready in `mobile/eas.json` and `app.json` (`bundleIdentifier: com.learnivo.ai`). **Blocked pending the owner's decision.**
- The free alternative for iPhone users is the PWA (step 4).

## Release checklist (before sharing publicly)

- [ ] Owner approves the public launch and the app ID.
- [ ] Privacy policy and terms reviewed (docs/PRIVACY.md), with a support email added.
- [ ] RLS tests executed and passing.
- [ ] `ALLOW_GUEST=false` and `ALLOWED_ORIGINS` set in production.
- [ ] Provider free-tier terms re-checked and the Gemini decision recorded.
- [ ] `npm run check` passes and the APK is installed and tested on a real phone.
- [ ] Trademark and domain availability for "Learnivo" checked.
