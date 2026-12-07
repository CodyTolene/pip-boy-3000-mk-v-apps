// =============================================================================
//  Name: Solitaire
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Solitaire-3000a
//  Pip-Boy 3000 Mk V port of the Solitaire 3000a holotape.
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

  // Layout: a 7-column grid kept 8px inside the display (and clear of its
  // rounded corners) so the screen bezel doesn't cover it. The top row's
  // stock and waste sit over columns 1-2, the deck count over column 3 and
  // the foundations over columns 4-7.
  const C = {
    CARD_W: 42,
    CARD_H: 60,
    TAB_X: 23,
    TAB_SPACING: 52,
    ROW1_Y: 18,
    TAB_Y: 86,
    TAB_BOTTOM: 276, // lowest a tableau card may reach (just under the hint)
    FD_OFF: 5, // face-down card spacing in a column
    FU_OFF: 16, // face-up card spacing (shows the rank)
    HINT_Y1: 266,
    HINT_Y2: 289,
    CX: 200,
  } as SolitaireLayout;
  C.STOCK_X = C.TAB_X;
  C.WASTE_X = C.TAB_X + C.TAB_SPACING;
  C.FOUND_X = C.TAB_X + 3 * C.TAB_SPACING;
  C.FOUND_SPACING = C.TAB_SPACING;
  const STATES = { TITLE: 0, PLAY: 1, WIN: 2 };
  const RANKS = [
    'A',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '10',
    'J',
    'Q',
    'K',
  ];
  const FOUND_SLOT_SUIT = [2, 0, 1, 3];
  const TOP_TO_TAB = [0, 1, 3, 4, 5, 6];
  const TAB_TO_TOP = [0, 1, 1, 2, 3, 4, 5];
  const PATH = 'USER/SOLITAIRE/';

  let DECK_OPTS: SolitaireDeckOption[] | undefined = [
    { name: 'Random Deck', file: null },
    { name: '13 Stars', file: '13.json' },
    { name: 'Atomic Wrangler', file: 'atomic.json' },
    { name: 'Bison Steve', file: 'bison.json' },
    { name: 'Gomorrah', file: 'gomorrah.json' },
    { name: 'Lucky 38', file: 'lucky.json' },
    { name: 'Mr. Pebbles', file: 'pebbles.json' },
    { name: 'Sierra Madre', file: 'sierra.json' },
    { name: 'Silver Rush', file: 'silver.json' },
    { name: 'The Tops', file: 'tops.json' },
    { name: 'Ultra Luxe', file: 'ultra.json' },
    { name: 'Vault Boy', file: 'vaultb.json' },
    { name: 'Wild Wasteland', file: 'wild.json' },
  ];

  let tableau: number[][] | undefined,
    tabDown: number[],
    stock: number[] | undefined,
    waste: number[] | undefined,
    foundations: number[],
    held: SolitaireHeld | null,
    cursorPile: number,
    grabDepth: number;
  let gameState: number,
    winInterval: number | undefined,
    winQueue: number[] | undefined,
    winIdx: number,
    bouncer: SolitaireBouncer | null,
    flipInterval: number | undefined;
  let deckIdx = 0;
  let loadedDeckImg: GraphicsImageObject | undefined;
  let lastKnob = 0;

  function rnd(n: number): number {
    return Math.floor(Math.random() * n);
  }

  function buildDeck(): number[] {
    const d: number[] = [];
    for (let i = 0; i < 52; i++) d.push(i);
    for (let i = d.length - 1; i > 0; i--) {
      const j = rnd(i + 1),
        t = d[i];
      d[i] = d[j];
      d[j] = t;
    }
    return d;
  }

  function rankIdx(c: number): number {
    return c % 13;
  }
  function suitIdx(c: number): number {
    return (c / 13) | 0;
  }
  function rank1(c: number): number {
    return rankIdx(c) + 1;
  }
  function isRed(c: number): boolean {
    const s = suitIdx(c);
    return s === 1 || s === 2;
  }

  function initGame(): void {
    tableau = [[], [], [], [], [], [], []];
    tabDown = [0, 0, 0, 0, 0, 0, 0];
    stock = [];
    waste = [];
    foundations = [0, 0, 0, 0];
    held = null;
    cursorPile = 0;
    grabDepth = 1;
    gameState = STATES.TITLE;
  }

  // Card back image for the chosen deck (the drawn pattern if it can't load)
  function loadSelectedDeck(): void {
    let chosenIdx = deckIdx;
    if (chosenIdx === 0) chosenIdx = rnd(DECK_OPTS!.length - 1) + 1;
    loadedDeckImg = undefined;
    try {
      const data = JSON.parse(
        require('fs').readFileSync(PATH + DECK_OPTS![chosenIdx].file!),
      ) as SolitaireDeckFile;
      const image: GraphicsImageObject = {
        bpp: data.bpp,
        buffer: E.toArrayBuffer(atob(data.buffer)),
        height: data.height,
        width: data.width,
      };
      if (data.transparent >= 0) image.transparent = data.transparent;
      if (data.palette) {
        image.palette = new Uint16Array(data.palette.length);
        for (let i = 0; i < data.palette.length; i++) {
          const color = data.palette[i] / 255;
          image.palette[i] = G!.toColor(color, color, color);
        }
      }
      loadedDeckImg = image;
    } catch (e) {}
  }

  function dealGame(): void {
    const d = buildDeck();
    tableau = [[], [], [], [], [], [], []];
    tabDown = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j <= i; j++) tableau![i].push(d.pop()!);
      tabDown[i] = i;
    }
    stock = d;
    waste = [];
    foundations = [0, 0, 0, 0];
    held = null;
    cursorPile = 0;
    grabDepth = 1;
    gameState = STATES.PLAY;
  }

  function stopWin(): void {
    if (winInterval) clearInterval(winInterval);
    winInterval = undefined;
  }

  function restartGame(): void {
    stopWin();
    dealGame();
  }

  function drawFromStock(): void {
    if (stock!.length) waste!.push(stock!.pop()!);
    else if (waste!.length) {
      stock = waste!.reverse();
      waste = [];
    }
  }

  function pickUp(p: number): void {
    if (p === 1) {
      if (waste!.length) held = { from: 1, count: 1 };
    } else if (p >= 2 && p < 6) {
      const suit = FOUND_SLOT_SUIT[p - 2];
      if (foundations[suit] > 0) held = { from: p, count: 1 };
    } else if (p >= 6) {
      const i = p - 6,
        up = tableau![i].length - tabDown[i];
      if (up > 0) held = { from: p, count: Math.min(grabDepth, up) };
    }
  }

  function sourceCards(from: number, count: number): number[] {
    if (from === 1) return [waste![waste!.length - 1]];
    if (from >= 2 && from < 6) {
      const suit = FOUND_SLOT_SUIT[from - 2];
      return [suit * 13 + (foundations[suit] - 1)];
    }
    const i = from - 6,
      n = tableau![i].length;
    return tableau![i].slice(n - count);
  }

  function removeHeld(): void {
    const from = held!.from,
      count = held!.count;
    if (from === 1) waste!.pop();
    else if (from >= 2 && from < 6)
      foundations[FOUND_SLOT_SUIT[from - 2]] -= count;
    else {
      const i = from - 6,
        n = tableau![i].length;
      tableau![i].splice(n - count, count);
      if (tableau![i].length === tabDown[i] && tabDown[i] > 0) tabDown[i] -= 1;
    }
  }

  function placeCards(p: number, cards: number[]): void {
    if (p >= 2 && p < 6) foundations[FOUND_SLOT_SUIT[p - 2]] += cards.length;
    else {
      const i = p - 6;
      for (let k = 0; k < cards.length; k++) tableau![i].push(cards[k]);
    }
  }

  function tryPlace(p: number): void {
    const cards = sourceCards(held!.from, held!.count);
    let ok = false;
    if (p >= 2 && p < 6) {
      const suit = FOUND_SLOT_SUIT[p - 2];
      if (
        held!.count === 1 &&
        suitIdx(cards[0]) === suit &&
        rank1(cards[0]) === foundations[suit] + 1
      )
        ok = true;
    } else if (p >= 6) {
      const i = p - 6,
        n = tableau![i].length;
      if (n === 0) {
        if (rank1(cards[0]) === 13) ok = true;
      } else {
        const top = tableau![i][n - 1];
        if (
          rank1(top) === rank1(cards[0]) + 1 &&
          isRed(top) !== isRed(cards[0])
        )
          ok = true;
      }
    }
    if (ok) {
      removeHeld();
      placeCards(p, cards);
      checkWin();
    }
    held = null;
  }

  function checkWin(): void {
    if (
      foundations[0] === 13 &&
      foundations[1] === 13 &&
      foundations[2] === 13 &&
      foundations[3] === 13
    )
      enterWin();
  }

  function moveHoriz(dir: number): void {
    cursorPile =
      cursorPile < 6
        ? (cursorPile + dir + 6) % 6
        : 6 + ((cursorPile - 6 + dir + 7) % 7);
    grabDepth = 1;
  }

  function moveVert(): void {
    cursorPile =
      cursorPile < 6 ? 6 + TOP_TO_TAB[cursorPile] : TAB_TO_TOP[cursorPile - 6];
    grabDepth = 1;
  }

  function adjustDepth(dir: number): void {
    const i = cursorPile - 6;
    let up = tableau![i].length - tabDown[i];
    if (up < 1) up = 1;
    grabDepth = E.clip(grabDepth + dir, 1, up);
  }

  // dir > 0 = down: grows the stack you're about to pick up, then moves
  // between the top row and the tableau
  function verticalMove(dir: number): void {
    if (cursorPile >= 6 && held === null) {
      const i = cursorPile - 6;
      let up = tableau![i].length - tabDown[i];
      if (up < 1) up = 1;
      if (dir > 0 && grabDepth < up) return adjustDepth(dir);
    }
    moveVert();
  }

  function sndOK(): void {
    Pip.audioStartVar(Pip.audioBuiltin('OK'));
  }

  function pressAction(): void {
    if (gameState === STATES.TITLE) {
      loadSelectedDeck();
      dealGame();
      sndOK();
      return drawAll();
    }
    if (gameState === STATES.WIN) {
      restartGame();
      sndOK();
      return drawAll();
    }
    if (cursorPile === 0) {
      if (held) held = null;
      else drawFromStock();
    } else if (held === null) pickUp(cursorPile);
    else if (held.from === cursorPile) held = null;
    else tryPlace(cursorPile);
    sndOK();
    if (gameState !== STATES.WIN) drawAll();
  }

  // --- Win animation: cards bounce off the foundations, leaving trails ---

  function buildWinQueue(): number[] {
    const f = foundations.slice(),
      q: number[] = [];
    let more = true;
    while (more) {
      more = false;
      for (let s = 0; s < 4; s++)
        if (f[s] > 0) {
          q.push(s * 13 + (f[s] - 1));
          f[s]--;
          more = true;
        }
    }
    return q;
  }

  function slotForSuit(s: number): number {
    return Math.max(0, FOUND_SLOT_SUIT.indexOf(s));
  }

  function enterWin(): void {
    gameState = STATES.WIN;
    winQueue = buildWinQueue();
    winIdx = 0;
    bouncer = null;
    drawAll();
    winInterval = setInterval(winTick, 40);
  }

  // Bounce area: the screen inside the bezel margin
  const B_LEFT = 8,
    B_RIGHT = 392,
    B_FLOOR = 292;

  function winTick(): void {
    'ram';
    if (!bouncer) {
      if (winIdx >= winQueue!.length) return stopWin();
      const card = winQueue![winIdx++],
        slot = slotForSuit(suitIdx(card));
      bouncer = {
        card: card,
        x: C.FOUND_X + slot * C.FOUND_SPACING + C.CARD_W / 2,
        y: C.ROW1_Y + C.CARD_H / 2,
        vx: (rnd(7) - 3 || 2) * 2,
        vy: (-2 - rnd(3)) * 2,
        b: 0,
      };
    }
    bouncer.vy += 2.4;
    bouncer.x += bouncer.vx;
    bouncer.y += bouncer.vy;
    if (bouncer.y + C.CARD_H / 2 > B_FLOOR) {
      bouncer.y = B_FLOOR - C.CARD_H / 2;
      bouncer.vy = -bouncer.vy * 0.7;
      bouncer.b++;
    }
    if (bouncer.x - C.CARD_W / 2 < B_LEFT) {
      bouncer.x = B_LEFT + C.CARD_W / 2;
      bouncer.vx = -bouncer.vx * 0.8;
    }
    if (bouncer.x + C.CARD_W / 2 > B_RIGHT) {
      bouncer.x = B_RIGHT - C.CARD_W / 2;
      bouncer.vx = -bouncer.vx * 0.8;
    }
    drawCardFace(
      bouncer.card,
      bouncer.x - C.CARD_W / 2,
      bouncer.y - C.CARD_H / 2,
      true,
    );
    drawWinBox();
    if (bouncer.b >= 5) bouncer = null;
  }

  // --- Suit vector art: filled circles + a polygon point/stem ---

  function circle(x: number, y: number, r: number, outline?: boolean): void {
    if (outline) G!.drawCircle(x, y, r);
    else G!.fillCircle(x, y, r);
  }
  function poly(p: number[], outline?: boolean): void {
    if (outline) G!.drawPoly(p, true);
    else G!.fillPoly(p);
  }

  function drawHeart(cx: number, cy: number, r: number, o?: boolean): void {
    circle(cx - r * 0.5, cy - r * 0.3, r * 0.5, o);
    circle(cx + r * 0.5, cy - r * 0.3, r * 0.5, o);
    poly([cx - r, cy - r * 0.1, cx + r, cy - r * 0.1, cx, cy + r], o);
  }

  function drawSpade(cx: number, cy: number, r: number, o?: boolean): void {
    circle(cx - r * 0.5, cy + r * 0.3, r * 0.5, o);
    circle(cx + r * 0.5, cy + r * 0.3, r * 0.5, o);
    poly([cx - r, cy + r * 0.1, cx + r, cy + r * 0.1, cx, cy - r], o);
    poly(
      [
        cx - r * 0.3,
        cy + r * 0.3,
        cx + r * 0.3,
        cy + r * 0.3,
        cx,
        cy + r * 1.15,
      ],
      o,
    );
  }

  function drawDiamond(cx: number, cy: number, r: number, o?: boolean): void {
    poly([cx, cy - r, cx + r * 0.65, cy, cx, cy + r, cx - r * 0.65, cy], o);
  }

  function drawClub(cx: number, cy: number, r: number, o?: boolean): void {
    circle(cx, cy - r * 0.45, r * 0.5, o);
    circle(cx - r * 0.45, cy + r * 0.15, r * 0.5, o);
    circle(cx + r * 0.45, cy + r * 0.15, r * 0.5, o);
    poly(
      [
        cx - r * 0.3,
        cy + r * 0.15,
        cx + r * 0.3,
        cy + r * 0.15,
        cx,
        cy + r * 1.1,
      ],
      o,
    );
  }

  function drawSuitIcon(
    s: number,
    cx: number,
    cy: number,
    r: number,
    outline?: boolean,
  ): void {
    if (s === 0) drawClub(cx, cy, r, outline);
    else if (s === 1) drawDiamond(cx, cy, r, outline);
    else if (s === 2) drawHeart(cx, cy, r, outline);
    else drawSpade(cx, cy, r, outline);
  }

  // --- Cards ---

  function drawCardBack(x: number, y: number, exposedH?: number): void {
    const h2 = exposedH || C.CARD_H;
    if (loadedDeckImg) {
      G!.setClipRect(x, y, x + C.CARD_W, y + h2 - 1);
      G!.drawImage(loadedDeckImg, x, y);
      G!.setClipRect(0, 0, 399, 299);
      G!.setColor(0).drawRect(x, y, x + C.CARD_W, y + C.CARD_H);
    } else {
      G!.setColor(1).fillRect(x, y, x + C.CARD_W, y + h2);
      G!.setColor(0).drawRect(x, y, x + C.CARD_W, y + h2);
      G!.setColor(2);
      for (let r = 0; r < 4; r++) {
        const py = y + 7 + r * 13;
        if (py >= y + h2) break;
        for (let c = 0; c < 3; c++) {
          const px = x + 7 + c * 11,
            squareH = Math.min(5, y + h2 - py);
          if (squareH > 0) G!.fillRect(px, py, px + 5, py + squareH);
        }
      }
    }
  }

  // big: a whole card (rank + large suit); otherwise the strip of a card
  // under another in a column (rank + small suit at the top)
  function drawCardFace(
    card: number,
    x: number,
    y: number,
    big: boolean,
    exposedH?: number,
  ): void {
    const h2 = exposedH || C.CARD_H,
      s = suitIdx(card);
    G!.setColor(3).fillRect(x, y, x + C.CARD_W, y + h2);
    G!.setColor(0).drawRect(x, y, x + C.CARD_W, y + h2);
    G!.setColor(s === 1 || s === 2 ? 1 : 0).setFontAlign(-1, -1);
    if (big) {
      G!.setFontMonofonto18().drawString(RANKS[rankIdx(card)], x + 3, y + 3);
      drawSuitIcon(s, x + C.CARD_W / 2, y + C.CARD_H / 2 + 4, 13);
    } else {
      G!.setFontMonofonto16().drawString(RANKS[rankIdx(card)], x + 3, y + 1);
      drawSuitIcon(s, x + C.CARD_W - 8, y + 8, 5);
    }
  }

  function drawEmptySlot(x: number, y: number): void {
    G!.setColor(2).drawRect(x, y, x + C.CARD_W, y + C.CARD_H);
    // Recycle arrows on an empty stock that can be turned over
    if (x === C.STOCK_X && y === C.ROW1_Y && !stock!.length && waste!.length) {
      const cx = x + C.CARD_W / 2,
        cy = y + C.CARD_H / 2,
        sz = 10;
      G!.setColor(3).drawRect(cx - sz, cy - sz, cx + sz, cy + sz);
      for (let k = 0; k < 2; k++) {
        G!.drawLine(cx - 4, cy - sz - k, cx, cy - sz - 4 - k);
        G!.drawLine(cx, cy - sz - 4 - k, cx + 4, cy - sz - k);
        G!.drawLine(cx - 4, cy + sz + k, cx, cy + sz + 4 + k);
        G!.drawLine(cx, cy + sz + 4 + k, cx + 4, cy + sz + k);
      }
    }
  }

  // Y of each card in column i. A long column is squeezed to fit: face-down
  // cards close up first, then the face-up ones.
  function layoutColumn(i: number): number[] {
    const n = tableau![i].length,
      ys = [C.TAB_Y],
      avail = C.TAB_BOTTOM - C.TAB_Y - C.CARD_H;
    let downs = 0,
      ups = 0;
    for (let k = 1; k < n; k++) {
      if (k - 1 < tabDown[i]) downs++;
      else ups++;
    }
    let fd = C.FD_OFF,
      fu = C.FU_OFF;
    if (downs * fd + ups * fu > avail) {
      fd = 2;
      if (downs * fd + ups * fu > avail) fu = (avail - downs * fd) / ups;
    }
    let y = C.TAB_Y;
    for (let k = 1; k < n; k++) {
      y += k - 1 < tabDown[i] ? fd : fu;
      ys.push(y);
    }
    return ys;
  }

  // Box around pile p (the top `depth` cards of a tableau column)
  function topBox(p: number, depth: number): number[] {
    if (p === 0)
      return [C.STOCK_X, C.ROW1_Y, C.STOCK_X + C.CARD_W, C.ROW1_Y + C.CARD_H];
    if (p === 1)
      return [C.WASTE_X, C.ROW1_Y, C.WASTE_X + C.CARD_W, C.ROW1_Y + C.CARD_H];
    if (p < 6) {
      const x = C.FOUND_X + (p - 2) * C.FOUND_SPACING;
      return [x, C.ROW1_Y, x + C.CARD_W, C.ROW1_Y + C.CARD_H];
    }
    const i = p - 6,
      x = C.TAB_X + i * C.TAB_SPACING,
      n = tableau![i].length;
    if (n === 0) return [x, C.TAB_Y, x + C.CARD_W, C.TAB_Y + C.CARD_H];
    const ys = layoutColumn(i),
      up = n - tabDown[i];
    let d = depth < 1 ? 1 : depth;
    const cap = up > 0 ? up : 1;
    if (d > cap) d = cap;
    const startIdx = Math.max(0, n - d);
    return [x, ys[startIdx], x + C.CARD_W, ys[n - 1] + C.CARD_H];
  }

  function drawCursor(): void {
    const box = topBox(
      cursorPile,
      cursorPile >= 6 && held === null ? grabDepth : 1,
    );
    G!.setColor(3).drawRect(box[0] - 2, box[1] - 2, box[2] + 2, box[3] + 2);
  }

  // Held cards are shaded: every other row of them is darkened
  function drawHeld(): void {
    if (!held) return;
    const b = topBox(held.from, held.count);
    G!.setColor(0);
    for (let y = b[1] - 2; y <= b[3] + 2; y += 2)
      G!.drawLine(b[0] - 2, y, b[2] + 2, y);
  }

  function hintText(): string {
    if (gameState === STATES.WIN) return 'PRESS TO PLAY AGAIN';
    if (held)
      return held.from === cursorPile ? 'Press: Cancel' : 'Press: Place Here';
    if (cursorPile === 0)
      return stock!.length
        ? 'Press: Draw Card'
        : waste!.length
          ? 'Press: Reshuffle'
          : 'Deck Empty';
    if (cursorPile >= 6 && grabDepth > 1) return 'Press: Pick Up ' + grabDepth;
    if (cursorPile >= 6) {
      const i = cursorPile - 6;
      if (tableau![i].length - tabDown[i] > 1)
        return 'Press: Pick Up   Scroll Down: Stack';
    }
    return 'Press: Pick Up';
  }

  // --- Screens ---

  function drawTitleScreen(): void {
    drawCardFace(rnd(52), 40, 40, true);
    drawCardFace(rnd(52), 318, 40, true);
    drawCardFace(rnd(52), 40, 200, true);
    drawCardFace(rnd(52), 318, 200, true);
    G!
      .setColor(3)
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString('SOLITAIRE', C.CX, 80);
    G!
      .setColor(2)
      .setFontMonofonto18()
      .drawString('Select a deck, then', C.CX, 140)
      .drawString('press the left wheel to play!', C.CX, 163);
    G!
      .setColor(3)
      .drawString('<  ' + DECK_OPTS![deckIdx].name + '  >', C.CX, 230);
  }

  function drawStock(): void {
    if (stock!.length) drawCardBack(C.STOCK_X, C.ROW1_Y);
    else drawEmptySlot(C.STOCK_X, C.ROW1_Y);
  }

  function drawWaste(): void {
    if (waste!.length)
      drawCardFace(waste![waste!.length - 1], C.WASTE_X, C.ROW1_Y, true);
    else drawEmptySlot(C.WASTE_X, C.ROW1_Y);
  }

  function drawFoundationSlot(j: number): void {
    const x = C.FOUND_X + j * C.FOUND_SPACING,
      suit = FOUND_SLOT_SUIT[j];
    if (foundations[suit] > 0)
      drawCardFace(suit * 13 + (foundations[suit] - 1), x, C.ROW1_Y, true);
    else {
      G!.setColor(2).drawRect(x, C.ROW1_Y, x + C.CARD_W, C.ROW1_Y + C.CARD_H);
      drawSuitIcon(suit, x + C.CARD_W / 2, C.ROW1_Y + C.CARD_H / 2, 13, true);
    }
  }

  function drawTableauColumn(i: number): void {
    const col = tableau![i],
      n = col.length,
      x = C.TAB_X + i * C.TAB_SPACING;
    if (!n) return drawEmptySlot(x, C.TAB_Y);
    const ys = layoutColumn(i);
    for (let k = 0; k < n; k++) {
      const isLast = k === n - 1,
        exposedH = isLast ? C.CARD_H : ys[k + 1] - ys[k];
      if (k < tabDown[i]) drawCardBack(x, ys[k], exposedH);
      else drawCardFace(col[k], x, ys[k], isLast, exposedH);
    }
  }

  function drawHint(): void {
    const text = hintText();
    G!.setFontMonofonto16();
    const tw = G!.stringWidth(text),
      x1 = C.CX - tw / 2 - 8,
      x2 = C.CX + tw / 2 + 8,
      y1 = C.HINT_Y1,
      y2 = C.HINT_Y2;
    G!.setColor(0).fillRect(x1, y1, x2, y2);
    G!
      .setColor(2)
      .drawRect(x1, y1, x2, y2)
      .drawRect(x1 + 1, y1 + 1, x2 - 1, y2 - 1);
    G!
      .setColor(3)
      .setFontAlign(0, 0)
      .drawString(text, C.CX, (y1 + y2) / 2 + 1);
  }

  function drawPlayScreen(): void {
    // Cards left in the stock, over the third column
    const dx = C.TAB_X + 2 * C.TAB_SPACING + C.CARD_W / 2;
    G!
      .setColor(2)
      .setFontMonofonto16()
      .setFontAlign(0, 0)
      .drawString('DECK', dx, C.ROW1_Y + 20)
      .drawString('' + stock!.length, dx, C.ROW1_Y + 40);
    drawStock();
    drawWaste();
    for (let j = 0; j < 4; j++) drawFoundationSlot(j);
    for (let i = 0; i < 7; i++) drawTableauColumn(i);
    if (gameState === STATES.PLAY) {
      drawCursor();
      drawHeld();
    }
    drawHint();
  }

  function drawWinBox(): void {
    const tw = Math.max(
        G!.setFontMonofonto36().stringWidth('YOU WIN!!!'),
        G!.setFontMonofonto18().stringWidth('Press left wheel to play again!'),
      ),
      x1 = C.CX - tw / 2 - 20,
      x2 = C.CX + tw / 2 + 20,
      y1 = 95,
      y2 = 205;
    G!.setColor(0).fillRect(x1, y1, x2, y2);
    G!.setColor(3);
    for (let k = 0; k < 3; k++) G!.drawRect(x1 + k, y1 + k, x2 - k, y2 - k);
    G!
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString('YOU WIN!!!', C.CX, 130);
    G!
      .setColor(2)
      .setFontMonofonto18()
      .drawString('Press left wheel to play again!', C.CX, 175);
  }

  function drawAll(): void {
    'ram';
    G!.clear();
    if (gameState === STATES.TITLE) drawTitleScreen();
    else drawPlayScreen();
    if (gameState === STATES.WIN) drawWinBox();
  }

  // --- Input ---

  function debounced(): boolean {
    const t = getTime();
    if (t - lastKnob < 0.03) return false;
    lastKnob = t;
    return true;
  }

  function changeDeck(step: number): void {
    deckIdx = (deckIdx + step + DECK_OPTS!.length) % DECK_OPTS!.length;
  }

  // Left wheel (Mk V: positive = up, 0 = press). Title: changes the deck.
  // Play: down grows the stack to pick up, otherwise moves between the top
  // row and the tableau.
  function onKnob1(dir: KnobDirection): void {
    'ram';
    if (!debounced()) return;
    if (!dir) return pressAction();
    if (gameState === STATES.TITLE) changeDeck(-dir);
    else if (gameState === STATES.PLAY) verticalMove(-dir);
    else return;
    Pip.knob1Click(dir);
    drawAll();
  }

  // Right wheel (positive = right). Title: changes the deck. Play: moves
  // left/right. Press does the same as the left wheel's.
  function onKnob2(dir: KnobDirection): void {
    'ram';
    if (!debounced()) return;
    if (!dir) return pressAction();
    if (gameState === STATES.TITLE) changeDeck(dir);
    else if (gameState === STATES.PLAY) moveHoriz(dir);
    else return;
    Pip.knob2Click(dir);
    drawAll();
  }

  // Torch button cycles brightness, like the other Mk V apps and games
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // --- Lifecycle ---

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
    stopWin();
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    tableau = stock = waste = winQueue = loadedDeckImg = DECK_OPTS = undefined;
    G = undefined;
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

  Pip.audioStop();
  initGame();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  g.clear();
  drawAll();
  // If the Pip-Boy goes to sleep, the game is unhooked here (the power button
  // restarts the Pip-Boy instead: see onPower).
  flipInterval = setInterval(() => {
    if (Pip.sleeping) unhook();
    else G!.flip();
  }, 50);
})();
