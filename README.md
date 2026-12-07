<div align="center">
  <img align="center" src=".github/images/logo.png" height="400" />
  <h1 align="center">Pip-Boy 3000 Mk V Apps</h1>
  <p align="center">
    TypeScript sources for community apps and games on the 
    <a href="https://www.thewandcompany.com/fallout-pip-boy/" target="_blank">Pip-Boy 3000 Mk V</a>, 
    hosted on <a href="https://www.pip-boy.com/" target="_blank">pip-boy.com</a>.
  </p>
  <p align="center">
    <a href="https://pip-boy.com" target="_blank">
      Pip-Boy.com
    </a>&nbsp;|&nbsp;
    <a href="https://discord.com/invite/zQmAkEg8XG" target="_blank">
      Discord Community
    </a>&nbsp;|&nbsp;
    <a href="https://gear.bethesda.net/products/fallout-series-pip-boy-die-cast-replica" target="_blank">
      Bethesda Store
    </a>&nbsp;|&nbsp;
    <a href="https://www.thewandcompany.com">
      The Wand Company
    </a>&nbsp;|&nbsp;
    <a href="https://www.espruino.com" target="_blank">
      Espruino
    </a>
  </p>
</div>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## Index <a name="index"></a>

- [Description](#description)
- [Iteration History](#iterations)
- [Prerequisites](#prerequisites)
- [Create a New App or Game](#create-a-new-app-or-game)
- [Development Workflow](#development)
  - [Build](#build)
  - [Verify](#verify)
  - [Upload to a device](#upload)
  - [Commands](#scripts)
  - [Releases](#releases)
- [One build for every app](#typed-sources)
- [Contributing](#contributing)
- [License](#license)
- [Wrapping Up](#wrapping-up)

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## Description <a name="description"></a>

Welcome to the third iteration of the Pip-Boy 3000 Mk V Apps repository.

This is a community driven collection of custom applications and games built for
the Pip-Boy 3000 Mk V, the wearable device created by Bethesda and The Wand
Company.

This repo is written in **TypeScript**. Write `.ts` in your app's folder;
`npm run build` strips the types and emits the minified JavaScript the device
runs. Built files are not committed.

Install on: [pip-boy.com](https://pip-boy.com)

The
[production release](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps/releases/tag/production)
contains the latest build ZIP.

Agent / review rules, and the full Mk V coding rules, live in
[AGENTS.md](AGENTS.md). Tooling notes live in
[.scripts/README.md](.scripts/README.md).

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## Iteration History <a name="iterations"></a>

For historical purposes, previous repositories have been kept online so others
can reference them if needed. Check them out below if you're interested in the
history of this project!

<details>
  <summary>Click to expand the iteration history</summary>

### First Iteration (March, 2025)

The custom apps repository before the release of the official app-loader and
fork below.

- https://github.com/CodyTolene/pip-apps

### Second Iteration (June, 2025)

A forked version of the official app-loader that grew way beyond its original
scope (300+ commits). This version didn't show contributor names in GitHub and
their hard work, which is one of the main reasons for this next, third
iteration.

- https://github.com/CodyTolene/pip-boy-apps

### Third Iteration (April, 2026 - Present)

This repository, with revamped structure and tooling to make it easier for
contributors to add their apps and games to [pip-boy.com](https://pip-boy.com).
This version shows contributor names in GitHub since it's not a fork.

- https://github.com/CodyTolene/pip-boy-3000-mk-v-apps

</details>

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## Prerequisites <a name="prerequisites"></a>

- [Node.js][link-node-js] 22.18 or newer (the scripts are TypeScript and run on
  Node's built-in type stripping).
- An IDE for making changes to the codebase (e.g. [Visual Studio
  Code][link-vs-code]). The recommended extensions and the `metadata.json`
  schema are set up in `.vscode/`.

```sh
npm install
```

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## Create a New App or Game <a name="create-a-new-app-or-game"></a>

1. Create a folder under `apps/` or `games/`, named after the app's id:

   ```sh
   apps/<id>/           # or games/<id>/
     metadata.json      # Registration entry for pip-boy.com
     README.md          # Description, controls, credits, license
     ChangeLog          # Version history
     LICENSE            # Optional, when it differs from the repo license
     storage/           # Required files (the metadata "storage" list)
       APP.ts           #   main TypeScript source
       TYPES.d.ts       #   the app's own type definitions
       ICON.png         #   icon, plus images, sounds, modules, data files
     optional/          # Files the user may choose to install, when used
     previews/          # Preview clips and screenshots, when used
   ```

   Files in those three folders have upper-case names with lower-case extensions
   and sit directly in the folder (no subfolders). The name on the SD card comes
   from `name` in `metadata.json`, not from the file name here.

   This is the same layout as the pip-boy-3000-holotapes repo.

2. Write `storage/APP.ts`. A Mk V app runs as soon as it is launched, so the
   whole file is one invoked function that sets `Pip.remove`.

   <details>
   <summary>Expand/Collapse</summary>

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

   </details>

   > ![info][img-info] Type syntax must be erasable: no `enum`, `namespace`,
   > parameter properties or `import` / `export`. The build only removes the
   > types; it does not transpile.

3. Add `metadata.json`. Paths are relative to the app folder. `name` is the path
   on the SD card; `url` is the file in this repo. Script entries point at the
   `.ts` source and the build ships the `.min.js` made from it.

   ```json
   {
     "id": "myapp",
     "name": "My App",
     "author": "@your-github-username",
     "version": "1.0.0",
     "description": "One or two sentences.",
     "icon": "storage/ICON.png",
     "previews": [],
     "tags": "tool",
     "type": "app",
     "readme": "README.md",
     "storage": [
       { "name": "USER/myapp.js", "url": "storage/APP.ts" },
       { "name": "USER/MYAPP/menu.js", "url": "storage/MENU.ts" },
       { "name": "USER/MYAPP/title.bin", "url": "storage/TITLE.bin" }
     ],
     "storageOptional": []
   }
   ```

   > ![info][img-info] `type` is always `"app"`; games are marked with the
   > `game` tag. The first `storage` entry is the app itself and must be the
   > only file at the `USER/` root, because the Pip-Boy lists every `USER/*.js`
   > file as an app. Everything else goes under `USER/<APP_ID>/`.

4. Add a `ChangeLog`:

   ```text
   1.0.0
   https://github.com/CodyTolene/pip-boy-3000-mk-v-apps/pull/<n>
   - Add new app.
   ```

5. Add a line for your folder to `CODEOWNERS`.

6. Build and check:

   ```sh
   npm run verify
   ```

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## Development Workflow <a name="development"></a>

### Build <a name="build"></a>

```sh
npm run build
```

Writes everything pip-boy.com serves to `dist/pip-boy-3000-mk-v-apps/`
(gitignored): each app's files, a readable `.js` and a minified `.min.js` for
every `.ts` source, and the generated catalogs `apps/apps.json` and
`games/games.json`. Types are erased only; there is no transpile step and no
polyfills.

### Verify <a name="verify"></a>

```sh
npm run verify
```

Checks the repo layout, type-checks, lints, checks Prettier formatting,
validates every `metadata.json` against the schema, builds, and checks the built
output. Husky runs it on every commit and CI runs it on every pull request and
deploy. Run `npm run format` first if the formatting step fails.

### Upload to a device <a name="upload"></a>

Connect the Pip-Boy 3000 Mk V by USB, wake it, close any other program using its
serial port (pip-boy.com, the Espruino IDE), then:

```sh
npm run upload                         # Pick an app or game from a list
npm run upload -- caravan              # Or name it (folder name or id)
npm run upload -- caravan --port COM5  # Choose the serial port
npm run upload -- caravan --dry-run    # Show what would be written, open no port
npm run upload -- --help               # Every option
```

This builds the repo, writes each `storage` file to its `name` path on the SD
card (replacing what is there), checks every file arrived intact, writes
`APPINFO/<id>.info`, and reboots the Pip-Boy so the app shows under INV > APPS.
It uses the same serial commands as a pip-boy.com install. You can also copy the
built files from `dist/` straight onto the SD card.

### Commands <a name="scripts"></a>

| Script   | Description                                                      |
| -------- | ---------------------------------------------------------------- |
| `build`  | Builds every app and game, and the catalogs, into `dist/`.       |
| `verify` | Runs every check (layout, types, lint, format, metadata, build). |
| `format` | Formats the codebase using Prettier.                             |
| `upload` | Builds and installs one app or game on a connected Pip-Boy.      |
| `device` | Keeps a serial connection open for a console and a device log.   |

### Releases <a name="releases"></a>

Pull requests run `.github/workflows/validate.yml`. A merge to `main` runs
`.github/workflows/deploy.yml`: it verifies, zips `dist/pip-boy-3000-mk-v-apps`
and replaces the single asset on the rolling
[production release](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps/releases/tag/production)
("Build N"). [pip-boy.com](https://pip-boy.com) downloads that zip when it
builds.

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## One build for every app <a name="typed-sources"></a>

Every script in `apps/` and `games/` is a type-checked TypeScript source, and
every one goes through the same build. There are no per-app build switches, no
committed JavaScript and no `// @ts-nocheck`.

- **Types.** `npm run verify` type-checks each source against `types/` in strict
  mode and lints it: no `any`, no `unknown`, no `@ts-nocheck` / `@ts-ignore`,
  and an explicit return type on every function. An app's own `interface` and
  `type` definitions live in its `storage/TYPES.d.ts`, not in the `.ts` files,
  with names prefixed by the app's name.
- **Erasable syntax only.** The build deletes the types and changes nothing
  else, so the JavaScript that runs on the Pip-Boy is the code you wrote.
  `enum`, `namespace`, parameter properties, `import` and `export` are rejected.
- **Function hoisting.** Espruino does not hoist function declarations: a call
  above the line that declares the function is a `ReferenceError` on the device,
  even though the same code runs in a browser. The minifier therefore moves
  every function declaration to the top of its scope, in every script. Still
  declare functions before you use them; the readable `.js` build is not
  reordered.
- **Minified output.** The `.min.js` is what gets installed, for every script.

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## Contributing <a name="contributing"></a>

1.  Fork the repository and clone your fork:

    ```sh
    git clone https://github.com/<my-username>/pip-boy-3000-mk-v-apps.git
    cd pip-boy-3000-mk-v-apps
    npm install
    ```

2.  Create a new branch for your changes:

    ```sh
    git checkout -b your-feature-branch
    ```

3.  Make your changes. New apps and games need every file in
    [Create a New App or Game](#create-a-new-app-or-game). A change to an
    existing app needs a version bump in its `metadata.json` and a new
    `ChangeLog` entry.

    > ![Warn][img-warn] Submit TypeScript sources. Do not commit generated `.js`
    > / `.min.js` files or the `apps.json` / `games.json` catalogs;
    > `npm run verify` rejects them.

4.  Verify, then test on a real Pip-Boy (`npm run upload`):

    ```sh
    npm run verify
    ```

5.  Commit and push your changes, then create a pull request into `main`:

    https://github.com/CodyTolene/pip-boy-3000-mk-v-apps/pulls

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## License <a name="license"></a>

This project as a whole is licensed under the
[PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0).
See [LICENSE](LICENSE). That covers the tooling under `.scripts/` (build,
verify, upload and device scripts), the type definitions under `types/`, the
configuration and the documentation. You may use, change and share them for
noncommercial purposes. Commercial use is reserved to Cody Tolene and
[Pip-Boy.com](https://pip-boy.com), which hold the exclusive right to use this
project as a whole commercially; anyone else needs written permission first.

Apps and games are licensed separately. Each one under `apps/` and `games/`
states its own license in its `README.md` (some also carry their own `LICENSE`
file) and stays the work of its author(s).

New apps, games, metadata, documentation, assets, and other contributions
submitted to this repository must be MIT-licensed unless the app's `README.md`
states other terms that the repository maintainer has accepted. By submitting a
contribution, you agree it is provided under those terms. Do not submit material
you do not have the right to license.

`SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0` (project),
`SPDX-License-Identifier: MIT` (app and game contributions, unless the app's
`README.md` says otherwise)

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

## Wrapping Up <a name="wrapping-up"></a>

Thank you to Bethesda & The Wand Company for such a fun device to tinker with!
If you have any questions, please let me know by opening an issue
[here][link-new-issue].

Cody Tolene

<p align="right">[ <a href="#index">Index</a> ]</p>

<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->
<!---------------------------------------------------------------------------->

<!-- IMAGE REFERENCES -->

[img-info]: .github/images/ng-icons/info.svg
[img-warn]: .github/images/ng-icons/warn.svg

<!-- LINK REFERENCES -->

[link-new-issue]:
  https://github.com/CodyTolene/pip-boy-3000-mk-v-apps/issues/new
[link-node-js]: https://nodejs.org/en
[link-vs-code]: https://code.visualstudio.com/
