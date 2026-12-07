// =============================================================================
//  Name: Vault-Tec Timer, Stopwatch
//  Authors: @Theeohn, @trekker87
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Vault-Tec-Timer-3000a
// =============================================================================

(function (V: VaultTecTimerApi): void {
  const G = V.G;
  const C = {
    FIELD_X: [112, 200, 288],
    // Everything sits at least 8px inside the display, clear of the bezel
    FIELD_Y: 124,
    FIELD_LABELS: ['h', 'm', 's'],
    SIDE_W: 44,
    MENU_CX: 60,
    RESET_CX: 340,
    SIDE_Y1: 207,
    SIDE_Y2: 231,
    START_W: 80,
    START_Y1: 185,
    START_Y2: 219,
    LAP_Y1: 227,
    LAP_Y2: 251,
    LAPCOUNT_Y: 266,
    LAPVIEW_Y: 285,
  };

  let running = false;
  let elapsed = 0; // whole seconds shown
  let base = 0; // seconds banked before the current run
  let startT = 0; // getTime() when the current run started
  let laps: string[] = [];
  let lapView = 0;
  let row = 0; // 0 = start/stop, 1 = lap, 2 = lap list (only if laps exist)
  let focus = 'stack';
  let ticker: number | undefined;

  function fmt(sec: number): string {
    return (
      V.pad(Math.floor(sec / 3600)) +
      ':' +
      V.pad(Math.floor((sec % 3600) / 60)) +
      ':' +
      V.pad(sec % 60)
    );
  }

  function maxRow(): number {
    return laps.length ? 2 : 1;
  }

  function rowEnabled(r: number): boolean {
    if (r === 1) return running;
    return true;
  }

  function draw(): void {
    'ram';
    G.clear();
    G.setColor(3)
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString('STOPWATCH', 200, 36);

    const vals = [
      Math.floor(elapsed / 3600),
      Math.floor((elapsed % 3600) / 60),
      elapsed % 60,
    ];
    for (let i = 0; i < 3; i++)
      V.field(C.FIELD_X[i], C.FIELD_Y, V.pad(vals[i]), C.FIELD_LABELS[i]);

    // Main vertical stack: START/STOP, LAP
    V.button(
      200,
      C.START_Y1,
      C.START_Y2,
      C.START_W,
      running ? 'STOP' : 'START',
      28,
      focus === 'stack' && row === 0,
      true,
    );
    V.button(
      200,
      C.LAP_Y1,
      C.LAP_Y2,
      60,
      'LAP',
      18,
      focus === 'stack' && row === 1,
      running,
    );

    // MENU and RESET sit off to the sides, mirrored, reached via knob2.
    V.button(
      C.MENU_CX,
      C.SIDE_Y1,
      C.SIDE_Y2,
      C.SIDE_W,
      'MENU',
      18,
      focus === 'menu',
      true,
    );
    V.button(
      C.RESET_CX,
      C.SIDE_Y1,
      C.SIDE_Y2,
      C.SIDE_W,
      'RESET',
      18,
      focus === 'reset',
      elapsed > 0,
    );

    if (laps.length) {
      G.setColor(2)
        .setFontMonofonto16()
        .setFontAlign(0, 0)
        .drawString(
          'LAP ' + (lapView + 1) + ' OF ' + laps.length,
          200,
          C.LAPCOUNT_Y,
        );
      G.setColor(focus === 'stack' && row === 2 ? 3 : 2).drawString(
        '<  ' + laps[lapView] + '  >',
        200,
        C.LAPVIEW_Y,
      );
    }
    G.flip();
  }

  // Count from the clock rather than tick counts so the time doesn't drift
  function tick(): void {
    const e = Math.floor(base + getTime() - startT);
    if (e !== elapsed) {
      elapsed = e;
      draw();
    }
  }

  function stopTicker(): void {
    if (ticker) clearInterval(ticker);
    ticker = undefined;
  }

  function leaveForMenu(): void {
    stopTicker();
    running = false;
    V.ok();
    V.goTo('USER/VAULT_TEC_TIMER/title.min.js');
  }

  function doReset(): void {
    if (elapsed <= 0) return;
    stopTicker();
    running = false;
    elapsed = base = 0;
    laps = [];
    lapView = 0;
    row = 0;
    focus = 'stack';
    V.ok();
    draw();
  }

  function onPress(): void {
    if (focus === 'menu') return leaveForMenu();
    if (focus === 'reset') return doReset();

    if (row === 0) {
      running = !running;
      V.ok();
      if (running) {
        startT = getTime();
        base = elapsed;
        ticker = setInterval(tick, 200);
      } else {
        tick();
        base = elapsed;
        stopTicker();
      }
      draw();
    } else if (row === 1) {
      if (!running) return;
      laps.push(fmt(elapsed));
      lapView = laps.length - 1;
      V.ok();
      draw();
    }
  }

  // Left knob (Mk V: positive = up, 0 = press)
  function onKnob1(dir: number): void {
    if (!dir) return onPress();
    if (focus !== 'stack') return;
    dir = -dir; // positive = down the stack
    const top = maxRow();
    let next = row,
      found = false;
    for (let i = 0; i < top + 1; i++) {
      const candidate = next + dir;
      if (candidate < 0 || candidate > top) break;
      next = candidate;
      if (rowEnabled(next)) {
        found = true;
        break;
      }
    }
    if (found) {
      row = next;
      Pip.knob1Click(-dir);
      draw();
    }
  }

  // Top knob (positive = right)
  function onKnob2(dir: KnobDirection): void {
    if (!dir) return;
    let changed = true;
    if (focus === 'menu') {
      if (dir > 0) focus = 'stack';
      else changed = false;
    } else if (focus === 'reset') {
      if (dir < 0) focus = 'stack';
      else changed = false;
    } else if (row === 2 && laps.length) {
      const prev = lapView;
      lapView = E.clip(lapView + dir, 0, laps.length - 1);
      changed = lapView !== prev;
    } else if (dir < 0) {
      focus = 'menu';
    } else if ((row === 0 || row === 1) && elapsed > 0) {
      focus = 'reset';
    } else changed = false;
    if (changed) {
      Pip.knob2Click(dir);
      draw();
    }
  }

  Pip.audioStop();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  draw();

  V.screen = {
    remove: function (): void {
      stopTicker();
      Pip.removeListener('knob1', onKnob1);
      Pip.removeListener('knob2', onKnob2);
      Pip.audioStop();
    },
  };
})((Pip as VaultTecTimerPip).VTT!);
