// =============================================================================
//  Name: Fanorona
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Fanorona
//  Pip-Boy 3000 Mk V port of the Fanorona 3000a holotape.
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
  G.flip = (): void => Pip.blitImage(G, 40, 11);

  // Keep the Pip-Boy awake during a game; restored on exit.
  const idle = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;

  // ── Layout ────────────────────────────────────────────────────────────────
  // 9x5 board, kept 8px inside the display so the screen bezel doesn't
  // cover it. Cell (r, c) is centred at X0 + c * DX, Y0 + r * DY.
  const X0 = 24,
    DX = 44,
    Y0 = 54,
    DY = 45;
  const CX = 200; // screen centre
  // Board line ends, 11px from each node
  const HX1 = 11,
    HX2 = DX - 11,
    VY1 = 11,
    VY2 = DY - 11,
    DG1 = 8,
    DGX = DX - 8,
    DGY = DY - 8;

  // ── State ─────────────────────────────────────────────────────────────────
  let gameState: FanoronaGameState; // 'title' | 'p1' | 'p2' | 'ai' | 'over'
  let winner: FanoronaWinner | undefined; // 'p1' | 'p2' | 'ai' | 'draw'
  let gameMode: FanoronaGameMode = 'cpu'; // 'cpu' | '2p'
  let titleMenuIdx = 0;
  // Board cell r * 9 + c: 1 = white (P1), -1 = black (CPU / P2), 0 = empty
  let board: Int8Array | undefined = new Int8Array(45);
  let curRow: number, curCol: number, prevCurRow: number, prevCurCol: number;
  let selected: FanoronaCell | undefined; // { row, col } of the selected piece
  let selectedMoves: FanoronaMove[] | undefined = [];
  let chainPiece: FanoronaCell | undefined; // { row, col } of the piece in a capture chain
  let chainVisited: Uint8Array | undefined = new Uint8Array(45); // cells the chain has been to
  let chainDR = 0,
    chainDC = 0; // direction of the chain's last move
  let pendingMove: FanoronaMove[] | undefined; // 2 moves (approach + withdraw) to choose between
  let pendingIdx = 0; // which one is highlighted
  let aiTimer: number | undefined,
    flipInterval: number | undefined,
    lastKnob = 0;

  // ── Strong/weak intersection ──────────────────────────────────────────────
  function isStrong(r: number, c: number): boolean {
    return (r + c) % 2 === 0;
  }

  // Directions: 4 orthogonal, then 4 diagonal (strong points only)
  const DR = [-1, 1, 0, 0, -1, -1, 1, 1],
    DC = [0, 0, -1, 1, -1, 1, -1, 1];
  function nDirs(r: number, c: number): number {
    return isStrong(r, c) ? 8 : 4;
  }

  function at(r: number, c: number): number {
    return board![r * 9 + c];
  }

  function onBoard(r: number, c: number): boolean {
    return r >= 0 && r < 5 && c >= 0 && c < 9;
  }

  // ── Board initialisation ──────────────────────────────────────────────────
  // Rows 0-1 black, rows 3-4 white, middle row W B W B _ W B W B.
  function initBoard(mode: FanoronaGameMode): void {
    gameMode = mode || 'cpu';
    board!.set([
      -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, 1,
      -1, 1, -1, 0, 1, -1, 1, -1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,
      1, 1, 1,
    ]);
    curRow = 4;
    curCol = 4;
    prevCurRow = 4;
    prevCurCol = 4;
    selected = undefined;
    selectedMoves = [];
    endChain();
    pendingMove = undefined;
    pendingIdx = 0;
    gameState = 'p1';
    winner = undefined;
  }

  function endChain(): void {
    chainPiece = undefined;
    chainVisited!.fill(0);
    chainDR = chainDC = 0;
  }

  // ── Capture helpers ───────────────────────────────────────────────────────
  // Cells (r * 9 + c) of the opponent's pieces in a line from (r, c)
  function lineCaptures(
    r: number,
    c: number,
    dr: number,
    dc: number,
    isPlayerTurn: boolean,
  ): number[] {
    const caps: number[] = [];
    let tr = r + dr,
      tc = c + dc;
    while (onBoard(tr, tc)) {
      const v = at(tr, tc);
      if (v === 0) break;
      if (isPlayerTurn ? v > 0 : v < 0) break; // own piece
      caps.push(tr * 9 + tc);
      tr += dr;
      tc += dc;
    }
    return caps;
  }

  // True if the line from (r, c) starts with an opponent's piece
  function canCapture(
    r: number,
    c: number,
    dr: number,
    dc: number,
    isPlayerTurn: boolean,
  ): boolean {
    const tr = r + dr,
      tc = c + dc;
    if (!onBoard(tr, tc)) return false;
    const v = at(tr, tc);
    return isPlayerTurn ? v < 0 : v > 0;
  }

  function move(
    r: number,
    c: number,
    tr: number,
    tc: number,
    dr: number,
    dc: number,
    caps: number[],
  ): FanoronaMove {
    return { fr: r, fc: c, tr: tr, tc: tc, dr: dr, dc: dc, caps: caps };
  }

  // ── Move generation ───────────────────────────────────────────────────────
  function movesForPiece(
    r: number,
    c: number,
    isPlayerTurn: boolean,
    mustCapture: boolean,
  ): FanoronaMove[] {
    const moves: FanoronaMove[] = [];
    for (let i = 0; i < nDirs(r, c); i++) {
      const dr = DR[i],
        dc = DC[i],
        tr = r + dr,
        tc = c + dc;
      if (!onBoard(tr, tc) || at(tr, tc) !== 0) continue;
      const a = lineCaptures(tr, tc, dr, dc, isPlayerTurn),
        w = lineCaptures(r, c, -dr, -dc, isPlayerTurn);
      if (a.length) moves.push(move(r, c, tr, tc, dr, dc, a));
      if (w.length) moves.push(move(r, c, tr, tc, dr, dc, w));
      if (!a.length && !w.length && !mustCapture)
        moves.push(move(r, c, tr, tc, dr, dc, []));
    }
    return moves;
  }

  function own(r: number, c: number, isPlayerTurn: boolean): boolean {
    return at(r, c) === (isPlayerTurn ? 1 : -1);
  }

  function anyCapturePossible(isPlayerTurn: boolean): boolean {
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 9; c++) {
        if (!own(r, c, isPlayerTurn)) continue;
        for (let i = 0; i < nDirs(r, c); i++) {
          const dr = DR[i],
            dc = DC[i],
            tr = r + dr,
            tc = c + dc;
          if (!onBoard(tr, tc) || at(tr, tc) !== 0) continue;
          if (canCapture(tr, tc, dr, dc, isPlayerTurn)) return true;
          if (canCapture(r, c, -dr, -dc, isPlayerTurn)) return true;
        }
      }
    return false;
  }

  // True if the side has any legal move (without building the move list)
  function hasMoves(isPlayerTurn: boolean): boolean {
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 9; c++) {
        if (!own(r, c, isPlayerTurn)) continue;
        for (let i = 0; i < nDirs(r, c); i++)
          if (onBoard(r + DR[i], c + DC[i]) && at(r + DR[i], c + DC[i]) === 0)
            return true;
      }
    return false;
  }

  function getAllMoves(isPlayerTurn: boolean): FanoronaMove[] {
    const must = anyCapturePossible(isPlayerTurn);
    const all: FanoronaMove[] = [];
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 9; c++)
        if (own(r, c, isPlayerTurn)) {
          const ms = movesForPiece(r, c, isPlayerTurn, must);
          for (let i = 0; i < ms.length; i++) all.push(ms[i]);
        }
    return all;
  }

  // Captures that continue a chain: not back the way it came, never to a
  // cell the chain has already visited
  function chainMoves(
    r: number,
    c: number,
    isPlayerTurn: boolean,
    visited: Uint8Array,
    ldr: number,
    ldc: number,
  ): FanoronaMove[] {
    const moves: FanoronaMove[] = [];
    for (let i = 0; i < nDirs(r, c); i++) {
      const dr = DR[i],
        dc = DC[i],
        tr = r + dr,
        tc = c + dc;
      if (dr === ldr && dc === ldc) continue;
      if (!onBoard(tr, tc) || at(tr, tc) !== 0 || visited[tr * 9 + tc])
        continue;
      const a = lineCaptures(tr, tc, dr, dc, isPlayerTurn),
        w = lineCaptures(r, c, -dr, -dc, isPlayerTurn);
      if (a.length) moves.push(move(r, c, tr, tc, dr, dc, a));
      if (w.length) moves.push(move(r, c, tr, tc, dr, dc, w));
    }
    return moves;
  }

  function countPieces(isPlayerTurn: boolean): number {
    let n = 0;
    for (let i = 0; i < 45; i++) if (board![i] === (isPlayerTurn ? 1 : -1)) n++;
    return n;
  }

  // ── Win check ─────────────────────────────────────────────────────────────
  function checkOver(): FanoronaWinner | undefined {
    const other = gameMode === '2p' ? 'p2' : 'ai';
    if (!countPieces(false)) return 'p1';
    if (!countPieces(true)) return other;
    const wm = hasMoves(true),
      bm = hasMoves(false);
    if (!wm && !bm) return 'draw';
    if (!wm) return other;
    if (!bm) return 'p1';
  }

  // ── CPU: takes the move that captures the most (first found on a tie) ─────
  function best(moves: FanoronaMove[]): FanoronaMove | undefined {
    let b: FanoronaMove | undefined;
    for (let i = 0; i < moves.length; i++)
      if (!b || moves[i].caps.length > b.caps.length) b = moves[i];
    return b;
  }

  function applyMoveToBoard(m: FanoronaMove): void {
    board![m.tr * 9 + m.tc] = at(m.fr, m.fc);
    board![m.fr * 9 + m.fc] = 0;
    for (let i = 0; i < m.caps.length; i++) board![m.caps[i]] = 0;
  }

  // ── Drawing ───────────────────────────────────────────────────────────────
  function drawTitle(): void {
    G!.clear();
    G!
      .setColor(3)
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString('FANORONA', CX, 100);
    const opts = ['VS CPU', '2P MODE'];
    for (let i = 0; i < 2; i++) {
      const y = 175 + i * 40;
      if (titleMenuIdx === i) G!.setColor(1).fillRect(120, y - 15, 280, y + 15);
      G!
        .setColor(titleMenuIdx === i ? 3 : 1)
        .setFontMonofonto18()
        .setFontAlign(0, 0)
        .drawString(opts[i], CX, y + 1);
    }
  }

  // One or two lines of status text under the board
  function status(c1: number, s1: string, c2?: number, s2?: string): void {
    G!.setColor(0).fillRect(8, 250, 391, 291);
    G!.setFontAlign(0, 0);
    if (s2) {
      G!.setColor(c1).setFontMonofonto18().drawString(s1, CX, 261);
      G!.setColor(c2!).setFontMonofonto16().drawString(s2, CX, 281);
    } else G!.setColor(c1).setFontMonofonto18().drawString(s1, CX, 270);
  }

  function drawStatus(): void {
    const again = 'Press left wheel to play again!';
    if (gameState === 'over') {
      if (winner === 'p1')
        status(3, gameMode === '2p' ? 'P1 Wins!' : 'You Win!', 2, again);
      else if (winner === 'draw') status(2, 'Draw!', 2, again);
      else status(1, gameMode === '2p' ? 'P2 Wins!' : 'CPU Wins!', 2, again);
    } else if (gameState === 'ai') status(2, "CPU's Turn");
    else if (chainPiece && !pendingMove)
      status(3, 'Chain! Must capture', 2, 'Move cursor to a target');
    else if (pendingMove)
      status(3, 'Choose capture line', 2, 'Scroll to switch, press to confirm');
    else
      status(
        3,
        gameMode === '2p'
          ? gameState === 'p1'
            ? "P1's Turn"
            : "P2's Turn"
          : 'Your Turn',
      );
  }

  // Ring and cross marking a cell a piece can move to
  function destMark(x: number, y: number): void {
    G!
      .drawCircle(x, y, 10)
      .drawLine(x - 4, y - 4, x + 4, y + 4)
      .drawLine(x - 3, y - 4, x + 5, y + 4)
      .drawLine(x - 4, y + 4, x + 4, y - 4)
      .drawLine(x - 3, y + 4, x + 5, y - 4);
  }

  // Everything drawn at one board point (lines excluded)
  function cellContent(r: number, c: number): void {
    'ram';
    const x = X0 + c * DX,
      y = Y0 + r * DY,
      i = r * 9 + c;
    let isDest = false,
      isPendingCap = false,
      isPendingDest = false,
      k: number;
    for (k = 0; k < selectedMoves!.length; k++)
      if (selectedMoves![k].tr === r && selectedMoves![k].tc === c)
        isDest = true;
    if (pendingMove) {
      const pm = pendingMove[pendingIdx];
      isPendingDest = pm.tr === r && pm.tc === c;
      isPendingCap = pm.caps.indexOf(i) >= 0;
    }
    if (isDest) {
      G!.setColor(2);
      destMark(x, y);
    }
    if (isPendingDest) {
      G!.setColor(3);
      destMark(x, y);
    }
    const v = board![i];
    if (v) {
      const white = v === 1;
      if (!white) G!.setColor(2).drawCircle(x, y, 11).drawCircle(x, y, 12);
      G!.setColor(white ? 3 : 1).fillCircle(x, y, 9);
      G!.setColor(3).drawCircle(x, y, 8);
      // Selected / chaining piece: inner ring, dark on a white piece
      if (
        (selected && r === selected.row && c === selected.col) ||
        (chainPiece && r === chainPiece.row && c === chainPiece.col)
      )
        G!.setColor(white ? 0 : 3).drawCircle(x, y, 6);
      if (isPendingCap) {
        G!.setColor(1).drawCircle(x, y, 7).drawCircle(x, y, 8);
        G!.setColor(3).drawCircle(x, y, 12).drawCircle(x, y, 13);
      }
    } else if (!isDest && !isPendingDest) G!.setColor(2).drawCircle(x, y, 10);
    if (r === curRow && c === curCol)
      G!.setColor(3).drawCircle(x, y, 12).drawCircle(x, y, 13);
  }

  function draw(): void {
    G!.clear();
    G!
      .setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString('FANORONA', CX, 23);
    drawStatus();
    // Board lines
    G!.setColor(3);
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 9; c++) {
        const x = X0 + c * DX,
          y = Y0 + r * DY;
        if (c < 8) G!.drawLine(x + HX1, y, x + HX2, y);
        if (r < 4) G!.drawLine(x, y + VY1, x, y + VY2);
        if (isStrong(r, c) && r < 4) {
          if (c < 8) G!.drawLine(x + DG1, y + DG1, x + DGX, y + DGY);
          if (c > 0) G!.drawLine(x - DG1, y + DG1, x - DGX, y + DGY);
        }
      }
    for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) cellContent(r, c);
  }

  // Fast redraw of one point (for cursor movement): clears it, restores
  // the ends of the board lines that touch it, then draws its contents.
  function drawCell(r: number, c: number): void {
    'ram';
    const x = X0 + c * DX,
      y = Y0 + r * DY;
    G!.clearRect(x - 15, y - 15, x + 15, y + 15);
    G!.setColor(3);
    if (c < 8) G!.drawLine(x + HX1, y, x + 15, y);
    if (c > 0) G!.drawLine(x - 15, y, x - HX1, y);
    if (r < 4) G!.drawLine(x, y + VY1, x, y + 15);
    if (r > 0) G!.drawLine(x, y - 15, x, y - VY1);
    if (isStrong(r, c)) {
      // Same slope as the full diagonal, cut at the edge of the cell
      const ex = 15,
        ey = Math.round(DG1 + ((15 - DG1) * (DGY - DG1)) / (DGX - DG1));
      if (r < 4 && c < 8) G!.drawLine(x + DG1, y + DG1, x + ex, y + ey);
      if (r < 4 && c > 0) G!.drawLine(x - DG1, y + DG1, x - ex, y + ey);
      if (r > 0 && c < 8) G!.drawLine(x + DG1, y - DG1, x + ex, y - ey);
      if (r > 0 && c > 0) G!.drawLine(x - DG1, y - DG1, x - ex, y - ey);
    }
    cellContent(r, c);
  }

  function redrawCursor(): void {
    drawCell(prevCurRow, prevCurCol);
    if (prevCurRow !== curRow || prevCurCol !== curCol)
      drawCell(curRow, curCol);
  }

  // ── Sounds ────────────────────────────────────────────────────────────────
  function snd(name: PipBuiltinAudioName): void {
    Pip.audioStartVar(Pip.audioBuiltin(name));
  }

  // ── CPU turn ──────────────────────────────────────────────────────────────
  // One move every 750ms. Each chain capture is picked from the board as it
  // is after the previous one.
  let aiPiece: FanoronaMove | undefined; // last move of the CPU's chain, if it captured

  function aiLater(fn: () => void, ms: number): void {
    aiTimer = setTimeout(() => {
      aiTimer = undefined;
      fn();
    }, ms);
  }

  function aiDone(): void {
    const w = checkOver();
    if (w) {
      winner = w;
      gameState = 'over';
    } else {
      gameState = 'p1';
      endChain();
    }
    aiPiece = undefined;
    draw();
  }

  function doAiStep(): void {
    let m: FanoronaMove | undefined;
    if (aiPiece) {
      chainVisited![aiPiece.tr * 9 + aiPiece.tc] = 1;
      m = best(
        chainMoves(
          aiPiece.tr,
          aiPiece.tc,
          false,
          chainVisited!,
          aiPiece.dr,
          aiPiece.dc,
        ),
      );
      if (!m) return aiDone();
    } else {
      m = best(getAllMoves(false));
      if (!m) {
        winner = checkOver() || 'p1';
        gameState = 'over';
        return draw();
      }
      chainVisited!.fill(0);
      chainVisited![m.fr * 9 + m.fc] = 1;
    }
    applyMoveToBoard(m);
    snd('CLICK');
    draw();
    if (!m.caps.length) return aiLater(aiDone, 750);
    aiPiece = m;
    aiLater(doAiStep, 750);
  }

  function endTurn(): void {
    const w = checkOver();
    if (w) {
      winner = w;
      gameState = 'over';
      return draw();
    }
    if (gameMode === '2p') {
      gameState = gameState === 'p1' ? 'p2' : 'p1';
      draw();
    } else {
      gameState = 'ai';
      draw();
      aiLater(doAiStep, 600);
    }
  }

  // ── Cursor movement ───────────────────────────────────────────────────────
  function moveCursor(dr: number, dc: number): void {
    prevCurRow = curRow;
    prevCurCol = curCol;
    curRow = E.clip(curRow + dr, 0, 4);
    curCol = E.clip(curCol + dc, 0, 8);
  }

  // ── Press handler ─────────────────────────────────────────────────────────
  function applyChosenMove(dest: FanoronaMove, isChainContext: boolean): void {
    applyMoveToBoard(dest);
    if (!isChainContext) chainVisited!.fill(0);
    chainVisited![dest.tr * 9 + dest.tc] = 1;
    chainVisited![dest.fr * 9 + dest.fc] = 1;
    const next = chainMoves(
      dest.tr,
      dest.tc,
      gameState === 'p1',
      chainVisited!,
      dest.dr,
      dest.dc,
    );
    pendingMove = undefined;
    pendingIdx = 0;
    selected = undefined;
    if (next.length) {
      chainPiece = { row: dest.tr, col: dest.tc };
      chainDR = dest.dr;
      chainDC = dest.dc;
      selectedMoves = next;
      curRow = prevCurRow = dest.tr;
      curCol = prevCurCol = dest.tc;
      draw();
    } else {
      endChain();
      selectedMoves = [];
      endTurn();
    }
  }

  // Moves in selectedMoves that end on the cursor
  function movesHere(): FanoronaMove[] {
    return selectedMoves!.filter((m) => m.tr === curRow && m.tc === curCol);
  }

  function onPress(): void {
    snd('OK');
    if (gameState === 'title') {
      initBoard(titleMenuIdx === 0 ? 'cpu' : '2p');
      return draw();
    }
    if (gameState === 'over') {
      gameState = 'title';
      titleMenuIdx = 0;
      return drawTitle();
    }
    if (gameState !== 'p1' && gameState !== 'p2') return;

    // Confirm the highlighted capture line
    if (pendingMove) {
      const chosen = pendingMove[pendingIdx];
      pendingMove = undefined;
      pendingIdx = 0;
      return applyChosenMove(chosen, !!chainPiece);
    }

    const r = curRow,
      c = curCol;

    // Chain continuation
    if (chainPiece) {
      const cand = movesHere();
      if (cand.length === 2) {
        pendingMove = cand;
        pendingIdx = 0;
      } else if (cand.length === 1) return applyChosenMove(cand[0], true);
      return draw();
    }

    // Normal selection / move
    if (selected) {
      const cand = movesHere();
      if (cand.length === 2) {
        pendingMove = cand;
        pendingIdx = 0;
        return draw();
      }
      if (cand.length === 1) {
        const dest = cand[0];
        if (dest.caps.length) return applyChosenMove(dest, false);
        // Non-capture move ends the turn
        applyMoveToBoard(dest);
        selected = undefined;
        selectedMoves = [];
        return endTurn();
      }
      if (r === selected.row && c === selected.col) {
        selected = undefined;
        selectedMoves = [];
        return draw();
      }
    }

    const isP1 = gameState === 'p1';
    if (own(r, c, isP1)) {
      const ms = movesForPiece(r, c, isP1, anyCapturePossible(isP1));
      if (ms.length) {
        selected = { row: r, col: c };
        selectedMoves = ms;
      }
    }
    draw();
  }

  // ── Knob handlers ─────────────────────────────────────────────────────────
  // Shared by both wheels: dr/dc is the cursor step for this wheel
  function onTurn(dr: number, dc: number): void {
    if (gameState === 'title') {
      titleMenuIdx = E.clip(titleMenuIdx + dr + dc, 0, 1);
      return drawTitle();
    }
    if (gameState !== 'p1' && gameState !== 'p2') return;
    if (pendingMove) {
      pendingIdx = 1 - pendingIdx;
      return draw();
    }
    moveCursor(dr, dc);
    redrawCursor();
  }

  function debounced(): boolean {
    const t = getTime();
    if (t - lastKnob < 0.03) return false;
    lastKnob = t;
    return true;
  }

  // Left wheel (Mk V: positive = up, 0 = press): moves the cursor up/down
  function onKnob1(dir: KnobDirection): void {
    'ram';
    if (!debounced()) return;
    if (!dir) return onPress();
    Pip.knob1Click(dir);
    onTurn(-dir, 0);
  }

  // Right wheel (positive = right): moves the cursor left/right
  function onKnob2(dir: KnobDirection): void {
    'ram';
    if (!dir || !debounced()) return;
    Pip.knob2Click(dir);
    onTurn(0, dir);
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
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    if (aiTimer) clearTimeout(aiTimer);
    aiTimer = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    board = chainVisited = selectedMoves = pendingMove = G = undefined;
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

  // ── Init ──────────────────────────────────────────────────────────────────
  Pip.audioStop();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  gameState = 'title';
  g.clear();
  drawTitle();
  // If the Pip-Boy goes to sleep, the game is unhooked here (the power button
  // restarts the Pip-Boy instead: see onPower).
  flipInterval = setInterval(() => {
    if (Pip.sleeping) unhook();
    else G!.flip();
  }, 50);
})();
