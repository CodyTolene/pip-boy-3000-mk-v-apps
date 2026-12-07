// =============================================================================
//  Name: Mesmetron, title screen
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// This is the ONE list of screensavers. To add your own:
//   1. Copy a screensaver file (web.js is the simplest) and keep its shape:
//      it calls itself with Pip.MSM and sets M.mod = { init(v), draw() }.
//   2. Minify it and put it in USER/MESMETRON/ (e.g. mine.min.js).
//   3. Add a line to ITEMS below, in alphabetical order:
//      { name: 'MINE', file: 'mine.min.js' }.
// If a file can't be loaded you're sent back here with a message instead.
(function (M: MesmetronApi): void {
  const G = M.G;
  // Kept in alphabetical order
  const ITEMS = [
    { name: 'BOMBS', file: 'bombs.min.js' },
    { name: 'BOUNCER', file: 'bouncer.min.js' },
    { name: 'BURST', file: 'burst.min.js' },
    { name: 'FIREWORKS', file: 'fireworks.min.js' },
    { name: 'MATRIX', file: 'matrix.min.js' },
    { name: 'RIBBON', file: 'ribbon.min.js' },
    { name: 'SHAPES', file: 'shapes.min.js' },
    { name: 'SPIRAL', file: 'spiral.min.js' },
    { name: 'VORTEX', file: 'vortex.min.js' },
    { name: 'WARP', file: 'warp.min.js' },
    { name: 'WEB', file: 'web.min.js' },
  ];
  // List box below the title lettering, 4 rows; hint box under it
  const BX1 = 60,
    BX2 = 340,
    BY1 = 137,
    BY2 = 257,
    ROWY0 = 153,
    ROWH = 29,
    HX1 = 36,
    HX2 = 364,
    HY1 = 259,
    HY2 = 302;
  const CX = 200;
  let scroll = 0,
    dirty = 1;

  // 400x320 2bpp image, top to bottom of the display, streamed straight
  // into the screen buffer
  function drawBackground(): void {
    const f = E.openFile(M.path + 'title.bin', 'r');
    const a = new Uint8Array(G.buffer);
    let o = 0;
    let b = f.read(2048);
    while (b) {
      a.set(b, o);
      o += b.length;
      b = f.read(2048);
    }
    f.close();
  }

  function box(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    c: number,
  ): void {
    G.setColor(0).fillRect(x1, y1, x2, y2);
    G.setColor(c)
      .drawRect(x1, y1, x2, y2)
      .drawRect(x1 + 1, y1 + 1, x2 - 1, y2 - 1);
  }

  // Two lines, or the load error in its place
  function drawHint(): void {
    box(HX1, HY1, HX2, HY2, 2);
    G.setFontMonofonto16().setFontAlign(0, 0);
    if (M.err) G.setColor(3).drawString(M.err, CX, (HY1 + HY2) >> 1);
    else
      G.drawString(
        'HOLD LEFT WHEEL TO RETURN TO THIS MENU,',
        CX,
        HY1 + 13,
      ).drawString('SCROLL RIGHT WHEEL FOR VARIANTS', CX, HY1 + 32);
  }

  // 15px scroll triangle pointing up (d = 1) or down (d = -1)
  function arrow(x: number, cy: number, d: number): void {
    for (let k = 0; k < 15; k++) {
      const w = k >> 1;
      G.drawLine(x - w, cy - 7 * d + k * d, x + w, cy - 7 * d + k * d);
    }
  }

  function drawList(): void {
    G.setColor(0).fillRect(BX1 + 2, BY1 + 2, BX2 - 2, BY2 - 2);
    G.setFontMonofonto23().setFontAlign(0, 0);
    for (let i = 0; i < 4 && scroll + i < ITEMS.length; i++) {
      const idx = scroll + i;
      const cy = ROWY0 + i * ROWH;
      const sel = idx === M.sel;
      if (sel) G.setColor(3).fillRect(BX1 + 6, cy - 13, BX2 - 6, cy + 13);
      G.setColor(sel ? 0 : 3).drawString(ITEMS[idx].name, CX, cy + 1);
      if (i === 0 && scroll > 0) {
        arrow(BX1 + 24, cy, 1);
        arrow(BX2 - 24, cy, 1);
      }
      if (i === 3 && scroll + 4 < ITEMS.length) {
        arrow(BX1 + 24, cy, -1);
        arrow(BX2 - 24, cy, -1);
      }
    }
  }

  function fix(): void {
    M.sel = E.clip(M.sel, 0, ITEMS.length - 1);
    if (M.sel < scroll) scroll = M.sel;
    else if (M.sel >= scroll + 4) scroll = M.sel - 3;
    scroll = E.clip(scroll, 0, Math.max(0, ITEMS.length - 4));
  }

  M.mod = {
    init: function (): void {
      fix();
      drawBackground();
      box(BX1, BY1, BX2, BY2, 3);
      drawHint();
      dirty = 1;
    },
    move: function (d: number): void {
      M.sel += d;
      fix();
      dirty = 1;
    },
    file: function (): string {
      return ITEMS[M.sel].file;
    },
    // Only redraws (and flips) after a change
    draw: function (): false | void {
      if (!dirty) return false;
      dirty = 0;
      drawList();
    },
  };
})((Pip as MesmetronPip).MSM!);
