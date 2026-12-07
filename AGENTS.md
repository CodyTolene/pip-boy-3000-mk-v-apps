# Agents.md — LLM Instructions for Pip-Boy 3000 Mk V App Development & Review

This file governs how LLM-powered agents behave when working in this repository
(`CodyTolene/pip-boy-3000-mk-v-apps`): generating app code, porting Pip-Boy 3000
(3000a) holotapes, changing existing apps, or auditing pull requests for the
**Pip-Boy 3000 Mk V** (The Wand Company replica). Follow these rules strictly.

> **This is not the 3000a ruleset.** The Mk V is different hardware with a
> different OS layer. Several 3000a rules are the _opposite_ on the Mk V (for
> example, 3000a holotapes are an un-invoked function that returns an object; Mk
> V apps run immediately and set `Pip.remove`). When porting, use
> [section 7](#7-porting-a-3000a-holotape) as the checklist.

How to read the markers in this file:

- **(convention)** — comes from on-device testing in this project rather than
  official documentation.
- **1.35 note** — comes from reading the Mk V firmware package
  `blueprint_2v29.402-1.35.zip` (FW.JS `VERSION` 1.35, Espruino 2v29.402),
  collected in [section 8](#8-firmware-135-evidence). Where a 1.35 note differs
  from a rule's stated reason, **the rule stays** (it is still safe on 1.35);
  the note corrects the reason or adds a device test. The firmware was read, not
  re-tested on hardware for this file.
- **Unverified** — no supporting evidence in the firmware, repositories or
  documentation reviewed. Test on a device before relying on it.
- Everything else is sourced (see [Sources](#sources)).

---

## Table of Contents

- [1. Project Context](#1-project-context)
- [2. Repository & Workflow](#2-repository--workflow)
- [3. Code Generation Rules](#3-code-generation-rules)
- [4. Registration & Metadata](#4-registration--metadata)
- [5. Review & Audit Rules](#5-review--audit-rules)
- [6. Anti-Patterns (Do Not Generate)](#6-anti-patterns-do-not-generate)
- [7. Porting a 3000a Holotape](#7-porting-a-3000a-holotape)
- [8. Firmware 1.35 Evidence](#8-firmware-135-evidence)
- [Appendix: Quick Reference](#appendix-quick-reference)
- [Sources](#sources)

---

## 1. Project Context

- **Platform:** Pip-Boy 3000 Mk V replica (The Wand Company) running Espruino.
  Apps are JavaScript files on the SD card, launched from **INV > APPS**. The
  device has two layers: the Espruino firmware binary (`pipboy.bin`) and the
  Pip OS (`FW.JS` plus media) on the SD card.
- **Display:** 480×320 LCD. Apps draw into a **400×300, 2bpp** area that is
  blitted to the LCD at offset **(40, 11)** — the same technique the official
  Custom Image app uses. All coordinates in this file are in that 400×300 space.
- **Visible area (convention):** the screen bezel is a rounded "squircle" that
  hides the outer edge of the 400×300 area. Keep everything **at least 8px from
  every edge** (x 8–391, y 8–291) and out of the rounded corners (treat them as
  ~34px-radius arcs centred at (42, 42), (357, 42), (42, 257) and (357, 257)).
- **Inputs:**
  - `knob1` — the left wheel (up/down, with a click/press). Callback value:
    `> 0` = up, `< 0` = down, `0` = press. **No long-press flag** is passed.
    _1.35 note:_ FW.JS sends exactly `1` or `-1` for a rotation and `0` for a
    press (20ms debounce), and its own menus treat a positive value as up.
  - `knob2` — the top left/right scroller. `> 0` = right / next, `< 0` = left /
    previous.
  - `torch` — the top torch button. By convention, apps use it to cycle screen
    brightness. The event carries no value.
  - Mode dial (`MODE_SELECTOR`) / mode buttons — on firmware where the OS reads
    them while an app runs, they leave the app and the OS calls `Pip.remove()`.
    _1.35 note:_ in FW.JS 1.35 the dial is only read by the main menu's 50ms
    poll, and the launcher stops that poll before it starts the app, so
    **turning the dial does nothing while a `USER` app runs**. Give every app an
    in-app exit (3.3) and confirm on your firmware.
  - Power button (`BTN_POWER`, pin A0) — turns the screen off and puts the
    Pip-Boy to sleep. **Do not rely on the OS to unhook the app when this
    happens**: sleep mode keeps executing JavaScript, so the app's timers and
    listeners carry on unless it is unhooked. Every app must unhook on a single
    press of the power button (see 3.2). _1.35 note:_ FW.JS 1.35 does call
    `Pip.remove()` before it sleeps or powers off, but only on release (short
    press) or after 2.5s (long press), never at the moment of the press, and
    the long-press path saves settings first. The app-side check stays mandatory
    (M24, M25).
- **Sensors:** there is **no accelerometer, gyro or tilt/shake sensor**. Never
  generate shake or motion features.
- **Memory:** very tight. Espruino on the Mk V is built with **5,000 variable
  blocks (about 65KB)** for _all_ JavaScript — the Pip-Boy OS's own code and
  data included — out of the STM32F407VE's 128KB main RAM (40KB of that is the
  audio/video stream buffer; the MCU's 192KB physical RAM is not the JS heap).
  Every value uses at least one block (10–16 bytes); every array or object
  element uses two. An app only gets what the OS leaves free, so treat RAM as
  the scarcest resource and follow [3.14](#314-memory-and-garbage).
  `process.memory().total` is the authoritative figure on a given firmware.
- **Language:** the device runs JavaScript (Espruino subset); sources in this
  repo are TypeScript whose types the build erases (2.5), so every runtime rule
  here applies to the code as written. No `async`/`await`, no ES modules.
  Template literals work (FW.JS 1.35 uses them). `Math.randInt` only exists from
  Espruino 2v25, so don't rely on it (see 3.10).
- **Storage:** the stock SD card is 256MB FAT16; a larger FAT32 card works. File
  names are case-insensitive (`title.min.js` and `TITLE.min.js` are the same
  file).
- **Pip API:** documented at
  [RobCo Pip-Boy 3000 Mk.V API](https://robco-industries.org/documentation/pipboy/3000mkv/api).
  The 3000a API
  ([robco …/3000/api](https://robco-industries.org/documentation/pipboy/3000/api))
  is a **different** API — do not assume a 3000a method exists on the Mk V
  ([7.5](#75-3000a-api--mk-v-status) lists what does). Never invent a method
  that is in neither the Mk V docs, the appendix, nor section 8.
- **Order of authority** when sources disagree: this file → RobCo Mk.V
  documentation → Mk V firmware (section 8) → official Wand Company apps → apps
  in this repo → real-device testing, which decides.

---

## 2. Repository & Workflow

### 2.1 Repository layout (CodyTolene/pip-boy-3000-mk-v-apps)

```
.github/              # PR template, README images
.github/workflows/    # validate.yml (pull requests), deploy.yml (main)
.husky/pre-commit     # Runs npm run verify on every commit (see 2.5)
.scripts/             # build, verify, upload and device tooling (TypeScript)
apps/<id>/            # One folder per app
games/<id>/           # One folder per game
types/                # Mk V typings: espruino, graphics, pip, firmware, app, legacy
dist/                 # Build output (gitignored), see 2.5
AGENTS.md             # This file
CODEOWNERS            # One line per app/game folder
LICENSE               # PolyForm Noncommercial 1.0.0 (tooling, types, docs)
```

Apps live under `apps/<id>/`, games under `games/<id>/`. Layout for new apps:

```
apps/<id>/            (or games/<id>/)
├── metadata.json     # Registration entry for pip-boy.com
├── README.md         # Description, controls, credits, license
├── ChangeLog         # Version history
├── LICENSE           # Optional, when the app's license differs from the repo's
├── storage/          # Required files: every metadata `storage` url
│   ├── APP.ts        # Main TypeScript source
│   ├── TYPES.d.ts    # The app's own type definitions
│   ├── ICON.png      # Icon
│   └── ...           # Images, sounds, extra .ts modules, data files
├── optional/         # `storageOptional` files, when used
└── previews/         # Preview media, when used
```

This is the layout of the `pip-boy-3000-holotapes` repo.

- **Only those four files and the three folders sit in an app folder.**
  `npm run verify` rejects anything else at the top level.
- **Every `storage` url is a file directly under `storage/`,** every
  `storageOptional` url directly under `optional/`, every preview (and an
  optional entry's `previewMp3` / `previewMp4`) directly under `previews/`,
  and the icon directly under `storage/`. No subfolders.
- **Repository file names are upper-case with lower-case extensions**
  (`APP.ts`, `TITLE.bin`, `TYPES.d.ts`). The path on the SD card is the
  entry's `name` in `metadata.json` and keeps whatever case the app expects;
  renaming a repository file never changes what is installed.
- **Type definitions live in `storage/TYPES.d.ts`,** never in a `.ts` source:
  every `interface` and `type` alias the app declares. The file is a global
  declaration file (no `import` / `export`), so prefix each name with the
  app's name in PascalCase (`BookItSaveFile`) and give it a JSDoc line. It is
  never built or installed. A file-local `declare let` / `declare const` for a
  global the app uses stays in the `.ts`, because it cannot be global.

- **Sources are TypeScript and build output is not committed.** `npm run build`
  erases the types and writes a readable `.js` and a minified `.min.js` for
  every `.ts` into `dist/pip-boy-3000-mk-v-apps/`; the minified build is what
  gets installed (M17, M23). Never commit a `.js` or a `.min.js`:
  `npm run verify` and CI reject them.
- **Every script is a typed `.ts` source, built the same way.** There are no
  prebuilt modules, no per-app build options and no `// @ts-nocheck`.
- The catalogs `apps/apps.json` and `games/games.json` are generated into
  `dist/` only. They are not in the repo.
- **Older apps were typed without changing their code.** Apps written before
  the move to TypeScript had types added around the JavaScript they already
  shipped, so they pass the type checker but still contain the patterns listed
  in 2.6. Passing `tsc` does not make an app a model to copy.
- Previews (`.mp4` clips, screenshots) sit in `previews/` and are listed in
  `metadata.json` `previews`.
- There are **no `APPINFO/*.info` files in the repo**: the app loader writes
  the `.info` file at install time from `metadata.json`. They only exist in
  hand-off folders and release zips (2.2, 4.3).

### 2.2 Working / hand-off folder (convention)

When delivering an app outside the repo (for testing or hand-off), use this flat
layout, named after the app's `id`:

```
<App Name>/
├── app.ts            # Source
├── <id>.js           # Minified build of app.ts (installed as USER/<id>.js)
├── <id>.info         # APPINFO file (see 4.3)
├── <id>.png          # Icon
├── metadata.json
├── README.md
├── ChangeLog
├── apps.json / games.json   # Catalog copy including this app's entry
└── <asset files>     # e.g. title.bin, sub-screen .min.js files, .wav
```

### 2.3 SD-card layout (what actually gets installed)

```
APPINFO/<id>.info            # App info (menu entry, file list for uninstall)
USER/<id>.js                 # The app (minified)
USER/<APP_ID>/...            # The app's own assets / save data
```

- `<APP_ID>` is the id in upper case with words split by `_` (e.g.
  `USER/BOOK_IT/`, `USER/VAULT_TEC_TIMER/`, `USER/MAGIC_8_BALL/`).
  **(convention)**
- A release zip that the user unpacks onto the SD card root mirrors exactly this
  layout, plus any empty folders the app expects (e.g. `TXT/`).
- _1.35 note:_ the launcher lists **every top-level `USER/*.js` file** as an app
  (any case, dot-files skipped) and only shows INV > APPS if at least one exists
  at boot. Extra `.js` modules must therefore live in `USER/<APP_ID>/`, never at
  the `USER/` root.
- _1.35 note:_ FW.JS also uses the `USER/` root for `USERIMG*.img`,
  `IDCARD.img`, `customLists.json` and the user's own `.avi` and `.wav` files
  (the DATA > MAINTENANCE players list them). Apps must not write files with
  those names or extensions there.
- **Names must be unique across everything installed (convention).** Two apps
  that share `USER/<id>.js`, `APPINFO/<id>.info` or the `USER/<APP_ID>/` folder
  overwrite each other, and two builds of the same app cannot share a folder.
  To install both, rename the id, the file, the folder and the `.info` name
  together (the Mesmetron holotape port became `mesmetronholo`). Anything that
  reads another app's folder must be updated to match.

### 2.4 ChangeLog format

```
<version>
<PR-or-changelink>
- <change description>
```

Newest entry first. No date line (unlike the 3000a format). The PR link is
`https://github.com/CodyTolene/pip-boy-3000-mk-v-apps/pull/<n>`; when the PR
number is not known yet, leave the trailing number off and say so in your
summary so it can be filled in.

### 2.5 Tooling and scripts

Requires Node.js 22.18 or newer (the scripts are TypeScript run by Node's
built-in type stripping) and `npm install`. Details are in
`.scripts/README.md`.

| Command          | What it does                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `npm run build`  | Builds every app and game into `dist/pip-boy-3000-mk-v-apps/`, with `apps.json` / `games.json`.  |
| `npm run verify` | Layout check, `tsc`, ESLint, Prettier check, metadata schema, minifier check, build, dist check. |
| `npm run format` | `prettier --write .` with the repo config.                                                       |
| `npm run upload` | Builds, then installs one app on a Pip-Boy connected by USB (`-- <id> --dry-run` prints a plan). |
| `npm run device` | Holds the serial port open: console (`eval`, `send`) and a device log.                           |

- **Build pipeline, the same for every `.ts`:** erase types (`ts-blank-space`;
  no transpile, no polyfills) → Prettier → `<name>.js` → terser (`compress` +
  `mangle`, `compress.directives: false`, `compress.hoist_funs: true`) →
  `<name>.min.js`. The output is plain text, **not pretokenised**: the launcher
  `eval`s the file as a string (section 8).
- **TypeScript must be erasable:** types, interfaces and annotations only. No
  `enum`, `namespace`, parameter properties, decorators, `import` or `export`
  (`erasableSyntaxOnly` enforces it). The typings in `types/` are global; don't
  redeclare `Pip`, `g`, `E` or `settings` in an app.
- **Apps use real types.** No `any`, no `unknown`, no `@ts-nocheck`,
  `@ts-ignore` or `eslint-disable`, and an explicit return type on every
  function (ESLint enforces all of it); declare an interface for the app's own
  data. `types/` leaves 3000a-only APIs
  (`Pip.playSound`, `Pip.onExclusive`, `h`, …) undeclared on purpose and marks
  `Math.randInt` and `setFontMonofonto14` optional, so several M-checks fail at
  compile time.
- **`types/legacy.d.ts`** declares what older apps use so they type-check as
  shipped: argument-less `clearInterval()` / `clearTimeout()` / `clearWatch()`
  / `Pip.removeAllListeners()`, hex-string colours on `g`, some FW.JS globals.
  A declaration there is not permission: M19 and section 6 still apply to new
  code, and the compiler will not catch an argument-less clear.
- `'ram'` / `'jit'` directives survive the build (the verify step `minifier`
  checks this). After changing a hot function, confirm with
  `grep -c '"ram"' dist/pip-boy-3000-mk-v-apps/apps/<id>/app.min.js`. Never
  edit anything under `dist/`; change the source and rebuild.
- **Function hoisting.** The minifier moves every function declaration to the
  top of its scope (terser `hoist_funs`) in every script, because Espruino does
  not hoist them: older sources that call a function above its declaration
  throw a `ReferenceError` on the device without it (seen with PipDoom on
  firmware 1.33). It is a safety net, not a licence: the readable `.js` is not
  reordered, so still declare functions before use (3.4, S22).
- **Terser / Espruino scoping hazard:** terser follows normal block scoping and
  may reuse a short name in an inner block, while Espruino scopes `let`/`const`
  more like `var`. A minified loop variable can then overwrite a parameter that
  is needed later, causing device-only failures such as "Function not found!".
  This is why device tests run against the minified build (S19).
- In `dist/`, the build rewrites each script `url` from `.ts` to `.min.js`,
  and in the catalogs prefixes `icon`, `readme`, `previews` and
  `storage[].url` / `storageOptional[].url` with the app's folder name.
- Code style is Prettier with the repo config (`singleQuote`, `printWidth: 80`,
  `trailingComma: 'all'`, `proseWrap: 'always'`). `.prettierignore` skips
  `dist/`, `*.min.js`, `ChangeLog` and this file; keep this file wrapped at 80
  columns by hand.
- **The pre-commit hook** runs `npm run verify` and stages nothing. Run
  `npm run format` yourself before committing; a failed check stops the commit.
- **CI:** `.github/workflows/validate.yml` runs `npm run verify` on pull
  requests. `.github/workflows/deploy.yml` runs it on every push to `main`,
  zips `dist/pip-boy-3000-mk-v-apps` and replaces the asset on the rolling
  `production` GitHub release ("Build N"). pip-boy.com downloads that zip when
  it builds.
- **`npm run upload` writes to a real device and reboots it.** Agents run it
  only when asked; `--dry-run` and `--self-test` open no port. It is the Mk V
  uploader: never point it at a 3000a, and never point the 3000a repo's
  uploader at a Mk V.
- There is no unit-test suite. `npm run verify` is static; it cannot prove an
  app works on Espruino.

### 2.6 Changing existing apps

Most apps in this repo predate these rules and do not follow them. Patterns you
will find, and must not copy into new code:

- Bootstrap `APP.ts` files that strip the OS out of memory (argument-less
  `clearInterval()` / `clearTimeout()` / `clearWatch()`,
  `Pip.removeAllListeners()`, deleting OS globals such as `bC`) and then `eval`
  the real app from `USER/<APP_ID>/`, leaving by `E.reboot()`.
- A `setWatch` on `BTN_POWER` that calls `E.reboot()`, some after unhooking
  first.
- Drawing on the OS buffers `bC` / `bH` / `bF` or on `g`.
- `var`, ids that differ in case from the
  installed file, one-line or dated ChangeLog entries.
- Functions called above their declaration (they only work on the device
  because the minifier hoists them, 2.5).

Rules for touching them:

- Make the change that was asked for and keep the app's existing structure.
  Don't refactor an app to these rules, rename its files or change its installed
  paths unless asked: installed copies and save data depend on them.
- Any change to an app's installed files needs a version bump in
  `metadata.json` and a new ChangeLog entry (2.4), then `npm run verify`.
- New apps, ports, and rewrites that are asked for follow every rule here.
- When reviewing a change to a legacy app, apply M01–M25 to the changed code and
  report pre-existing failures separately as notes.

### 2.7 Pull requests and ownership

- One app or game per pull request where possible; branch from `main`.
- Add a line for a new folder to `CODEOWNERS`
  (`/apps/<id>/ @github-handle`).
- The PR description follows `.github/pull_request_template.md`: Description,
  Update Checklist, the reviewer's checklist (left unticked for the reviewer),
  and Preview(s).
- Say plainly what was and was not tested on a device. Static review cannot
  prove an app works on Espruino, so recommend a device test instead of implying
  the change is verified.
- Apps are published on [pip-boy.com](https://pip-boy.com) from the generated
  catalogs.

### 2.8 Running and testing on a device

- **Install:** copy the files to the SD card paths in 2.3 (or use the
  [official app loader](https://github.com/thewandcompany/pip-boy) /
  pip-boy.com over Web Serial in Chrome, Edge or Opera). Reboot the Pip-Boy so
  it re-reads the card; a new `USER/*.js` then appears in INV > APPS. Large
  media files are best copied straight onto the card.
- **Console:** the Espruino Web IDE (Connect → Web Serial) gives a live console
  for `process.memory()` and for trying calls. **Never use the IDE's "Send to
  Espruino" buttons** — they can overwrite the firmware. Close other tabs that
  hold the serial connection first.
- **Measure from a fresh boot.** The device slows down and apps can fail to load
  after long uptimes; reboot (DATA > MAINTENANCE) before comparing memory
  figures.
- **Device test list** (run it against the installed build: `npm run upload`,
  or the files from `dist/`):
  1. Open and close the app repeatedly; `process.memory().free` returns to its
     starting value each time (S07, S12).
  2. Press the power button while the app runs; nothing keeps running. Wake the
     device.
  3. Let it idle to sleep (if the app allows sleep) and wake it.
  4. Use the in-app exit from every screen.
  5. If the app plays audio: one full session with sound on, and a volume
     change.
  6. Press `knob1` while an alarm snooze is pending (section 8).
- Recovery steps for a device that will not boot are in the
  [Community Guide](https://github.com/beaverboy-12/The-Wand-Company-Pip-Boy-3000-Mk-V-Community-Guide/blob/main/Individual%20Guides/Basic%20device%20Info%20and%20Troubleshooting.md).

---

## 3. Code Generation Rules

### 3.1 Scope and start-up

Mk V apps are evaluated when launched and **run immediately**. Wrap everything
in an immediately-invoked function (or a block `{ }`, as the official Custom
Image app does) so nothing leaks into the global scope:

```js
(function () {
  // Close the INV > APPS page that launched us (same as the official apps).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  // ... app ...
})();
```

- **Do invoke it** (`})();`). This is the opposite of the 3000a rule.
- **Do not** return an `{ id, remove, fullscreen, notDefault }` object — the Mk
  V OS does not read one.
- The first four lines above are required: they remove the apps menu that
  launched the app.
- _1.35 note:_ the 1.35 launcher has already called and deleted
  `Pip.removeSubmenu` and `Pip.remove`, cleared the screen and drawn "Loading
  \<file\>" before it runs the file with `eval(fs.readFile('USER/' + file))`.
  The four lines are a no-op there but stay required (M02): they cost nothing
  and cover other launch paths and firmware versions.
- **Start-up order:** state and constants → every function → assign
  `Pip.remove` → `g.clear()` → first draw → listeners → the flip interval →
  deferred loads. Draw (or clear) `G` and flip once **before** the interval or
  any deferred load starts (see 3.5).

### 3.2 Unhooking (`Pip.remove`, power button, sleep)

Put all cleanup in one named function, `unhook()`, and assign it to
`Pip.remove`. It runs from three places:

- **The OS**, through `Pip.remove()`, whenever another page takes over. _1.35
  note:_ on 1.35 that means before sleep and power-off; the mode dial is not
  read while an app runs (section 8).
- **The app itself, when the screen turns off.** One press of the power button
  (or the Pip-Boy going to sleep any other way) must unhook the app. Check for
  it on the app's existing 50ms screen timer — no extra watch, interval or
  memory needed:

  ```js
  flipInterval = setInterval(() => {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) unhook();
    else G.flip();
  }, 50);
  ```

  `Pip.sleeping` also catches idle-timeout sleep (it can hold a state string
  such as `'BUSY'`, so test it for truthiness). Polling is preferred over a
  `setWatch` on `BTN_POWER`: a watch is one more handle to clear, and
  `clearWatch` throws ("Unknown Watch") if the OS has already removed it. Don't
  `E.reboot()` on the power button either (some repo apps do, see 2.6): it
  throws away the app's state and restarts the whole OS.

  _1.35 note, why the poll still matters:_ FW.JS 1.35 only calls `Pip.remove()`
  when the power button is released (short press) or after 2.5s (long press),
  and the long-press path runs `saveSettings()` **before** `Pip.remove()`. An
  app that set `settings.idleTimeout = 0` and waited for the OS would have that
  temporary value written to the settings file. The poll unhooks within 50ms of
  the press and restores settings first. On its way to sleep FW.JS also runs
  `clearWatch()` with no argument, one more reason not to own a `BTN_POWER`
  watch.

- **The app's own exit** (3.3).

So `unhook()` must be **safe to run more than once** — the power check may run
it, and then the OS may call `Pip.remove()` again later (on 1.35, up to twice
more during a long press). Guard every step (handles, buffers, saves) so a
repeat run does nothing harmful.

`unhook()` **must**:

1. Remove every listener the app added, by handler:
   `Pip.removeListener('knob1', fn)` (same for `knob2` and `torch`).
2. Clear every `setInterval`, `setTimeout` and `setWatch` **by its handle,
   behind a guard**, then reset the handle:
   `if (t) clearTimeout(t); t = undefined;`. Espruino throws on
   `clearInterval(undefined)`, `clearTimeout(undefined)` and
   `clearWatch(undefined)`, and called with **no** argument they stop every
   timer or watch on the device — the OS's included. Clearing a timer handle
   that no longer exists is silently ignored (unlike `clearWatch`, which
   throws).
3. Call `Pip.audioStop()` if the app played audio, and `Pip.videoStop()` if it
   played video.
4. Restore anything it changed in the OS (e.g. `settings.idleTimeout`, then call
   `Pip.kickIdleTimer()`; brightness changed for an alert; a palette set with
   `Pip.setPalette`).
5. Release everything large the app holds — the screen buffer, caches, loaded
   files, big tables — by setting it to `undefined`. `Pip.remove` stays assigned
   until the next page replaces it, and while it exists its closure keeps the
   app's whole scope alive. Hold such data in `let` (not `const`) so it can be
   released.
6. `delete` any global the app had to create, and `Modules.removeCached` any
   module it cached.
7. Call `g.clear()`.

```js
function unhook() {
  if (flipInterval) clearInterval(flipInterval);
  flipInterval = undefined;
  Pip.removeListener('knob1', onKnob1);
  Pip.removeListener('knob2', onKnob2);
  Pip.removeListener('torch', onTorch);
  Pip.audioStop();
  if (G) save(); // anything the user would lose (guarded: runs once)
  settings.idleTimeout = idle;
  if (Pip.kickIdleTimer) Pip.kickIdleTimer();
  G = C = cache = undefined; // release the buffer and every big structure
  g.clear();
}
Pip.remove = unhook;
```

Save anything the user would lose (drawings, bookmarks) inside `unhook()`, so it
is saved however the user leaves: power button, idle sleep, the app's own exit,
or the mode dial on firmware where the dial leaves apps.

**Hooks that outlive an app** (screensavers, boot hooks) must stop their timers
when the device sleeps: stop them when `Pip.sleeping` is set and arm them again
on wake. Idle Frameworks' two-minute screensaver timer kept repeating during
sleep until it did this.

### 3.3 Leaving the app from inside it

**Every app offers its own way back to INV > APPS** and lists it in the README
controls table. On firmware 1.35 it is the only way out short of sleeping the
Pip-Boy (waking always returns to the main menu). Typical choices: an `EXIT`
menu item, a `knob1` press on the top-level screen, or a 2-second hold of the
left wheel from anywhere (**convention**, used by the Caravan port with the
`KNOB1_BTN` poll in 3.7).

Return to the apps menu the same way the official Custom Image app does. Defer
it (`setTimeout(exit, 10)`) when triggered by a knob press, so the same press
isn't also handled by the apps menu, and keep the handle so `unhook()` can clear
it:

```js
function exit() {
  exitTimeout = undefined;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;
  if (typeof submenuApps === 'function') {
    showMainMenu();
    submenuApps();
  } else E.reboot();
}

// in onKnob1, on the press that exits:
if (!exitTimeout) exitTimeout = setTimeout(exit, 10);
```

### 3.4 Variable declarations

- `const` for small values that never change, `let` for state. Never `var`.
- Hold **big data** (answer lists, level tables, text, wrapped-line caches) in
  `let`, so `Pip.remove` can release it (3.2).
- Group constants in one object (`let C = { ... }` when it is big).
- Keep property names short in large data. A key of up to 4 characters with a
  small integer value fits in one block; keys over 10 characters cost extra
  blocks. The minifier shortens variable names but **not** property names.
- Hardcode values that never change instead of naming them.
- Keep the number of top-level variables in the app's scope small — every name
  is a block.
- **Declaration order:** Espruino does not hoist function declarations the way
  browsers and Node do. A function must already be declared when the first
  synchronous pass calls it or passes it to `Pip.on`, `setInterval`,
  `setTimeout` or `setWatch`. Declare state, then every function, then run side
  effects. A function referenced only inside a callback that runs later may be
  declared later. A `ReferenceError` that only appears on the device usually
  means this rule was broken.
- **Flat `let`/`const` scope:** don't reuse a `let`/`const` name inside an inner
  block while the outer value is still needed; Espruino does not block-scope
  them the way other engines do.
- Don't store many functions in arrays or objects, or nest objects deeply, when
  a flatter structure works (a short menu of actions is fine; for long tables
  use an index and a `switch`).

### 3.5 Graphics

**Use a private 400×300 2bpp buffer in CCM RAM** (as the official Custom Image
app does). It costs no JS heap:

```js
let G = Graphics.createArrayBuffer(400, 300, 2, {
  msb: true,
  buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
});
G.flip = () => Pip.blitImage(G, 40, 11);
// ... draw ...
flipInterval = setInterval(() => G.flip(), 50); // keeps the scanline effect
```

- Draw everything to `G`, then call `G.flip()` for an immediate update. The
  interval re-blits every 50ms so the Pip-Boy scanline effect keeps running.
- `g` is the LCD itself; use it only for `g.clear()` on start/exit.
- **Clear `G` before the first refresh (convention).** `G` lives in memory the
  firmware also uses (below), and the interval re-blits whatever is in it. An
  app that starts the interval before its first draw (for example because it
  defers loading a menu module) shows leftover pixels: the Caravan port showed
  3–4 frames of the old APPS bar and noise. Clear `G` and flip once straight
  after creating it, before starting the interval or any deferred load.
- Colors are indices `0`–`3` into the current Pip-Boy theme palette (`0` black,
  `3` brightest, `1` and `2` in between). `setColor` state persists, so set it
  wherever the result depends on it.
- Chain calls:
  `G.setColor(3).setFontMonofonto23().setFontAlign(0, 0).drawString(...)`.
- `setFontAlign(x, y)`: `-1` left/top, `0` centre, `1` right/bottom.
- **Built-in fonts (portable set):** `Monofonto16`, `Monofonto18`,
  `Monofonto23`, `Monofonto28`, `Monofonto36` (upper case only), `Monofonto96`
  and `Monofonto120` (digits and `:` only). There is no `Fixedsys16`. _1.35
  note:_ the 1.35 binary also provides `setFontMonofonto14`, but older firmware
  does not. Keep 16–120 as the portable set (M09); use 14 only behind a check
  such as
  `G.setFontMonofonto14 ? G.setFontMonofonto14() : G.setFontMonofonto16()`, with
  the layout checked at both sizes and the firmware requirement stated in the
  README.
- All Monofonto fonts are fixed-width; use the metrics in the
  [Appendix](#font-metrics) to lay text out without overlaps.
- `G.wrapString(text, width)` is expensive — wrap once and cache the lines
  (and the computed height) together, rebuilding only when the text changes.
  Cache only what is on screen or about to be (e.g. the current item), and drop
  it when it is no longer shown.
- Highlight a selected item with a filled `fillRect` in color `1`, or an outline
  `drawRect` (2–3 nested rects for a bold focus ring). There is no
  `Pip.shadeBox` on the Mk V.
- Prefer one `G.drawImage()` over many `fillRect` / `drawLine` calls for a
  sprite.
- Full-screen images: a 400×300 2bpp image is exactly **30,000 bytes**. Stream
  it straight into `G.buffer` (see 3.12).
- **Shared CCM memory (_1.35 note_):** the buffer at `0x10000000 + 32768` is
  the same CCM RAM FW.JS uses for its own screens: `bC` (the 400×210 content
  area, starting at that same address) and most of `bH` (the header) overlap the
  app's 30,000 bytes. OS drawing helpers such as `E.showMenu`, `E.showMessage`
  and `Pip.typeText` draw through `bC`, so they overwrite `G`'s pixels. **Don't
  mix them with `G`**; draw everything with `G` and let the OS redraw its own
  screens after the app exits.
- Other standard Espruino Graphics methods (`setClipRect`, `setBgColor`,
  `drawLineAA`, `drawPolyAA`, `imageMetrics`, `stringMetrics`, `drawImage` with
  `{ rotate, scale }`) are **Unverified** on `G`: the repo barely uses them.
  Test each on a device before relying on it; the
  [Appendix](#graphics-g-essentials) lists the set already in use.

### 3.6 Bezel safe area **(convention)**

- Every pixel of text, boxes, focus rings and cursors must fall inside x 8–391,
  y 8–291 and outside the rounded corners (see 1. Project Context).
- Check text by its **ink**, not just its anchor point: e.g. a Monofonto16 line
  drawn centred at `y` occupies `y - 9.5` to `y + 9.5`.
- Rectangular frames must sit inset enough that their **corners** clear the
  rounded bezel corners (a frame 4px inside the 8px line clears them).
- Decorative backgrounds may run to the buffer edge; the bezel simply hides the
  overflow.
- Keep the gaps between elements as designed when moving things inward — move
  neighbouring elements together rather than squeezing one gap.

### 3.7 Input handling

```js
let lastKnob = 0;

// Left knob (Mk V: positive = up, 0 = press)
function onKnob1(dir) {
  const t = getTime();
  if (t - lastKnob < 0.03) return; // debounce
  lastKnob = t;
  if (dir) {
    Pip.knob1Click(dir); // standard click sound
    move(-dir); // positive = down the list
  } else select();
}

// Top knob (positive = right / next)
function onKnob2(dir) {
  if (!dir) return;
  Pip.knob2Click(dir);
  move(dir);
}

// Torch button cycles brightness, like the other Mk V apps
function onTorch() {
  Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
  Pip.updateBrightness();
}

Pip.on('knob1', onKnob1);
Pip.on('knob2', onKnob2);
Pip.on('torch', onTorch);
```

- Register with `Pip.on(event, fn)`; remove with
  `Pip.removeListener(event, fn)`. There is no `Pip.onExclusive` on the Mk V.
- `Pip.removeAllListeners(event)` clears **every** handler for that input,
  including the OS's; only use it when the app must be the sole listener, and
  never call it without an event name (that removes every listener on every
  input).
- **Long press:** knob events carry no long-press flag. After a press
  (`dir === 0`), poll `KNOB1_BTN.read()` (e.g. on the 50ms flip interval):
  released within ~0.5s = short press, still held = long press. Guard with
  `typeof KNOB1_BTN !== 'undefined'`.
- **Menu scrolling on both wheels (convention):** let `knob2` scroll every menu
  and list screen as well as `knob1`, and don't let it change a value that a
  `knob1` press or a button changes. Put both wheels in the README controls
  table.
- Pins: FW.JS 1.35 defines `BTN_PLAY`, `BTN_TUNEUP`, `BTN_TUNEDOWN`,
  `BTN_TORCH`, `KNOB1_BTN`, `BTN_POWER` (A0) and `MODE_SELECTOR` (A7), but
  **not** `BTN_TOP` (which some repo apps reference). Guard any pin global with
  `typeof` before use and prefer the `Pip.on` events.
- _1.35 note:_ every knob event also calls `Pip.kickIdleTimer()`; the torch
  event does not. While an app runs, the OS's own `knob2` and `torch` handlers
  have already been removed by the launcher, so the app's handlers are the only
  ones (except the alarm-snooze case in section 8).
- The RobCo page labels `Pip.knob1Click` "top knob" and `Pip.knob2Click` "left
  knob"; go by the event names: `knob1` is the left wheel, `knob2` the top
  scroller.

### 3.8 Idle / sleep

- The OS puts the device to sleep after `settings.idleTimeout` (default
  300,000ms, 5 minutes). Apps that must stay awake (timers, readers, drawing
  apps) disable it on start and restore it in `Pip.remove`:

```js
const idle = settings.idleTimeout;
settings.idleTimeout = 0;
if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
Pip.idleTimer = undefined;
// in Pip.remove: settings.idleTimeout = idle; Pip.kickIdleTimer();
```

- Apps that should still sleep when unused can instead call
  `Pip.kickIdleTimer()` on each interaction. When the Pip-Boy does go to sleep,
  the `Pip.sleeping` check in 3.2 unhooks the app.
- _1.35 note:_ `Pip.kickIdleTimer()` only arms the timer when the timeout is
  non-zero and USB power is absent, and FW.JS already calls it on every knob
  event, so an app that wants normal sleep only needs to kick it for other
  activity (such as torch presses). Idle sleep uses the same
  `Pip.offOrSleep()` path as the power button. Because of the USB rule, test
  idle sleep on battery.
- Never call `Pip.off()`, `Pip.sleep()`, `Pip.offOrSleep()` or
  `Pip.setLCDPower()` from an app; power state belongs to the power button.

### 3.9 Sound

- `Pip.knob1Click(dir)` / `Pip.knob2Click(dir)` — the standard knob click
  sounds. Use them for navigation feedback. _1.35 note:_ both are FW.JS
  functions; `knob1Click` plays `UI/ROT_V_1.wav` (`dir > 0`) or
  `UI/ROT_V_2.wav`, `knob2Click` plays the built-in `PREV` (`dir > 0`) or
  `NEXT`.
- `Pip.audioStartVar(Pip.audioBuiltin(name))` — built-in sounds: `'OK'`,
  `'OK2'`, `'PREV'`, `'NEXT'`, `'COLUMN'`, `'CLICK'` (the complete list in the
  1.35 binary). Use `'OK'` for confirm/select.
- `Pip.audioStart(path, { repeat: true })` — play a WAV from the SD card. It
  replaces whatever the codec is playing; no `Pip.audioStop()` is needed first.
- `Pip.audioRead(path, info)` + `Pip.audioStartVar(raw, info)` — load once,
  replay quickly. `info` receives `encoding` and `blockAlign`.
  `audioStartVar` writes everything to the audio buffer at once and **blocks**,
  so keep clips short. Options: `overlap` (mix instead of replace, default
  `false`), `encoding` (`16`, `8` or `'adpcm'`, default `16`), `blockAlign`
  (default `512`, needed for ADPCM), `sampleRate` (default `16000`).
- `Pip.audioStop()` — stop everything (always call it in `Pip.remove` if the app
  played sound).
- `Pip.setVol(0–33)` sets volume (values outside are clamped). If the app
  changes it, restore the previous value in `unhook()`.
- Don't interrupt audio the user started (radio, music) for app sound effects;
  check `Pip.audioIsPlaying()` / `Pip.streamPlaying()` first.
- Audio files: 16-bit mono WAV at 16kHz (see [Media formats](#media-formats)).
- `Pip.playSound(...)` is a 3000a call — it is not in the Mk V API. Don't use
  it. Its names (`SCROLL`, `TAB`, `SELECT`, `HIGHLIGHT`, …) are a different set
  from the `audioBuiltin` names.

### 3.10 Math & utilities

- Random integers: `Math.floor(Math.random() * n)`. `Math.randInt(n)` was added
  in Espruino 2v25 (the 1.35 binary has it); only use it behind a guard
  (`Math.randInt ? Math.randInt(n) : Math.floor(Math.random() * n)`).
- `E.clip(v, min, max)` — clamp.
- `E.defrag()` — defragment before large allocations.
- `E.sum(arr)` / `E.variance(arr, mean)` — fast reductions over (typed) arrays.

### 3.11 `"ram"` directive

Add `'ram';` as the first statement of large or hot functions (draw routines,
knob handlers). It pretokenises the function: whitespace is stripped and
keywords become single-byte tokens, so the function takes less RAM and runs
faster (Espruino's example: 167 bytes minified, 149 bytes pretokenised; the
often-quoted "10–20% faster" has not been measured in this project). The cost is
that stack traces lose line numbers. Prettier keeps it as `'ram';`.

`'jit';` (compile a tight numeric loop to native code) is **Unverified** on the
Mk V: no Mk V app uses it. Measure on a device before adopting it, and use one
directive per function.

### 3.12 Assets & streaming

- Read files with `require('fs').readFileSync(path)`; write with
  `writeFileSync`; create folders with `fs.mkdir` (it does not create parent
  directories — create each level). Paths take no leading slash.
- `fs.statSync(path)` returns `undefined` for a missing path instead of
  throwing; check the return value for existence tests.
- `readFileSync` loads the **whole** file into RAM, and `JSON.parse` then holds
  the parsed copy at the same time. For anything larger than a few hundred
  bytes, read only the part you need with `E.openFile(path, 'r')` and
  `f.read(n)` (and `f.seek(offset)`).
- Stream full-screen images straight into the buffer:

```js
const f = E.openFile('USER/MYAPP/title.bin', 'r');
const a = new Uint8Array(G.buffer);
let o = 0;
let b = f.read(2048);
while (b) {
  a.set(b, o);
  o += b.length;
  b = f.read(2048);
}
f.close();
```

- **Lazy modules.** Large apps can split screens into separate `.min.js` files
  under `USER/<APP_ID>/` and `eval(require('fs').readFileSync(file))` them on
  demand (as Vault-Tec Timer does). Rules:
  - Load one screen at a time and release the previous one (remove its listeners
    and timers, drop its references) before loading the next.
  - A child module owns and removes its own listeners; the parent restores its
    handlers afterwards and suppresses its own redraw while the child is active.
  - Pass state and callbacks through one `api` object rather than new globals.
  - `eval` runs code: only `eval` files the app itself installs, and give each a
    `storage` entry (M16). Use `JSON.parse` for plain data.
  - Clear any deferred-load `setTimeout` in `unhook()`.
- Shared modules: `Modules.addCached(name, src)` then `require(name)`; call
  `Modules.removeCached(name)` in `Pip.remove`. Use the minified build of any
  Espruino module, loaded from the SD card.
- Don't probe the SD card (`statSync`, `readdir`) inside scroll or redraw paths;
  check once when a screen opens and cache the result.
- Video: AVI at 12fps, scaled to 400px wide (see
  [Media formats](#media-formats)). Play with `Pip.videoStart(path, { x, y })`;
  it is non-blocking. Give the user a knob press that skips it
  (`Pip.videoStop()`), because a clip that fails to decode may never finish, and
  call `Pip.videoStop()` in `unhook()`.
- **Code that runs at boot** (`require('Storage').write('.boot0', …)`, a
  `USER_BOOT/` folder) changes the device for every page, not just the app.
  Only write boot code when it is the stated purpose of the app, say so in the
  README, and give the app a way to remove it again.

### 3.13 Saving data

- Save under `USER/<APP_ID>/` (or next to the user's file, as Book-It does with
  `.sav` files). `JSON.stringify`/`JSON.parse` for state; raw buffers via
  `E.openFile(path, 'w')`.
- Create the folder before writing (`try { fs.mkdir(dir); } catch (e) {}`).
- Wrap file I/O in `try/catch` — a missing card or file must not crash the app.
- Don't keep save data in RAM that grows with use (e.g. one entry per page read
  or per action). Keep it bounded, or store it on the SD card and read back only
  what is needed.
- Never rewrite the app's own `APPINFO/<id>.info` at runtime; the installer
  owns it.

### 3.14 Memory and garbage

The Mk V has about 65KB for all JavaScript, shared with the OS (see 1). Every
rule here exists to keep an app's footprint small and to leave nothing behind.

- **Ship minified code only.** Espruino runs JavaScript straight from its source
  text, which stays in RAM: comments, whitespace and long names inside functions
  all cost blocks and slow execution. Install the minified build
  (`USER/<id>.js`), never the readable one. Keep comments outside loop and function
  bodies in the source as well. _1.35 note:_ the launcher reads the whole
  installed file into a string and `eval()`s it, so its size is charged to the
  JS heap at launch.
- **Don't allocate in hot paths.** Knob handlers, timers and draw routines must
  not create arrays, objects or functions (`() =>`, `.bind`) on every call, and
  should build strings only for the text they actually draw. Create everything
  else once at start-up and reuse it.
- **Bound everything that grows.** No array, cache, history or log may grow
  without limit while the app runs. Cap it, keep only what is on screen, or keep
  it on the SD card.
- **Numbers in arrays.** Integers from −32768 to 32767 pack into one block per
  element; larger integers and floats take two. For many numbers use a typed
  array (`Uint8Array`, `Uint16Array`, `Uint32Array`, …): flat memory, but
  allocate it once and reuse it — allocation needs one contiguous free block and
  is slow. `set(src, offset)` does bulk copies; `new Uint16Array(a.buffer)` and
  `new Uint8Array(a.buffer, offset, length)` share memory without copying;
  `DataView` gives mixed-width access.
- **Strings.** A block holds about 12 characters. Keep long text on the SD card
  and read only what is needed.
- **Big data in `let`, released in `Pip.remove`** (3.2, 3.4).
- **Defragmenting.** `E.defrag()` is slow; call it only right before a large
  allocation (a typed array, a big file read), not routinely.
- **Measure.** Check `process.memory().free` before launching the app, while it
  runs, and after leaving it — after leaving it should be back at the starting
  value. `E.getSizeOf(value)` shows what a structure costs;
  `process.memory().blocksize` gives the block size. Compare the same
  checkpoints across repeated open/close cycles: a steady downward trend is a
  leak. Figures from a desktop mock are not device figures.
- **Timer handles.** Reset a timeout's handle to `undefined` as soon as it fires
  (first line of its callback). Espruino gives a new timer the next ID after the
  newest one, so a stale handle can match a newer timer — possibly the OS's —
  and clearing it would stop the wrong one.
- **Timers are created once.** Never create a timer from a redraw or menu-entry
  path without clearing or reusing the previous one. Leaked timers are the usual
  cause of "works several times, then crashes".
- **Debounced redraw.** When scrolling changes a value quickly, change the value
  at once and redraw from a short timeout, keeping the handle so `unhook()` can
  clear it:

  ```js
  let drawTimeout;
  function onKnob2(dir) {
    value = E.clip(value + dir, min, max);
    if (drawTimeout) clearTimeout(drawTimeout);
    drawTimeout = setTimeout(function () {
      drawTimeout = undefined;
      draw();
      G.flip();
    }, 10);
  }
  // in unhook(): if (drawTimeout) clearTimeout(drawTimeout);
  //              drawTimeout = undefined;
  ```

- **Local lookups** in a genuinely hot loop: copying a global function into a
  local can speed the loop up, but each local costs a block, so do it only
  inside the hot function and only when measured.

### 3.15 Error handling

`try/catch` is for failures the app can do something about.

- Wrap SD-card I/O (3.13): a missing card or file is expected and recoverable.
- Don't put an empty `catch` around something that must succeed for the app to
  work (listener registration, creating `G`). A silent failure leaves a
  half-initialised app with no clue why. Let the error surface, or catch it only
  to undo partial set-up and rethrow.
- Every `catch` should have a purpose you can name: recover, retry, clean up,
  rethrow, report, or ignore one specific documented benign failure.
- In `unhook()`, guard each step by what the app actually created (a handle, a
  flag) rather than wrapping the whole cleanup in one `try/catch` that would
  hide a mistake.
- Don't attempt self-repair after a fatal error. A visible Espruino error is
  easier to diagnose than an app that carries on broken.

---

## 4. Registration & Metadata

### 4.1 `metadata.json`

```json
{
  "id": "myapp",
  "name": "My App",
  "author": "@your-username",
  "version": "1.0.0",
  "description": "One or two sentences.",
  "icon": "storage/ICON.png",
  "previews": [],
  "tags": "tool",
  "type": "app",
  "readme": "README.md",
  "storage": [
    { "name": "USER/myapp.js", "url": "storage/APP.ts" },
    { "name": "USER/MYAPP/title.bin", "url": "storage/TITLE.bin" }
  ],
  "storageOptional": []
}
```

| Field             | Rules                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------- |
| `id`              | Lowercase letters/digits, unique in the repo. Must match the `USER/<id>.js` file name.  |
| `name`            | Shown in INV > APPS and on pip-boy.com.                                                 |
| `author`          | GitHub handle(s) prefixed with `@`, space-separated.                                    |
| `version`         | Semver. New apps and ports start at `1.0.0`. Bump it on every change to the app.        |
| `icon`            | PNG directly under `storage/`.                                                          |
| `previews`        | Preview files directly under `previews/`; may be empty.                                 |
| `tags`            | Comma-separated, e.g. `game`, `tool`, `media`. Games are marked by tag, not type.       |
| `type`            | `"app"` for apps **and** games (every repo entry uses `"app"`).                         |
| `storage[].name`  | SD-card path: `USER/<id>.js` first, then `USER/<APP_ID>/...` assets.                    |
| `storage[].url`   | A file directly under `storage/` (`storage/APP.ts`). Scripts point at the `.ts`.        |
| `storageOptional` | Same shape as `storage`; files the user may choose to install (e.g. large media packs). |

Everything an app reads at runtime, including lazily loaded modules, needs a
`storage` or `storageOptional` entry, or must be created by the app itself
(M16). Optional files must be genuinely optional: the app has to work, and hide
the matching menu entries, when they are absent.

### 4.2 Catalogs

`apps.json` / `games.json` hold one entry per app: the `metadata.json` with
`icon`, `readme`, `previews` and each `storage[].url` prefixed by `<id>/`.
Sorted by `name`. Apps go in `apps.json`; games in `games.json`. Both are
written by `npm run build` into `dist/pip-boy-3000-mk-v-apps/apps/` and
`.../games/`, with script urls already rewritten to the built `.min.js`. They
are not committed.

`metadata.json` is validated against `.scripts/metadata.schema.json` (no extra
fields). Optional entries may
add `label`, `sizeKB`, `previewMp3` and `previewMp4`.

### 4.3 `APPINFO/<id>.info`

The official app loader writes `APPINFO/<id>.info` and reads it back to detect
installed apps. Format used by this project for hand-off folders and release
zips (single line, no trailing newline):

```text
{"files":"APPINFO/myapp.info,USER/myapp.js,USER/MYAPP/title.bin","id":"myapp","name":"My App","tags":"app","version":"1.0.0"}
```

- `files` = `APPINFO/<id>.info` followed by every `storage[].name`, in order.
- `id`, `name`, `version` must match `metadata.json`; `version` must match the
  first line of `ChangeLog`.
- The RobCo "Creating Apps" page shows a minimal `APPINFO/<name>.json` with just
  `id` and `name`; the loader-written `.info` above is what this project ships.
- _1.35 note:_ FW.JS 1.35 only uses `id` and `name`. It parses **every** file in
  `APPINFO/` as JSON and labels `USER/<id>.js` with the `name` whose `id` equals
  the file name without `.js`; apps without a match show their file name. All
  files are parsed inside one `try` block, so **a single non-JSON file stops the
  lookup for every file after it**. Never put a 3000a `APPINFO/HOLO.IMG` (or
  anything else that is not JSON) in the Mk V `APPINFO/` folder.

---

## 5. Review & Audit Rules

When an agent audits an app or pull request it **must** check every item below
and flag failures with the rule ID. These IDs are Mk V checks; the 3000a repo
has its own `R`/`S` series, so name the target in a review ("Mk V S03").

### 5.1 Mandatory checks

| #   | Check                                                                                                                                              | How to verify                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| M01 | Code is scoped (IIFE invoked with `})();`, or a block) and runs on load. No 3000a return object.                                                   | Read the start and end of `APP.ts`.                                                     |
| M02 | Starts by calling and deleting `Pip.removeSubmenu` and `Pip.remove`.                                                                               | First lines of the scope.                                                               |
| M03 | Cleanup is one named `unhook()` assigned to `Pip.remove`.                                                                                          | Search for `Pip.remove =`.                                                              |
| M04 | Every `Pip.on` has a matching `Pip.removeListener` in `Pip.remove`.                                                                                | Cross-reference event names and handler names.                                          |
| M05 | Every `setInterval` / `setTimeout` is cleared in `Pip.remove`.                                                                                     | Cross-reference handles.                                                                |
| M06 | Every `setWatch` has a matching `clearWatch`.                                                                                                      | Cross-reference.                                                                        |
| M07 | OS state changed by the app is restored (`settings.idleTimeout`, brightness changes for alerts, volume, palette, audio).                           | Read `Pip.remove`.                                                                      |
| M08 | Nothing is drawn inside the 8px bezel margin or the rounded corners **(convention)**.                                                              | Drive every screen/state and check text ink and box corners (see S08).                  |
| M09 | Only portable Mk V fonts are used (`Monofonto16/18/23/28/36/96/120`); `Monofonto14` only behind a feature check with a 16 fallback.                | `grep setFont`.                                                                         |
| M10 | No 3000a-only APIs: `h.`, `Pip.onExclusive`, `Pip.playSound`, `Pip.shadeBox`, `Pip.blitOptions.y1/y2`, `Pip.lastFlip`, `Pip.accel`, `HOLO/` paths. | `grep` for each.                                                                        |
| M11 | No motion/shake features or text referring to them.                                                                                                | `grep -i "shake\|accel\|tilt\|gyro"` in code, README, metadata.                         |
| M12 | `Math.randInt` only behind a guard.                                                                                                                | `grep randInt`.                                                                         |
| M13 | No `async`/`await`, no `import`/`export`.                                                                                                          | `grep`.                                                                                 |
| M14 | `metadata.json`: valid semver, `type: "app"`, `storage[0].name` is `USER/<id>.js`, icon exists.                                                    | Read the file.                                                                          |
| M15 | `.info` (hand-off / release packages) `files` = `APPINFO/<id>.info` + storage names; `id`/`name`/`version` match metadata and `ChangeLog`.         | Compare the three files. In the repo, compare metadata and `ChangeLog`.                 |
| M16 | Every runtime file path in the code is installed by `storage` (or created by the app).                                                             | `grep` for `USER/` and `E.openFile`.                                                    |
| M17 | No JavaScript or build output is committed (`.js`, `.min.js`, catalogs) and `npm run verify` passes.                                               | Run `npm run verify` (see the note below).                                              |
| M18 | `README.md` has a description and a controls table; `ChangeLog` has an entry for the current version.                                              | Read the files.                                                                         |
| M19 | No argument-less `clearInterval()`, `clearTimeout()`, `clearWatch()` or `Pip.removeAllListeners()`.                                                | `grep` for `clearInterval()`, `clearTimeout()`, `clearWatch()`, `removeAllListeners()`. |
| M20 | Every `clearInterval` / `clearTimeout` / `clearWatch` is guarded (`if (h)`), and handles are reset to `undefined`.                                 | Read each call and each timeout callback.                                               |
| M21 | `Pip.remove` releases every large structure (buffer, caches, loaded data, big tables).                                                             | List the app's large `let`s; each must be set to `undefined` in `Pip.remove`.           |
| M22 | No unbounded growth: no array, cache or saved list that grows with use without a cap.                                                              | Read every `push`, index assignment and cache.                                          |
| M23 | Only the minified build is installed: every script `url` points at a `.ts` source.                                                                 | Read `metadata.json`.                                                                   |
| M24 | One press of the power button unhooks the app: the screen timer checks `Pip.sleeping` / `BTN_POWER` and calls `unhook()`.                          | Read the flip interval; press power on the device and check nothing keeps running.      |
| M25 | `unhook()` is safe to run repeatedly (power check, then the OS's `Pip.remove()`).                                                                  | Call it three times in a row in a test; nothing throws, nothing is saved twice.         |

Notes on the mandatory checks:

- **M02:** a no-op on the 1.35 launcher, still required (3.1).
- **M15:** the repo holds no `.info` files; the check applies in full to
  hand-off folders and release zips.
- **M17:** the build is the only source of `.min.js` files, so there is nothing
  to compare. Every script ships as source.
- **M23:** a script `url` ending in `.js` or `.min.js` fails.
- **Typed apps:** every app must pass `tsc` and ESLint without `@ts-nocheck`,
  `any` or `unknown`.
- **M24, M25:** on 1.35 the OS calls `Pip.remove()` after the press and up to
  twice on a long press, hence three calls in the test.
- New apps, ports and rewrites must pass all of them. For a small change to a
  legacy app, see 2.6.

### 5.2 Soft checks

| #   | Check                                                                                           | Rationale                                                          |
| --- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| S01 | Private 400×300 buffer + 50ms flip interval.                                                    | No JS heap cost; keeps the scanline effect.                        |
| S02 | `'ram'` on draw routines and knob handlers.                                                     | Faster execution.                                                  |
| S03 | Knob handlers debounced (~30ms).                                                                | Prevents double steps from encoder bounce.                         |
| S04 | `wrapString` results cached.                                                                    | Wrapping is expensive.                                             |
| S05 | Knob feedback via `Pip.knob1Click` / `Pip.knob2Click`; confirm via `'OK'`.                      | Matches the OS feel.                                               |
| S06 | Torch button cycles brightness `[1, 5, 10, 15, 20]`.                                            | Consistent across apps (the OS's own steps are 2, 10, 20).         |
| S07 | App can be opened and closed repeatedly with no leftover listeners or timers.                   | Verifies `Pip.remove`.                                             |
| S08 | Spacing between text/boxes uses real font metrics; no overlaps.                                 | Fixed-width fonts make this checkable (see Appendix).              |
| S09 | Assets and saves under `USER/<APP_ID>/`; no extra `.js` at the `USER/` root.                    | Uninstallable via the `.info` list; 1.35 lists root `.js` as apps. |
| S10 | Prettier-formatted with the repo config.                                                        | Consistent diffs.                                                  |
| S11 | No allocation in knob handlers, timers or draw routines.                                        | Avoids garbage and fragmentation on every input.                   |
| S12 | `process.memory().free` returns to its starting value after the app exits.                      | Proves nothing is left behind.                                     |
| S13 | Large numeric data in typed arrays; long text read from the SD card in parts.                   | Flat storage; only what is needed is in RAM.                       |
| S14 | Short property names in large data objects.                                                     | Long keys cost extra blocks and are not minified.                  |
| S15 | `E.defrag()` only right before a large allocation.                                              | It is slow.                                                        |
| S16 | The app has an in-app exit to INV > APPS, deferred with `setTimeout`, listed in the README.     | The mode dial does not leave apps on 1.35.                         |
| S17 | `G` is cleared and flipped once before the flip interval or any deferred load starts.           | `G` shares memory with the OS screens; stale pixels flash.         |
| S18 | No OS drawing helpers (`E.showMenu`, `E.showMessage`, `Pip.typeText`) while `G` is live.        | They draw into the same CCM memory as `G`.                         |
| S19 | Device tests were run against the built `.min.js` files (`npm run upload`), not readable source. | Minification can change behaviour under Espruino scoping.          |
| S20 | App id, file, folder and `.info` name are unique among installed apps; no non-JSON in APPINFO.  | Shared names overwrite each other; 1.35 stops at a non-JSON file.  |
| S21 | Every `catch` has a purpose; required set-up is not hidden behind an empty `catch`.             | Silent failures leave a half-initialised app.                      |
| S22 | Functions are declared before the first synchronous use; no inner-block `let`/`const` re-use.   | Espruino hoisting and scoping differ from browsers.                |

### 5.3 Review procedure

1. List all changed files; identify new/modified apps.
2. Run M01–M25 on each.
3. Flag failures with the rule ID and a one-line explanation.
4. Run S01–S22 and note recommendations without blocking.
5. Confirm `metadata.json`, `ChangeLog`, the catalog entry (and the `.info`,
   where there is one) agree, and that `CODEOWNERS` covers a new folder.
6. Summarise: Pass / Fail / Pass-with-notes, one verdict per app, and state that
   the review was static unless it was run on a device.

```markdown
## App Review: `<App Name>` (target: Mk V)

### Mandatory Checks

- [x] M01 — Scoped and invoked; no return object
- [ ] M08 — "Page N" drawn at y 291, under the bezel
- ...

### Soft Checks

- [x] S03 — Knob handlers debounced
- ...

### Verdict: **FAIL** — 1 mandatory check failed.

Static review only; not run on hardware.
```

---

## 6. Anti-Patterns (Do Not Generate)

| Anti-pattern                                                                    | Why it's wrong on the Mk V                                                                 |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 3000a holotape shape (`(function(){ … return {…} });`)                          | The Mk V runs the file immediately; the object is never used.                              |
| Drawing on `h`                                                                  | `h` is the 3000a graphics global. Use a private `G` (3.5).                                 |
| `Pip.playSound`, `Pip.onExclusive`, `Pip.shadeBox`                              | 3000a APIs; absent from the 1.35 binary and FW.JS.                                         |
| `Pip.blitOptions.y1/y2`, `Pip.lastFlip`                                         | 3000a partial-flip mechanism; use `G.flip()`.                                              |
| Shake / tilt / motion features, `Pip.accel`                                     | The Mk V has no motion sensor.                                                             |
| Unguarded `Monofonto14`; `Fixedsys16`                                           | 14 only exists on newer firmware (1.35 has it); there is no Fixedsys.                      |
| Drawing within 8px of the edge or in the corners                                | Hidden by the bezel **(convention)**.                                                      |
| Unguarded `Math.randInt`                                                        | Only in Espruino 2v25+.                                                                    |
| `var`                                                                           | Use `const` / `let`.                                                                       |
| `async`/`await`, `import`/`export`                                              | Not supported by Espruino.                                                                 |
| Globals outside the app's scope                                                 | Conflicts with the OS and other apps.                                                      |
| Leaving listeners/timers running after exit                                     | Breaks the next page or app.                                                               |
| Relying on the OS to stop the app when the screen turns off                     | 1.35 calls `Pip.remove()` only after the press, and after saving settings on a long press. |
| `E.reboot()` on the power button                                                | Loses the app's state and restarts the whole OS; unhook instead.                           |
| An `unhook()` that breaks when run twice                                        | The power check and the OS can both call it.                                               |
| An app with no way back to INV > APPS                                           | On 1.35 the mode dial does not leave a running app.                                        |
| `clearInterval()` / `clearTimeout()` / `clearWatch()` with no argument          | Stops every timer or watch on the device, the OS's included.                               |
| `clearInterval(undefined)` (unguarded clears)                                   | Throws an exception.                                                                       |
| `Pip.removeAllListeners()` with no event                                        | Removes every listener on every input, the OS's included.                                  |
| Deleting or reassigning OS globals (`bC`, `settings`, `Pip.*` handlers)         | Breaks the OS after the app exits; only `Pip.remove` is the app's to assign.               |
| Big tables in `const` that `Pip.remove` can't release                           | Stay in RAM until the next page replaces `Pip.remove`.                                     |
| Creating arrays/objects/closures/strings per event                              | Garbage on every input; fragments memory.                                                  |
| Arrays, caches or save lists that grow without a cap                            | Eventually exhaust the ~65KB shared with the OS.                                           |
| `readFileSync` + `JSON.parse` of large files                                    | Holds the whole file and the parsed copy at once.                                          |
| Installing the unminified build                                                 | Comments and whitespace in functions occupy RAM.                                           |
| Committing `.js`, `.min.js`, `apps.json` or `games.json`                        | Build output lives in `dist/` only; `npm run verify` and CI reject it.                     |
| Editing anything under `dist/`                                                  | Build output; change the source and rebuild.                                               |
| `// @ts-nocheck`, `@ts-ignore`, `any` or `unknown`                              | Every app is type-checked against `types/`.                                                |
| `enum`, `namespace`, parameter properties, `import` / `export`                  | The build only erases types; anything else reaches the device as a syntax error.           |
| `HOLO/...` paths                                                                | 3000a layout. Mk V apps live in `USER/`.                                                   |
| Non-JSON files in `APPINFO/` (e.g. a 3000a `HOLO.IMG`)                          | 1.35 stops reading app names at the first file that is not JSON.                           |
| Extra `.js` modules at the `USER/` root                                         | 1.35 lists every top-level `USER/*.js` as an app; put modules in `USER/<APP_ID>/`.         |
| OS drawing helpers (`E.showMenu`, `E.showMessage`, `Pip.typeText`) with `G`     | On 1.35 they draw into the same CCM memory as `G`.                                         |
| Starting the flip interval before `G` has been drawn or cleared                 | Flashes leftover OS pixels.                                                                |
| Calling `Pip.off()`, `Pip.sleep()`, `Pip.setDACPower()`, `Pip.addWatches()` etc. | OS-owned; `setDACPower(false)` also cuts power to the SD card.                             |
| Rewriting `APPINFO/<id>.info` at runtime                                        | The installer owns it; needless SD writes and another failure path.                        |
| Empty `catch` around required set-up                                            | Hides the failure and leaves the app half-initialised.                                     |
| SD-card probes (`statSync`, `readdir`) in scroll/redraw paths                   | Makes menus sluggish; cache when the screen opens.                                         |
| Hand-writing `apps.json` / `games.json`                                         | Generated into `dist/` by `npm run build`.                                                 |

---

## 7. Porting a 3000a Holotape

A holotape is never installed on the Mk V as-is. It is rewritten as a Mk V app.

| Target                       | Source repo                          | Source format                                    | Installed on the SD card                          |
| ---------------------------- | ------------------------------------ | ------------------------------------------------ | ------------------------------------------------- |
| Pip-Boy 3000 (3000a), FO3/NV | `CodyTolene/pip-boy-3000-holotapes`  | TypeScript `storage/*.ts`, compiled by the build | `APPINFO/<APP_ID>.info` + `HOLO/<APP_ID>/…`       |
| Pip-Boy 3000 Mk V, TV series | `CodyTolene/pip-boy-3000-mk-v-apps`  | TypeScript `APP.ts`, compiled by the build       | `APPINFO/<id>.info` + `USER/<id>.js` + `USER/<APP_ID>/…` |

### 7.1 Workflow

1. **Start from readable source, never from pretokenised output.** On the
   current 3000a repo that is `holotapes/<App>/storage/*.ts` (read it as
   JavaScript with the types erased) or the generated readable `.JS` in its
   build output; for an older package, `HOLO/<APP_ID>/APP.JS`. Never port from a
   `.MIN.JS`: 3000a minified files contain Espruino token bytes.
2. **Inventory everything the holotape touches:** every `h.` call, every `Pip.`
   call, timers, watches and listeners, knob handlers (direction and long
   press), sounds, fonts, images and screen dumps, files under
   `HOLO/<APP_ID>/`, `Pip.accel` and `Math.randInt`.
3. **Create the Mk V app folder** (2.1). Both repos use erasable TypeScript,
   but the typings differ: use this repo's `types/` (no `h`, no `HolotapeApp`
   return type) and let `tsc` point out the 3000a-only calls.
4. **Rebuild the shell:** an invoked IIFE with the start-up lines (3.1) and one
   idempotent `unhook()` assigned to `Pip.remove` (3.2), with the power/sleep
   check in the 50ms screen timer.
5. **Redraw on a private 400×300 2bpp `G`** (3.5) and re-lay out every screen
   for the 8px safe area and rounded corners (3.6). Do not just scale 480×320
   coordinates.
6. **Remap inputs by physical gesture, not by sign:** the `knob1` sign is
   reversed and there is no long-press argument (3.7, 7.2).
7. **Replace 3000a-only calls** (section 6, 7.2, 7.5): sounds, fonts,
   `Pip.shadeBox`, `Pip.onExclusive` and partial flips. Move `HOLO/<APP_ID>/`
   paths to `USER/<APP_ID>/`, remake images at 400×300 2bpp, and remove motion
   features.
8. **Add an in-app exit** back to INV > APPS (3.3).
9. **Register the app:** `metadata.json`, `ChangeLog` and the README controls
   table, all at version `1.0.0` (section 4), plus a `CODEOWNERS` line.
10. **Format and verify:** `npm run format`, then `npm run verify` (2.5). No
    build output is committed.
11. **Review** with M01–M25 and S01–S22 (section 5), then run the device test
    list (2.8).

### 7.2 Conversion table

Work through this table for every port, then run section 5.

| 3000a                                                                                          | Mk V                                                                                                                 |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `(function(){ … return { id, remove, … }; });`                                                 | `(function () { … })();` with the start-up lines (3.1) and `Pip.remove = unhook` (3.2).                              |
| The OS removes the holotape when the Pip-Boy sleeps (`Pip.remove()` → the returned `remove()`) | Add the power/sleep check to the screen timer and make `unhook()` safe to run repeatedly (3.2).                      |
| Leaving by the Items button / mode dial                                                        | An in-app exit (3.3); the dial does not leave apps on 1.35.                                                          |
| Draws on `h`, 480×320, 4bpp                                                                    | Draws on private `G`, 400×300, 2bpp; re-lay out for the 8px safe area (3.6). Don't just scale coordinates.           |
| `h.flip(); Pip.lastFlip = getTime();` / OS auto-flush                                          | `G.flip();` (plus the app's own 50ms flip interval).                                                                 |
| `Pip.blitOptions.y1/y2` partial updates                                                        | Full `G.flip()`; redraw only the dirty parts of `G`.                                                                 |
| `Pip.onExclusive('knob1', fn)`                                                                 | `Pip.on('knob1', fn)`; remove with `Pip.removeListener('knob1', fn)`.                                                |
| `knob1`: `1` = down, `-1` = up; long press as 2nd arg                                          | `knob1`: `> 0` = up, `< 0` = down; no long-press arg (poll `KNOB1_BTN`, 3.7). A 3000a `x += dir` becomes `x -= dir`. |
| `setWatch(…, ENC1_PRESS, …)`                                                                   | The `knob1` press event (`dir === 0`); `KNOB1_BTN` for hold detection.                                               |
| Menus scroll with `knob1` only                                                                 | Let `knob2` scroll menus and lists too (3.7).                                                                        |
| `Pip.playSound('SCROLL' / 'TAB')`                                                              | `Pip.knob1Click(dir)` / `Pip.knob2Click(dir)`; `Pip.audioStartVar(Pip.audioBuiltin('CLICK' / 'OK'))`.                |
| `Pip.shadeBox(...)`                                                                            | `G.setColor(1).fillRect(...)` or nested `drawRect` focus rings.                                                      |
| `Pip.setBrightness(0–1 float)`                                                                 | `Pip.brightness = 1–20; Pip.updateBrightness();`                                                                     |
| `Pip.settings`                                                                                 | The global `settings` (e.g. `settings.idleTimeout`).                                                                 |
| `Pip.goToSleep()`, `Pip.CURRENT`, `Pip.changeMenu()`, `Pip.MENUX`, `Pip.timers`                | No equivalent for apps. Assign `Pip.remove`; leave with `exit()` (3.3).                                              |
| `Pip.createKeyboard()` / `Pip.createDateTimePicker()` (3000a 1.1.4+)                           | Not in the Mk V evidence; build a local text-entry screen on `G`.                                                    |
| `Math.randInt(n)`                                                                              | `Math.floor(Math.random() * n)`.                                                                                     |
| `Pip.accel` shake detection                                                                    | Remove the feature and every mention of it.                                                                          |
| `setFontMonofonto14()` / `Fixedsys16`                                                          | `setFontMonofonto16()` (re-check layout — it is wider and taller).                                                   |
| `HOLO/<APP_ID>/...`, `SETTINGS/<APP>.JSON` saves                                               | `USER/<APP_ID>/...`; app itself at `USER/<id>.js`.                                                                   |
| `APPINFO/<APP_ID>.info` (and the 3000a card's `APPINFO/HOLO.IMG`)                              | `APPINFO/<id>.info` only (4.3); never copy `HOLO.IMG` or other non-JSON files into the Mk V `APPINFO/`.              |
| 480×320 2bpp screen image (38,400 bytes)                                                       | Re-make as 400×300 2bpp (30,000 bytes): scale by 400/480 to keep proportions, re-dither to 4 levels.                 |
| AVI up to 480px wide                                                                           | Re-encode at 400px wide (see [Media formats](#media-formats)).                                                       |
| `{ pipboy, source }` metadata entries; `"type": "game"`                                        | `{ name, url }` entries; `"type": "app"` with `"tags": "game,…"`.                                                    |
| ChangeLog `<version> (<date>)`                                                                 | `<version>` then PR link then `- Add new app. Pip-Boy 3000 Mk V port of the … 3000a holotape (<link>).`              |
| `remove()` with `clearWatch(clickWatch)` etc.                                                  | Guarded clears in `Pip.remove`: `if (w) clearWatch(w);` (an undefined handle throws).                                |
| A `remove()` with no double-call guard                                                         | An idempotent `unhook()` (M25).                                                                                      |
| Big `const` tables (answers, levels)                                                           | `let`, released in `Pip.remove` (3.2).                                                                               |
| Template literals banned                                                                       | Allowed on the Mk V; the templates here use concatenation.                                                           |
| New port version                                                                               | `1.0.0` everywhere (metadata, `.info`, ChangeLog, catalog).                                                          |

Note: the 3000a holotape's screen dump may be stored in reversed 256-byte chunks
(the loader fills the buffer from the end). Decode it the way its loader reads
it before converting.

### 7.3 Rule crosswalk: 3000a `R`/`S` checks → Mk V checks

For an agent that knows the 3000a repo's `agents.md` (checks R01–R24 and
S01–S08 there). _Same_ = carry the rule over; _Changed_ = same intent, different
API or layout; _Inverted_ = do the opposite; _Dropped_ = does not apply.

| 3000a rule                                                   | Mk V rule                                                      | Relation       | Porting action                                               |
| ------------------------------------------------------------ | -------------------------------------------------------------- | -------------- | ------------------------------------------------------------ |
| R01: function expression, not invoked                        | M01: IIFE invoked with `})();`                                 | Inverted       | Add `()` and the start-up lines.                             |
| R02: return object with uppercase `id` and `remove`          | M01, M03: no return object; `unhook()` on `Pip.remove`         | Inverted       | Move `remove()` into `unhook()`.                             |
| No blanket `Pip.remove()` at initialization                  | M02: call and delete `Pip.removeSubmenu` and `Pip.remove`      | Inverted       | Use the four start-up lines exactly.                         |
| R03: every `Pip.on` / `Pip.onExclusive` listener removed     | M04 (and M10: no `onExclusive`)                                | Changed        | `Pip.on` + `Pip.removeListener` by handler.                  |
| R04, R05: timers and watches cleared in `remove()`           | M05, M06, M19, M20                                             | Same, stricter | Guard every clear and reset the handle.                      |
| R06: no `load()` / `E.reboot()` in `remove()`                | Anti-pattern: `E.reboot()` on the power button                 | Same           | Unhook; `exit()` reboots only if `submenuApps` is missing.   |
| R07, R08: declaration order and `let`/`const` reuse          | 3.4, S22                                                       | Same           | Same Espruino scope rules.                                   |
| R09, R10: concrete TypeScript types; erasable syntax only    | 2.5: typed against `types/`, erasable syntax only              | Same           | Swap the 3000a globals for the Mk V typings.                 |
| R11: no async/await, ES modules, template literals, fetch    | M13: no async/await, import/export                             | Changed        | Template literals are not banned on the Mk V.                |
| R12: use `Math.randInt(n)`                                   | M12: `Math.randInt` only behind a guard                        | Inverted       | Default to `Math.floor(Math.random() * n)`.                  |
| R13: no OS global deleted or reassigned                      | M02, M03, M07                                                  | Changed        | Assigning `Pip.remove` is required; restore settings.        |
| R14: lowercase id, semver, type app/game                     | M14                                                            | Changed        | `type` is always `"app"`; games use `tags`.                  |
| R15: `HOLO/<APP_ID>/` storage paths                          | M10, M14, S09                                                  | Changed        | `USER/<id>.js` + `USER/<APP_ID>/`.                           |
| R16, R17: required and runtime-loaded files in storage       | M16                                                            | Same           | Every runtime path has a storage entry.                      |
| R18: README controls + ChangeLog entry                       | M18; ChangeLog format 2.4                                      | Same           | No date line; PR link on line 2.                             |
| R19: `npm run verify`; no generated JS committed             | M17: `npm run verify`; no build output committed               | Same           | Output is plain minified text, not pretokenised.             |
| R20–R23: `storage/`, `optional/`, `previews/`, filename case | 2.1 layout                                                     | Same           | Same folders and file-name case.                             |
| R24: transparent 120×120 icon                                | M14: icon exists                                               | Changed        | Keep a clear PNG icon in `storage/`.                         |
| S01: dirty flags / targeted redraw                           | S01: full `G.flip()` every 50ms                                | Changed        | Redraw into `G`; no partial flips.                           |
| S02: `'ram'` directive                                       | S02                                                            | Same           |                                                              |
| S03: defer heavy loading                                     | 3.12: load screens on demand                                   | Same intent    |                                                              |
| S04: `E.defrag()` before large allocations                   | S15                                                            | Same           |                                                              |
| S05: avoid unnecessary allocations                           | S11                                                            | Same           |                                                              |
| S06: repeated open/close cycles                              | S07, S12                                                       | Same           | Also compare `process.memory().free`.                        |
| S07: group related constants                                 | 3.4, S14                                                       | Same           | Short property names in big data.                            |
| S08: images 4bpp or lower                                    | 3.5: full-screen images 400×300 2bpp                           | Changed        | Re-make at 30,000 bytes.                                     |
| No manual `h.flip()` in a `setInterval` loop                 | S01: `G.flip()` every 50ms                                     | Inverted       | The interval also runs the power check.                      |
| No local alias for `h`                                       | M10: no `h` at all                                             | Changed        | Draw on `G`.                                                 |
| Knob handler `(dir, longPress)`, `knob1` `1` = down          | `knob1` `> 0` = up, no long-press flag                         | Inverted       | Port by gesture; poll `KNOB1_BTN` for long press.            |
| 5,000-block budget                                           | Same budget                                                    | Same           | Same board configuration.                                    |

### 7.4 Worked example: the official 3000a HELLOWORLD holotape

The 3000a skeleton from the RobCo "Creating Apps" page:

```js
(function() {
  let counter = 0;

  function drawCounter() {
    h.reset().clear();
    h.setFont("Monofonto23")
      .setFontAlign(-1, 0)
      .drawString(`Counter: ${counter}`, 50, 160);
  }

  function onKnob1(dir) {
    counter += dir;
    drawCounter();
  }

  Pip.on("knob1", onKnob1);
  drawCounter();

  return {
    id: "HELLOWORLD",
    notDefault: true,
    fullscreen: true,
    remove: function() {
      Pip.removeListener("knob1", onKnob1);
    }
  };
})
```

Ported by the steps in 7.1, the result is the
[minimal app template](#minimal-app-template) with these choices:

1. **Shell:** invoked IIFE, the four start-up lines, `unhook()` assigned to
   `Pip.remove` (M01–M03). The return object is dropped.
2. **Graphics:** `h.setFont("Monofonto23")` on 480×320 becomes
   `G.setFontMonofonto23()` on the private 400×300 buffer. Drawn left-aligned at
   (50, 150): Monofonto23 is 12×27px and the counter is clipped to ±999, so
   `Counter: -999` fills at most x 50–206 and y 136.5–163.5, well inside the
   safe area (M08).
3. **Input:** the 3000a sends `+1` for a downward turn and the Mk V sends `-1`,
   so `counter += dir` becomes `counter -= dir` to keep the same gesture. A
   `knob1` press becomes the in-app exit, deferred with `setTimeout`.
4. **Template literal:** replaced by concatenation to match the template (not
   required).
5. **Power and sleep:** the 50ms flip interval checks `Pip.sleeping` and
   `BTN_POWER` (M24), and `unhook()` is safe to run several times (M25).
6. **Registration:** id `helloworld`, installed as `USER/helloworld.js`, version
   `1.0.0` in metadata and ChangeLog:

```json
{
  "id": "helloworld",
  "name": "Hello World",
  "author": "@your-username",
  "version": "1.0.0",
  "description": "Counter demo. Pip-Boy 3000 Mk V port of the 3000a HELLOWORLD holotape.",
  "icon": "storage/ICON.png",
  "previews": [],
  "tags": "tool",
  "type": "app",
  "readme": "README.md",
  "storage": [{ "name": "USER/helloworld.js", "url": "storage/APP.ts" }],
  "storageOptional": []
}
```

```text
1.0.0
https://github.com/CodyTolene/pip-boy-3000-mk-v-apps/pull/<n>
- Add new app. Pip-Boy 3000 Mk V port of the HELLOWORLD 3000a holotape.
```

### 7.5 3000a API → Mk V status

Status of 3000a `Pip` API items on the Mk V, from the 1.35 firmware: **Native**
= in the 1.35 binary; **FW.JS** = assigned by FW.JS (or by the app);
**Absent** = not in the Mk V evidence; **Not checked** = no evidence either way
(treat as Unverified).

| 3000a API                                                                                    | Mk V (1.35)  | Notes for a port                                                                                    |
| -------------------------------------------------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------- |
| `Pip.on`, `Pip.removeListener`, `Pip.removeAllListeners`                                     | Present      | The only listener API (3.7).                                                                        |
| `Pip.onExclusive`                                                                            | Absent       | M10.                                                                                                |
| `Pip.audioBuiltin`, `audioRead`, `audioStart`, `audioStartVar`, `audioStop`                  | Native       | 3.9.                                                                                                |
| `Pip.audioGetFree`, `audioIsPlaying`, `audioFileInfo`, `streamPlaying`, `getAudioWaveform`   | Native       | `streamPlaying()` returns `'video'`, `'audio'`, `'both'` or `undefined`.                            |
| `Pip.setVol`                                                                                 | Native       | 0–33, clamped.                                                                                      |
| `Pip.playSound`                                                                              | Absent       | Use `knob1Click` / `knob2Click` / `audioBuiltin`.                                                   |
| `initDAC`, `enableMCLK`, `setDACMode`, `setDACPower`, `readDACReg`, `writeDACReg`            | Native       | Boot-sequence codec set-up. Never call from apps; `setDACPower(false)` also cuts the SD card.       |
| `Pip.blitImage(img, x, y, options)`                                                          | Native       | `G.flip` uses it. Options in the appendix.                                                          |
| `Pip.blitFile`, `Pip.blitScreen`                                                             | Native       | Mk V apps use `G.flip()`.                                                                           |
| `Pip.blitOptions`, `Pip.lastFlip`                                                            | Absent       | M10.                                                                                                |
| `Pip.shadeBox`                                                                               | Absent       | Filled or outlined rectangle.                                                                       |
| `Pip.typeText`                                                                               | FW.JS        | Returns a Promise; types under the Vault-Tec logo through the OS buffer that shares memory with `G`. |
| `Pip.setPalette(palette)`                                                                    | Native       | Four 16-entry `Uint16Array` rows. Changes every screen; restore it. Unverified in an app with `G`.  |
| `Pip.videoStart`, `Pip.videoStop`                                                            | Native       | 3.12.                                                                                               |
| `Pip.drawIcons`, `drawGauge`, `render*`, `bootAnimation`                                     | Not checked  | OS helpers; don't call from apps.                                                                   |
| `Pip.offAnimation`                                                                           | Documented   | OS-owned.                                                                                           |
| `Pip.screenGlitch`, `Pip.errorBox`, `Pip.log`                                                | Not checked  | Unverified.                                                                                         |
| `Pip.sleeping`                                                                               | FW.JS        | Boolean or a state string (`'BUSY'` on 1.35); test for truthiness (M24).                            |
| `Pip.off`, `Pip.sleep`, `Pip.wake`, `Pip.setLCDPower`                                        | Native       | Never call from an app.                                                                             |
| `Pip.goToSleep`                                                                              | Absent       | FW.JS 1.35 uses `Pip.offOrSleep()`; OS-owned.                                                       |
| `Pip.setBrightness(float)`                                                                   | Absent       | `Pip.brightness` (1–20) + `Pip.updateBrightness()`.                                                 |
| `Pip.battLevel`, `Pip.charging`, `checkBatteryLevel`, `checkChargeStatus`                    | Not checked  | Mk V docs offer `Pip.measurePin(VBAT_MEAS)` for battery voltage.                                    |
| `Pip.setWatches`, `Pip.createScroller`, `Pip.createKeyboard`, `Pip.createDateTimePicker`     | Absent       | The Mk V boot sequence uses `Pip.addWatches()` (OS-owned).                                          |
| `Pip.currentDateTime`                                                                        | Absent       | Use `Pip.getDateAndTime()`.                                                                         |
| `Pip.getDateAndTime`, `Pip.setDateAndTime`                                                   | FW.JS        | `Date` in, `Date` out; the setter stores the century in the settings file.                          |
| `Pip.accel`                                                                                  | Absent       | No motion sensor (M11).                                                                             |
| `Pip.torchOn`, `Pip.setTorch`                                                                | Not checked  | The Mk V torch is a button event (`Pip.on('torch')`).                                               |
| `Pip.radio`                                                                                  | Not checked  | Don't interfere with the stock radio.                                                               |
| `Pip.settings`                                                                               | Absent       | Global `settings`.                                                                                  |
| `Pip.MODE`, `Pip.MENUX`, `Pip.CURRENT`, `Pip.changeMenu`, `Pip.loadMenu`, `Pip.timers`       | Absent       | Different launcher (section 8). The Mk V docs list `Pip.mode` (1 = STAT, 2 = INV, …).               |
| `Pip.remove`                                                                                 | FW.JS / app  | Same name, different mechanics: the app assigns it (3.2).                                           |
| `Pip.kickIdleTimer`                                                                          | FW.JS        | Already called on every knob event (3.8).                                                           |
| LED helpers (`fadeTo`, `ledsAllOff`, `ledsRestore`)                                          | Not checked  | The Mk V docs list `Pip.fadeOn` / `Pip.fadeOff`; treat LED state as shared and restore it.          |

### 7.6 What to carry over from 3000a practice

- **Take** (same on both devices, or plain Espruino): the debounced redraw
  (3.14), local lookups in hot loops (3.14), the text-wrap cache (3.5), typed
  arrays and `DataView` (3.14), memory measurement, in-memory audio replay
  (3.9), streaming images into the buffer (3.12), lazy modules (3.12), the
  `'ram'` directive (3.11), and the error-handling rules (3.15).
- **Test first** (Unverified on the Mk V): `'jit'`, the extra Graphics helpers
  on `G` (3.5), `Pip.setPalette` inside an app, `Pip.log`, `Pip.radio`,
  `Pip.screenGlitch`, `Pip.errorBox`, `Pip.setTorch` and anything marked "Not
  checked" in 7.5.
- **Do not take** (3000a only): the global `h` and 480×320 coordinates,
  `Pip.onExclusive`, `Pip.playSound`, `Pip.shadeBox`, `Pip.blitOptions.y1/y2`,
  `Pip.lastFlip`, `Pip.setBrightness`, `Pip.settings`, `Pip.goToSleep`,
  `Pip.CURRENT`, `Pip.changeMenu`, `Pip.MENUX`, `Pip.timers`, `Pip.accel`,
  `HOLO/` paths, `Fixedsys16`, the 3000a knob sign and long-press argument, and
  a `remove()` without a double-call guard.
- **3000a menu helper pattern** (a `showMenu(items)` returning
  `{ draw, select, move, remove }`): reusable after swapping in `Pip.on`, `G`, a
  rectangle highlight and the Mk V knob sign.
- Claims that are **not measured** in any source and must not be quoted as fact:
  `'ram'` being "10–20% faster", `'jit'` falling back silently, an array of
  arrays beating a flat `[y * width + x]` index, and `const` inside functions
  being cheaper than top-level variables. Time it with `getTime()` and
  `process.memory()` first.

### 7.7 Lessons from the Caravan, Mesmetron and Idle Frameworks ports

Found with a mock test setup and, for the Caravan start-up flash, a video from a
real Mk V.

- **Clear `G` before the first refresh** (3.5, S17).
- **Names must be unique across everything installed** (2.3, S20).
- **Run the device tests on the minified build.** Two Caravan bugs appeared only
  in the minified build. `npm run verify` cannot catch that, so exercise the
  installed `.min.js` files: menus, full sessions, quitting,
  power-off, memory (S19).
- **Hooks that outlive an app must stop their timers when the device sleeps**
  (3.2).
- **In-app exit on a 2-second hold of the left wheel** works from anywhere (3.3).
- **Measure memory on the device.** The Caravan port measured about 23.6KB at
  peak against 29.9KB for the holotape version in a mock; free blocks were never
  measured on a real device, and the Mk V shares its 5,000 blocks with the OS.

### 7.8 Porting checklist

- [ ] Ported from readable source, never from `.MIN.JS`
- [ ] Invoked IIFE; no return object; the four start-up lines first (M01, M02)
- [ ] One idempotent `unhook()` on `Pip.remove`; survives three calls in a row
      (M03, M25)
- [ ] 50ms flip interval checks `Pip.sleeping` / `BTN_POWER` and calls
      `unhook()` (M24)
- [ ] Every listener, timer and watch removed by handle, guarded, handles reset
      (M04–M06, M19, M20)
- [ ] All drawing on a private 400×300 2bpp `G`; nothing in the 8px margin or
      the corners (M08)
- [ ] `G` cleared and flipped once before the flip interval or any deferred load
      (S17)
- [ ] Only Monofonto16/18/23/28/36/96/120 (14 only behind a check) (M09)
- [ ] No `h.`, `onExclusive`, `playSound`, `shadeBox`, partial flips,
      `Pip.accel`, `HOLO/` (M10, M11)
- [ ] `knob1` remapped by physical gesture; long press polled from `KNOB1_BTN`;
      `knob2` scrolls menus too
- [ ] In-app exit back to INV > APPS, deferred with `setTimeout`, listed in the
      README (S16)
- [ ] `settings.idleTimeout`, brightness and volume changes restored in
      `unhook()` (M07)
- [ ] Large data in `let`, released in `unhook()`; no unbounded growth (M21,
      M22)
- [ ] Images remade at 400×300 2bpp (30,000 bytes); reversed 256-byte chunks
      decoded first
- [ ] Assets and saves under `USER/<APP_ID>/`; no extra `.js` at the `USER/`
      root (S09)
- [ ] Names unique among installed apps; no non-JSON files in `APPINFO/` (S20)
- [ ] `metadata.json` and `ChangeLog` (and any `.info`) agree at `1.0.0` (M14,
      M15)
- [ ] Typed `APP.ts` with no `@ts-nocheck`, `any` or `unknown`; script `url`s
      point at `.ts`; types in `storage/TYPES.d.ts`; no build output committed
      (M17, M23)
- [ ] `npm run format` and `npm run verify` run;
      `CODEOWNERS` line added
- [ ] README has a description and a controls table (M18)
- [ ] No OS drawing helpers while `G` is live (S18)
- [ ] Device tests (2.8) run against the installed `.min.js` files (S19)

---

## 8. Firmware 1.35 Evidence

What the Mk V firmware package `blueprint_2v29.402-1.35.zip` shows. FW.JS is
pretokenised output: read it for evidence, never edit it or port from it. These
are readings of the firmware, not hardware test results.

### 8.1 Package contents

| Item                               | Observed                                                                                                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ZIP                                | 105 entries (97 files, 8 folders), 29,618,105 bytes uncompressed.                                                                                           |
| `VERSION` / `VARIANT` / pipboy.crc | `1.35` / `blueprint` / `835835475`.                                                                                                                         |
| `pipboy.bin`                       | 379,772 bytes. Espruino "2v29.402", board name `PIPBOY`.                                                                                                    |
| `FW.JS`                            | 98,920 bytes, pretokenised. `MIN_FW_VER` is `'2v28.271'`: on an older binary FW.JS shows "Please upgrade firmware binary" instead of the main menu.         |
| `fwupdate.js`                      | On-device updater: types the Pip-OS banner, reads `pipboy.crc`, flashes the binary.                                                                         |
| Media folders                      | `BOOT/` (2), `STAT/` (18 .avi), `UI/` (27: 25 .wav, 2 .avi), `DATA/` (4), `ALARM/` (4), `RADIO/` (23), `MISC/` (6 .avi), `MAP/` (7 .avi).                   |

### 8.2 Where 1.35 differs from what earlier versions of this file said

1. **Sleep and power-off do unhook the app on 1.35.** `Pip.offOrSleep()`, used
   by a short power press (on release), the long press and the idle timer, sets
   `Pip.sleeping = 'BUSY'`, calls `Pip.remove()` and `Pip.removeSubmenu()`,
   deletes both, then runs `clearWatch()` with no argument and re-adds only the
   power-button watch before `Pip.sleep()` or `Pip.off()`. After 2.5s the long
   press also runs `saveSettings()` and then `Pip.remove()` without deleting it,
   so the OS can call `Pip.remove()` twice. M24 and M25 stay: the poll unhooks
   at the press, before settings are saved, and `unhook()` must survive the
   repeat calls.
2. **The mode dial does not leave a running app on 1.35.** The dial
   (`MODE_SELECTOR`, analog pin A7) is read only by `checkMode()`, a 50ms
   interval created by `showMainMenu()` and cleared by the `Pip.remove()` that
   `showMainMenu()` installs. The launcher calls that `Pip.remove()` before it
   runs the app, so the dial, the play and tune buttons and the footer clock are
   all inactive while a `USER` app runs. Hence the in-app exit (3.3, S16).
3. **`Monofonto14` exists on 1.35.** The binary's Graphics methods include
   `setFontMonofonto14` alongside 16, 18, 23, 28, 36, 96 and 120 (still no
   Fixedsys). Keep 16–120 as the portable set and guard 14 (3.5).

### 8.3 Verified behaviour and impact

| Area                 | What FW.JS 1.35 / `pipboy.bin` does                                                                                                                                                                                                                              | Impact                                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| App launcher         | Lists top-level `USER/*.js` (any case, dot-files skipped); removes the APPS page at boot if there are none. Starting an app calls and deletes `Pip.removeSubmenu` and `Pip.remove`, clears the screen, draws "Loading", then `eval(fs.readFile('USER/' + file))`. | Confirms M01. The start-up lines are a no-op here but stay (M02). Modules go in `USER/<APP_ID>/`. Install only the minified build. |
| Menu names           | Reads every file in `APPINFO/` as JSON inside one `try`; maps `id` to `name`; the label is `name` when `id` equals the file name without `.js`.                                                                                                                  | Keep `.info` valid JSON with a matching id (M14, M15). No non-JSON files in `APPINFO/`.                                            |
| `knob1`              | Encoder events are exactly `1` / `-1`; a press emits `0` (20ms debounce); every knob event kicks the idle timer. FW.JS menus run `dir ? move(-dir) : select()`.                                                                                                  | Confirms `> 0` = up, `0` = press, no long-press flag.                                                                              |
| `knob2`              | Exactly `1` / `-1`; the main menu moves to the next page for `+1`.                                                                                                                                                                                               | Confirms `> 0` = right / next.                                                                                                     |
| Power and sleep      | 8.2 item 1.                                                                                                                                                                                                                                                      | M24, M25 unchanged; test `unhook()` three times in a row.                                                                          |
| Mode dial            | 8.2 item 2.                                                                                                                                                                                                                                                      | In-app exit required in practice.                                                                                                  |
| Idle                 | Default `settings.idleTimeout` 300,000ms; no idle timer while USB power is present or the timeout is 0.                                                                                                                                                          | 3.8; restore `settings.idleTimeout` in `unhook()` (M07).                                                                           |
| Torch                | OS handler: short press shows the torch screen; holding it steps brightness through 2, 10 and 20 (`Pip.brightness` default 20). The launcher removes the OS torch handler before the app starts.                                                                 | The app's torch handler is the only one; `[1, 5, 10, 15, 20]` (S06) is an app convention.                                          |
| Built-in sounds      | `OK`, `OK2`, `PREV`, `NEXT`, `COLUMN`, `CLICK`. `knob1Click` plays `UI/ROT_V_1.wav` / `UI/ROT_V_2.wav`; `knob2Click` plays `PREV` / `NEXT`.                                                                                                                      | 3.9 confirmed.                                                                                                                     |
| 3000a-only APIs      | `onExclusive`, `playSound`, `shadeBox` and Fixedsys are absent from both `pipboy.bin` and FW.JS.                                                                                                                                                                 | M10 confirmed.                                                                                                                     |
| `Math.randInt`       | Present in the 2v29.402 Math table.                                                                                                                                                                                                                              | Keep the guard for older firmware (M12).                                                                                           |
| CCM screen buffers   | `bC` 400×210 2bpp at `0x10008000` (21,000 bytes), shown at (40, 65); `bH` 370×51 4bpp at `0x1000D208` (9,435 bytes), shown at (53, 7); `bF` 372×25 2bpp at `0x1000F6E3` (2,325 bytes), shown at (52, 290).                                                       | The app's `G` (`0x10008000`, 30,000 bytes) overlaps `bC` and `bH`: no OS drawing helpers while `G` is live (S18).                  |
| Alarm snooze         | While a snooze is pending, `showMainMenu()` adds a `knob1` listener that the launcher does not remove. The next `knob1` press stops event propagation, cancels the snooze, calls `clearInterval()` with no argument, draws SNOOZE CANCELED and calls `showMainMenu()` (and so the app's `Pip.remove()`) 3s later. | A press during a pending snooze stops the app's timers and leaves the app. Include it in device tests; keep `unhook()` safe when its timers are already gone. |
| OS files in `USER/`  | `USERIMG*.img`, `IDCARD.img`, `customLists.json`, user `.avi` and `.wav` files at the `USER/` root.                                                                                                                                                              | Keep app files in `USER/<APP_ID>/` (S09).                                                                                          |
| Template literals    | Used by FW.JS 1.35 itself.                                                                                                                                                                                                                                       | Allowed on the Mk V.                                                                                                               |
| Native `Pip` methods | `audioBuiltin`, `audioFileInfo`, `audioGetFree`, `audioIsPlaying`, `audioRead`, `audioStart`, `audioStartVar`, `audioStop`, `blitFile`, `blitImage`, `blitScreen`, `enableMCLK`, `getAudioWaveform`, `initDAC`, `off`, `readDACReg`, `readSD`, `setDACMode`, `setDACPower`, `setLCDPower`, `setPalette`, `setVol`, `sleep`, `streamPlaying`, `videoStart`, `videoStop`, `wake`, `writeDACReg`. | Everything else on `Pip` (`knob1Click`, `knob2Click`, `typeText`, `kickIdleTimer`, `updateBrightness`, `getDateAndTime`, `setDateAndTime`, `remove`, `removeSubmenu`) is assigned by FW.JS per page, or by the app. |

---

## Appendix: Quick Reference

### Font metrics

From the Mk V firmware font files. All Monofonto fonts are fixed-width.

| Font           | Char width | Cell height | Notes                             |
| -------------- | ---------- | ----------- | --------------------------------- |
| `Monofonto16`  | 8px        | 19px        | 4bpp. 18px line pitch reads well. |
| `Monofonto18`  | 9px        | 21px        |                                   |
| `Monofonto23`  | 12px       | 27px        |                                   |
| `Monofonto28`  | 14px       | 33px        |                                   |
| `Monofonto36`  | 18px       | 43px        | Upper-case only.                  |
| `Monofonto96`  | 58px       | 96px        | Digits and `:` only (clock font). |
| `Monofonto120` | 73px       | 120px       | Digits and `:` only (clock font). |

Lines with descenders (`g`, `j`, `p`, `q`, `y`, `/`, `_`) use the bottom rows of
the cell — size selection boxes to the full cell height.

### Graphics (`G`) essentials

```js
G.clear(); // whole buffer to color 0
G.setColor(0 - 3);
G.setFontMonofonto16(); // 16, 18, 23, 28, 36, 96, 120
G.setFontAlign(x, y); // -1/0/1
G.drawString(text, x, y);
G.stringWidth(text);
G.wrapString(text, maxWidth); // returns array of lines
G.drawRect(x1, y1, x2, y2);
G.fillRect(x1, y1, x2, y2);
G.drawCircle(x, y, r);
G.fillCircle(x, y, r);
G.drawLine(x1, y1, x2, y2);
G.drawImage(img, x, y);
G.buffer; // raw 30,000-byte 2bpp buffer
G.flip(); // -> Pip.blitImage(G, 40, 11)
```

OS buffers, for reference only (apps draw on `G`): `bH` header, `bC` content,
`bF` footer; `g` is the LCD.

### Pip object (Mk V)

```js
// Input
Pip.on(event, fn); // 'knob1', 'knob2', 'torch'
Pip.removeListener(event, fn);
Pip.removeAllListeners(event); // never without an event name
Pip.knob1Click(dir);
Pip.knob2Click(dir); // click sounds

// Audio
Pip.audioBuiltin(name); // 'OK','OK2','PREV','NEXT','COLUMN','CLICK'
Pip.audioStartVar(data, { overlap, encoding, blockAlign, sampleRate });
Pip.audioStart(path, { repeat, debug });
Pip.audioRead(path, info); // info gets { encoding, blockAlign }
Pip.audioStop();
Pip.audioIsPlaying();
Pip.audioGetFree(); // free samples in the audio ring buffer
Pip.streamPlaying(); // 'video' | 'audio' | 'both' | undefined
Pip.getAudioWaveform(dest, yMin, yMax); // fills the y of an x,y,x,y array
Pip.setVol(0 - 33);

// Display & video
Pip.blitImage(img, x, y, { scale, noScanEffect, height }); // number = scale
Pip.brightness; // 1-20 (default 20)
Pip.updateBrightness();
Pip.typeText(text); // Promise; typed text under the Vault-Tec logo (not with G)
Pip.videoStart(path, { x, y, repeat, debug });
Pip.videoStop();
Pip.setPalette(palette); // 4 x Uint16Array(16); affects every screen

// State
Pip.sleeping; // truthy while asleep or going to sleep
Pip.mode; // 1 = STAT, 2 = INV, ...
Pip.isSDCardInserted;
Pip.idleTimer;
Pip.kickIdleTimer();
settings.idleTimeout; // global settings object

// Pages
Pip.remove(); // the app assigns its unhook() here
Pip.removeSubmenu();
submenuApps();
showMainMenu(); // return to INV > APPS

// Date, time, device
Pip.getDateAndTime(); // Date
Pip.setDateAndTime(date);
Pip.getID(); // device serial number
Pip.measurePin(VBAT_MEAS); // battery voltage (pin, samples = 10, scale = 2)
```

OS-owned — documented, but never call from an app: `Pip.off()`, `Pip.sleep()`,
`Pip.wake()`, `Pip.offOrSleep({ forceOff, immediate })`, `Pip.offAnimation()`,
`Pip.powerButtonHandler()`, `Pip.usbConnectHandler()`, `Pip.addWatches()`,
`Pip.setLCDPower()`, `Pip.fadeOn()` / `Pip.fadeOff()`, `Pip.initDAC()`,
`Pip.setDACMode()`, `Pip.setDACPower()`, `Pip.readDACReg()`,
`Pip.writeDACReg()`.

### Memory tools

```js
process.memory(); // { free, usage, total, blocksize, ... }
process.memory().free; // free blocks: compare before, during and after the app
E.getSizeOf(value); // blocks used by a value (E.getSizeOf(v, 1) per property)
E.defrag(); // defragment (slow — only before a big allocation)
```

### Media formats

| Asset             | Format                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------ |
| Audio             | WAV, mono, 16kHz, 16-bit PCM (`pcm_s16le`). Stereo will not play.                          |
| Video             | AVI, MS RLE (`msrle`), 8-bit paletted (`pal8`), 12fps, 400px wide; audio mono PCM 11025Hz. |
| Full-screen image | 400×300, 2bpp, raw, 30,000 bytes (stream into `G.buffer`).                                 |
| Icon              | PNG in the app's `storage/` folder.                                                        |

```sh
# Audio
ffmpeg -i input.mp3 -ac 1 -ar 16000 -sample_fmt s16 -c:a pcm_s16le -f wav out.wav

# Video (RobCo Mk.V documentation)
ffmpeg -i input.mp4 -vf "scale=400:-1,format=rgb555le" -r 12 -c:v msrle \
  -pix_fmt pal8 -c:a pcm_s16le -ac 1 -ar 11025 out.avi
```

- An `mpeg4` AVI will not decode; the codec must be MS RLE.
- MS RLE compresses noise badly. The 3000a repo limits video to about 16 gray
  levels with dithering off
  (`palettegen=max_colors=16` + `paletteuse=dither=none`); that variant is
  Unverified on the Mk V.
- Stock full-screen clips are 408×248 at 12fps (Community Guide).
- Dither photos and maps down to 4 levels before converting them to 2bpp.
- Converters: the
  [Pip-Boy 3000 Mk V Media Converter](https://github.com/CodyTolene/pip-boy-3000-mk-v-media-converter)
  and the tools on [pip-boy.com](https://pip-boy.com).

### Minimal app template

```ts
// =============================================================================
//  Name: My App
//  Author: Your Name
//  License: MIT
// =============================================================================

(function (): void {
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  G.flip = () => Pip.blitImage(G, 40, 11);

  let score = 0,
    lastKnob = 0,
    flipInterval: number | undefined,
    exitTimeout: number | undefined;

  function draw(): void {
    'ram';
    if (!G) return;
    G.clear();
    G.setColor(3)
      .setFontMonofonto28()
      .setFontAlign(0, 0)
      .drawString('Score: ' + score, 200, 150);
    G.flip();
  }

  // Unhooks the app: called by the timer below when the power button is
  // pressed or the Pip-Boy sleeps, by the OS through Pip.remove(), and by
  // exit(). Safe to run more than once.
  function unhook(): void {
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    if (exitTimeout) clearTimeout(exitTimeout);
    exitTimeout = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('torch', onTorch);
    G = undefined;
    g.clear();
  }

  // Back to INV > APPS.
  function exit(): void {
    exitTimeout = undefined;
    if (Pip.remove) Pip.remove();
    delete Pip.remove;
    if (typeof submenuApps === 'function') {
      showMainMenu();
      submenuApps();
    } else E.reboot();
  }

  // Left knob (Mk V: positive = up, 0 = press). A press leaves the app,
  // deferred so the apps menu doesn't also handle the same press.
  function onKnob1(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;
    if (!dir) {
      if (!exitTimeout) exitTimeout = setTimeout(exit, 10);
      return;
    }
    Pip.knob1Click(dir);
    score = E.clip(score + dir, 0, 999);
    draw();
  }

  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  Pip.remove = unhook;
  g.clear();
  draw(); // clears G and flips once before the interval starts
  Pip.on('knob1', onKnob1);
  Pip.on('torch', onTorch);
  flipInterval = setInterval(() => {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) unhook();
    else if (G) G.flip();
  }, 50);
})();
```

### README template (controls table)

```markdown
| Input                   | Action                                |
| ----------------------- | ------------------------------------- |
| Top-left knob (rotate)  | ...                                   |
| Top-left knob (press)   | ...                                   |
| Top-left knob (hold 2s) | Return to INV > APPS                  |
| Top-right knob (rotate) | ...                                   |
| Top-right torch button  | Cycle screen brightness               |
| Power button            | Sleep (the app closes itself)         |
```

List the app's real exit control. Don't promise "Mode dial — leave the app": on
firmware 1.35 the dial is not read while an app runs.

---

## Sources

- RobCo Industries — Pip-Boy 3000 Mk.V docs:
  [API](https://robco-industries.org/documentation/pipboy/3000mkv/api),
  [Input Handling](https://robco-industries.org/documentation/pipboy/3000mkv/inputs),
  [Rendering Graphics](https://robco-industries.org/documentation/pipboy/3000mkv/graphics),
  [Creating Apps](https://robco-industries.org/documentation/pipboy/3000mkv/creating-apps),
  plus its Custom Radio Stations, Play your own video files and Upgrading the SD
  Card pages (media formats, SD card)
- RobCo Industries —
  [Pip-Boy 3000 (3000a) docs](https://robco-industries.org/documentation/pipboy/3000/)
  (for the differences in section 7)
- [CodyTolene/pip-boy-3000-mk-v-apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
  — repo layout, `.scripts/` (build, verify, upload, device), `types/`, the
  workflows, the pre-commit hook,
  Prettier config, existing apps' metadata and ChangeLogs
- [CodyTolene/pip-boy-3000-holotapes](https://github.com/CodyTolene/pip-boy-3000-holotapes)
  — the 3000a repo and its `agents.md` (the `R`/`S` checks in 7.3)
- _Pip-Boy 3000 Coding & Firmware Reference_ (community document, formerly
  `.docs/` in this repo; see git history) — the Mk V porting guide, the 1.35
  firmware review, the port lessons and the 3000a API comparison folded into
  sections 2, 3, 7 and 8
- Firmware package `blueprint_2v29.402-1.35.zip` (FW.JS 1.35, `pipboy.bin`
  Espruino 2v29.402), decoded for section 8
- [thewandcompany/pip-boy](https://github.com/thewandcompany/pip-boy) — official
  app loader; `apps/customimg/app.js` (buffer, start-up and exit patterns)
- [espruino/EspruinoAppLoaderCore](https://github.com/espruino/EspruinoAppLoaderCore)
  — `js/appinfo.js` (`APPINFO/<id>.info` creation)
- Espruino documentation:
  [Performance Notes](https://www.espruino.com/Performance) (blocks, arrays,
  strings, minification, pretokenisation, `"ram"`),
  [Internals](https://www.espruino.com/Internals) (how memory is freed),
  [Graphics](https://www.espruino.com/Graphics) and
  [Modules](https://www.espruino.com/Modules)
- Espruino source:
  [`boards/PIPBOY.py`](https://github.com/espruino/Espruino/blob/master/boards/PIPBOY.py)
  (5,000 variable blocks, STM32F407VE, `BTN10` "Power" on A0),
  `src/jswrap_interactive.c` and `src/jswrap_io.c` (argument-less and undefined
  `clear*` behaviour), `src/jsinteractive.c` (timer IDs), `src/jswrap_object.c`
  (`removeAllListeners`)
- [espruino/Espruino `libs/pipboy`](https://github.com/espruino/Espruino/tree/master/libs/pipboy)
  — built-in fonts and metrics, native `Pip` functions; `src/jswrap_math.c`
  (`Math.randInt` added in 2v25)
- [Pip-Boy 3000 Mk V Community Guide](https://github.com/beaverboy-12/The-Wand-Company-Pip-Boy-3000-Mk-V-Community-Guide/tree/main/Individual%20Guides)
  — screen size, media formats, connecting and troubleshooting
- On-device testing in this project (marked **(convention)**): 8px bezel margin,
  rounded corners, `USER/<APP_ID>/` naming, `.info` format, working-folder
  layout, port lessons
