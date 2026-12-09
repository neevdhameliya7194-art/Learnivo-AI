# Native flow tests (Maestro)

These files drive the installed Android or iOS app the way a student would. They are optional and
free: [Maestro](https://maestro.mobile.dev) is an open-source tool that runs on your own computer.

**Status: all 5 flows pass** on the Android 16 emulator with Maestro 2.13.0 (2026-12-09, run twice in a row, about 3.5 minutes each). They have not been run on a real phone or on iOS.

## Run them

1. Start an Android emulator (or plug in a phone with USB debugging) and install the app:
   `npm run build:apk`, then `adb install -r build/learnivo-ai-0.1.0.apk`
2. From the project folder:

```powershell
npm run test:native
```

One flow only: `npm run test:native -- .maestro/04-code-check.yaml`

The script looks for Maestro in `%USERPROFILE%devmaestro` (where it is installed on the build
computer), then on the PATH, and switches off Maestro's usage reporting.

## Installing Maestro on another computer

Needs Java 17 or newer. Download `maestro.zip` from the official releases page
(https://github.com/mobile-dev-inc/Maestro/releases), check it against `checksums_sha256.txt`
from the same page, and unzip it so that `%USERPROFILE%devmaestroinmaestro.bat` exists.
Full instructions: https://docs.maestro.dev/getting-started/installing-maestro

## Writing flows: two things learned

- Do not use `hideKeyboard`. On Android it presses Back, which can close the screen. Tap a heading
  to close the keyboard, or scroll to the next control.
- Tabs that scroll sideways may be off-screen on a phone; open them with a link
  (`learnivo://study?tab=cards`) instead of tapping their label.

`helpers/onboard.yaml` is a shared first step, not a test of its own.

Each flow starts from a freshly cleared app, uses only sample or typed-in data, and needs no
account and no internet.

| Flow | What it checks |
|---|---|
| `01-onboarding.yaml` | First run: welcome, optional steps, lands on Home with the five tabs |
| `02-task-offline.yaml` | Add a planner task, complete it, restart the app, it is still there |
| `03-flashcards.yaml` | Open the sample deck, flip a card, grade it |
| `04-code-check.yaml` | DSA practice: the starter function fails, a correct one passes (code runs in the on-device sandbox) |
| `05-lab-link.yaml` | A `learnivo://lab/...` link opens the right visual lab |
