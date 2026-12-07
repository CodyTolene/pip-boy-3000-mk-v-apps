/*
 * CARAVAN - bet and deck menu
 *
 * Opened by "Play Caravan": choose the bet (Auto-Match, Raise, Accept), then
 * confirm the deck. When either side has fewer than 10 bottle caps the only
 * choice is to reset both bankrolls.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanPlayMenuApi,
): CaravanDisposable {
  const ui = api.ui;
  const g = ui.g;
  // 1 bet, 2 build deck, 5 reset dialog.
  let screen = 1;
  let selection = 0;
  let ante = api.ante === undefined ? 50 : api.ante;
  let funds = api.funds === undefined ? 500 : api.funds;
  let opponentFunds = api.opponentFunds === undefined ? 500 : api.opponentFunds;
  let opponent = api.opponent || 'Ringo';
  let closed = 0;
  function rowY(row: number): number {
    return 76 + 34 * row;
  }
  function drawTitle(title: string): void {
    g.clear()
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(0, -1)
      .drawString(title, 200, 10)
      .drawLine(16, 32, 384, 32)
      .setFontAlign(-1, -1);
  }
  function drawRow(label: string, row: number, selected: boolean): void {
    const y = rowY(row);
    g.setColor(3).drawString(label, 36, y);
    if (selected) g.drawRect(22, y - 5, 378, y + 23);
  }
  // A full-width boxed line, used when one side is out of bottle caps.
  function drawNotice(label: string, row: number): void {
    const y = rowY(row);
    g.setColor(3)
      .drawString(label, 26, y)
      .drawRect(18, y - 5, 383, y + 23);
  }
  // The highest bet both sides can afford.
  function maxBet(): number {
    return funds < opponentFunds ? funds : opponentFunds;
  }
  function drawBet(): void {
    if (funds < 10 || opponentFunds < 10) {
      ante = 0;
      selection = 0;
    } else if (selection < 0 || selection > 3) selection = 0;
    drawTitle('CARAVAN - BET');
    g.drawRect(18, 44, 382, 128);
    g.setColor(3)
      .drawString(opponent + "'s Current Ante: " + opponentFunds, 30, 54)
      .drawString('Your Current Ante: ' + ante, 30, 78)
      .drawString('Your Total Funds: ' + funds, 30, 102);
    if (funds < 10)
      drawNotice('Not enough bottle caps to play...CLICK HERE!', 3);
    else if (opponentFunds < 10)
      drawNotice('Opponent has no bottle caps...CLICK HERE!', 3);
    else {
      drawRow('Auto-Match', 2, selection === 0);
      drawRow('Raise', 3, selection === 1);
      drawRow('Accept', 4, selection === 2);
      drawRow('Exit', 5, selection === 3);
    }
  }
  function drawDeck(): void {
    if (selection < 0 || selection > 1) selection = 0;
    drawTitle('CARAVAN - BUILD DECK');
    g.drawRect(18, 44, 382, 116)
      .drawString('Cards in Deck: 54', 30, 56)
      .drawString('Total Cards: 54', 30, 82)
      .drawString('Caravan Deck', 270, 56);
    drawRow('Play Caravan', 3, selection === 0);
    drawRow('< Back', 4, selection === 1);
  }
  function drawResetDialog(): void {
    g.setColor(0)
      .fillRect(58, 62, 342, 192)
      .setColor(3)
      .drawRect(58, 62, 342, 192)
      .setFontMonofonto16()
      .setFontAlign(0, -1)
      .drawString('RESET', 200, 74)
      .drawLine(78, 100, 322, 100)
      .drawString('Reset Total Ante', 200, 130)
      .setFontAlign(-1, -1)
      .drawRect(92, 123, 308, 157);
  }
  // Closes the menu and hands the session state to `handler`.
  function leave(handler: CaravanSessionCallback | 0 | undefined): void {
    const state = {
      ante: ante,
      funds: funds,
      opponentFunds: opponentFunds,
      opponent: opponent,
    };
    const callback = handler;
    ui.input();
    closed = 1;
    api.onStartGame = 0;
    api.onBack = 0;
    if (callback) callback(state);
  }
  function onKnob(dir: KnobDirection): void {
    let rows;
    if (closed) return;
    if (dir) {
      rows =
        screen === 1
          ? funds < 10 || opponentFunds < 10
            ? 1
            : 4
          : screen === 2
            ? 2
            : 1;
      selection += dir > 0 ? 1 : -1;
      if (selection < 0) selection = rows - 1;
      if (selection >= rows) selection = 0;
      ui.snd(0);
      if (screen === 1) drawBet();
      else if (screen === 2) drawDeck();
      return;
    }
    if (!(screen === 2 && selection === 0)) ui.snd(1);
    if (screen === 5) {
      funds = 500;
      opponentFunds = 500;
      ante = Math.min(50, maxBet());
      screen = 1;
      selection = 0;
      drawBet();
      return;
    }
    if (screen === 1) {
      if (funds < 10 || opponentFunds < 10) {
        screen = 5;
        selection = 0;
        drawBet();
        drawResetDialog();
        return;
      }
      if (selection === 0) ante = Math.min(50, maxBet());
      else if (selection === 1) {
        if (ante >= maxBet()) ante = 10;
        else {
          ante += 10;
          if (ante > maxBet()) ante = maxBet();
        }
      } else if (selection === 2) {
        if (ante < 10 || ante > maxBet()) {
          drawBet();
          return;
        }
        screen = 2;
        selection = 0;
        drawDeck();
        return;
      } else {
        leave(api.onBack);
        return;
      }
      drawBet();
      return;
    }
    if (screen === 2) {
      if (selection === 0) {
        leave(api.onStartGame);
        return;
      }
      screen = 1;
      selection = 2;
      drawBet();
    }
  }
  ui.input(onKnob, function (dir: KnobDirection): void {
    if (dir) onKnob(dir);
  });
  drawBet();
  return {
    remove: function (): void {
      if (!closed) {
        closed = 1;
        ui.input();
        api.onStartGame = 0;
        api.onBack = 0;
      }
    },
  };
};
