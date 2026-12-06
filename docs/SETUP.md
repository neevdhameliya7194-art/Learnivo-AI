# Setup guide (Windows, beginner-friendly)

This guide gets Learnivo AI running on your laptop and your phone. You don't need to write any code.

## 1. Install the tools (one time)

| Tool | Where | Notes |
|---|---|---|
| Node.js **LTS** | https://nodejs.org/en/download | Pick the Windows installer (LTS). Accept the defaults. |
| Git | https://git-scm.com/download/win | Accept the defaults. |
| VS Code (recommended) | https://code.visualstudio.com/ | For opening files such as `backend/.dev.vars`. |

To check the install, open **PowerShell** (Start menu → type "PowerShell") and run:

```powershell
node --version
```

```powershell
git --version
```

Both should print a version number. You do **not** need to change PowerShell's execution policy. All project scripts run through `npm`.

## 2. Open the project

In VS Code, choose **File → Open Folder…** and pick the `Learnivo-AI` folder. Then open a terminal with **Terminal → New Terminal**. It opens in the project folder.

> **OneDrive tip:** this project lives inside OneDrive. Syncing thousands of `node_modules` files makes installs slow. If installs are very slow, right-click the `node_modules` folders and choose **"Free up space"**, or pause OneDrive sync while installing. Moving the project outside OneDrive (for example `C:\dev\Learnivo-AI`) also works well.

## 3. Install and run

```powershell
npm run setup
```

```powershell
npm run dev
```

Open **http://localhost:8081**. Press **Ctrl+C** in the terminal to stop.

`npm run setup` creates two private settings files that are never committed to Git:

- `backend/.dev.vars`: server secrets (AI keys). Empty values are fine.
- `mobile/.env`: public app settings. Empty values are fine.

## 4. Try it on your phone (Expo Go)

1. Install **Expo Go** from the Google Play Store (Android) or the App Store (iPhone).
2. Run this command:

   ```powershell
   npm run start
   ```

3. **Android:** open Expo Go and scan the QR code shown in the terminal. **iPhone:** scan it with the Camera app.
4. The phone and laptop must be on the **same Wi-Fi**.

**If the phone can't connect:**

- Windows may ask whether Node.js may use the network. Allow it on **Private networks** only.
- Some college or office Wi-Fi blocks devices from seeing each other. A phone hotspot usually works.
- As a last resort, try this command. It creates a temporary public tunnel, so use it only when needed:

  ```powershell
  npm run start --workspace mobile -- --tunnel
  ```

- For AI and PDF import on the phone, the app needs to reach the API on your laptop. During local development it automatically uses the laptop's address on port 8787.

> Expo Go testing is a development preview. A real installable Android app (APK) is a separate build step: see [DEPLOYMENT.md](DEPLOYMENT.md).

## 5. Add a free AI key (optional)

Start with **Groq**. Its free tier needs no card, and it doesn't keep data by default.

1. Sign in at https://console.groq.com/keys and click **Create API Key**.
2. Open `backend/.dev.vars` in VS Code and paste the key after `GROQ_API_KEY=`. Save the file.
3. Stop `npm run dev` with Ctrl+C, then start it again.

Never paste keys into chat messages, screenshots, `mobile/.env` or any `EXPO_PUBLIC_` value. Those get bundled into the app.

Optional extras, one at a time:

- **OpenRouter:** https://openrouter.ai/settings/keys → `OPENROUTER_API_KEY`. Only models ending in `:free` are allowed. Private documents are never sent there.
- **Google Gemini:** https://aistudio.google.com/apikey → `GEMINI_API_KEY`. It stays **off** until you also set `GEMINI_TERMS_ACK=true`. The free tier is for users 18+, and Google may use free-tier content to improve its products. Read [PRIVACY.md](PRIVACY.md) before turning it on.

## 6. Accounts and cloud sync (optional)

Without this step the app works in **local mode**: data stays on the device, with no sign-in. To add Google and email sign-in plus sync across devices, follow "Supabase" in [DEPLOYMENT.md](DEPLOYMENT.md).

## 7. Run the checks

```powershell
npm run check
```

This runs type-checking, linting and all automated tests. It should end without errors.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Address already in use` / port **8787** busy | Another program is using that port. In one terminal, start the API on another port: `npx --workspace backend wrangler dev --local --port 8788`. Put `EXPO_PUBLIC_API_URL=http://localhost:8788` in `mobile/.env`, then run `npm run web` in a second terminal. |
| `The Workers runtime crashed unexpectedly` (often after the laptop sleeps) | Nothing to do. `npm run dev` restarts the API automatically within about 30 seconds and the web app keeps running. If it says automatic restarts are paused, press Ctrl+C and run `npm run dev` again. |
| Port 8081 busy | Close the other Expo window, or run `npm run web -- --port 8082`. |
| Home says "Offline mode" | Normal when no AI key is set or the API isn't running. Offline tools still work. |
| `npm install` very slow or `EPERM` errors | OneDrive is syncing `node_modules`. See the OneDrive tip in section 2. |
| Phone shows "Network request failed" | Same Wi-Fi? Firewall allowed for Private networks? Try a hotspot. |
| Something else | Run `npm run doctor`, then ask the development assistant. Paste the error text, never your keys. |

## Resuming work with the development assistant

Open this folder in the development assistant and say "continue building Learnivo". the assistant reads the product spec, `docs/BUILD_STATE.md`, `docs/DECISIONS.md` and `docs/FEATURE_MATRIX.md`, then picks up where it left off.
