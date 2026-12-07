// =============================================================================
//  Name: Mesmetron
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Pip-Boy 3000 Mk V port of the Mesmetron 3000a holotape.
// =============================================================================

// Launcher. The menu (title.min.js) and each screensaver live in their own
// file under USER/MESMETRON/ and are loaded only while they're on screen, so
// only one of them is ever in memory. Each file calls itself with Pip.MSM and
// sets M.mod to { init(variant), draw(G) }; see web.js for the contract.
// The launcher owns all input: left wheel = brightness, hold left wheel =
// back to the menu, right wheel = variants, torch button = brightness.
(function (): void {
  // Close the INV > APPS page that launched us (same as the official apps).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  // 400x320 2bpp off-screen buffer, the full height of the display: the
  // Mesmetron ignores the bezel, so the title image and the screensavers run
  // from the very top of the screen to the very bottom. It lives in CCM RAM
  // above the 32KB audio ring buffer (same technique as the official Custom
  // Image app, which uses 400x300), so it costs no JS heap. 400x320 at 2bpp
  // is 32,000 bytes, which still fits in the 32KB left above the ring buffer.
  // Colors 0-3 map to the current Pip-Boy theme palette (0 = black,
  // 3 = brightest). Screensavers are drawn without the scanline effect.
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 320, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 32000)),
  });
  const BLIT = { noScanEffect: true };
  G.flip = () => Pip.blitImage(G, 40, 0, BLIT);

  // A screensaver app has to stay awake; the idle timeout is restored on exit.
  const idle = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;
  const bright = Pip.brightness;

  // Shared with the menu and screensaver files
  let M: MesmetronApi | undefined = ((Pip as MesmetronPip).MSM = {
    G: G,
    path: 'USER/MESMETRON/',
    rnd: (n: number): number => Math.floor(Math.random() * n),
    mod: undefined,
    sel: 0, // menu selection, kept while a screensaver runs
    err: '', // shown in the menu if a screensaver file won't load
  });
  const OV = { overlap: true }; // mix clicks into the menu music
  let inMenu = 1,
    variant = 0,
    pressT = 0,
    lastKnob = 0,
    frameInterval: number | undefined;

  function snd(name: PipBuiltinAudioName): void {
    Pip.audioStartVar(Pip.audioBuiltin(name), OV);
  }

  // Runs a menu/screensaver file; it replaces M.mod, dropping the old one
  function load(file: string): MesmetronMenu | MesmetronSaver | undefined {
    M!.mod = undefined;
    try {
      eval(require('fs').readFileSync(M!.path + file));
    } catch (e) {
      M!.mod = undefined;
    }
    return M!.mod;
  }

  function showMenu(): void {
    inMenu = 1;
    pressT = 0;
    G!.clear();
    if (!load('title.min.js')) return unhook(); // nothing to show without it
    (M!.mod as MesmetronMenu).init();
    try {
      Pip.audioStart(M!.path + 'wild.wav', { repeat: true });
    } catch (e) {}
  }

  function startSaver(): void {
    const file = (M!.mod as MesmetronMenu).file();
    Pip.audioStop();
    if (!load(file)) {
      M!.err = "CAN'T LOAD " + file.toUpperCase();
      return showMenu();
    }
    M!.err = '';
    inMenu = 0;
    variant = 0;
    G!.clear();
    (M!.mod as MesmetronSaver).init(0);
    snd('OK');
  }

  // Left knob (Mk V: positive = up, 0 = press). In the menu: move / select.
  // In a screensaver: brightness, and holding the press returns to the menu
  // (the Mk V sends no long-press flag, so the frame timer times the hold).
  function onKnob1(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;
    if (dir) {
      if (inMenu) (M!.mod as MesmetronMenu).move(-dir);
      else {
        Pip.brightness = E.clip(Pip.brightness + dir, 1, 20);
        Pip.updateBrightness();
      }
      snd('CLICK');
    } else if (inMenu) startSaver();
    else pressT = t;
  }

  // Top knob (positive = right). In the menu: move. In a screensaver: next /
  // previous variant; a press clears the screen.
  function onKnob2(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;
    if (inMenu) {
      if (dir) {
        (M!.mod as MesmetronMenu).move(dir);
        snd('CLICK');
      } else startSaver();
    } else if (dir) {
      variant = (variant + dir + 3) % 3;
      G!.clear();
      (M!.mod as MesmetronSaver).init(variant);
      snd('CLICK');
    } else {
      G!.clear();
      snd('OK');
    }
  }

  // Torch button cycles brightness, like the other Mk V apps
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // The power button watch (see onPower)
  let powerWatch: number | undefined;

  // Unhooks the app. Called by the OS when the mode dial is turned, by
  // onPower() just before the power button restarts the Pip-Boy, and by the
  // screen timer if the Pip-Boy goes to sleep. Safe to run more than once.
  function unhook(): void {
    if (powerWatch) clearWatch(powerWatch);
    powerWatch = undefined;
    if (frameInterval) clearInterval(frameInterval);
    frameInterval = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    Pip.audioStop();
    if (M) {
      Pip.brightness = bright;
      Pip.updateBrightness();
    }
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    delete (Pip as MesmetronPip).MSM;
    M = G = undefined;
    g.clear();
  }
  Pip.remove = unhook;

  // One press of the power button restarts the Pip-Boy, the same as the
  // official apps. The app is unhooked first so the settings it changed
  // (sleep timeout, brightness) are put back before the restart.
  function onPower(): void {
    unhook();
    E.reboot();
  }
  powerWatch = setWatch(onPower, BTN_POWER, {
    debounce: 50,
    edge: 'rising',
    repeat: true,
  });

  // One frame, every 40ms. If the Pip-Boy goes to sleep, the app is unhooked
  // here (the power button restarts the Pip-Boy instead: see onPower). It also
  // times a held left-wheel press.
  function frame(): void {
    'ram';
    if (Pip.sleeping) return unhook();
    if (pressT) {
      if (!(global.KNOB1_BTN && KNOB1_BTN.read())) pressT = 0;
      else if (getTime() - pressT >= 0.5) {
        snd('OK');
        return showMenu();
      }
    }
    if (M!.mod!.draw(G!) !== false) G!.flip();
  }

  g.clear();
  showMenu();
  if (!M) return;
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  frameInterval = setInterval(frame, 40);
})();
