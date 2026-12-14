// =============================================================================
//  Name: Hanafuda (Koi-Koi) - Pip-Boy 3000 Mk V
//  Author: Theeohn Megistus
//  License: MIT
//  Repository: https://github.com/Theeohn/Hanafuda-3000a
// =============================================================================
//  File: APP.ts (main, scene manager)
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
//  Scenes: each scene file sets `Pip.HF` to its factory when evaluated; the
//  shell takes it, deletes it and calls it with the shared `app` object.
//  Inputs: the knob events carry no long-press flag, so a press is watched on
//  the 50ms screen timer: let go within half a second = press, still held =
//  long press (the captured-cards view). A release counts only after two
//  released readings in a row, and a press starts the watch without reading
//  the (possibly still bouncing) button, so contact bounce never turns a
//  hold into a play. Wheel turns are ignored while the knob is pressed.
//  Power button: one press restarts the Pip-Boy (E.reboot), the way Piptris
//  does, instead of only turning the screen off.
// =============================================================================

(function (): void {
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  const P = Pip as HanafudaPip;
  const fs = require('fs');
  const DIR = 'USER/HANAFUDA/';
  const CARDS = DIR + 'CARDS.BIN';
  const btn: Pin | 0 = typeof KNOB1_BTN !== 'undefined' ? KNOB1_BTN : 0;
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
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
  let idle: boolean | undefined; // Level KNOB1_BTN reads when not pressed
  let held = 0; // When the knob press being watched started
  let waitUp = false; // After a long press: wait for the knob to be let go
  let acted = 0; // When the last press was handled
  let rel = 0; // Released readings in a row while a press is watched
  let powerWatch: number | undefined; // Watch on the power button
  let app: HanafudaApp | undefined;

  G.flip = () => {
    if (G) Pip.blitImage(G, 40, 11);
  };

  /** Closes CARDS.BIN if it is open. */
  function closeCards(): void {
    if (cards) cards.close();
    cards = undefined;
  }

  /**
   * Queues a scene change for the next tick.
   * @param file The scene file to load.
   */
  function go(file: string): void {
    pending = file;
    if (!loadTimer) loadTimer = setTimeout(loadScene, 0);
  }

  /**
   * Reads one card image from CARDS.BIN.
   * @param id Card id 0-47.
   * @returns The image string, or undefined with no art or a bad read.
   */
  function img(id: number): string | undefined {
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
  }

  /**
   * Draws a card, or a numbered placeholder when its art can't be read.
   * @param id Card id 0-47.
   * @param x Left.
   * @param y Top.
   */
  function card(id: number, x: number, y: number): void {
    const s = img(id);
    if (!G) return;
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
  }

  /**
   * Draws a face-down card back.
   * @param x Left.
   * @param y Top.
   * @param w Width.
   * @param hh Height.
   */
  function back(x: number, y: number, w: number, hh: number): void {
    if (!G) return;
    G.setColor(1)
      .fillRect(x, y, x + w - 1, y + hh - 1)
      .setColor(3)
      .drawRect(x, y, x + w - 1, y + hh - 1)
      .setColor(2)
      .drawRect(x + 3, y + 3, x + w - 4, y + hh - 4);
  }

  /**
   * Scenes ask for sounds by name: SCROLL is the knob click, the rest are
   * built-in samples.
   * @param n Sound name.
   */
  function snd(n: HanafudaSound): void {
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
  }

  /**
   * Shows a scene load failure instead of crashing.
   * @param file The scene file that could not be loaded.
   */
  function drawError(file: string): void {
    if (!G) return;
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
    let f: HanafudaSceneFactory | undefined;
    loadTimer = undefined;
    pending = undefined;
    if (!file || !app) return;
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
    eval(fs.readFileSync(DIR + file));
    f = P.HF;
    delete P.HF;
    if (f) scene = f(app);
    else drawError(file);
  }

  /**
   * Left knob: turn (positive = up here, the scenes use 1 = down), press.
   * @param dir Knob value, 0 for a press.
   */
  function onKnob1(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    lastEv = t;
    if (!scene) return;
    if (dir) {
      // A turn while the knob is pressed is the wheel being nudged by the
      // press: ignore it so the cursor stays on the card being held.
      if (held || waitUp || t - lastK < 0.03) return;
      lastK = t;
      kn = 1;
      kd = dir;
      scene.knob1(dir > 0 ? -1 : 1, false);
    } else if (!btn || idle === undefined) {
      scene.knob1(0, false);
    } else if (held || waitUp || t - acted < 0.25) {
      return; // already watching this press, or an echo of the last one
    } else {
      // Start watching without reading the button now: at the moment of the
      // event its contacts may still be bouncing. The screen timer decides
      // short or long from steady readings.
      held = t;
      rel = 0;
    }
  }

  /**
   * Right knob: turn only, positive = right.
   * @param dir Knob value.
   */
  function onKnob2(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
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

  /** Power button: restarts the Pip-Boy, like Piptris. */
  function onPower(): void {
    unhook();
    E.reboot();
  }

  /** Every 50ms: power and sleep checks, knob press watch, screen refresh. */
  function tick(): void {
    let v: boolean, t: number;
    // Backup for the power watch, in case its event is missed.
    if (global.BTN_POWER && BTN_POWER.read()) {
      onPower();
      return;
    }
    // Idle sleep only unhooks: a restart would wake the Pip-Boy back up.
    if (Pip.sleeping) {
      unhook();
      return;
    }
    if (btn) {
      v = btn.read();
      t = getTime();
      // A release counts only after two released readings in a row, so one
      // bounce of the contacts during a hold is not taken as letting go.
      if (held) {
        if (v !== idle) {
          rel = 0;
          if (t - held >= 0.5) {
            held = 0;
            waitUp = true;
            if (scene) scene.knob1(0, true);
          }
        } else if (++rel >= 2) {
          held = 0;
          acted = t;
          if (scene) scene.knob1(0, false);
        }
      } else if (waitUp) {
        if (v !== idle) rel = 0;
        else if (++rel >= 2) {
          waitUp = false;
          acted = t;
        }
      } else if (t - lastEv > 1) {
        idle = v; // learn the level of the knob button when it is untouched
      }
    }
    if (G) G.flip();
  }

  /**
   * Unhooks the game: the OS (through Pip.remove), the screen timer and the
   * power button call it. Safe to run more than once.
   */
  function unhook(): void {
    if (!G) return;
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    if (loadTimer) clearTimeout(loadTimer);
    loadTimer = undefined;
    if (powerWatch) {
      try {
        clearWatch(powerWatch);
      } catch (e) {
        // The OS already removed it ("Unknown Watch"): nothing to do.
      }
    }
    powerWatch = undefined;
    pending = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    if (scene) scene.remove();
    scene = undefined;
    delete P.HF;
    closeCards();
    Pip.audioStop();
    app = undefined;
    G = undefined;
    g.clear();
  }

  app = {
    G: G,
    fs: fs,
    scenes: { TITLE: 'TITLE.JS', GAME: 'GAME.JS', HELP: 'HELP.JS' },
    months: 6,
    go: go,
    img: img,
    card: card,
    back: back,
    snd: snd,
  };

  Pip.remove = unhook;
  g.clear();
  G.clear();
  G.flip(); // a clean screen before the screen timer and the first scene
  go(app.scenes.TITLE);
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  if (global.BTN_POWER) {
    powerWatch = setWatch(onPower, BTN_POWER, {
      debounce: 50,
      edge: 'rising',
      repeat: true,
    });
  }
  flipInterval = setInterval(tick, 50);
})();
