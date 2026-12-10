# Contributing to Learnivo AI

Thanks for your interest. Learnivo is a free learning app for engineering and IT students, so changes should help students learn, and keep the app free, private and reliable.

## Before you start

- For bugs, open an issue with the **Bug report** template. For ideas, use **Feature request**.
- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Security problems go through private reporting, not issues: see [SECURITY.md](SECURITY.md).

## Development setup

You need Node.js 20 or newer and Git. No accounts or keys are needed: the app runs in offline mode with clearly labelled sample content.

```powershell
npm run setup
npm run dev
```

Open http://localhost:8081. Full steps are in [docs/SETUP.md](docs/SETUP.md).

## Making a change

1. Create a branch from `master`.
2. Keep the change focused, and add or update tests next to it:
   - `packages/shared/test` for learning logic;
   - `backend/test` for the API;
   - `mobile/test` for the app;
   - `tests/e2e` for browser flows.
3. Run the checks before you push:
   ```powershell
   npm run check
   ```
   This type-checks, lints and runs every unit test. For UI changes, also run `npm run test:e2e`.
4. Database changes go in a **new** migration in `supabase/migrations`. Never edit an applied migration, and never remove data in a migration. Add pgTAP tests in `supabase/tests`.
5. Open a pull request and fill in the template.

## Ground rules

- **No secrets in code:** no keys, tokens or personal data in code, tests, logs or screenshots. Public config only goes in `.env.example`.
- **No paid services:** no paid services, ads, trackers or analytics SDKs.
- **Honest labels:** label anything that isn't real AI as such. Never show placeholder success for a feature that doesn't work.
- **Accessibility:** screen-reader labels, 44 px touch targets, and both light and dark themes.
- **Treat outside content as data:** AI output and anything from users or documents is untrusted. Render it as text and never execute it.

## Code of conduct

Be respectful and constructive. Harassment, discrimination or personal attacks are not tolerated in issues, pull requests or study-group content.
