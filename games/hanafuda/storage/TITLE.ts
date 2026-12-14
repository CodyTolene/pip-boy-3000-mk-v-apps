// =============================================================================
//  Name: Hanafuda (Koi-Koi) - Pip-Boy 3000 Mk V
//  File: TITLE.JS (scene)
//  Description: Streams the full-screen TITLE.BIN backdrop straight into the
//  screen buffer, then draws the menu on top: PLAY, match length, HOW TO PLAY, EXIT.
// =============================================================================

(function (app: HanafudaApp): void {
  const G = app.G;
  const fs = app.fs;
  let sel = 0; // 0 PLAY, 1 MONTHS, 2 HOW TO PLAY, 3 EXIT

  /** Draws the four menu rows over the backdrop. */
  function drawMenu(): void {
    let r, y;
    G.setColor(0).fillRect(110, 140, 290, 252);
    G.setColor(3).drawRect(110, 140, 290, 252);
    for (r = 0; r < 4; r++) {
      y = 158 + r * 25;
      if (r === sel) G.setColor(3).fillRect(116, y - 11, 284, y + 11);
      G.setColor(r === sel ? 0 : 3)
        .setFontMonofonto18()
        .setFontAlign(0, 0)
        .drawString(
          r === 0
            ? 'PLAY'
            : r === 1
              ? '< ' + app.months + ' MONTHS >'
              : r === 2
                ? 'HOW TO PLAY'
                : 'EXIT',
          200,
          y + 1,
        );
    }
    G.flip();
  }

  /**
   * Steps the match length through 3, 6 and 12 months.
   * @param dir Direction to step.
   */
  function stepMonths(dir: number): void {
    const opts = [3, 6, 12];
    app.months = opts[(opts.indexOf(app.months) + dir + 3) % 3];
  }

  /** Streams TITLE.BIN (a raw 400x300 2bpp screen) into the screen buffer. */
  function drawBackdrop(): void {
    const buf = new Uint8Array(G.buffer);
    let off = 0,
      f,
      chunk;
    if (!fs.statSync('USER/HANAFUDA/TITLE.BIN')) return;
    f = E.openFile('USER/HANAFUDA/TITLE.BIN', 'r');
    chunk = f.read(2048);
    while (chunk) {
      buf.set(chunk, off);
      off += chunk.length;
      chunk = f.read(2048);
    }
    f.close();
  }

  /**
   * Left wheel: rotate moves through the menu, press selects.
   * @param dir Knob direction (1 down), 0 for a press.
   */
  function onKnob1(dir: number): void {
    if (dir) {
      sel = (sel + dir + 4) % 4;
      app.snd('SCROLL');
    } else if (sel === 0) {
      app.snd('TAB');
      app.go(app.scenes.GAME);
      return;
    } else if (sel === 1) {
      stepMonths(1);
      app.snd('SELECT');
    } else if (sel === 2) {
      app.snd('TAB');
      app.go(app.scenes.HELP);
      return;
    } else {
      app.snd('TAB');
      app.exit();
      return;
    }
    drawMenu();
  }

  /**
   * Right wheel: rotate changes the match length. It has no press.
   * @param dir Knob direction.
   */
  function onKnob2(dir: number): void {
    if (!dir) return;
    sel = 1;
    stepMonths(dir);
    app.snd('SCROLL');
    drawMenu();
  }

  G.clear();
  drawBackdrop();
  G.setColor(0).fillRect(70, 20, 330, 122);
  G.setColor(3)
    .drawRect(70, 20, 330, 122)
    .drawRect(73, 23, 327, 119)
    .setFontMonofonto28()
    .setFontAlign(0, 0)
    .drawString('HANAFUDA', 200, 52)
    .setColor(2)
    .setFontMonofonto18()
    .drawString('- KOI-KOI -', 200, 84)
    .setColor(2)
    .setFontMonofonto16()
    .drawString('v1.0.0', 200, 107);
  G.setColor(0).fillRect(0, 262, 399, 299);
  G.setColor(2)
    .setFontMonofonto16()
    .setFontAlign(0, 0)
    .drawString('LEFT: MOVE / SELECT   RIGHT: MONTHS', 200, 277);
  drawMenu();

  app.scene = {
    knob1: onKnob1,
    knob2: onKnob2,
    remove: function (): void {
      // Nothing to release: this scene holds no timers.
    },
  };
})((Pip as HanafudaPip).HF!);
