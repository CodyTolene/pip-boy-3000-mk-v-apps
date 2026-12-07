// =============================================================================
//  Name: Radroach Races
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Radroach-Races-3000a
//  Pip-Boy 3000 Mk V port of the Radroach Races 3000a holotape.
// =============================================================================
//  File: app.js (main, scene manager)
//  Description: The main shell, a "scene" manager that swaps the title and
//  race scenes in and out (only one is in memory at a time). Each scene file
//  calls itself with Pip.RR and sets R.scene = { knob1, knob2, tick, remove }.
//  The shell owns the controls, the one timer and the clean-up.
// =============================================================================

(function (): void {
  // Close the INV > APPS page that launched us (same as the official apps
  // and games).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  // 400x300 2bpp off-screen buffer covering the visible part of the display.
  // It lives in CCM RAM above the 32KB audio ring buffer (same technique as
  // the official Custom Image app), so it costs no JS heap. Colors 0-3 map to
  // the current Pip-Boy theme palette (0 = black, 3 = brightest).
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  const BLIT = { noScanEffect: true };
  G.flip = (): void => Pip.blitImage(G, 40, 11, BLIT);

  // Keep the Pip-Boy awake while it's running; restored on exit.
  const idle = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;

  let pending: RadroachRacesPending | undefined,
    frameInterval: number | undefined,
    lastKnob = 0;

  // Shared with the scene files
  let R: RadroachRacesShared | undefined = ((Pip as RadroachRacesPip).RR = {
    G: G,
    path: 'USER/RADROACH_RACES/',
    scenes: { RACE: 'race.min.js', TITLE: 'title.min.js' },
    scene: undefined,
    dirty: 0, // set when the screen buffer needs showing
    rnd: (n: number): number => Math.floor(Math.random() * n),
    // Go to a scene (on the next frame)
    go: function (file: string, params?: RadroachRacesParams): void {
      pending = { file: file, params: params };
    },
    // Garbage collect
    gc: function (): void {
      try {
        process.memory(true);
        E.defrag();
      } catch (e) {}
    },
  });

  function drawError(file: string): void {
    G!.clear();
    G!
      .setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString('UNABLE TO LOAD', 200, 125);
    G!.setColor(2).setFontMonofonto16().drawString(file, 200, 157);
    G!.setColor(1).drawString('Try reinstalling the game.', 200, 185);
    R!.dirty = 1;
  }

  // Remove the current scene and load the next one
  function loadScene(): void {
    const p = pending!;
    pending = undefined;
    if (R!.scene) R!.scene.remove();
    R!.scene = undefined;
    R!.params = p.params;
    R!.gc();
    try {
      eval(require('fs').readFileSync(R!.path + p.file));
    } catch (e) {
      R!.scene = undefined;
    }
    if (!R!.scene) drawError(p.file);
  }

  function debounced(): boolean {
    const t = getTime();
    if (t - lastKnob < 0.03) return false;
    lastKnob = t;
    return true;
  }

  // Left wheel (Mk V: positive = up, 0 = press)
  function onKnob1(dir: KnobDirection): void {
    if (debounced() && R!.scene) R!.scene.knob1(dir);
  }

  // Right wheel (positive = right)
  function onKnob2(dir: KnobDirection): void {
    if (debounced() && R!.scene) R!.scene.knob2(dir);
  }

  // Torch button cycles brightness, like the other Mk V apps and games
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // The power button watch (see onPower)
  let powerWatch: number | undefined;

  // Unhooks the game. Called by the OS when the mode dial is turned, by
  // onPower() just before the power button restarts the Pip-Boy, and by the
  // screen timer if the Pip-Boy goes to sleep. Safe to run more than once.
  function unhook(): void {
    if (powerWatch) clearWatch(powerWatch);
    powerWatch = undefined;
    if (frameInterval) clearInterval(frameInterval);
    frameInterval = undefined;
    pending = undefined;
    if (R && R.scene) R.scene.remove();
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    Pip.audioStop();
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    delete (Pip as RadroachRacesPip).RR;
    R = G = undefined;
    g.clear();
  }
  Pip.remove = unhook;

  // One press of the power button restarts the Pip-Boy, the same as the
  // official apps. The game is unhooked first so the settings it changed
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

  // One frame every 33ms (~30fps): switches scenes, runs the scene, and
  // shows the screen when it changed.
  function frame(): void {
    'ram';
    if (Pip.sleeping) return unhook();
    if (pending) loadScene();
    if (R!.scene && R!.scene.tick) R!.scene.tick();
    if (R && R.dirty) {
      R.dirty = 0;
      G!.flip();
    }
  }

  Pip.audioStop();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  g.clear();
  R.go(R.scenes.TITLE);
  frameInterval = setInterval(frame, 33);
})();
