// =============================================================================
//  Name: Sukechi
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Sukechi-3000a
//  Pip-Boy 3000 Mk V port of the Sukechi 3000a holotape.
// =============================================================================

(function (): void {
  // Close the INV > APPS page that launched us (same as the official apps).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  const fs = require('fs');

  // 400x300 2bpp off-screen buffer covering the visible part of the display.
  // It lives in CCM RAM above the 32KB audio ring buffer (same technique as
  // the official Custom Image app), so it costs no JS heap. Colors 0-3 map to
  // the current Pip-Boy theme palette (0 = black, 3 = brightest).
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  G!.flip = () => Pip.blitImage(G, 40, 11);

  // Keep the Pip-Boy awake while drawing; restored on exit.
  const idle = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;

  // Interior draw-area bounds (inside the border stroke) — reused by movement clipping and erase.
  // The HUD and border sit at least 8px inside the display so the screen
  // bezel doesn't cover them.
  const D = { x1: 13, y1: 29, x2: 386, y2: 250 };
  // Trail color cycle driven by Knob1 short-press: 3 -> 2 -> 1 -> 0 ...
  const PAL = [3, 2, 1, 0];
  const HILITE = [3, 3, 3, 1];
  // SD card paths for autosave — raw screen dump plus the tiny cursor/color state.
  const SAVE = {
    dir: 'USER/SUKECHI',
    img: 'USER/SUKECHI/SUKECHI.IMG',
    json: 'USER/SUKECHI/SUKECHI.JSON',
  };

  let cx = 198,
    cy = 138,
    colorIdx = 0,
    eraseStage = 0,
    saveInterval: number | undefined,
    indicatorTimeout: number | undefined,
    pressPoll: number | undefined,
    flipInterval: number | undefined;

  function drawStatic(): void {
    G!.clear();
    G!.setColor(3).drawRect(12, 28, 387, 251);
    G!
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(0, 0)
      .drawString('SUKECHI', 200, 18);
    G!.setColor(1).drawString('by Theeohn', 296, 18);
    G!
      .setColor(3)
      .setFontAlign(-1, 0)
      .drawString('L.wheel = ^/v', 22, 262)
      .setFontAlign(1, 0)
      .drawString('R.wheel = </>', 377, 262);
    G!
      .setColor(2)
      .setFontAlign(0, 0)
      .drawString('Click=shading   Hold=erase', 200, 281);
  }

  // Bright right after a save, fades to dim "Autosave" 0.5s later until the next cycle.
  function drawAutosaveIndicator(txt: string, color: number): void {
    G!.setFontMonofonto16();
    G!.setColor(0).fillRect(160 - G!.stringWidth('Autosaving') - 2, 8, 160, 27);
    G!.setColor(color).setFontAlign(1, 0).drawString(txt, 160, 18);
  }

  // Shows which of the four shades is currently active. Redrawn only on color change.
  function drawShadeIndicator(): void {
    G!.setFontMonofonto16();
    const w = G!.stringWidth('Shade 0') / 2 + 2;
    G!.setColor(0).fillRect(200 - w, 253, 200 + w, 271);
    G!
      .setColor(3)
      .setFontAlign(0, 0)
      .drawString('Shade ' + PAL[colorIdx], 200, 262);
  }

  function saveScreen(): void {
    try {
      fs.mkdir(SAVE.dir);
    } catch (e) {}
    try {
      const a = new Uint8Array(G!.buffer);
      const f = E.openFile(SAVE.img, 'w');
      for (let o = 0; o < a.length; o += 2048)
        f.write(E.toString(a.slice(o, o + 2048))!);
      f.close();
      fs.writeFileSync(
        SAVE.json,
        JSON.stringify({ cx: cx, cy: cy, colorIdx: colorIdx }),
      );
    } catch (e) {
      console.log('[SUKECHI] Save failed: ' + e);
    }
  }

  function loadScreen(): boolean {
    try {
      const a = new Uint8Array(G!.buffer);
      const f = E.openFile(SAVE.img, 'r');
      let o = 0,
        chunk = f.read(1024);
      while (chunk) {
        a.set(E.toUint8Array(chunk), o);
        o += chunk.length;
        chunk = f.read(1024);
      }
      f.close();
      if (o !== a.length) return false;
      const s = JSON.parse(fs.readFileSync(SAVE.json)) as SukechiSaveState;
      cx = s.cx;
      cy = s.cy;
      colorIdx = s.colorIdx;
      return true;
    } catch (e) {
      return false;
    }
  }

  function autosave(): void {
    drawAutosaveIndicator('Autosaving', 3);
    G!.flip();
    saveScreen();
    if (indicatorTimeout) clearTimeout(indicatorTimeout);
    indicatorTimeout = setTimeout(function (): void {
      indicatorTimeout = undefined;
      drawAutosaveIndicator('Autosave', 1);
    }, 500);
  }

  function drawCursorIndicator(): void {
    'ram';
    G!.setColor(HILITE[PAL[colorIdx]]).drawRect(cx, cy, cx + 4, cy + 4);
  }

  function moveCursor(dx: number, dy: number): void {
    'ram';
    const nx = E.clip(cx + dx, D.x1, D.x2 - 4);
    const ny = E.clip(cy + dy, D.y1, D.y2 - 4);
    if (nx === cx && ny === cy) return;
    G!.setColor(PAL[colorIdx]).fillRect(cx, cy, cx + 4, cy + 4);
    cx = nx;
    cy = ny;
    drawCursorIndicator();
  }

  function cycleColor(): void {
    colorIdx = (colorIdx + 1) % 4;
    drawCursorIndicator();
    drawShadeIndicator();
  }

  // Erases half the canvas in a 16px checkerboard; the next hold erases the
  // other half.
  function eraseStep(): void {
    G!.setColor(0);
    const blockSize = 16;
    for (let y = D.y1; y <= D.y2; y += blockSize) {
      const row = Math.floor((y - D.y1) / blockSize);
      for (let x = D.x1; x <= D.x2; x += blockSize) {
        const col = Math.floor((x - D.x1) / blockSize);
        if ((row + col) % 2 === eraseStage) {
          G!.fillRect(
            x,
            y,
            Math.min(x + blockSize - 1, D.x2),
            Math.min(y + blockSize - 1, D.y2),
          );
        }
      }
    }
    eraseStage = eraseStage === 0 ? 1 : 0;
    drawCursorIndicator();
  }

  // The Mk V knob events have no long-press flag, so after a click watch the
  // knob's button: released within 0.5s = short press, still held = long press.
  function onPress(): void {
    if (pressPoll) return;
    Pip.knob1Click(0);
    if (typeof KNOB1_BTN === 'undefined') return cycleColor();
    let held = 0;
    pressPoll = setInterval(function (): void {
      if (!KNOB1_BTN.read()) {
        clearInterval(pressPoll!);
        pressPoll = undefined;
        cycleColor();
      } else if (++held >= 10) {
        clearInterval(pressPoll!);
        pressPoll = undefined;
        eraseStep();
      }
    }, 50);
  }

  // Left knob (Mk V: positive = up, 0 = press)
  function onKnob1(dir: KnobDirection): void {
    'ram';
    if (dir) moveCursor(0, -dir * 2);
    else onPress();
  }

  // Top knob (positive = right)
  function onKnob2(dir: KnobDirection): void {
    'ram';
    if (dir) moveCursor(dir * 2, 0);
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
    if (flipInterval) clearInterval(flipInterval);
    if (saveInterval) clearInterval(saveInterval);
    if (indicatorTimeout) clearTimeout(indicatorTimeout);
    if (pressPoll) clearInterval(pressPoll);
    flipInterval = saveInterval = indicatorTimeout = pressPoll = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    if (G) {
      drawAutosaveIndicator('Autosave', 1);
      saveScreen(); // keep the latest strokes
    }
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    G = undefined;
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
  if (!loadScreen()) drawStatic();
  drawAutosaveIndicator('Autosave', 1);
  drawCursorIndicator();
  drawShadeIndicator();

  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);

  saveInterval = setInterval(autosave, 45000);

  // Re-blit regularly so the screen keeps the Pip-Boy scanline effect. If the
  // Pip-Boy goes to sleep, the app is unhooked here (the power button restarts
  // the Pip-Boy instead: see onPower).
  flipInterval = setInterval(() => {
    if (Pip.sleeping) unhook();
    else G!.flip();
  }, 50);
})();
