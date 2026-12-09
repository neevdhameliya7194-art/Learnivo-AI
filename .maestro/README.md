# Native flow tests (Maestro)

These files drive the installed Android or iOS app the way a student would. They are optional and
free: [Maestro](https://maestro.mobile.dev) is an open-source tool that runs on your own computer.

**Status: written, not yet run.** Maestro is not installed on the build computer, so these flows
have not been executed. The same paths are covered in the browser by `tests/e2e/` and were checked
by hand on the Android emulator (see `docs/TEST_REPORT.md`).

## Run them

1. Install Maestro (needs Java 17+): follow the official instructions at
   https://docs.maestro.dev/getting-started/installing-maestro
2. Start an Android emulator (or plug in a phone with USB debugging) and install the app:
   `npm run build:apk`, then `adb install -r build/learnivo-ai-0.1.0.apk`
3. From the project folder:

```powershell
maestro test .maestro
```

`_onboard.yaml` is a shared first step, not a test of its own.

Each flow starts from a freshly cleared app, uses only sample or typed-in data, and needs no
account and no internet.

| Flow | What it checks |
|---|---|
| `01-onboarding.yaml` | First run: welcome, optional steps, lands on Home with the five tabs |
| `02-task-offline.yaml` | Add a planner task, complete it, restart the app, it is still there |
| `03-flashcards.yaml` | Open the sample deck, flip a card, grade it |
| `04-code-check.yaml` | DSA practice: the starter function fails, a correct one passes (code runs in the on-device sandbox) |
| `05-lab-link.yaml` | A `learnivo://lab/...` link opens the right visual lab |
