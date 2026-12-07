/*
 * CARAVAN - match renderer
 *
 * Draws the table on the shared 400x300 buffer: the status line, the
 * opponent's and the player's three caravans, the player's hand, the footer
 * and the action menus. It returns an array of functions (see
 * CaravanRenderer); most of them redraw only the part that changed.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanRendererApi,
): CaravanRenderer {
  // Left edge of each of the three caravans.
  const laneX = [12, 140, 268];
  const basePath = api[1];
  const g = api[2].g;
  let file: EspruinoFile | 0 = E.openFile(
    basePath + 'CARAVAN_GRAPHICS.bin',
    'r',
  );
  let suitData: string | 0 = '';
  if (file) {
    file.seek(10002);
    suitData = file.read(88) as string;
    if (file.close) file.close();
  }
  file = 0;
  // One small image per suit: spades, hearts, diamonds, clubs.
  let suitImages = [
    suitData.substr(0, 22),
    suitData.substr(22, 22),
    suitData.substr(44, 22),
    suitData.substr(66, 22),
  ];
  // Value of a caravan (kings double the number card they are on).
  function total(cards: CaravanCards): number {
    let value: number;
    let rank: number;
    let k = 0;
    let sum = 0;
    while (k < cards.length) {
      rank = cards[k] & 15;
      if (rank <= 10) {
        value = rank;
        k++;
        while (k < cards.length && (cards[k] & 15) > 10) {
          if ((cards[k] & 15) == 13) value <<= 1;
          k++;
        }
        sum += value;
      } else k++;
    }
    return sum;
  }
  // A two-pixel frame; `erase` draws it in the background colour.
  function drawFrame(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    erase: number,
  ): void {
    g.setColor(erase ? 0 : 3)
      .drawRect(x1, y1, x2, y2)
      .drawRect(x1 + 1, y1 + 1, x2 - 1, y2 - 1)
      .setColor(3);
  }
  // Bold 6x8 text. `align`: 0 centred on x, 1 ending at x, otherwise
  // starting at x.
  function drawText(
    text: string,
    x: number,
    y: number,
    size: number,
    align: number,
  ): void {
    const advance = 6 * size + 1;
    const width = text.length ? text.length * advance - 1 : 0;
    let charX =
      align === 0 ? x - Math.floor(width / 2) : align === 1 ? x - width : x;
    g.setFont('6x8', size).setFontAlign(-1, -1);
    for (let k = 0; k < text.length; k++) {
      g.drawString(text[k], charX, y).drawString(text[k], charX + 1, y);
      charX += advance;
    }
  }
  // The status line at the top; long messages are drawn narrower.
  function drawStatus(text: string): void {
    let charX: number;
    if (13 * text.length - 1 <= 330) drawText(text, 200, 10, 2, 0);
    else {
      charX = 200 - Math.floor((11 * text.length - 1) / 2);
      g.setFont('6x8', 2).setFontAlign(-1, -1);
      for (let k = 0; k < text.length; k++) {
        g.drawString(text[k], charX, 10);
        charX += 11;
      }
    }
  }
  // One card: `large` in the hand (53x49), small in a caravan (28x41).
  function drawCard(
    card: number,
    x: number,
    y: number,
    large: number,
    selected: number | boolean,
  ): void {
    const rank = card & 15;
    const suit = (card >> 4) & 3;
    const label =
      rank === 1
        ? 'A'
        : rank === 11
          ? 'J'
          : rank === 12
            ? 'Q'
            : rank === 13
              ? 'K'
              : rank === 14
                ? 'JK'
                : String(rank);
    const suitLetter =
      suit === 0 ? 'S' : suit === 1 ? 'H' : suit === 2 ? 'D' : 'C';
    if (large) {
      g.setColor(3)
        .drawRect(x, y, x + 52, y + 48)
        .drawRect(x + 1, y + 1, x + 51, y + 47)
        .setFont('6x8', 2)
        .drawString(label, x + 5, y + 4)
        .drawString(label, x + 6, y + 4);
      if (rank === 14) drawText('JOKER', x + 26, y + 26, 1, 0);
      else {
        if (suitImages[suit]) g.drawImage(suitImages[suit], x + 20, y + 20);
        g.setFont('6x8', 2).drawString(suitLetter, x + 37, y + 29);
      }
      if (selected) drawFrame(x - 3, y - 3, x + 55, y + 51, 0);
      return;
    }
    const labelX = x + (label.length > 1 ? 2 : 3);
    const clipRight = x + (label.length > 1 ? 25 : 16);
    g.setColor(3)
      .drawRect(x, y, x + 27, y + 40)
      .drawRect(x + 1, y + 1, x + 26, y + 39)
      .setClipRect(x + 1, y + 1, clipRight, y + 15)
      .setFont('6x8', 2)
      .drawString(label, labelX, y + 2)
      .setClipRect(0, 0, 399, 299);
    if (rank !== 14) {
      if (suitImages[suit]) g.drawImage(suitImages[suit], x + 8, y + 17);
      g.setFont('6x8', 1)
        .drawString(suitLetter, x + (suit === 0 ? 17 : 19), y + 30)
        .drawString(suitLetter, x + (suit === 0 ? 18 : 20), y + 30)
        .drawString(suitLetter, x + (suit === 0 ? 17 : 19), y + 31)
        .drawString(suitLetter, x + (suit === 0 ? 18 : 20), y + 31);
    } else g.setFont('6x8', 1).drawString('*', x + 11, y + 20);
  }
  // First of the five hand cards on screen (`override` >= 0 forces it).
  function handScroll(
    selected: number,
    count: number,
    override?: number,
  ): number {
    const maxFirst = count > 5 ? count - 5 : 0;
    let first =
      override !== undefined && override >= 0
        ? override
        : selected > 2
          ? selected - 2
          : 0;
    if (first > maxFirst) first = maxFirst;
    return first;
  }
  // One caravan with its total and up to four cards. `other` is the
  // opposing caravan and `target` the index of a targeted card (-1 none).
  function drawCaravan(
    cards: CaravanCards,
    other: CaravanCards,
    x: number,
    y: number,
    selected: number | boolean,
    target: number,
  ): void {
    let first: number;
    let maxFirst: number;
    let cardX: number;
    let sum = total(cards);
    let otherSum = other ? total(other) : -1;
    g.setColor(3).drawRect(x, y, x + 120, y + 63);
    drawText(String(sum), x + 114, y + 3, 2, 1);
    if (
      sum >= 21 &&
      sum <= 26 &&
      (otherSum < 21 || otherSum > 26 || sum > otherSum)
    )
      drawText('SOLD', x + 60, y + 7, 1, 0);
    else if (sum > 26) drawText('BUST', x + 60, y + 7, 1, 0);
    maxFirst = cards.length > 4 ? cards.length - 4 : 0;
    first = maxFirst;
    if (target >= 0) {
      first = target > 1 ? target - 1 : 0;
      if (first > maxFirst) first = maxFirst;
    }
    cardX = x + 4;
    for (let k = first; k < cards.length && k < first + 4; k++) {
      drawCard(cards[k], cardX, y + 19, 0, 0);
      if (k === target) drawFrame(cardX - 2, y + 17, cardX + 29, y + 61, 0);
      cardX += 28;
    }
    if (!cards.length) drawText('EMPTY', x + 60, y + 34, 1, 0);
    if (selected) drawFrame(x - 3, y - 3, x + 123, y + 66, 0);
  }
  function drawHand(state: CaravanRenderState): void {
    let first = handScroll(state[4], state[1].length, state[15]);
    let end = Math.min(first + 5, state[1].length);
    let x = 25;
    g.setColor(0).fillRect(0, 200, 399, 258).setColor(3);
    for (let k = first; k < end; k++) {
      drawCard(state[1][k], x, 205, 1, k === state[4] && state[16] !== 3);
      x += 74;
    }
  }
  // The bar in the footer that shows where the selected hand card is.
  function drawScrollbar(state: CaravanRenderState): void {
    const count = state[1].length;
    const left = 152;
    const right = 248;
    const y = 280;
    let thumbX: number;
    g.setColor(3)
      .drawLine(left, y, right, y)
      .drawLine(left, 278, left, 282)
      .drawLine(right, 278, right, 282);
    thumbX =
      count < 2
        ? left + Math.floor(37.5)
        : left + Math.floor((75 * state[4]) / (count - 1));
    g.fillRect(thumbX, 277, thumbX + 22 - 1, 283);
  }
  function drawFooter(state: CaravanRenderState): void {
    g.setColor(0)
      .fillRect(0, 259, 399, 299)
      .setColor(3)
      .drawLine(20, 260, 380, 260);
    drawText('HAND', 120, 276, 1, -1);
    drawScrollbar(state);
    drawText('Total Cards = ' + state[13], 372, 276, 1, 1);
    if (state[16] === 3) {
      drawText('L/R Scroll Tracks', 22, 264, 1, -1);
      drawText('Left Press Actions', 378, 264, 1, 1);
    } else if (state[16] === 1 || state[9] === 2) {
      drawText('L/R Target / Edge Back', 22, 264, 1, -1);
      drawText('Left Press Place', 378, 264, 1, 1);
    } else if (state[7] || state[9] === 1) {
      drawText('L/R Scroll Menu', 22, 264, 1, -1);
      drawText('Left Press Select', 378, 264, 1, 1);
    } else {
      drawText('L/R Scroll Cards', 22, 264, 1, -1);
      drawText('Left Press Actions', 378, 264, 1, 1);
    }
  }
  function drawMenuRow(
    label: string,
    row: number,
    selected: number | boolean,
  ): void {
    const y = 93 + 27 * row;
    g.setColor(0)
      .fillRect(88, y - 3, 312, y + 20)
      .setColor(3)
      .setFontAlign(0, -1);
    drawText(label, 200, y, 2, 0);
    if (selected) g.drawRect(92, y - 3, 308, y + 20);
    g.setFontAlign(-1, -1);
  }
  // The pop-up menu: card actions, track actions, or (`face`) the board a
  // face card is played on. With `previous` only the highlight is moved.
  function drawActionMenu(
    state: CaravanRenderState,
    face: number,
    previous?: number,
  ): void {
    const track = !face && state[7] === 2;
    function rowLabel(row: number): string {
      if (face)
        return row === 0
          ? 'Player Board'
          : row === 1
            ? 'Opponent Board'
            : 'Back';
      if (track) return row === 0 ? 'Disband Caravan' : 'Cancel';
      return row === 0 ? 'Play Card' : row === 1 ? 'Discard Card' : 'Cancel';
    }
    if (previous !== undefined) {
      drawMenuRow(rowLabel(previous), previous, 0);
      drawMenuRow(rowLabel(state[8]), state[8], 1);
      return;
    }
    g.setColor(0)
      .fillRect(82, 62, 318, 200)
      .setColor(3)
      .drawRect(82, 62, 318, 200)
      .drawRect(84, 64, 316, 198)
      .setFontAlign(0, -1);
    drawText(
      face ? 'TARGET BOARD' : track ? 'TRACK ACTION' : 'CARD ACTION',
      200,
      72,
      1,
      0,
    );
    if (face) {
      drawMenuRow('Player Board', 0, state[8] === 0);
      drawMenuRow('Opponent Board', 1, state[8] === 1);
      drawMenuRow('Back', 2, state[8] === 2);
    } else if (track) {
      drawMenuRow('Disband Caravan', 0, state[8] === 0);
      drawMenuRow('Cancel', 1, state[8] === 1);
    } else {
      drawMenuRow('Play Card', 0, state[8] === 0);
      drawMenuRow('Discard Card', 1, state[8] === 1);
      drawMenuRow('Cancel', 2, state[8] === 2);
    }
  }
  suitData = 0;
  return [
    function (state: CaravanRenderState): void {
      g.clear().setColor(3).drawLine(22, 27, 378, 27);
      drawStatus(state[14]);
      drawText(state[0], 14, 30, 2, -1);
      drawText('YOU', 14, 115, 2, -1);
      drawText('CPU CARAVANS', 386, 34, 1, 1);
      drawText('YOUR CARAVANS', 386, 119, 1, 1);
      for (let lane = 0; lane < 3; lane++) {
        drawCaravan(
          state[3][lane],
          state[2][lane],
          laneX[lane],
          48,
          0,
          state[9] === 2 && state[10] === 1 && lane === state[11]
            ? state[12]
            : -1,
        );
        drawCaravan(
          state[2][lane],
          state[3][lane],
          laneX[lane],
          133,
          !state[6] && !state[9] && state[16] && lane === state[5],
          state[9] === 2 && state[10] === 0 && lane === state[11]
            ? state[12]
            : -1,
        );
      }
      drawHand(state);
      drawFooter(state);
      if (state[7]) drawActionMenu(state, 0);
      else if (state[9] === 1) drawActionMenu(state, 1);
    },
    function (state: CaravanRenderState, previous: number): void {
      const count = state[1].length;
      const previousFirst = handScroll(previous, count, state[15]);
      const first = handScroll(state[4], count, state[15]);
      let x: number;
      if (previousFirst !== first) {
        drawHand(state);
        g.setColor(0).fillRect(150, 276, 250, 284).setColor(3);
        drawScrollbar(state);
        return;
      }
      if (
        previous >= previousFirst &&
        previous < previousFirst + 5 &&
        previous < count
      ) {
        x = 25 + 74 * (previous - previousFirst);
        drawFrame(x - 3, 202, x + 55, 256, 1);
      }
      if (state[4] >= first && state[4] < first + 5 && state[4] < count) {
        x = 25 + 74 * (state[4] - first);
        drawFrame(x - 3, 202, x + 55, 256, 0);
      }
      g.setColor(0).fillRect(150, 276, 250, 284).setColor(3);
      drawScrollbar(state);
    },
    function (state: CaravanRenderState, previous: number): void {
      let x: number;
      if (previous >= 0 && previous < 3) {
        x = laneX[previous];
        drawFrame(x - 3, 130, x + 123, 199, 1);
      }
      if (state[16] && state[5] >= 0 && state[5] < 3) {
        x = laneX[state[5]];
        drawFrame(x - 3, 130, x + 123, 199, 0);
      }
    },
    function (state: CaravanRenderState): void {
      g.setColor(0).fillRect(12, 8, 388, 26).setColor(3);
      drawStatus(state[14]);
      g.drawLine(22, 27, 378, 27);
    },
    drawActionMenu,
    function (state: CaravanRenderState, previousLane: number): void {
      const y = state[10] ? 48 : 133;
      let x: number;
      let cards: CaravanCards;
      if (previousLane >= 0 && previousLane < 3) {
        x = laneX[previousLane];
        cards = state[10] ? state[3][previousLane] : state[2][previousLane];
        g.setColor(0)
          .fillRect(x - 3, y - 3, x + 123, y + 66)
          .setColor(3);
        drawCaravan(
          cards,
          state[10] ? state[2][previousLane] : state[3][previousLane],
          x,
          y,
          0,
          previousLane === state[11] ? state[12] : -1,
        );
      }
      if (previousLane !== state[11]) {
        x = laneX[state[11]];
        cards = state[10] ? state[3][state[11]] : state[2][state[11]];
        g.setColor(0)
          .fillRect(x - 3, y - 3, x + 123, y + 66)
          .setColor(3);
        drawCaravan(
          cards,
          state[10] ? state[2][state[11]] : state[3][state[11]],
          x,
          y,
          0,
          state[12],
        );
      }
    },
    function (): void {
      suitImages = [];
    },
  ];
};
