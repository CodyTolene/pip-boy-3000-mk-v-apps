// =============================================================================
//  Name: Poker
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Poker-3000a
//  Pip-Boy 3000 Mk V port of the Poker 3000a holotape.
// =============================================================================

// 5 Card Draw / 7 Card Draw, single player vs. dealer.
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

  const C = {
    START_CHIPS: 500,
    MIN_BET: 10,
    BET_STEP: 10,
    CARD_W: 42,
    CARD_H: 60,
    CARD_SPACING: 52,
    // Layout, kept 8px inside the display so the screen bezel doesn't cover it
    CX: 200,
    TOP_Y: 20, // CHIPS / BET row
    MODE_Y: 44, // game mode title
    DEALER_Y: 78, // top of the dealer's cards
    PLAYER_Y: 164, // top of your cards
    LINE1_Y: 259, // result line
    LINE2_Y: 281, // bottom line: DRAW button, hints
  };
  const STATES = { TITLE: 0, BET: 1, DRAW: 2, RESULT: 3 };
  const MODES = ['5 CARD DRAW', '7 CARD DRAW'];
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
  const SUITS = ['C', 'D', 'H', 'S'];
  const CATS = [
    '',
    'HIGH CARD',
    'PAIR',
    'TWO PAIR',
    'TRIPS',
    'STRAIGHT',
    'FLUSH',
    'FULL HOUSE',
    'QUADS',
    'STR8 FLUSH',
  ];

  let deck: PokerDeck | undefined,
    chips: number,
    bet: number,
    mode: number,
    cursor: number,
    playerHand: number[] | undefined,
    dealerHand: number[] | undefined,
    discardMarks: boolean[] | undefined;
  let gameState: number,
    result: string,
    pCat: number,
    dCat: number,
    flipInterval: number | undefined;
  let lastKnob = 0;

  function getHandSize(m: number): number {
    return m === 1 ? 7 : 5;
  }

  function rnd(n: number): number {
    return Math.floor(Math.random() * n);
  }

  // --- Deck & cards ---
  // Cards are ints 0-51: rank = c % 13 (0=A..12=K), suit = (c/13)|0.

  function buildDeck(): PokerDeck {
    const d = new Uint8Array(52);
    for (let i = 0; i < 52; i++) d[i] = i;
    for (let i = 51; i > 0; i--) {
      const j = rnd(i + 1),
        t = d[i];
      d[i] = d[j];
      d[j] = t;
    }
    return { cards: d, left: 52 };
  }

  function dealOneCard(): number {
    if (!deck!.left) deck = buildDeck();
    return deck!.cards[--deck!.left];
  }

  function rankIdx(c: number): number {
    return c % 13;
  }
  function suitIdx(c: number): number {
    return (c / 13) | 0;
  }
  function rankVal(c: number): number {
    const r = rankIdx(c);
    return r === 0 ? 14 : r + 1;
  }

  // --- Hand evaluation ---
  // Score = [category, k0..k4] compared in order. 9 = straight flush ...
  // 1 = high card.
  const cnt = new Uint8Array(15); // how many of each rank (2-14)

  function scoreHand(cards: number[]): number[] {
    const ranks: number[] = [];
    let i: number;
    const s0 = suitIdx(cards[0]);
    let flush = true;
    for (i = 0; i < 5; i++) {
      ranks.push(rankVal(cards[i]));
      if (suitIdx(cards[i]) !== s0) flush = false;
    }
    ranks.sort((a, b) => b - a);

    // Straight (an ace can also play low: A-2-3-4-5)
    let straight = false,
      high = 0;
    cnt.fill(0);
    for (i = 0; i < 5; i++) cnt[ranks[i]]++;
    let uniq = 0;
    for (i = 2; i < 15; i++) if (cnt[i]) uniq++;
    if (uniq === 5) {
      if (ranks[0] - ranks[4] === 4) {
        straight = true;
        high = ranks[0];
      } else if (ranks[0] === 14 && ranks[1] === 5) {
        straight = true;
        high = 5;
      }
    }

    // Rank groups, biggest group first, then highest rank first
    const groups: number[] = []; // [rank, count] pairs, flattened
    for (let n = 4; n >= 1; n--)
      for (i = 14; i >= 2; i--) if (cnt[i] === n) groups.push(i, n);
    const g = (k: number): number => groups[k * 2],
      gn = (k: number): number => groups[k * 2 + 1];

    let cat: number,
      k0 = 0,
      k1 = 0,
      k2 = 0,
      k3 = 0,
      k4 = 0;
    if (straight && flush) {
      cat = 9;
      k0 = high;
    } else if (gn(0) === 4) {
      cat = 8;
      k0 = g(0);
      k1 = g(1);
    } else if (gn(0) === 3 && gn(1) === 2) {
      cat = 7;
      k0 = g(0);
      k1 = g(1);
    } else if (flush) {
      cat = 6;
      k0 = ranks[0];
      k1 = ranks[1];
      k2 = ranks[2];
      k3 = ranks[3];
      k4 = ranks[4];
    } else if (straight) {
      cat = 5;
      k0 = high;
    } else if (gn(0) === 3) {
      cat = 4;
      k0 = g(0);
      k1 = g(1);
      k2 = g(2);
    } else if (gn(0) === 2 && gn(1) === 2) {
      cat = 3;
      k0 = g(0);
      k1 = g(1);
      k2 = g(2);
    } else if (gn(0) === 2) {
      cat = 2;
      k0 = g(0);
      k1 = g(1);
      k2 = g(2);
      k3 = g(3);
    } else {
      cat = 1;
      k0 = ranks[0];
      k1 = ranks[1];
      k2 = ranks[2];
      k3 = ranks[3];
      k4 = ranks[4];
    }
    return [cat, k0, k1, k2, k3, k4];
  }

  function cmpScore(a: number[], b: number[]): number {
    for (let i = 0; i < 6; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  }

  // Best 5 of the hand (all 21 ways of leaving out 2 cards in 7 card draw)
  function bestScore(hand: number[]): number[] {
    if (hand.length === 5) return scoreHand(hand);
    let best: number[] | undefined;
    const sub = [0, 0, 0, 0, 0];
    for (let x = 0; x < 7; x++)
      for (let y = x + 1; y < 7; y++) {
        let k = 0;
        for (let i = 0; i < 7; i++) if (i !== x && i !== y) sub[k++] = hand[i];
        const s = scoreHand(sub);
        if (!best || cmpScore(s, best) > 0) best = s;
      }
    return best!;
  }

  // Simple dealer strategy: keep any paired rank, keep unpaired J/Q/K/A,
  // redraw the rest.
  function dealerDiscards(hand: number[]): boolean[] {
    let i: number;
    cnt.fill(0);
    for (i = 0; i < hand.length; i++) cnt[rankVal(hand[i])]++;
    const marks: boolean[] = [];
    for (i = 0; i < hand.length; i++) {
      const r = rankVal(hand[i]);
      marks.push(cnt[r] < 2 && r < 11);
    }
    return marks;
  }

  function applyDraw(hand: number[], marks: boolean[]): void {
    for (let i = 0; i < hand.length; i++) if (marks[i]) hand[i] = dealOneCard();
  }

  // --- Game logic ---

  function initGame(): void {
    chips = C.START_CHIPS;
    mode = 0;
    cursor = 0;
    playerHand = [];
    dealerHand = [];
    result = '';
    gameState = STATES.TITLE;
  }

  function startBet(): void {
    bet = C.MIN_BET;
    cursor = 0;
    gameState = STATES.BET;
  }

  function backToTitle(): void {
    cursor = mode;
    gameState = STATES.TITLE;
  }

  function dealHands(): void {
    deck = buildDeck();
    const n = getHandSize(mode);
    playerHand = [];
    dealerHand = [];
    discardMarks = [];
    for (let i = 0; i < n; i++) playerHand!.push(dealOneCard());
    for (let i = 0; i < n; i++) dealerHand!.push(dealOneCard());
    for (let i = 0; i < n; i++) discardMarks!.push(false);
    cursor = 0;
    gameState = STATES.DRAW;
  }

  function confirmDraw(): void {
    applyDraw(playerHand!, discardMarks!);
    applyDraw(dealerHand!, dealerDiscards(dealerHand!));
    resolveShowdown();
  }

  function resolveShowdown(): void {
    const pScore = bestScore(playerHand!),
      dScore = bestScore(dealerHand!);
    pCat = pScore[0];
    dCat = dScore[0];
    const cmp = cmpScore(pScore, dScore);
    if (cmp > 0) {
      result = 'YOU WIN - ' + CATS[pCat];
      chips += bet;
    } else if (cmp < 0) {
      result = 'DEALER WINS - ' + CATS[dCat];
      chips -= bet;
    } else result = 'PUSH - ' + CATS[pCat];
    if (chips <= 0) {
      chips = 0;
      result += ' - BROKE!';
    }
    deck = undefined; // freed until the next deal
    gameState = STATES.RESULT;
  }

  // --- Drawing ---

  // Left edge of a hand, centred on the screen
  function handX(n: number): number {
    return C.CX - ((n - 1) * C.CARD_SPACING + C.CARD_W) / 2;
  }

  function drawCardAt(
    card: number,
    x: number,
    y: number,
    hidden: boolean,
  ): void {
    G!.setColor(2).fillRect(x, y, x + C.CARD_W, y + C.CARD_H);
    G!.setColor(1).drawRect(x, y, x + C.CARD_W, y + C.CARD_H);
    G!.setColor(0).setFontMonofonto23().setFontAlign(0, 0);
    if (hidden) {
      G!.drawString('?', x + C.CARD_W / 2, y + C.CARD_H / 2);
      return;
    }
    G!.drawString(RANKS[rankIdx(card)], x + C.CARD_W / 2, y + C.CARD_H / 2);
    G!
      .setFontMonofonto18()
      .setFontAlign(1, 1)
      .drawString(SUITS[suitIdx(card)], x + C.CARD_W - 2, y + C.CARD_H + 3);
  }

  function drawHand(hand: number[], y: number, hideAll: boolean): void {
    const x0 = handX(hand.length);
    for (let i = 0; i < hand.length; i++)
      drawCardAt(hand[i], x0 + i * C.CARD_SPACING, y, hideAll);
  }

  // Suit vector art - each built from filled circles + a polygon point/stem
  function drawHeart(cx: number, cy: number, r: number): void {
    G!.fillCircle(cx - r * 0.5, cy - r * 0.3, r * 0.5);
    G!.fillCircle(cx + r * 0.5, cy - r * 0.3, r * 0.5);
    G!.fillPoly([cx - r, cy - r * 0.1, cx + r, cy - r * 0.1, cx, cy + r]);
  }

  function drawSpade(cx: number, cy: number, r: number): void {
    G!.fillCircle(cx - r * 0.5, cy + r * 0.3, r * 0.5);
    G!.fillCircle(cx + r * 0.5, cy + r * 0.3, r * 0.5);
    G!.fillPoly([cx - r, cy + r * 0.1, cx + r, cy + r * 0.1, cx, cy - r]);
    G!.fillPoly([
      cx - r * 0.3,
      cy + r * 0.3,
      cx + r * 0.3,
      cy + r * 0.3,
      cx,
      cy + r * 1.15,
    ]);
  }

  function drawDiamond(cx: number, cy: number, r: number): void {
    G!.fillPoly([cx, cy - r, cx + r * 0.65, cy, cx, cy + r, cx - r * 0.65, cy]);
  }

  function drawClub(cx: number, cy: number, r: number): void {
    G!.fillCircle(cx, cy - r * 0.45, r * 0.5);
    G!.fillCircle(cx - r * 0.45, cy + r * 0.15, r * 0.5);
    G!.fillCircle(cx + r * 0.45, cy + r * 0.15, r * 0.5);
    G!.fillPoly([
      cx - r * 0.3,
      cy + r * 0.15,
      cx + r * 0.3,
      cy + r * 0.15,
      cx,
      cy + r * 1.1,
    ]);
  }

  // Menu option with a dim bar behind it when selected
  function option(
    label: string,
    y: number,
    half: number,
    sel: boolean,
    font16?: number,
  ): void {
    if (sel)
      G!.setColor(1).fillRect(C.CX - 100, y - half, C.CX + 100, y + half);
    G!.setColor(3);
    if (font16) G!.setFontMonofonto16();
    else G!.setFontMonofonto18();
    G!.setFontAlign(0, 0).drawString(label, C.CX, y + 1);
  }

  function hint(s: string): void {
    G!
      .setColor(2)
      .setFontMonofonto16()
      .setFontAlign(0, 0)
      .drawString(s, C.CX, C.LINE2_Y);
  }

  // CHIPS on the left, BET on the right
  function topRow(
    chipsCol: number,
    chipsBig: boolean,
    betCol: number,
    betBig: boolean,
  ): void {
    G!.setColor(chipsCol);
    if (chipsBig) G!.setFontMonofonto18();
    else G!.setFontMonofonto16();
    G!.setFontAlign(-1, 0).drawString('CHIPS: ' + chips, 36, C.TOP_Y);
    G!.setColor(betCol);
    if (betBig) G!.setFontMonofonto18();
    else G!.setFontMonofonto16();
    G!.setFontAlign(1, 0).drawString('BET: ' + bet, 364, C.TOP_Y);
  }

  function modeTitle(y: number): void {
    G!
      .setColor(3)
      .setFontMonofonto23()
      .setFontAlign(0, 0)
      .drawString(MODES[mode], C.CX, y);
  }

  function label(s: string, n: number, y: number): void {
    G!
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(-1, 0)
      .drawString(s, handX(n), y);
  }

  function drawTitleScreen(): void {
    G!.setColor(2);
    drawSpade(60, 80, 25);
    drawHeart(340, 80, 25);
    drawDiamond(60, 215, 25);
    drawClub(340, 215, 25);
    G!
      .setColor(3)
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString('POKER', C.CX, 90);
    for (let i = 0; i < 2; i++)
      option(MODES[i], 165 + i * 45, 12, i === cursor);
    hint('Left wheel to select game mode');
  }

  function drawBetScreen(): void {
    topRow(2, false, 3, true);
    modeTitle(52);
    G!
      .setColor(3)
      .setFontMonofonto28()
      .setFontAlign(0, 0)
      .drawString('RIGHT WHEEL TO', C.CX, 102)
      .drawString('PLACE YOUR BET!', C.CX, 136);
    const opts = [
      chips <= 0 ? 'PRESS TO RESTART' : 'PRESS TO PLAY',
      'CHANGE GAME',
    ];
    for (let i = 0; i < 2; i++)
      option(opts[i], 192 + i * 42, 14, i === cursor, 1);
    hint('Left wheel to select');
  }

  function drawDrawScreen(): void {
    const n = getHandSize(mode),
      x0 = handX(n);
    topRow(3, false, 3, false);
    modeTitle(C.MODE_Y);
    label('DEALER', n, 66);
    drawHand(dealerHand!, C.DEALER_Y, true);
    label('YOUR HAND', n, 152);
    drawHand(playerHand!, C.PLAYER_Y, false);
    G!.setFontMonofonto16().setFontAlign(0, 0);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * C.CARD_SPACING;
      if (i === cursor)
        G!.setColor(3).drawRect(x - 2, C.PLAYER_Y - 2, x + C.CARD_W + 2, 246);
      G!
        .setColor(discardMarks![i] ? 2 : 3)
        .drawString(discardMarks![i] ? 'DISC' : 'HOLD', x + C.CARD_W / 2, 236);
    }
    if (cursor === n)
      G!
        .setColor(1)
        .fillRect(C.CX - 50, C.LINE2_Y - 9, C.CX + 50, C.LINE2_Y + 9);
    G!
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(0, 0)
      .drawString('DRAW', C.CX, C.LINE2_Y + 1);
  }

  function drawResultScreen(): void {
    const n = getHandSize(mode);
    topRow(3, true, 2, false);
    label('DEALER - ' + CATS[dCat], n, 66);
    drawHand(dealerHand!, C.DEALER_Y, false);
    label('YOU - ' + CATS[pCat], n, 152);
    drawHand(playerHand!, C.PLAYER_Y, false);
    G!
      .setColor(3)
      .setFontMonofonto18()
      .setFontAlign(0, 0)
      .drawString(result, C.CX, C.LINE1_Y);
    hint('PRESS TO CONTINUE');
  }

  function drawAll(): void {
    'ram';
    G!.clear();
    if (gameState === STATES.TITLE) drawTitleScreen();
    else if (gameState === STATES.BET) drawBetScreen();
    else if (gameState === STATES.DRAW) drawDrawScreen();
    else drawResultScreen();
  }

  // --- Input ---
  // Title screen: left wheel moves the mode selector, press chooses it.
  // Betting: left wheel moves the PLAY / CHANGE GAME selector, press
  // confirms it (deal, or back to the title screen); right wheel changes
  // the bet.
  // Draw phase: either wheel moves across the cards one at a time, wrapping
  // to the DRAW button past the far left or right card; either wheel's
  // press toggles hold/discard on the selected card, or draws once the
  // cursor is on the DRAW button.

  function sndOK(): void {
    Pip.audioStartVar(Pip.audioBuiltin('OK'));
  }

  function debounced(): boolean {
    const t = getTime();
    if (t - lastKnob < 0.03) return false;
    lastKnob = t;
    return true;
  }

  function drawPress(): void {
    const n = getHandSize(mode);
    if (cursor < n) discardMarks![cursor] = !discardMarks![cursor];
    else confirmDraw();
  }

  function moveCards(step: number): void {
    const n = getHandSize(mode);
    cursor = (cursor + step + n + 1) % (n + 1);
  }

  // Left wheel (Mk V: positive = up, 0 = press)
  function onKnob1(dir: KnobDirection): void {
    'ram';
    if (!debounced()) return;
    if (dir) {
      // Down moves to the next option or card, as on the 3000a
      if (gameState === STATES.TITLE || gameState === STATES.BET)
        cursor = E.clip(cursor - dir, 0, 1);
      else if (gameState === STATES.DRAW) moveCards(-dir);
      else return;
      Pip.knob1Click(dir);
      return drawAll();
    }
    if (gameState === STATES.TITLE) {
      mode = cursor;
      startBet();
    } else if (gameState === STATES.BET) {
      if (cursor === 1) backToTitle();
      else if (chips <= 0) {
        chips = C.START_CHIPS;
        bet = C.MIN_BET;
      } else dealHands();
    } else if (gameState === STATES.DRAW) drawPress();
    else startBet();
    sndOK();
    drawAll();
  }

  // Right wheel (positive = right). Betting: changes the bet (no press
  // action). Draw phase: same as the left wheel.
  function onKnob2(dir: KnobDirection): void {
    'ram';
    if (!debounced()) return;
    if (dir) {
      if (gameState === STATES.BET)
        bet = Math.min(chips, Math.max(C.MIN_BET, bet + dir * C.BET_STEP));
      else if (gameState === STATES.DRAW) moveCards(dir);
      else return;
      Pip.knob2Click(dir);
      return drawAll();
    }
    if (gameState === STATES.DRAW) {
      drawPress();
      sndOK();
      drawAll();
    }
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
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    deck = playerHand = dealerHand = discardMarks = G = undefined;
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
