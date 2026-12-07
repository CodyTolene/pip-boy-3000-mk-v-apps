// =============================================================================
//  Name: Vault-Tec Timer
//  Authors: @trekker87, @Theeohn
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Vault-Tec-Timer-3000a
//  Pip-Boy 3000 Mk V port of the Vault-Tec Timer 3000a holotape.
// =============================================================================

(function (): void {
  // Close the INV > APPS page that launched us (same as the official apps).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  const TITLE = 'USER/VAULT_TEC_TIMER/title.min.js';

  // 400x300 2bpp off-screen buffer covering the visible part of the display.
  // It lives in CCM RAM above the 32KB audio ring buffer (same technique as
  // the official Custom Image app), so it costs no JS heap. Colors 0-3 map to
  // the current Pip-Boy theme palette (0 = black, 3 = brightest).
  const G = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  G.flip = (): void => Pip.blitImage(G, 40, 11);

  // Keep the Pip-Boy awake so timers keep running; restored on exit.
  const idle = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;

  // Shared with the screen modules (title, timer, stopwatch). Each module
  // calls itself with this object and sets V.screen to its { remove } object.
  const V: VaultTecTimerApi = ((Pip as VaultTecTimerPip).VTT = {
    G: G,
    store: {}, // state that survives switching screens (e.g. a paused timer)
    // Deferred, so the knob press that triggered it isn't also handled by
    // the screen being loaded
    goTo: function (file: string): void {
      setTimeout(load, 10, file);
    },
    pad: function (n: number): string {
      return n < 10 ? '0' + n : '' + n;
    },
    ok: function (): void {
      Pip.audioStartVar(Pip.audioBuiltin('OK'));
    },
    // Button with a 3px bright border when focused (dim when disabled)
    button: function (
      cx: number,
      y1: number,
      y2: number,
      w: number,
      label: string,
      font: number,
      focused: boolean,
      enabled: boolean,
    ): void {
      G.setColor(2).drawRect(cx - w, y1, cx + w, y2);
      if (enabled && focused) {
        G.setColor(3);
        for (let o = 1; o <= 3; o++)
          G.drawRect(cx - w - o, y1 - o, cx + w + o, y2 + o);
      }
      G.setColor(enabled ? 3 : 2);
      if (font === 28) G.setFontMonofonto28();
      else G.setFontMonofonto18();
      G.setFontAlign(0, 0).drawString(label, cx, (y1 + y2) / 2);
    },
    // Big two-digit number followed by a smaller unit letter (h/m/s)
    field: function (x: number, y: number, num: string, letter: string): void {
      const nw = G.setFontMonofonto36().stringWidth(num);
      const lw = G.setFontMonofonto28().stringWidth(letter);
      const sx = x - (nw + lw) / 2;
      G.setColor(3)
        .setFontMonofonto36()
        .setFontAlign(-1, 0)
        .drawString(num, sx, y)
        .setFontMonofonto28()
        .drawString(letter, sx + nw, y + 4);
    },
  });

  function load(file: string): void {
    if ((Pip as VaultTecTimerPip).VTT !== V) return; // app was closed meanwhile
    if (V.screen) V.screen.remove();
    V.screen = undefined;
    G.reset();
    G.clear();
    try {
      eval(require('fs').readFileSync(file));
    } catch (e) {
      console.log('[VAULT-TEC TIMER] Failed to load ' + file + ': ' + e);
      if (file !== TITLE) load(TITLE);
    }
  }

  // Torch button cycles brightness, like the other Mk V apps
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  let flipInterval: number | undefined;
  // The power button watch (see onPower)
  let powerWatch: number | undefined;

  // Unhooks the app. Called by the OS when the mode dial is turned, by
  // onPower() just before the power button restarts the Pip-Boy, and by the
  // screen timer if the Pip-Boy goes to sleep. Safe to run more than once.
  function unhook(): void {
    if (powerWatch) clearWatch(powerWatch);
    powerWatch = undefined;
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    if (V.screen) V.screen.remove();
    V.screen = undefined;
    Pip.removeListener('torch', onTorch);
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    delete (Pip as VaultTecTimerPip).VTT;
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

  if (Pip.audioStop) Pip.audioStop();
  g.clear();
  Pip.on('torch', onTorch);
  V.goTo(TITLE);

  // Re-blit regularly so the screen keeps the Pip-Boy scanline effect. If the
  // Pip-Boy goes to sleep, the app is unhooked here (the power button restarts
  // the Pip-Boy instead: see onPower).
  flipInterval = setInterval((): void => {
    if (Pip.sleeping) unhook();
    else G.flip();
  }, 50);
})();
