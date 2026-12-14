// =============================================================================
//  Name: Hanafuda (Koi-Koi) - Pip-Boy 3000 Mk V
//  Author: Theeohn Megistus
//  License: MIT
//  Repository: https://github.com/Theeohn/Hanafuda-3000a
// =============================================================================
//  File: app.js (main, scene manager)
//  Description: Keeps only one scene (title, table or help) in RAM at a time
//  and owns the card art, the screen buffer and the inputs. All 48 cards live
//  in CARDS.BIN as ready-to-draw 2bpp Espruino image strings (428 bytes
//  each); a card is read from the SD card at the moment it is drawn, so no
//  card art is ever held in memory. The file stays open while a scene runs
//  and is closed on every scene change. Each read checks the image header
//  and, if it is wrong, reopens the file and tries again; a card that still
//  reads wrong is drawn as a numbered placeholder until its next redraw.
//  A 2bpp image is drawn through the foreground colour, so cards are always
//  drawn in colour 3.
//  Inputs: the knob events carry no long-press flag, so a press is watched on
//  the 50ms screen timer: let go within half a second = press, still held =
//  long press (the captured-cards view).
// =============================================================================

(function (): void {
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  const fs = require('fs');
  const DIR = 'USER/HANAFUDA/';
  const CARDS = DIR + 'CARDS.BIN';
  const btn = typeof KNOB1_BTN !== 'undefined' ? KNOB1_BTN : 0;
  let G: Graphics = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  // Keep the Pip-Boy awake during a game; restored on exit.
  const idleTimeout = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;

  let scene: HanafudaScene | undefined; // Current scene
  let pending: string | undefined; // Next scene file queued
  let loadTimer: number | undefined; // Timer for the deferred scene switch
  let flipInterval: number | undefined; // The 50ms screen timer
  let noArt = false; // CARDS.BIN missing: fall back to drawn placeholders
  let checked = false; // CARDS.BIN existence checked
  let cards: EspruinoFile | undefined; // CARDS.BIN, open while in use
  let kn = 1; // Knob of the event being handled (for the click sound)
  let kd = 1; // Its direction
  let lastK = 0; // Debounce, left knob
  let lastK2 = 0; // Debounce, right knob
  let lastEv = getTime(); // Last knob event
  let idle: boolean | undefined; // Level KNOB1_BTN reads when it is not pressed
  let held = 0; // When the knob press being watched started
  let waitUp = false; // After a long press: wait for the knob to be let go
  let acted = 0; // When the last press was handled
  let exitTimeout: number | undefined; // Pending return to INV > APPS
  let app: HanafudaApp;

  G.flip = (): void => Pip.blitImage(G, 40, 11);

  /**
   * Returns to INV > APPS, the way the official apps do. Runs a few ms after
   * the press so the same press is not also handled by the apps menu.
   */
  function leave(): void {
    exitTimeout = undefined;
    if (Pip.remove) Pip.remove();
    delete Pip.remove;
    if (typeof submenuApps === 'function') {
      showMainMenu();
      submenuApps();
    } else E.reboot();
  }

  /** Closes CARDS.BIN if it is open. */
  function closeCards(): void {
    if (cards) cards.close();
    cards = undefined;
  }

  app = (Pip as HanafudaPip).HF = {
    G: G,
    fs: fs,
    scenes: { TITLE: 'TITLE.JS', GAME: 'GAME.JS', HELP: 'HELP.JS' },
    months: 6,
    scene: undefined,

    go: function (file: string): void {
      pending = file;
      if (!loadTimer) loadTimer = setTimeout(loadScene, 0);
    },

    img: function (id: number): string | undefined {
      let s: string | undefined,
        tries = 0;
      if (!checked) {
        // statSync returns undefined for a missing file; it never throws.
        checked = true;
        noArt = !fs.statSync(CARDS);
      }
      if (noArt) return undefined;
      // The header check catches a bad read so a garbled card is never
      // drawn; a second try starts from a freshly opened file.
      while (tries < 2) {
        tries++;
        if (!cards) cards = E.openFile(CARDS, 'r') || undefined;
        if (!cards) continue;
        cards.seek(id * 428);
        s = cards.read(428) as string | undefined;
        if (
          s &&
          s.length === 428 &&
          s.charCodeAt(0) === 34 &&
          s.charCodeAt(1) === 50 &&
          s.charCodeAt(2) === 2
        ) {
          return s;
        }
        closeCards();
      }
      return undefined;
    },

    card: function (id: number, x: number, y: number): void {
      const s = app.img(id);
      if (s) {
        // A 2bpp image is drawn through the foreground colour, so it must
        // be 3 or the card comes out dim or black.
        G.setColor(3).drawImage(s, x, y);
      } else {
        // No art, or a bad read: a plain card showing its month number.
        G.setColor(0).fillRect(x, y, x + 33, y + 49);
        G.setColor(3)
          .drawRect(x, y, x + 33, y + 49)
          .setFontMonofonto23()
          .setFontAlign(0, 0)
          .drawString('' + ((id >> 2) + 1), x + 17, y + 25);
      }
      G.setColor(0).drawRect(x - 1, y - 1, x + 34, y + 50);
    },

    back: function (x: number, y: number, w: number, hh: number): void {
      G.setColor(1)
        .fillRect(x, y, x + w - 1, y + hh - 1)
        .setColor(3)
        .drawRect(x, y, x + w - 1, y + hh - 1)
        .setColor(2)
        .drawRect(x + 3, y + 3, x + w - 4, y + hh - 4);
    },

    // Leaves the app (the title screen's EXIT item).
    exit: function (): void {
      if (!exitTimeout) exitTimeout = setTimeout(leave, 10);
    },

    // Scenes ask for sounds by name: SCROLL is the knob click, the rest are
    // built-in samples.
    snd: function (n: string): void {
      if (n === 'SCROLL') {
        if (kn === 2) Pip.knob2Click(kd);
        else Pip.knob1Click(kd);
      } else {
        Pip.audioStartVar(
          Pip.audioBuiltin(
            n === 'TAB' ? 'OK' : n === 'SELECT' ? 'OK2' : 'COLUMN',
          ),
        );
      }
    },
  };

  /**
   * Shows a scene load failure instead of crashing.
   * @param file The scene file that could not be loaded.
   */
  function drawError(file: string): void {
    G.clear();
    G.setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString('UNABLE TO LOAD', 200, 120)
      .setColor(2)
      .setFontMonofonto16()
      .drawString(DIR + file, 200, 154)
      .drawString('Try reinstalling the app.', 200, 184);
  }

  /** Removes the current scene, collects garbage, then loads the next. */
  function loadScene(): void {
    const file = pending;
    loadTimer = undefined;
    pending = undefined;
    if (!file) return;
    if (scene) {
      scene.remove();
      scene = undefined;
    }
    closeCards();
    E.defrag();
    // A missing file gets a friendly screen; a script error inside a scene
    // reaches the OS error handler as usual.
    if (!fs.statSync(DIR + file)) {
      drawError(file);
      return;
    }
    app.scene = undefined;
    eval(fs.readFileSync(DIR + file));
    scene = app.scene;
  }

  /**
   * Left knob: turn (positive = up here, the scenes use 1 = down), press.
   * @param dir Knob value, 0 for a press.
   */
  function onKnob1(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    lastEv = t;
    if (!scene) return;
    if (dir) {
      if (t - lastK < 0.03) return;
      lastK = t;
      kn = 1;
      kd = dir;
      scene.knob1(dir > 0 ? -1 : 1, false);
    } else if (!btn || idle === undefined) {
      scene.knob1(0, false);
    } else if (held || waitUp) {
      return;
    } else if (btn.read() !== idle) {
      held = t; // the knob is down: the screen timer decides short or long
    } else if (t - acted > 1) {
      // The event came as the knob was let go (not an echo of a press).
      acted = t;
      scene.knob1(0, false);
    }
  }

  /**
   * Right knob: turn only, positive = right.
   * @param dir Knob value.
   */
  function onKnob2(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    lastEv = t;
    if (!dir || !scene || t - lastK2 < 0.03) return;
    lastK2 = t;
    kn = 2;
    kd = dir;
    scene.knob2(dir > 0 ? 1 : -1);
  }

  /** The torch button cycles the screen brightness, like the other apps. */
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  /** Every 50ms: sleep check, knob press watch, and the screen refresh. */
  function tick(): void {
    let v: boolean, t: number;
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) {
      unhook();
      return;
    }
    if (btn) {
      v = btn.read();
      t = getTime();
      if (held) {
        if (v === idle) {
          held = 0;
          acted = t;
          if (scene) scene.knob1(0, false);
        } else if (t - held >= 0.5) {
          held = 0;
          waitUp = true;
          if (scene) scene.knob1(0, true);
        }
      } else if (waitUp) {
        if (v === idle) {
          waitUp = false;
          acted = t;
        }
      } else if (t - lastEv > 1) {
        idle = v; // learn the level of the knob button when it is untouched
      }
    }
    G.flip();
  }

  /** Unhooks the app: the OS, the screen timer and the power button call it. */
  function unhook(): void {
    if (!G) return;
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    if (loadTimer) clearTimeout(loadTimer);
    loadTimer = undefined;
    if (exitTimeout) clearTimeout(exitTimeout);
    exitTimeout = undefined;
    pending = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    if (scene) scene.remove();
    scene = undefined;
    closeCards();
    Pip.audioStop();
    settings.idleTimeout = idleTimeout;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    delete (Pip as HanafudaPip).HF;
    app.G = undefined as never;
    G = undefined as never;
    g.clear();
  }
  Pip.remove = unhook;

  Pip.audioStop();
  g.clear();
  app.go(app.scenes.TITLE);
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  flipInterval = setInterval(tick, 50);
})();
