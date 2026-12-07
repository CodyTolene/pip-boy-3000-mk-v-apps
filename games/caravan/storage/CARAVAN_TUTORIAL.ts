/*
 * CARAVAN - tutorial
 *
 * Eighteen pages of how to play. Either wheel turns the pages; a press of the
 * left wheel goes on to the next page and, on the last one, back to the menu.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanToolApi,
): CaravanNamedModule {
  const ui = api.ui;
  const g = ui.g;
  // Pages are separated by '~', a page's title ends at '^' and its lines are
  // separated by '|'.
  const text =
    "STARTING HAND^Start with 8 cards.|All 3 caravans begin empty.|Opening: play A-10 once|into EACH empty caravan.~CHOOSE A CARAVAN^After choosing Play Card,|turn EITHER wheel.|Choose one of 3 caravans.|LEFT press places the card.~CURRENT SCROLLING^Turn EITHER wheel through your hand.|From card 1, turn UP/LEFT -> tracks.|Scroll all 3 caravan tracks.|Past track 3 -> cards again.~OPENING RULE^Only A-10 may open a caravan.|Play one number into each first.|Occupied opening lane = INVALID.|Discard/redraw is allowed.~ACE^Ace is worth 1 point.|It counts as a number card.|It can open an empty caravan.~KING^Attach King to any number card.|It doubles that card's value.|Kings can target either board.~QUEEN^Attach Queen to a number card.|On the lead card it changes suit|and reverses caravan direction.~JACK^Attach Jack to any number card.|It removes that number card|and all face cards attached to it.|Jacks can target either board.~JOKER^Joker on Ace removes its suit.|Joker on 2-10 removes that rank.|Jokers can target either board.~CARD ACTION^Select a card in your hand.|LEFT press opens its action menu.|Choose Play Card, Discard,|or Cancel with either wheel.~DISCARD CARD^Choose Discard Card to throw away|the selected card and redraw.|LEFT press confirms the action.~TRACK ACTION^From card 1, scroll UP/LEFT to tracks.|Scroll among all 3 caravan tracks.|LEFT press: Disband / Cancel.|Past track 3 returns to hand.~FACE CARD TARGETING^Play a face card, then choose|YOUR board or the opponent board.|Either wheel scrolls targets.|LEFT press places the face card.~SOLD AND WINNING^A caravan total of 21-26 is SOLD.|Higher SOLD total wins that lane.|Win at least 2 of the 3 lanes.|Equal totals remain tied.~DECK EXHAUSTION^If your deck AND hand are empty,|you lose unless that last move|already won the match.~CURRENT END FLOW^Bet: Auto-Match / Raise / Accept.|Win: music fades, then Game Over Win.|Results follows the win sound.|Cap animation follows cap audio.~ZERO-CAP STATES^You at 0: Not enough caps...CLICK HERE!|Opponent at 0: GET OUT! then menu.|Next Play says opponent has no caps.|CLICK HERE resets both bankrolls.~TUTORIAL COMPLETE^Current scrolling, face cards,|Results flow, and zero-cap states|are covered. Deals are randomized.|LEFT press returns to Caravan.";
  let page = 0;
  let closed = 0;
  function drawPage(): void {
    let start = 0;
    let end = 0;
    let titleEnd = 0;
    let lineEnd = 0;
    let line = 0;
    let body = '';
    for (let skipped = 0; skipped < page; skipped++)
      start = text.indexOf('~', start) + 1;
    end = text.indexOf('~', start);
    if (end < 0) end = 2271;
    body = text.substring(start, end);
    titleEnd = body.indexOf('^');
    g.clear()
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(0, -1)
      .drawString('CARAVAN - TUTORIAL', 200, 10)
      .drawLine(16, 32, 384, 32);
    if (g.setFontMonofonto14) g.setFontMonofonto14();
    g.drawString('PAGE ' + (page + 1) + ' / 18', 200, 38)
      .setFontMonofonto23()
      .drawString(body.substring(0, titleEnd), 200, 56)
      .drawLine(40, 86, 360, 86)
      .setFontMonofonto16()
      .setFontAlign(-1, -1);
    start = titleEnd + 1;
    while (start <= body.length && line < 6) {
      lineEnd = body.indexOf('|', start);
      if (lineEnd < 0) lineEnd = body.length;
      g.drawString(body.substring(start, lineEnd), 28, 96 + 26 * line);
      line++;
      if (lineEnd >= body.length) break;
      start = lineEnd + 1;
    }
    g.setFont('6x8', 1)
      .setFontAlign(0, -1)
      .drawLine(40, 262, 360, 262)
      .drawString(
        page === 17
          ? 'LEFT PRESS: RETURN     TURN: REVIEW'
          : 'LEFT PRESS: CONTINUE     TURN: REVIEW',
        200,
        270,
      )
      .setFontMonofonto16()
      .setFontAlign(-1, -1);
    g.flip();
    body = '';
    process.memory(true);
  }
  function turnPage(dir: KnobDirection): void {
    const previous = page;
    page += dir > 0 ? 1 : -1;
    if (page < 0) page = 17;
    if (page > 17) page = 0;
    if (page !== previous) {
      ui.snd(0);
      drawPage();
    }
  }
  drawPage();
  ui.input(
    function (dir: KnobDirection): void {
      if (closed) return;
      if (dir) turnPage(dir);
      else {
        ui.snd(1);
        if (page !== 17) {
          page++;
          drawPage();
        } else if (!closed) {
          closed = 1;
          ui.input();
          if (api.onExit) api.onExit();
        }
      }
    },
    function (dir: KnobDirection): void {
      if (!closed && dir) turnPage(dir);
    },
  );
  return {
    id: 'CARAVANDEMO',
    remove: function (): void {
      if (!closed) {
        closed = 1;
        ui.input();
      }
    },
  };
};
