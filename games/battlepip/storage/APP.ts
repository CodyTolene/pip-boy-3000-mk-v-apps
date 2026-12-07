// =============================================================================
//  Name: Battle-Pip
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Battle-Pip-3000a
//  Pip-Boy 3000 Mk V port of the Battle-Pip 3000a holotape.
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
  // The title image is 400x320, the full height of the display: its middle
  // 300 rows go in G, and the 11 rows above G and the 9 rows below it are
  // kept in two small strips that are shown along with G while the title
  // screen is up.
  let edge: [Graphics, Graphics] | undefined;
  G.flip = (): void => {
    Pip.blitImage(G, 40, 11);
    if (edge) {
      Pip.blitImage(edge[0], 40, 0);
      Pip.blitImage(edge[1], 40, 311);
    }
  };

  // Keep the Pip-Boy awake during a game; restored on exit.
  const idle = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;

  const P = 'USER/BATTLEPIP/';
  // Layout, kept 8px inside the display so the screen bezel doesn't cover it:
  // rotated logo on the left, 10x10 grid of 20px cells in the middle (column
  // numbers above, row letters to its right), messages in the right column.
  const C = {
    GX: 62,
    GY: 44,
    CELL: 20,
    LOGO_X: 30, // centre of the rotated logo
    MID_Y: 144, // grid centre
    RX: 337, // centre of the right-hand column
    LEN: [2, 3, 3, 4, 5], // ship lengths, placement order
    IMG: { title: P + 'title.bin' },
    SND: {
      title: P + 'title.wav',
      sonar1: P + 'sonar1.wav',
      sonar2: P + 'sonar2.wav',
      hit: P + 'hit.wav',
      miss: P + 'miss.wav',
      win: P + 'win.wav',
      lose: P + 'lose.wav',
      gowin: P + 'gowin.wav',
      golose: P + 'golose.wav',
    },
    TXT: {
      place: ['Place', 'your', 'ships!'],
      pTurn: ['Your', 'Turn'],
      pWin: ['Democracy', 'prevails!'],
      pLose: ['Democracy', 'has', 'fallen!'],
      sunkE: ['Enemy', 'ship', 'downed!'],
      sunkP: ['They', 'downed', 'your', 'ship!'],
    },
    BLK: {
      win: [
        { t: 'YOU WIN!!!', f: 'Monofonto36', c: 3 },
        { t: 'Press the left wheel to play again!', f: 'Monofonto18', c: 2 },
      ],
      lose: [
        { t: 'YOU LOSE!!!', f: 'Monofonto36', c: 3 },
        { t: 'Press the left wheel to play again!', f: 'Monofonto18', c: 2 },
      ],
      start: [
        { t: 'Search through the fog of war!', f: 'Monofonto28', c: 3 },
        { t: 'Press left wheel to start', f: 'Monofonto18', c: 2 },
      ],
    },
  } as BattlePipLayout;
  C.GS = C.CELL * 10; // grid size
  const CC = (C.CELL / 2) | 0; // cell centre offset

  const STATE = {
    TITLE: 0,
    PLACEMENT: 1,
    PLAYER_TURN: 2,
    CPU_TURN: 3,
    WIN: 4,
    LOSE: 5,
  };

  let state = STATE.TITLE;
  let locked = 0; // input lock during overlays/animations
  let logoImg: GraphicsImageObject | undefined; // cached rotated "BATTLE-PIP" label
  let tick: number | undefined; // the one 50ms timer
  let cpuMode = 0; // 0 = Easy CPU, 1 = Hard CPU
  let cpuTargets: number[] | undefined = []; // Hard CPU: cells next to its hits, to try next
  let lastKnob = 0;
  let pressT = 0; // when the left wheel was pressed during placement

  let board: BattlePipBoard | undefined = {
    pShip: new Uint8Array(100),
    pHit: new Uint8Array(100), // player board
    eShip: new Uint8Array(100),
    eHit: new Uint8Array(100), // enemy (CPU) board
  };
  let pShips: BattlePipShip[] | undefined = []; // {len,row,col,horiz,hits,sunk} x5
  let eShips: BattlePipShip[] | undefined = [];

  let plc = { idx: 0, row: 0, col: 0, horiz: 1, done: 0 }; // placement cursor
  let cur = { row: 0, col: 0 }; // targeting cursor
  let remain = { p: 5, e: 5 }; // ships left

  // sequencing (ms): overlay timer / sunk state / cpu think / win-lose flip
  let seq = {
    ovT: 0,
    after: 0,
    sWho: 0,
    cpuT: 0,
    cpuDotT: 0,
    cpuDots: 0,
    flipT: 2500,
    flipPh: 0,
  };

  let textCache: Record<string, BattlePipTextBlock> | undefined = {};

  function rnd(n: number): number {
    return Math.floor(Math.random() * n);
  }

  function font(f: BattlePipFontName): Graphics {
    return G![('setFont' + f) as BattlePipFontSetter]();
  }

  // Click mixed over any music that's playing
  const OV = { overlap: true };
  function snd(name: PipBuiltinAudioName): void {
    Pip.audioStartVar(Pip.audioBuiltin(name), OV);
  }

  function play(path: string, opts?: PipAudioStartOptions): void {
    try {
      Pip.audioStart(path, opts);
    } catch (e) {}
  }

  // ---------------------------------------------------------------------
  // low level drawing helpers
  // ---------------------------------------------------------------------
  function thickRect(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    t: number,
    col: number,
  ): void {
    G!.setColor(col);
    G!.fillRect(x1, y1, x2, y1 + t - 1);
    G!.fillRect(x1, y2 - t + 1, x2, y2);
    G!.fillRect(x1, y1, x1 + t - 1, y2);
    G!.fillRect(x2 - t + 1, y1, x2, y2);
  }

  // Bordered, auto-wrapping message box. parts: [{t,f,c}, ...]
  function textBlock(
    cx: number,
    cy: number,
    maxW: number,
    parts: BattlePipTextPart[],
  ): void {
    let key = maxW + '_';
    for (let i = 0; i < parts.length; i++) key += parts[i].t;
    let cached = textCache![key];
    if (!cached) {
      const lines: BattlePipTextPart[] = [],
        lineH: number[] = [];
      for (let p = 0; p < parts.length; p++) {
        font(parts[p].f);
        const wrapped = G!.wrapString(parts[p].t, maxW);
        const fh = G!.stringMetrics('Mg').height + 6;
        for (let i = 0; i < wrapped.length; i++) {
          lines.push({ t: wrapped[i], f: parts[p].f, c: parts[p].c });
          lineH.push(fh);
        }
      }
      let totalH = 0;
      for (let i = 0; i < lineH.length; i++) totalH += lineH[i];
      cached = {
        lines: lines,
        lineH: lineH,
        boxW: maxW + 24,
        boxH: totalH + 20,
      };
      textCache![key] = cached;
    }
    const x1 = cx - cached.boxW / 2,
      y1 = cy - cached.boxH / 2,
      x2 = cx + cached.boxW / 2,
      y2 = cy + cached.boxH / 2;
    G!.setColor(0).fillRect(x1, y1, x2, y2);
    thickRect(x1, y1, x2, y2, 3, 3);
    let ly = y1 + 10;
    for (let i = 0; i < cached.lines.length; i++) {
      font(cached.lines[i].f)
        .setColor(cached.lines[i].c)
        .setFontAlign(0, -1)
        .drawString(cached.lines[i].t, cx, ly);
      ly += cached.lineH[i];
    }
  }

  // Lines of text centred in the right-hand column (a smaller font when a
  // word is too wide for it)
  function drawRightText(lines: string[], color: number): void {
    let long = 0;
    for (let i = 0; i < lines.length; i++) if (lines[i].length > 8) long = 1;
    G!.setColor(color).setFontAlign(0, 0);
    if (long) G!.setFontMonofonto18();
    else G!.setFontMonofonto23();
    const lh = 34,
      startY = C.MID_Y - ((lines.length - 1) * lh) / 2;
    for (let i = 0; i < lines.length; i++)
      G!.drawString(lines[i], C.RX, startY + i * lh);
  }

  // Reads the next n bytes of an open file into an ArrayBuffer
  function readInto(f: EspruinoFile, buf: ArrayBuffer, n: number): void {
    const a = new Uint8Array(buf);
    let o = 0,
      b: string | Uint8Array | undefined;
    while (o < n && (b = f.read(Math.min(2048, n - o)))) {
      a.set(b, o);
      o += b.length;
    }
  }

  // 400x320 2bpp title image: the strip above G, G itself, the strip below
  function drawFullscreenBin(path: string): void {
    let f: EspruinoFile | undefined;
    try {
      f = E.openFile(path, 'r');
    } catch (e) {}
    if (!f) return;
    edge = [
      Graphics.createArrayBuffer(400, 11, 2, { msb: true }),
      Graphics.createArrayBuffer(400, 9, 2, { msb: true }),
    ];
    readInto(f, edge[0].buffer, 1100);
    readInto(f, G!.buffer, 30000);
    readInto(f, edge[1].buffer, 900);
    f.close();
  }

  // Blanks the strips above and below G and lets them go
  function edgesOff(): void {
    if (!edge) return;
    edge[0].clear();
    edge[1].clear();
    Pip.blitImage(edge[0], 40, 0);
    Pip.blitImage(edge[1], 40, 311);
    edge = undefined;
  }

  // "BATTLE-PIP" as a 1bpp image, drawn rotated up the left edge
  function buildLogo(): void {
    const w = G!.setFontMonofonto36().stringWidth('BATTLE-PIP') + 4;
    const g = Graphics.createArrayBuffer(w, 40, 1);
    g.setFontMonofonto36()
      .setColor(1)
      .setFontAlign(-1, -1)
      .drawString('BATTLE-PIP', 2, 2);
    logoImg = g.asImage() as GraphicsImageObject;
    logoImg.transparent = 0;
  }

  function drawLogo(): void {
    if (!logoImg) buildLogo();
    G!.setColor(3).drawImage(logoImg!, C.LOGO_X, C.MID_Y, {
      rotate: -Math.PI / 2,
    });
  }

  // ---------------------------------------------------------------------
  // board / ship geometry helpers
  // ---------------------------------------------------------------------
  function forCells(
    row: number,
    col: number,
    len: number,
    horiz: number,
    fn: BattlePipCellVisitor,
  ): void {
    for (let i = 0; i < len; i++)
      fn(horiz ? row : row + i, horiz ? col + i : col, i);
  }

  function shipFits(
    grid: Uint8Array,
    row: number,
    col: number,
    len: number,
    horiz: number,
  ): boolean {
    if (horiz && col + len > 10) return false;
    if (!horiz && row + len > 10) return false;
    for (let i = 0; i < len; i++)
      if (grid[(horiz ? row : row + i) * 10 + (horiz ? col + i : col)])
        return false;
    return true;
  }

  function markShip(
    grid: Uint8Array,
    row: number,
    col: number,
    len: number,
    horiz: number,
    id: number,
  ): void {
    for (let i = 0; i < len; i++)
      grid[(horiz ? row : row + i) * 10 + (horiz ? col + i : col)] = id;
  }

  function findFreeStart(len: number): BattlePipCell {
    for (let r = 0; r < 10; r++)
      for (let c = 0; c <= 10 - len; c++)
        if (shipFits(board!.pShip, r, c, len, 1)) return { row: r, col: c };
    return { row: 0, col: 0 };
  }

  function placeCpuShips(): void {
    for (let i = 0; i < 5; i++) {
      const len = C.LEN[i];
      let row: number, col: number, hz: number;
      do {
        hz = rnd(2);
        row = rnd(hz ? 10 - len + 1 : 10);
        col = rnd(hz ? 10 : 10 - len + 1);
      } while (!shipFits(board!.eShip, row, col, len, hz));
      markShip(board!.eShip, row, col, len, hz, i + 1);
      eShips!.push({
        len: len,
        row: row,
        col: col,
        horiz: hz,
        hits: 0,
        sunk: 0,
      });
    }
  }

  function drawShipShape(
    row: number,
    col: number,
    len: number,
    horiz: number,
    color: number,
  ): void {
    G!.setColor(color);
    const pad = 3,
      r = ((C.CELL - 2 * pad) / 2) | 0;
    if (horiz) {
      const x1 = C.GX + col * C.CELL + pad + r,
        x2 = C.GX + (col + len) * C.CELL - pad - r,
        yc = C.GY + row * C.CELL + CC;
      G!.fillRect(x1, yc - r, x2, yc + r);
      G!.fillCircle(x1, yc, r).fillCircle(x2, yc, r);
    } else {
      const y1 = C.GY + row * C.CELL + pad + r,
        y2 = C.GY + (row + len) * C.CELL - pad - r,
        xc = C.GX + col * C.CELL + CC;
      G!.fillRect(xc - r, y1, xc + r, y2);
      G!.fillCircle(xc, y1, r).fillCircle(xc, y2, r);
    }
  }

  // Hit = big filled peg, miss = small dim peg, untried = ring
  function drawIndicator(row: number, col: number, hitVal: number): void {
    const cx = C.GX + col * C.CELL + CC,
      cy = C.GY + row * C.CELL + CC;
    if (hitVal === 2) G!.setColor(2).fillCircle(cx, cy, 7);
    else if (hitVal === 1) G!.setColor(1).fillCircle(cx, cy, 5);
    else G!.setColor(3).drawCircle(cx, cy, 7);
  }

  function drawGridLines(): void {
    const x = C.GX,
      y = C.GY,
      S = C.GS;
    thickRect(x, y, x + S, y + S, 1, 1);
    G!.setColor(3);
    for (let i = 1; i < 10; i++) {
      G!.fillRect(x + i * C.CELL - 1, y, x + i * C.CELL + 1, y + S);
      G!.fillRect(x, y + i * C.CELL - 1, x + S, y + i * C.CELL + 1);
    }
  }

  function drawLabels(): void {
    G!.setColor(3).setFontMonofonto16().setFontAlign(0, 0);
    for (let i = 0; i < 10; i++) {
      G!.drawString('' + (i + 1), C.GX + i * C.CELL + CC, C.GY - 14);
      G!.drawString(
        String.fromCharCode(65 + i),
        C.GX + C.GS + 10,
        C.GY + i * C.CELL + CC,
      );
    }
  }

  // Grid, labels and the message line under it
  function clearBoardArea(): void {
    G!.clearRect(C.GX - 2, C.GY - 24, C.GX + C.GS + 20, 282);
  }

  function inPreview(
    r: number,
    c: number,
    pr: number,
    pc: number,
    len: number,
    horiz: number,
  ): boolean {
    return horiz
      ? r === pr && c >= pc && c < pc + len
      : c === pc && r >= pr && r < pr + len;
  }

  function drawPlacementBoard(): void {
    drawGridLines();
    drawLabels();
    for (let r = 0; r < 10; r++)
      for (let c = 0; c < 10; c++) drawIndicator(r, c, 0);
    for (let i = 0; i < pShips!.length; i++) {
      const s = pShips![i];
      drawShipShape(s.row, s.col, s.len, s.horiz, 3);
    }
    if (plc.idx < 5)
      drawShipShape(plc.row, plc.col, C.LEN[plc.idx], plc.horiz, 3);
  }

  function drawPlayerTurnBoard(): void {
    drawGridLines();
    drawLabels();
    for (let r = 0; r < 10; r++)
      for (let c = 0; c < 10; c++) drawIndicator(r, c, board!.eHit[r * 10 + c]);
    for (let i = 0; i < eShips!.length; i++) {
      const s = eShips![i];
      if (s.sunk) drawShipShape(s.row, s.col, s.len, s.horiz, 2);
    }
  }

  function drawCpuTurnBoard(): void {
    drawGridLines();
    drawLabels();
    for (let i = 0; i < pShips!.length; i++) {
      const s = pShips![i];
      drawShipShape(s.row, s.col, s.len, s.horiz, 3);
    }
    for (let r = 0; r < 10; r++)
      for (let c = 0; c < 10; c++) drawIndicator(r, c, board!.pHit[r * 10 + c]);
  }

  function drawCursor(row: number, col: number, on: boolean): void {
    const x = C.GX + col * C.CELL,
      y = C.GY + row * C.CELL;
    if (on) thickRect(x + 6, y + 6, x + C.CELL - 6, y + C.CELL - 6, 2, 3);
    else {
      G!.clearRect(x + 5, y + 5, x + C.CELL - 5, y + C.CELL - 5);
      drawIndicator(row, col, board!.eHit[row * 10 + col]);
    }
  }

  function drawCpuDots(): void {
    let s = '"';
    for (let i = 0; i < 5; i++) s += i < seq.cpuDots ? '.' : ' ';
    s += '"';
    G!.clearRect(C.RX - 54, C.MID_Y - 20, 391, C.MID_Y + 20);
    G!
      .setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString(s, C.RX, C.MID_Y);
  }

  // ---------------------------------------------------------------------
  // title screen
  // ---------------------------------------------------------------------
  const TB = { x1: 50, y1: 215, x2: 350, y2: 285 };

  function modeText(): string {
    return '< MODE: ' + (cpuMode === 0 ? 'EASY CPU' : 'HARD CPU') + ' >';
  }

  function drawTitleBox(): void {
    G!.setColor(0).fillRect(TB.x1, TB.y1, TB.x2, TB.y2);
    thickRect(TB.x1, TB.y1, TB.x2, TB.y2, 3, 3);
    G!
      .setColor(3)
      .setFontMonofonto28()
      .setFontAlign(0, 0)
      .drawString('PRESS TO START!', 200, 237);
    G!.setFontMonofonto16().drawString(modeText(), 200, 268);
  }

  function drawTitleMode(): void {
    G!.setColor(0).fillRect(TB.x1 + 10, 257, TB.x2 - 10, TB.y2 - 6);
    G!
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(0, 0)
      .drawString(modeText(), 200, 268);
  }

  function goTitle(): void {
    state = STATE.TITLE;
    pressT = 0;
    play(C.SND.title, { repeat: true });
    G!.clear();
    drawFullscreenBin(C.IMG.title);
    drawTitleBox();
  }

  // ---------------------------------------------------------------------
  // game state transitions
  // ---------------------------------------------------------------------
  function newGame(): void {
    board!.pShip.fill(0);
    board!.pHit.fill(0);
    board!.eShip.fill(0);
    board!.eHit.fill(0);
    pShips = [];
    eShips = [];
    plc.idx = 0;
    plc.row = 0;
    plc.col = 0;
    plc.horiz = 1;
    plc.done = 0;
    cur.row = 0;
    cur.col = 0;
    remain.p = 5;
    remain.e = 5;
    seq.ovT = 0;
    seq.after = 0;
    seq.sWho = 0;
    locked = 0;
    pressT = 0;
    cpuTargets = [];
    placeCpuShips();
  }

  function goPlacement(): void {
    edgesOff();
    newGame();
    state = STATE.PLACEMENT;
    G!.clear();
    drawLogo();
    drawPlacementBoard();
    drawRightText(C.TXT.place, 3);
    G!.setColor(2).setFontMonofonto16().setFontAlign(0, 0);
    G!
      .drawString('Press to', C.RX, 210)
      .drawString('rotate,', C.RX, 228)
      .drawString('hold to', C.RX, 250)
      .drawString('place!', C.RX, 268);
  }

  function goPlayerTurn(): void {
    state = STATE.PLAYER_TURN;
    play(C.SND.sonar1);
    G!.clear();
    drawLogo();
    drawPlayerTurnBoard();
    drawRightText(C.TXT.pTurn, 3);
    drawCursor(cur.row, cur.col, true);
  }

  function goCpuTurn(): void {
    state = STATE.CPU_TURN;
    play(C.SND.sonar2);
    seq.cpuT = 3000;
    seq.cpuDots = 0;
    seq.cpuDotT = 600;
    G!.clear();
    drawLogo();
    drawCpuTurnBoard();
    drawCpuDots();
  }

  function goEnd(st: number, sound: string): void {
    state = st;
    seq.flipT = 2500;
    seq.flipPh = 0;
    Pip.audioStop();
    play(sound);
    drawEndScreen();
  }

  // Alternates every 2.5s between the final board and the result box
  function drawEndScreen(): void {
    G!.clear();
    drawLogo();
    const win = state === STATE.WIN;
    if (seq.flipPh === 0) {
      if (win) drawPlayerTurnBoard();
      else drawCpuTurnBoard();
      drawRightText(win ? C.TXT.pWin : C.TXT.pLose, 3);
    } else textBlock(214, 150, 300, win ? C.BLK.win : C.BLK.lose); // clear of the logo
  }

  // ---------------------------------------------------------------------
  // placement
  // ---------------------------------------------------------------------

  // Redraws just the cells under the ship's old and new positions
  function redrawShipCellArea(
    pr: number,
    pc: number,
    len: number,
    horiz: number,
    oldPr: number,
    oldPc: number,
    oldHoriz: number,
  ): void {
    const cells: number[] = [];
    forCells(oldPr, oldPc, len, oldHoriz, (rr, cc) => cells.push(rr * 10 + cc));
    forCells(pr, pc, len, horiz, (rr, cc) => cells.push(rr * 10 + cc));
    for (let i = 0; i < cells.length; i++) {
      const r = (cells[i] / 10) | 0,
        c = cells[i] % 10,
        x = C.GX + c * C.CELL,
        y = C.GY + r * C.CELL;
      G!.setColor(0).fillRect(x + 1, y + 1, x + C.CELL - 1, y + C.CELL - 1);
      // put back the grid lines on all four sides
      G!.setColor(3);
      if (c > 0) G!.fillRect(x - 1, y + 1, x + 1, y + C.CELL - 1);
      if (c < 9)
        G!.fillRect(x + C.CELL - 1, y + 1, x + C.CELL + 1, y + C.CELL - 1);
      if (r > 0) G!.fillRect(x + 1, y - 1, x + C.CELL - 1, y + 1);
      if (r < 9)
        G!.fillRect(x + 1, y + C.CELL - 1, x + C.CELL - 1, y + C.CELL + 1);
      drawIndicator(r, c, 0);
    }
    for (let i = 0; i < pShips!.length; i++) {
      const s = pShips![i];
      drawShipShape(s.row, s.col, s.len, s.horiz, 3);
    }
    drawShipShape(pr, pc, len, horiz, 3);
  }

  function moveShipPreview(dr: number, dc: number): void {
    const len = C.LEN[plc.idx],
      maxRow = plc.horiz ? 9 : 10 - len,
      maxCol = plc.horiz ? 10 - len : 9,
      nr = E.clip(plc.row + dr, 0, maxRow),
      nc = E.clip(plc.col + dc, 0, maxCol);
    if (nr === plc.row && nc === plc.col) return;
    if (!shipFits(board!.pShip, nr, nc, len, plc.horiz)) return;
    const oldR = plc.row,
      oldC = plc.col;
    plc.row = nr;
    plc.col = nc;
    snd('CLICK');
    redrawShipCellArea(nr, nc, len, plc.horiz, oldR, oldC, plc.horiz);
  }

  function rotateShip(): void {
    const len = C.LEN[plc.idx],
      nh = plc.horiz ? 0 : 1,
      nr = E.clip(plc.row, 0, nh ? 9 : 10 - len),
      nc = E.clip(plc.col, 0, nh ? 10 - len : 9);
    if (!shipFits(board!.pShip, nr, nc, len, nh)) return;
    const oldR = plc.row,
      oldC = plc.col,
      oldH = plc.horiz;
    plc.horiz = nh;
    plc.row = nr;
    plc.col = nc;
    redrawShipCellArea(nr, nc, len, nh, oldR, oldC, oldH);
  }

  function placeCurrentShip(): void {
    const len = C.LEN[plc.idx];
    markShip(board!.pShip, plc.row, plc.col, len, plc.horiz, plc.idx + 1);
    pShips!.push({
      len: len,
      row: plc.row,
      col: plc.col,
      horiz: plc.horiz,
      hits: 0,
      sunk: 0,
    });
    snd('OK');
    plc.idx++;
    if (plc.idx < 5) {
      const spot = findFreeStart(C.LEN[plc.idx]);
      plc.row = spot.row;
      plc.col = spot.col;
      plc.horiz = 1;
      clearBoardArea();
      drawPlacementBoard();
    } else {
      plc.done = 1;
      clearBoardArea();
      drawPlacementBoard();
      textBlock(200, 150, 240, C.BLK.start);
    }
  }

  // ---------------------------------------------------------------------
  // player-turn / cpu-turn logic
  // ---------------------------------------------------------------------
  function moveCursor(dr: number, dc: number): void {
    const nr = E.clip(cur.row + dr, 0, 9),
      nc = E.clip(cur.col + dc, 0, 9);
    if (nr === cur.row && nc === cur.col) return;
    drawCursor(cur.row, cur.col, false);
    cur.row = nr;
    cur.col = nc;
    drawCursor(cur.row, cur.col, true);
    snd('CLICK');
  }

  // Message under the grid for 3s, then the other side's turn
  function showOverlay(text: string): void {
    G!
      .setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString(text, 200, 266);
    seq.ovT = 3000;
  }

  function closeOverlay(): void {
    locked = 0;
    const a = seq.after;
    seq.after = 0;
    if (a === 1) goCpuTurn();
    else if (a === 2) goPlayerTurn();
  }

  function showSunkRightText(who: number): void {
    locked = 1;
    seq.sWho = who;
    play(who === 1 ? C.SND.win : C.SND.lose);
    G!.clearRect(C.GX + C.GS + 22, 8, 391, 291);
    drawRightText(who === 1 ? C.TXT.sunkE : C.TXT.sunkP, who === 1 ? 3 : 2);
    seq.ovT = 3500;
  }

  function finishSunk(): void {
    const who = seq.sWho;
    seq.sWho = 0;
    locked = 0;
    if (who === 1) {
      if (remain.e <= 0) goEnd(STATE.WIN, C.SND.gowin);
      else goCpuTurn();
    } else if (remain.p <= 0) goEnd(STATE.LOSE, C.SND.golose);
    else goPlayerTurn();
  }

  function fireAtCursor(): void {
    const idx = cur.row * 10 + cur.col;
    if (board!.eHit[idx]) return;
    locked = 1;
    const hit = board!.eShip[idx] !== 0;
    board!.eHit[idx] = hit ? 2 : 1;
    drawIndicator(cur.row, cur.col, board!.eHit[idx]);
    drawCursor(cur.row, cur.col, true);
    play(hit ? C.SND.hit : C.SND.miss);
    seq.after = 1;
    if (hit) {
      const s = eShips![board!.eShip[idx] - 1];
      if (++s.hits === s.len) {
        s.sunk = 1;
        remain.e--;
        return showSunkRightText(1);
      }
    }
    showOverlay(hit ? 'Hit! Nice Shot!' : 'Miss! That was close!');
  }

  function cpuFire(): void {
    let idx = -1;
    if (cpuMode === 1)
      while (cpuTargets!.length) {
        const cand = cpuTargets!.pop()!;
        if (!board!.pHit[cand]) {
          idx = cand;
          break;
        }
      }
    if (idx === -1)
      do {
        idx = rnd(100);
      } while (board!.pHit[idx]);

    const hit = board!.pShip[idx] !== 0,
      r = (idx / 10) | 0,
      c = idx % 10;
    board!.pHit[idx] = hit ? 2 : 1;
    drawIndicator(r, c, board!.pHit[idx]);
    play(hit ? C.SND.hit : C.SND.miss);
    seq.after = 2;
    if (hit) {
      // Hard CPU tries the cells around a hit next
      if (cpuMode === 1) {
        if (r > 0 && !board!.pHit[idx - 10]) cpuTargets!.push(idx - 10);
        if (r < 9 && !board!.pHit[idx + 10]) cpuTargets!.push(idx + 10);
        if (c > 0 && !board!.pHit[idx - 1]) cpuTargets!.push(idx - 1);
        if (c < 9 && !board!.pHit[idx + 1]) cpuTargets!.push(idx + 1);
      }
      const s = pShips![board!.pShip[idx] - 1];
      if (++s.hits === s.len) {
        s.sunk = 1;
        remain.p--;
        if (cpuMode === 1) cpuTargets = [];
        return showSunkRightText(2);
      }
    }
    showOverlay(hit ? 'Hit! Nice Shot!' : 'Miss! That was close!');
  }

  // ---------------------------------------------------------------------
  // input
  // ---------------------------------------------------------------------
  function debounced(): boolean {
    const t = getTime();
    if (t - lastKnob < 0.03) return false;
    lastKnob = t;
    return true;
  }

  // Left wheel (Mk V: positive = up, 0 = press). Moves up/down; the press
  // starts, fires, rotates (short press) or places a ship (held 0.5s).
  function onKnob1(dir: KnobDirection): void {
    if (!debounced()) return;
    if (state === STATE.TITLE) {
      if (!dir) {
        snd('OK');
        goPlacement();
      } else {
        cpuMode = 1 - cpuMode;
        snd('CLICK');
        drawTitleMode();
      }
      return;
    }
    if (state === STATE.WIN || state === STATE.LOSE) {
      if (!dir) goTitle();
      return;
    }
    if (locked) return;
    if (state === STATE.PLACEMENT) {
      if (plc.done) {
        if (!dir) goPlayerTurn();
      } else if (!dir)
        pressT = getTime(); // timed by the tick below
      else moveShipPreview(-dir, 0);
      return;
    }
    if (state === STATE.PLAYER_TURN) {
      if (!dir) fireAtCursor();
      else moveCursor(-dir, 0);
    }
  }

  // Right wheel (positive = right). Moves left/right; during placement its
  // press also places the ship.
  function onKnob2(dir: KnobDirection): void {
    if (!debounced()) return;
    if (state === STATE.TITLE) {
      if (dir) {
        cpuMode = 1 - cpuMode;
        snd('CLICK');
        drawTitleMode();
      }
      return;
    }
    if (locked) return;
    if (state === STATE.PLACEMENT && !plc.done) {
      if (dir) moveShipPreview(0, dir);
      else {
        pressT = 0;
        placeCurrentShip();
      }
    } else if (dir && state === STATE.PLAYER_TURN) moveCursor(0, dir);
  }

  // Torch button cycles brightness, like the other Mk V apps and games
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // ---------------------------------------------------------------------
  // main tick: every 50ms. Unhooks if the Pip-Boy goes to sleep, times the left
  // wheel hold, runs the timed sequences, and shows the screen.
  // ---------------------------------------------------------------------
  function onTick(): void {
    'ram';
    if (Pip.sleeping) return unhook();
    if (pressT) {
      // short press rotates (on release), a 0.5s hold places
      if (!(global.KNOB1_BTN && KNOB1_BTN.read())) {
        pressT = 0;
        rotateShip();
      } else if (getTime() - pressT >= 0.5) {
        pressT = 0;
        placeCurrentShip();
      }
    }
    if (seq.ovT > 0) {
      seq.ovT -= 50;
      if (seq.ovT <= 0) {
        if (seq.sWho > 0) finishSunk();
        else closeOverlay();
      }
    } else if (state === STATE.CPU_TURN && seq.cpuT > 0) {
      seq.cpuT -= 50;
      seq.cpuDotT -= 50;
      if (seq.cpuDotT <= 0 && seq.cpuDots < 5) {
        seq.cpuDots++;
        seq.cpuDotT = 600;
        drawCpuDots();
      }
      if (seq.cpuT <= 0) cpuFire();
    } else if (state === STATE.WIN || state === STATE.LOSE) {
      seq.flipT -= 50;
      if (seq.flipT <= 0) {
        seq.flipT = 2500;
        seq.flipPh = seq.flipPh ? 0 : 1;
        drawEndScreen();
      }
    }
    G!.flip();
  }

  // The power button watch (see onPower)
  let powerWatch: number | undefined;

  // Unhooks the game. Called by the OS when the mode dial is turned, by
  // onPower() just before the power button restarts the Pip-Boy, and by the
  // screen timer if the Pip-Boy goes to sleep. Safe to run more than once.
  function unhook(): void {
    if (powerWatch) clearWatch(powerWatch);
    powerWatch = undefined;
    if (tick) clearInterval(tick);
    tick = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    Pip.audioStop();
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    board =
      pShips =
      eShips =
      cpuTargets =
      textCache =
      logoImg =
      G =
      edge =
        undefined;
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

  // ---------------------------------------------------------------------
  // boot
  // ---------------------------------------------------------------------
  Pip.audioStop();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  g.clear();
  goTitle();
  tick = setInterval(onTick, 50);
})();
