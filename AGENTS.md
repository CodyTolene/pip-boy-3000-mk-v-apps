# Agents.md — LLM Instructions for Pip-Boy 3000 Mk V App Development & Review

This file governs how LLM-powered agents behave when generating app code,
porting Pip-Boy 3000 (3000a) holotapes, or auditing pull requests for the
**Pip-Boy 3000 Mk V** (The Wand Company replica). Follow these rules strictly.

> **This is not the 3000a ruleset.** The Mk V is different hardware with a
> different OS layer. Several 3000a rules are the _opposite_ on the Mk V (for
> example, 3000a holotapes are an un-invoked function that returns an object; Mk
> V apps run immediately and set `Pip.remove`). When porting, use
> [section 7](#7-porting-a-3000a-holotape) as the checklist.

Rules marked **(convention)** come from on-device testing in this project rather
than official documentation. Everything else is sourced (see
[Sources](#sources)).

---

## Table of Contents

- [1. Project Context](#1-project-context)
- [2. App File Structure](#2-app-file-structure)
- [3. Code Generation Rules](#3-code-generation-rules)
- [4. Registration & Metadata](#4-registration--metadata)
- [5. Review & Audit Rules](#5-review--audit-rules)
- [6. Anti-Patterns (Do Not Generate)](#6-anti-patterns-do-not-generate)
- [7. Porting a 3000a Holotape](#7-porting-a-3000a-holotape)
- [Appendix: Quick Reference](#appendix-quick-reference)
- [Sources](#sources)

---

## 1. Project Context

- **Platform:** Pip-Boy 3000 Mk V replica (The Wand Company) running Espruino.
  Apps are JavaScript files on the SD card, launched from **INV > APPS**.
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
  - `knob2` — the top left/right scroller. `> 0` = right / next, `< 0` = left /
    previous.
  - `torch` — the top torch button. By convention, apps use it to cycle screen
    brightness.
  - Mode dial / mode buttons — leave the app; the OS calls `Pip.remove()`.
  - Power button (`BTN_POWER`, pin A0) — turns the screen off and puts the
    Pip-Boy to sleep. **The Mk V OS does not unhook the app when this happens**:
    JavaScript keeps running while asleep, so the app's timers and listeners
    carry on unless the app unhooks itself. Every app must unhook on a single
    press of the power button (see 3.2).
- **Sensors:** there is **no accelerometer, gyro or tilt/shake sensor**. Never
  generate shake or motion features.
- **Memory:** very tight. Espruino on the Mk V is built with **5,000 variable
  blocks (about 65KB)** for _all_ JavaScript — the Pip-Boy OS's own code and
  data included — out of the STM32F407's 128KB main RAM (40KB of that is the
  audio/video stream buffer). Every value uses at least one block (10–16 bytes);
  every array or object element uses two. An app only gets what the OS leaves
  free, so treat RAM as the scarcest resource and follow
  [3.14](#314-memory-and-garbage).
- **Language:** JavaScript (Espruino subset). No `async`/`await`, no ES modules.
  `Math.randInt` only exists from Espruino 2v25, so don't rely on it (see 3.10).
- **Pip API:** documented at
  [RobCo Pip-Boy 3000 Mk.V API](https://robco-industries.org/documentation/pipboy/3000mkv/api).
  The 3000a API
  ([robco …/3000/api](https://robco-industries.org/documentation/pipboy/3000/api))
  is a **different** API — do not assume a 3000a method exists on the Mk V.

---

## 2. App File Structure

### 2.1 Repository layout (CodyTolene/pip-boy-3000-mk-v-apps)

Apps live under `apps/<id>/`, games under `games/<id>/`. Minimum files:

```
apps/<id>/            (or games/<id>/)
├── app.js            # Source code (unminified)
├── app.min.js        # Minified build: `npm run min` (terser, compress + mangle)
├── metadata.json     # Registration entry for pip-boy.com
├── README.md         # Description, controls, credits, license
├── ChangeLog         # Version history
└── assets/           # Icon, images, sounds, extra .js modules, data files
```

- `npm run build` regenerates `apps/apps.json` and `games/games.json` from every
  `metadata.json`, prefixing `icon`, `readme`, `previews` and `storage[].url`
  with the app's folder. Never hand-edit those catalogs in the repo.
- Code style is Prettier with the repo config (`singleQuote`, `printWidth: 80`,
  `trailingComma: 'all'`, `proseWrap: 'always'`).

### 2.2 Working / hand-off folder (convention)

When delivering an app outside the repo (for testing or hand-off), use this flat
layout, named after the app's `id`:

```
<App Name>/
├── app.js            # Source
├── <id>.js           # Minified build of app.js (installed as USER/<id>.js)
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

### 2.4 ChangeLog format

```
<version>
<PR-or-changelink>
- <change description>
```

Newest entry first. No date line (unlike the 3000a format).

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

### 3.2 Unhooking (`Pip.remove`, power button, sleep)

Put all cleanup in one named function, `unhook()`, and assign it to
`Pip.remove`. It runs from three places:

- **The OS**, through `Pip.remove()`, when the mode dial or mode buttons change
  pages.
- **The app itself, when the screen turns off.** One press of the power button
  (or the Pip-Boy going to sleep any other way) must unhook the app. The OS
  doesn't do this for you (see 1), so check for it on the app's existing 50ms
  screen timer — no extra watch, interval or memory needed:

  ```js
  flipInterval = setInterval(() => {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) unhook();
    else G.flip();
  }, 50);
  ```

  `Pip.sleeping` also catches idle-timeout sleep. Polling is preferred over a
  `setWatch` on `BTN_POWER`: a watch is one more handle to clear, and
  `clearWatch` throws ("Unknown Watch") if the OS has already removed it. Don't
  `E.reboot()` on the power button either (some repo apps do): it throws away
  the app's state and restarts the whole OS.

- **The app's own exit** (3.3), if it has one.

So `unhook()` must be **safe to run more than once** — the power check may run
it, and then the OS may call `Pip.remove()` again later. Guard every step
(handles, buffers, saves) so a second run does nothing harmful.

`unhook()` **must**:

1. Remove every listener the app added, by handler:
   `Pip.removeListener('knob1', fn)` (same for `knob2` and `torch`).
2. Clear every `setInterval`, `setTimeout` and `setWatch` **by its handle,
   behind a guard**, then reset the handle:
   `if (t) clearTimeout(t); t = undefined;`. Espruino throws on
   `clearInterval(undefined)`, `clearTimeout(undefined)` and
   `clearWatch(undefined)`, and called with **no** argument they stop every
   timer or watch on the device — the OS's included.
3. Call `Pip.audioStop()` if the app played audio.
4. Restore anything it changed in the OS (e.g. `settings.idleTimeout`, then call
   `Pip.kickIdleTimer()`).
5. Release everything large the app holds — the screen buffer, caches, loaded
   files, big tables — by setting it to `undefined`. `Pip.remove` stays assigned
   until the next page replaces it, and while it exists its closure keeps the
   app's whole scope alive. Hold such data in `let` (not `const`) so it can be
   released.
6. `delete` any global the app had to create.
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
is saved whether they leave by the mode dial or the power button.

### 3.3 Leaving the app from inside it

If the app offers its own exit (an `EXIT` item, etc.), return to the apps menu
the same way the official Custom Image app does. Defer it
(`setTimeout(exit, 10)`) when triggered by a knob press, so the same press isn't
also handled by the apps menu:

```js
function exit() {
  Pip.remove();
  delete Pip.remove;
  if (typeof submenuApps === 'function') {
    showMainMenu();
    submenuApps();
  } else E.reboot();
}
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
- Colors are indices `0`–`3` into the current Pip-Boy theme palette (`0` black,
  `3` brightest).
- Chain calls:
  `G.setColor(3).setFontMonofonto23().setFontAlign(0, 0).drawString(...)`.
- `setFontAlign(x, y)`: `-1` left/top, `0` centre, `1` right/bottom.
- **Built-in fonts (Mk V firmware):** `Monofonto16`, `Monofonto18`,
  `Monofonto23`, `Monofonto28`, `Monofonto36` (upper case only), `Monofonto96`
  and `Monofonto120` (digits and `:` only). There is **no** `Monofonto14` and no
  `Fixedsys16`.
- All Monofonto fonts are fixed-width; use the metrics in the
  [Appendix](#font-metrics) to lay text out without overlaps.
- `G.wrapString(text, width)` is expensive — wrap once and cache the result, but
  only for what is on screen or about to be (e.g. the current item), and drop it
  when it is no longer shown.
- Highlight a selected item with a filled `fillRect` in color `1`, or an outline
  `drawRect` (2–3 nested rects for a bold focus ring). There is no
  `Pip.shadeBox` on the Mk V.
- Full-screen images: a 400×300 2bpp image is exactly **30,000 bytes**. Stream
  it straight into `G.buffer` (see 3.12).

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
  `Pip.removeListener(event, fn)`. The Mk V docs do not document
  `Pip.onExclusive`.
- `Pip.removeAllListeners(event)` clears **every** handler for that input,
  including the OS's; only use it when the app must be the sole listener, and
  never call it without an event name (that removes every listener on every
  input).
- **Long press:** knob events carry no long-press flag. After a press
  (`dir === 0`), poll `KNOB1_BTN.read()` (e.g. every 50ms): released within
  ~0.5s = short press, still held = long press. Guard with
  `typeof KNOB1_BTN !== 'undefined'`.
- Other pins used by repo apps: `BTN_PLAY`, `BTN_POWER`, `BTN_TOP`, `BTN_TORCH`,
  `BTN_TUNEUP`, `BTN_TUNEDOWN`, `MODE_SELECTOR`. Prefer the `Pip.on` events.

### 3.8 Idle / sleep

- The OS puts the device to sleep after `settings.idleTimeout`. Apps that must
  stay awake (timers, readers, drawing apps) disable it on start and restore it
  in `Pip.remove`:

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

### 3.9 Sound

- `Pip.knob1Click(dir)` / `Pip.knob2Click(dir)` — the standard knob click
  sounds. Use them for navigation feedback.
- `Pip.audioStartVar(Pip.audioBuiltin(name))` — built-in sounds: `'OK'`,
  `'OK2'`, `'PREV'`, `'NEXT'`, `'COLUMN'`, `'CLICK'`. Use `'OK'` for
  confirm/select.
- `Pip.audioStart(path, { repeat: true })` — play a WAV from the SD card.
- `Pip.audioRead(path, info)` + `Pip.audioStartVar(raw, info)` — load once,
  replay quickly.
- `Pip.audioStop()` — stop everything (always call it in `Pip.remove` if the app
  played sound).
- Audio files: 16-bit mono WAV. `Pip.setVol(0–33)` sets volume.
- `Pip.playSound(...)` is a 3000a call — it is not in the Mk V API. Don't use
  it.

### 3.10 Math & utilities

- Random integers: `Math.floor(Math.random() * n)`. `Math.randInt(n)` was added
  in Espruino 2v25; only use it behind a guard
  (`Math.randInt ? Math.randInt(n) : Math.floor(Math.random() * n)`).
- `E.clip(v, min, max)` — clamp.
- `E.defrag()` — defragment before large allocations.

### 3.11 `"ram"` directive

Add `'ram';` as the first statement of large or hot functions (draw routines,
knob handlers). It pretokenises the function: whitespace is stripped and
keywords become single-byte tokens, so the function takes less RAM and runs
10–20% faster (Espruino's example: 167 bytes minified, 149 bytes pretokenised).
The cost is that stack traces lose line numbers. Prettier keeps it as `'ram';`.

### 3.12 Assets & streaming

- Read files with `require('fs').readFileSync(path)`; write with
  `writeFileSync`; create folders with `fs.mkdir`.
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

- Large apps can split screens into separate `.min.js` files under
  `USER/<APP_ID>/` and `eval(require('fs').readFileSync(file))` them on demand
  (as Vault-Tec Timer does). Load one screen at a time and release the previous
  one (remove its listeners and timers, drop its references) before loading the
  next.
- Shared modules: `Modules.addCached(name, src)` then `require(name)`; call
  `Modules.removeCached(name)` in `Pip.remove`.
- Video: AVI at 12fps, scaled to 400px wide. Play with
  `Pip.videoStart(path, { x, y })`.

### 3.13 Saving data

- Save under `USER/<APP_ID>/` (or next to the user's file, as Book-It does with
  `.sav` files). `JSON.stringify`/`JSON.parse` for state; raw buffers via
  `E.openFile(path, 'w')`.
- Create the folder before writing (`try { fs.mkdir(dir); } catch (e) {}`).
- Wrap file I/O in `try/catch` — a missing card or file must not crash the app.
- Don't keep save data in RAM that grows with use (e.g. one entry per page read
  or per action). Keep it bounded, or store it on the SD card and read back only
  what is needed.

### 3.14 Memory and garbage

The Mk V has about 65KB for all JavaScript, shared with the OS (see 1). Every
rule here exists to keep an app's footprint small and to leave nothing behind.

- **Ship minified code only.** Espruino runs JavaScript straight from its source
  text, which stays in RAM: comments, whitespace and long names inside functions
  all cost blocks and slow execution. Install the minified build
  (`USER/<id>.js`), never `app.js`. Keep comments outside loop and function
  bodies in the source as well.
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
  is slow.
- **Strings.** A block holds about 12 characters. Keep long text on the SD card
  and read only what is needed.
- **Big data in `let`, released in `Pip.remove`** (3.2, 3.4).
- **Defragmenting.** `E.defrag()` is slow; call it only right before a large
  allocation (a typed array, a big file read), not routinely.
- **Measure.** Check `process.memory().free` before launching the app, while it
  runs, and after leaving it — after leaving it should be back at the starting
  value. `E.getSizeOf(value)` shows what a structure costs;
  `process.memory().blocksize` gives the block size.
- **Timer handles.** Reset a timeout's handle to `undefined` as soon as it fires
  (first line of its callback). Espruino gives a new timer the next ID after the
  newest one, so a stale handle can match a newer timer — possibly the OS's —
  and clearing it would stop the wrong one.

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
  "icon": "assets/myapp.png",
  "previews": [],
  "tags": "tool",
  "type": "app",
  "readme": "README.md",
  "storage": [
    { "name": "USER/myapp.js", "url": "app.min.js" },
    { "name": "USER/MYAPP/title.bin", "url": "assets/title.bin" }
  ],
  "storageOptional": []
}
```

| Field             | Rules                                                                             |
| ----------------- | --------------------------------------------------------------------------------- |
| `id`              | Lowercase letters/digits, unique. Must match the `USER/<id>.js` file name.        |
| `name`            | Shown in INV > APPS and on pip-boy.com.                                           |
| `author`          | GitHub handle(s) prefixed with `@`, space-separated.                              |
| `version`         | Semver. New apps and ports start at `1.0.0`.                                      |
| `tags`            | Comma-separated, e.g. `game`, `tool`, `media`. Games are marked by tag, not type. |
| `type`            | `"app"` for apps **and** games (every repo entry uses `"app"`).                   |
| `storage[].name`  | SD-card path: `USER/<id>.js` first, then `USER/<APP_ID>/...` assets.              |
| `storage[].url`   | Path relative to the app folder (`app.min.js`, `assets/...`).                     |
| `storageOptional` | Same shape as `storage`; files the user may choose to install.                    |

### 4.2 Catalogs

`apps.json` / `games.json` hold one entry per app: the `metadata.json` with
`icon`, `readme` and each `storage[].url` prefixed by `<id>/`. Sorted by `name`.
Apps go in `apps.json`; games in `games.json`.

### 4.3 `APPINFO/<id>.info`

The official app loader writes `APPINFO/<id>.info` and reads it back to detect
installed apps. Format used by this project (single line, no trailing newline):

```text
{"files":"APPINFO/myapp.info,USER/myapp.js,USER/MYAPP/title.bin","id":"myapp","name":"My App","tags":"app","version":"1.0.0"}
```

- `files` = `APPINFO/<id>.info` followed by every `storage[].name`, in order.
- `id`, `name`, `version` must match `metadata.json`; `version` must match the
  first line of `ChangeLog`.
- The RobCo "Creating Apps" page shows a minimal `APPINFO/<name>.json` with just
  `id` and `name`; the loader-written `.info` above is what this project ships.

---

## 5. Review & Audit Rules

When an agent audits an app or pull request it **must** check every item below
and flag failures with the rule ID.

### 5.1 Mandatory checks

| #   | Check                                                                                                                                              | How to verify                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| M01 | Code is scoped (IIFE invoked with `})();`, or a block) and runs on load. No 3000a return object.                                                   | Read the start and end of `app.js`.                                                     |
| M02 | Starts by calling and deleting `Pip.removeSubmenu` and `Pip.remove`.                                                                               | First lines of the scope.                                                               |
| M03 | Cleanup is one named `unhook()` assigned to `Pip.remove`.                                                                                          | Search for `Pip.remove =`.                                                              |
| M04 | Every `Pip.on` has a matching `Pip.removeListener` in `Pip.remove`.                                                                                | Cross-reference event names and handler names.                                          |
| M05 | Every `setInterval` / `setTimeout` is cleared in `Pip.remove`.                                                                                     | Cross-reference handles.                                                                |
| M06 | Every `setWatch` has a matching `clearWatch`.                                                                                                      | Cross-reference.                                                                        |
| M07 | OS state changed by the app is restored (`settings.idleTimeout`, brightness changes for alerts, audio).                                            | Read `Pip.remove`.                                                                      |
| M08 | Nothing is drawn inside the 8px bezel margin or the rounded corners **(convention)**.                                                              | Drive every screen/state and check text ink and box corners (see S08).                  |
| M09 | Only Mk V fonts are used (`Monofonto16/18/23/28/36/96/120`).                                                                                       | `grep setFont`.                                                                         |
| M10 | No 3000a-only APIs: `h.`, `Pip.onExclusive`, `Pip.playSound`, `Pip.shadeBox`, `Pip.blitOptions.y1/y2`, `Pip.lastFlip`, `Pip.accel`, `HOLO/` paths. | `grep` for each.                                                                        |
| M11 | No motion/shake features or text referring to them.                                                                                                | `grep -i "shake\|accel\|tilt\|gyro"` in code, README, metadata.                         |
| M12 | `Math.randInt` only behind a guard.                                                                                                                | `grep randInt`.                                                                         |
| M13 | No `async`/`await`, no `import`/`export`.                                                                                                          | `grep`.                                                                                 |
| M14 | `metadata.json`: valid semver, `type: "app"`, `storage[0].name` is `USER/<id>.js`, icon exists.                                                    | Read the file.                                                                          |
| M15 | `.info` `files` = `APPINFO/<id>.info` + storage names; `id`/`name`/`version` match metadata and `ChangeLog`.                                       | Compare the three files.                                                                |
| M16 | Every runtime file path in the code is installed by `storage` (or created by the app).                                                             | `grep` for `USER/` and `E.openFile`.                                                    |
| M17 | Minified build matches the source (`terser app.js -c -m`).                                                                                         | Rebuild and compare.                                                                    |
| M18 | `README.md` has a description and a controls table; `ChangeLog` has an entry for the current version.                                              | Read the files.                                                                         |
| M19 | No argument-less `clearInterval()`, `clearTimeout()`, `clearWatch()` or `Pip.removeAllListeners()`.                                                | `grep` for `clearInterval()`, `clearTimeout()`, `clearWatch()`, `removeAllListeners()`. |
| M20 | Every `clearInterval` / `clearTimeout` / `clearWatch` is guarded (`if (h)`), and handles are reset to `undefined`.                                 | Read each call and each timeout callback.                                               |
| M21 | `Pip.remove` releases every large structure (buffer, caches, loaded data, big tables).                                                             | List the app's large `let`s; each must be set to `undefined` in `Pip.remove`.           |
| M22 | No unbounded growth: no array, cache or saved list that grows with use without a cap.                                                              | Read every `push`, index assignment and cache.                                          |
| M23 | Only the minified build is installed (`storage[0].url` is `app.min.js`).                                                                           | Read `metadata.json`.                                                                   |
| M24 | One press of the power button unhooks the app: the screen timer checks `Pip.sleeping` / `BTN_POWER` and calls `unhook()`.                          | Read the flip interval; press power on the device and check nothing keeps running.      |
| M25 | `unhook()` is safe to run twice (power check, then the OS's `Pip.remove()`).                                                                       | Call it twice in a test; nothing throws, nothing is saved twice.                        |

### 5.2 Soft checks

| #   | Check                                                                         | Rationale                                                      |
| --- | ----------------------------------------------------------------------------- | -------------------------------------------------------------- |
| S01 | Private 400×300 buffer + 50ms flip interval.                                  | No JS heap cost; keeps the scanline effect.                    |
| S02 | `'ram'` on draw routines and knob handlers.                                   | Faster execution.                                              |
| S03 | Knob handlers debounced (~30ms).                                              | Prevents double steps from encoder bounce.                     |
| S04 | `wrapString` results cached.                                                  | Wrapping is expensive.                                         |
| S05 | Knob feedback via `Pip.knob1Click` / `Pip.knob2Click`; confirm via `'OK'`.    | Matches the OS feel.                                           |
| S06 | Torch button cycles brightness `[1, 5, 10, 15, 20]`.                          | Consistent across apps.                                        |
| S07 | App can be opened and closed repeatedly with no leftover listeners or timers. | Verifies `Pip.remove`.                                         |
| S08 | Spacing between text/boxes uses real font metrics; no overlaps.               | Fixed-width fonts make this checkable (see Appendix).          |
| S09 | Assets and saves under `USER/<APP_ID>/`.                                      | Keeps the SD card tidy and uninstallable via the `.info` list. |
| S10 | Prettier-formatted with the repo config.                                      | Consistent diffs.                                              |
| S11 | No allocation in knob handlers, timers or draw routines.                      | Avoids garbage and fragmentation on every input.               |
| S12 | `process.memory().free` returns to its starting value after the app exits.    | Proves nothing is left behind.                                 |
| S13 | Large numeric data in typed arrays; long text read from the SD card in parts. | Flat storage; only what is needed is in RAM.                   |
| S14 | Short property names in large data objects.                                   | Long keys cost extra blocks and are not minified.              |
| S15 | `E.defrag()` only right before a large allocation.                            | It is slow.                                                    |

### 5.3 Review procedure

1. List all changed files; identify new/modified apps.
2. Run M01–M25 on each.
3. Flag failures with the rule ID and a one-line explanation.
4. Run S01–S15 and note recommendations without blocking.
5. Confirm `metadata.json`, `.info`, `ChangeLog` and the catalog entry agree.
6. Summarise: Pass / Fail / Pass-with-notes.

```markdown
## App Review: `<App Name>`

### Mandatory Checks

- [x] M01 — Scoped and invoked; no return object
- [ ] M08 — "Page N" drawn at y 291, under the bezel
- ...

### Soft Checks

- [x] S03 — Knob handlers debounced
- ...

### Verdict: **FAIL** — 1 mandatory check failed.
```

---

## 6. Anti-Patterns (Do Not Generate)

| Anti-pattern                                                           | Why it's wrong on the Mk V                                       |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------- |
| 3000a holotape shape (`(function(){ … return {…} });`)                 | The Mk V runs the file immediately; the object is never used.    |
| Drawing on `h`                                                         | `h` is the 3000a graphics global. Use a private `G` (3.5).       |
| `Pip.playSound`, `Pip.onExclusive`, `Pip.shadeBox`                     | 3000a APIs, not in the Mk V API.                                 |
| `Pip.blitOptions.y1/y2`, `Pip.lastFlip`                                | 3000a partial-flip mechanism; use `G.flip()`.                    |
| Shake / tilt / motion features, `Pip.accel`                            | The Mk V has no motion sensor.                                   |
| `Monofonto14`, `Fixedsys16`                                            | Not in the Mk V firmware.                                        |
| Drawing within 8px of the edge or in the corners                       | Hidden by the bezel **(convention)**.                            |
| Unguarded `Math.randInt`                                               | Only in Espruino 2v25+.                                          |
| `var`                                                                  | Use `const` / `let`.                                             |
| `async`/`await`, `import`/`export`                                     | Not supported by Espruino.                                       |
| Globals outside the app's scope                                        | Conflicts with the OS and other apps.                            |
| Leaving listeners/timers running after exit                            | Breaks the next page or app.                                     |
| Relying on the OS to stop the app when the screen turns off            | The Mk V OS doesn't; the app keeps running while asleep.         |
| `E.reboot()` on the power button                                       | Loses the app's state and restarts the whole OS; unhook instead. |
| An `unhook()` that breaks when run twice                               | The power check and the OS can both call it.                     |
| `clearInterval()` / `clearTimeout()` / `clearWatch()` with no argument | Stops every timer or watch on the device, the OS's included.     |
| `clearInterval(undefined)` (unguarded clears)                          | Throws an exception.                                             |
| `Pip.removeAllListeners()` with no event                               | Removes every listener on every input, the OS's included.        |
| Big tables in `const` that `Pip.remove` can't release                  | Stay in RAM until the next page replaces `Pip.remove`.           |
| Creating arrays/objects/closures/strings per event                     | Garbage on every input; fragments memory.                        |
| Arrays, caches or save lists that grow without a cap                   | Eventually exhaust the ~65KB shared with the OS.                 |
| `readFileSync` + `JSON.parse` of large files                           | Holds the whole file and the parsed copy at once.                |
| Installing unminified `app.js` on the device                           | Comments and whitespace in functions occupy RAM.                 |
| `HOLO/...` paths                                                       | 3000a layout. Mk V apps live in `USER/`.                         |

---

## 7. Porting a 3000a Holotape

Work through this table for every port, then run section 5.

| 3000a                                                                                          | Mk V                                                                                                            |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `(function(){ … return { id, remove, … }; });`                                                 | `(function () { … })();` with the start-up lines (3.1) and `Pip.remove = function () { … }` (3.2).              |
| The OS removes the holotape when the Pip-Boy sleeps (`Pip.remove()` → the returned `remove()`) | The Mk V OS doesn't: add the power/sleep check to the screen timer and make `unhook()` safe to run twice (3.2). |
| Draws on `h`, 480×320                                                                          | Draws on private `G`, 400×300; re-lay out for the 8px safe area (3.6). Don't just scale coordinates.            |
| `h.flip(); Pip.lastFlip = getTime();`                                                          | `G.flip();` (plus the 50ms flip interval).                                                                      |
| `Pip.blitOptions.y1/y2` partial updates                                                        | Full `G.flip()`.                                                                                                |
| `Pip.onExclusive('knob1', fn)`                                                                 | `Pip.on('knob1', fn)`; remove with `Pip.removeListener('knob1', fn)`.                                           |
| `knob1`: `1` = down, `-1` = up; long press as 2nd arg                                          | `knob1`: `> 0` = up, `< 0` = down; no long-press arg (poll `KNOB1_BTN`, 3.7).                                   |
| `Pip.playSound('SCROLL' / 'TAB')`                                                              | `Pip.knob1Click(dir)` / `Pip.knob2Click(dir)`; `Pip.audioStartVar(Pip.audioBuiltin('CLICK' / 'OK'))`.           |
| `Pip.shadeBox(...)`                                                                            | `G.setColor(1).fillRect(...)` or nested `drawRect` focus rings.                                                 |
| `Math.randInt(n)`                                                                              | `Math.floor(Math.random() * n)`.                                                                                |
| `Pip.accel` shake detection                                                                    | Remove the feature and every mention of it.                                                                     |
| `setFontMonofonto14()` / `Fixedsys16`                                                          | `setFontMonofonto16()` (re-check layout — it is wider and taller).                                              |
| `HOLO/<APP_ID>/...`                                                                            | `USER/<APP_ID>/...`; app itself at `USER/<id>.js`.                                                              |
| 480×320 2bpp screen image (38,400 bytes)                                                       | Re-make as 400×300 2bpp (30,000 bytes): scale by 400/480 to keep proportions, re-dither to 4 levels.            |
| `"type": "game"`                                                                               | `"type": "app"` with `"tags": "game,…"`.                                                                        |
| ChangeLog `<version> (<date>)`                                                                 | `<version>` then PR link then `- Add new app. Pip-Boy 3000 Mk V port of the … 3000a holotape (<link>).`         |
| `remove()` with `clearWatch(clickWatch)` etc.                                                  | Guarded clears in `Pip.remove`: `if (w) clearWatch(w);` (an undefined handle throws).                           |
| Big `const` tables (answers, levels)                                                           | `let`, released in `Pip.remove` (3.2).                                                                          |
| New port version                                                                               | `1.0.0` everywhere (metadata, `.info`, ChangeLog, catalog).                                                     |

Note: the 3000a holotape's screen dump may be stored in reversed 256-byte chunks
(the loader fills the buffer from the end). Decode it the way its loader reads
it before converting.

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

### Pip object (Mk V)

```js
Pip.on(event, fn);
Pip.removeListener(event, fn);
Pip.removeAllListeners(event);
Pip.knob1Click(dir);
Pip.knob2Click(dir); // click sounds
Pip.audioBuiltin(name); // 'OK','OK2','PREV','NEXT','COLUMN','CLICK'
Pip.audioStartVar(data, options);
Pip.audioStart(path, { repeat });
Pip.audioRead(path, info);
Pip.audioStop();
Pip.audioIsPlaying();
Pip.setVol(0 - 33);
Pip.blitImage(img, x, y, { scale, noScanEffect, height });
Pip.brightness;
Pip.updateBrightness();
Pip.kickIdleTimer();
Pip.idleTimer;
Pip.remove();
Pip.removeSubmenu();
Pip.typeText(text); // typed text under the Vault-Tec logo
Pip.videoStart(path, { x, y, repeat });
Pip.videoStop();
Pip.getDateAndTime();
Pip.setDateAndTime(date);
Pip.setPalette(palette);
submenuApps();
showMainMenu(); // return to INV > APPS
```

### Memory tools

```js
process.memory(); // { free, usage, total, blocksize, ... }
process.memory().free; // free blocks: compare before, during and after the app
E.getSizeOf(value); // blocks used by a value (E.getSizeOf(v, 1) per property)
E.defrag(); // defragment (slow — only before a big allocation)
```

### Minimal app template

```js
// =============================================================================
//  Name: My App
//  Author: Your Name
//  License: MIT
// =============================================================================

(function () {
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  let G = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  G.flip = () => Pip.blitImage(G, 40, 11);

  let score = 0,
    lastKnob = 0,
    flipInterval;

  function draw() {
    'ram';
    G.clear();
    G.setColor(3)
      .setFontMonofonto28()
      .setFontAlign(0, 0)
      .drawString('Score: ' + score, 200, 150);
    G.flip();
  }

  // Left knob (Mk V: positive = up, 0 = press)
  function onKnob1(dir) {
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;
    if (dir) Pip.knob1Click(dir);
    score = dir ? E.clip(score + dir, 0, 999) : 0;
    draw();
  }

  function onTorch() {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // Unhooks the app: called by the OS (mode dial) and by the timer below when
  // the power button is pressed or the Pip-Boy sleeps. Safe to run twice.
  function unhook() {
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('torch', onTorch);
    G = undefined;
    g.clear();
  }
  Pip.remove = unhook;

  g.clear();
  draw();
  Pip.on('knob1', onKnob1);
  Pip.on('torch', onTorch);
  flipInterval = setInterval(() => {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) unhook();
    else G.flip();
  }, 50);
})();
```

### README template (controls table)

```markdown
| Input                   | Action                  |
| ----------------------- | ----------------------- |
| Top-left knob (rotate)  | ...                     |
| Top-left knob (press)   | ...                     |
| Top-right knob (rotate) | ...                     |
| Top-right torch button  | Cycle screen brightness |
| Mode dial               | Leave the app           |
```

---

## Sources

- RobCo Industries — Pip-Boy 3000 Mk.V docs:
  [API](https://robco-industries.org/documentation/pipboy/3000mkv/api),
  [Input Handling](https://robco-industries.org/documentation/pipboy/3000mkv/inputs),
  [Rendering Graphics](https://robco-industries.org/documentation/pipboy/3000mkv/graphics),
  [Creating Apps](https://robco-industries.org/documentation/pipboy/3000mkv/creating-apps)
- RobCo Industries —
  [Pip-Boy 3000 (3000a) docs](https://robco-industries.org/documentation/pipboy/3000/)
  (for the differences in section 7)
- [CodyTolene/pip-boy-3000-mk-v-apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
  — repo layout, `.scripts/build.ts`, `.scripts/minify.js`, Prettier config,
  existing apps' metadata and ChangeLogs
- [thewandcompany/pip-boy](https://github.com/thewandcompany/pip-boy) — official
  app loader; `apps/customimg/app.js` (buffer, start-up and exit patterns)
- [espruino/EspruinoAppLoaderCore](https://github.com/espruino/EspruinoAppLoaderCore)
  — `js/appinfo.js` (`APPINFO/<id>.info` creation)
- Espruino documentation:
  [Performance Notes](https://www.espruino.com/Performance) (blocks, arrays,
  strings, minification, pretokenisation, `"ram"`) and
  [Internals](https://www.espruino.com/Internals) (how memory is freed)
- Espruino source:
  [`boards/PIPBOY.py`](https://github.com/espruino/Espruino/blob/master/boards/PIPBOY.py)
  (5,000 variable blocks, STM32F407VE), `src/jswrap_interactive.c` and
  `src/jswrap_io.c` (argument-less and undefined `clear*` behaviour),
  `src/jsinteractive.c` (timer IDs), `src/jswrap_object.c`
  (`removeAllListeners`)
- [espruino/Espruino `libs/pipboy`](https://github.com/espruino/Espruino/tree/master/libs/pipboy)
  — built-in fonts and metrics, native `Pip` functions; `src/jswrap_math.c`
  (`Math.randInt` added in 2v25)
- [Pip-Boy 3000 Mk V Community Guide](https://github.com/beaverboy-12/The-Wand-Company-Pip-Boy-3000-Mk-V-Community-Guide/tree/main/Individual%20Guides)
  — screen size, media formats
- On-device testing in this project (marked **(convention)**): 8px bezel margin,
  rounded corners, `USER/<APP_ID>/` naming, `.info` format, working-folder
  layout
