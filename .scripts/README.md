# `.scripts`

Build, verification, upload and device tooling for this repo. Every script is
TypeScript run directly by Node (22.18 or newer); there is no compile step.

| Entry                  | Role                                                        |
| ---------------------- | ----------------------------------------------------------- |
| `build.ts`             | Production build into `dist/` (includes catalog generation) |
| `build/`               | Build helpers (minify, paths, catalogs)                     |
| `verify.ts`            | Full verification used by `npm run verify`, husky, and CI   |
| `verify/`              | Individual verify steps (layout, lint, typecheck, ...)      |
| `upload.ts`            | `npm run upload`: build, then write an app to a Pip-Boy     |
| `upload/`              | Upload helpers (plan, serial protocol, device, self-test)   |
| `device.ts`            | `npm run device`: hold the serial port, console and log     |
| `metadata.schema.json` | JSON schema for every `metadata.json`                       |
| `types.ts`             | Types shared by the scripts                                 |

## Build

`npm run build` writes `dist/pip-boy-3000-mk-v-apps/`, the folder pip-boy.com
serves:

```text
dist/pip-boy-3000-mk-v-apps/
  apps/
    apps.json            catalog, sorted by name
    <id>/                metadata.json, README.md, ChangeLog, storage/, optional/, previews/
  games/
    games.json
    <id>/
```

For every `.ts` source the build:

1. removes a leading byte order mark,
2. erases the types with `ts-blank-space` (no transpile, no polyfills),
3. formats the result with Prettier and writes it as `<name>.js`,
4. minifies it with terser and writes `<name>.min.js`.

Every script is built the same way; there are no per-file or per-app build
options. The terser options are `compress` + `mangle` with two changes:

- `compress.directives` is off, so Espruino's `"ram"` and `"jit"` directives
  survive.
- `compress.hoist_funs` is on, so every function declaration is moved to the top
  of its scope. Espruino does not hoist function declarations: a call above the
  declaration is a `ReferenceError` on the device. PipDoom failed that way on a
  Pip-Boy (firmware 1.33) when built without it.

The output is plain JavaScript text, not pretokenised: the Mk V launcher runs an
app with `eval(fs.readFile('USER/' + file))`.

Everything else in an app folder is copied as it is. A `.d.ts` file (an app's
shared types) is not built or copied.

In the built `metadata.json` and in the catalogs, a script's `url` is rewritten
from `x.ts` to `x.min.js`. Catalog entries have `icon`, `readme`, `previews` and
each `url` prefixed with the app's folder name.

## Verify

`npm run verify` runs, in order, and stops at the first failure:

| Step                | What it checks                                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `check-layout`      | No JavaScript, build output or catalogs committed; paths exist with exact case; first `storage` entry is `USER/<x>.js`; unique ids; icon is PNG. |
| `typecheck`         | `tsc --noEmit` for apps, games and `types/`, then for `.scripts/`.                                                                               |
| `lint`              | ESLint, with the same strict rules for every app and game.                                                                                       |
| `format-check`      | `prettier --check .`                                                                                                                             |
| `validate-metadata` | Every `metadata.json` against `metadata.schema.json`.                                                                                            |
| `minifier`          | The minifier keeps `"ram"` / `"jit"` and OS global names.                                                                                        |
| `build`             | The production build.                                                                                                                            |
| `check-files`       | Every path in the built metadata and catalogs exists; no `.ts` in `dist/`; no empty scripts.                                                     |

Icon size (120x120) and transparency are reported as warnings, not failures.

## Upload to a device

`npm run upload` (there is no `npm upload`; npm only runs custom scripts through
`run`) installs one app or game on a Pip-Boy 3000 Mk V connected by USB.

```sh
npm run upload                         # numbered list, pick by number or name
npm run upload -- caravan              # skip the list (folder name or id)
npm run upload -- caravan --port COM5  # choose the serial port
npm run upload -- caravan --dry-run    # print the plan, open no port
npm run upload -- --self-test          # offline protocol checks
```

Other flags: `--optional` / `--no-optional` (the `storageOptional` files; asked
when neither is given), `--no-build` (reuse `dist/`), `--no-reboot`.

What it does:

1. Runs the normal build and reads the chosen app from
   `dist/pip-boy-3000-mk-v-apps/<apps|games>/<id>/`.
2. Opens the port at 115200 baud. Without `--port` it uses the only port with
   the Pip-Boy's USB vendor id (`0483`) and asks if there are several or none.
   The board must report itself as `PIPBOY`.
3. For each file: creates the parent directories, truncates the file, and
   appends it in batches of up to eight 512-byte base64 chunks, each
   acknowledged by the device.
4. Reads back each file's size and a CRC-32 of every 4096-byte block. A mismatch
   is retried once, then fails the upload.
5. Writes `APPINFO/<id>.info` (`files`, `id`, `name`, `tags`, `version`) last,
   then reboots the device so the app shows under INV > APPS.

The commands are the ones pip-boy.com sends for its own Mk V installs. There is
no file transfer mode on the Mk V, so the Pip-Boy OS keeps running during an
upload: start it from the main menu, not from inside an app. Files a previous
upload wrote that the app no longer lists are left on the SD card.

## Stay connected to a device

`npm run device -- serve` holds the serial port open, writes everything the
Pip-Boy prints to `tmp/device/log.txt`, and takes commands on 127.0.0.1:7313.
The other subcommands are clients of it:

```text
npm run device -- eval "process.memory().free"   run an expression, print its value
npm run device -- send "Pip.emit('knob1', 1)"    send a line, no value
npm run device -- log --from 0                   print the device log
npm run device -- release                        close the port (for an upload)
npm run device -- attach                         open it again
npm run device -- stop                           end the serve process
```

No Ctrl-C is sent, so a running app is not interrupted. `Pip.emit('knob1', 1)` /
`-1` / `0` turns or presses the left wheel (`knob2` is the top scroller).

An upload needs the port: `release`, run `npm run upload`, then `attach`.

# AI-Assisted Changes

Some files in this directory were written with AI assistance so please review
them carefully before you use or change them.

| Date       | Description                                                                                                                                                                                                      | Notes                                                                                                                                                                                                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 12/06/2026 | Moved the repo to the TypeScript build used by `pip-boy-3000-holotapes`: `.scripts/`, `types/`, the workflows and config.                                                                                        | Adapted from the holotapes repo with AI assistance. `npm run verify` passes. Uploading with `npm run upload` and the release workflow have not been run yet; nothing tested on a device.                                                                                                                       |
| 12/06/2026 | Renamed every app and game source from `.js` to `.ts` (with a `@ts-nocheck` line) and removed the committed build output.                                                                                        | Done with AI assistance. 110 of 135 built scripts are byte-identical to the previous committed files; the rest need a device test.                                                                                                                                                                             |
| 12/07/2026 | Typed every app and game source (no `@ts-nocheck`), rebuilt the 18 minified-only modules as TypeScript sources, and made the build identical for every script (function hoisting on, `"minify": false` removed). | Done with AI assistance. Types were added without changing the JavaScript, except three small edits (Notes, Pip-DOOM start screen, PipTacToe; see their ChangeLogs). `npm run verify` passes. The minified output of most apps differs from the earlier release (function order), so each needs a device test. |
