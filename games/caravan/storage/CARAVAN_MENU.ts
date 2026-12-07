/*
 * CARAVAN - main menu
 *
 * Play Caravan (opens the bet menu), Tutorial, Rules / Controls, Volume
 * Adjustment and Back. Before a match starts the music file is patched to
 * the chosen volume if that has changed (CARAVAN_VOLUME_APPLY).
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanMenuApi,
): CaravanDisposable {
  const ui = api.ui;
  const g = ui.g;
  const fs = api.fs;
  const basePath = api.basePath;
  function randomOpponent(): string {
    const names =
      'Cliff Briscoe|Dale Barton|Amb. Dennis Crocker|Isaac|Private Jake Erwin|Johnson Nash|Jules|Keith|Lacey|Little Buster|Quartermaster Mayes|No-bark Noonan|Ringo|Jed Masterson'.split(
        '|',
      );
    return names[(Date.now() >>> 0) % names.length];
  }
  let selection = api.menuSelection || 0;
  // 1 while the Rules / Controls page is shown.
  let screen = 0;
  // 1 once the menu has handed over to something else.
  let closed = 0;
  let playMenu: CaravanDisposable | 0 = 0;
  let volumeApply: CaravanVolumeApplyModule | 0 = 0;
  let ante = api.ante === undefined ? 50 : api.ante;
  let funds = api.funds === undefined ? 500 : api.funds;
  let opponentFunds = api.opponentFunds === undefined ? 500 : api.opponentFunds;
  let opponent = api.opponent || randomOpponent();
  function setState(state?: Partial<CaravanSessionState>): void {
    if (state) {
      if (state.ante !== undefined) ante = state.ante;
      if (state.funds !== undefined) funds = state.funds;
      if (state.opponentFunds !== undefined)
        opponentFunds = state.opponentFunds;
      if (state.opponent) opponent = state.opponent;
    }
  }
  function getState(): CaravanSessionState {
    return {
      ante: ante,
      funds: funds,
      opponentFunds: opponentFunds,
      opponent: opponent,
    };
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
  function rowY(row: number): number {
    return 104 + 34 * row;
  }
  function drawRow(label: string, row: number, selected: boolean): void {
    const y = rowY(row);
    g.setColor(3).drawString(label, 36, y);
    if (selected) g.drawRect(22, y - 5, 378, y + 23);
  }
  function drawMenu(): void {
    if (selection < 0 || selection > 4) selection = 0;
    drawTitle('CARAVAN');
    g.drawString('Fallout: New Vegas Card Game', 36, 44)
      .drawString('Opponent: ' + opponent, 36, 64)
      .drawLine(36, 90, 364, 90);
    drawRow('Play Caravan', 0, selection === 0);
    drawRow('Tutorial', 1, selection === 1);
    drawRow('Rules / Controls', 2, selection === 2);
    drawRow('Volume Adjustment', 3, selection === 3);
    drawRow('< Back', 4, selection === 4);
    g.setFont('6x8', 1)
      .setFontAlign(0, -1)
      .drawString('HOLD LEFT WHEEL 2S: QUIT   TORCH: BRIGHTNESS', 200, 274)
      .setFontAlign(-1, -1)
      .setFontMonofonto16();
  }
  function drawControls(): void {
    const lines = [
      'BOTH WHEELS',
      'Turn: scroll menus, cards and targets.',
      'LEFT WHEEL',
      'Press: open or confirm an action.',
      'Hold 2 seconds: quit to INV > APPS.',
      'NORMAL PLAY',
      'Scroll UP/LEFT past card 1 for tracks.',
      'Card: Play / Discard / Cancel.',
      'Track: Disband Caravan / Cancel.',
      'Face: choose board, then target.',
      '21-26 wins lane; win 2 of 3.',
      'Empty deck + hand = loss.',
    ];
    const headings = [0, 2, 5];
    drawTitle('CARAVAN - CONTROLS');
    for (let k = 0; k < lines.length; k++)
      g.drawString(lines[k], headings.indexOf(k) < 0 ? 36 : 24, 38 + 18 * k);
    g.drawString('< Back', 36, 263).drawRect(26, 258, 374, 286);
  }
  function attachInput(): void {
    ui.input(onKnob1, onKnob2);
  }
  // Bet menu callback: back to this menu.
  function onPlayMenuBack(state: CaravanSessionState): void {
    setState(state);
    playMenu = 0;
    if (!closed) {
      selection = 0;
      screen = 0;
      ui.reclaim(1);
      attachInput();
      drawMenu();
    }
  }
  function startGame(): void {
    const callback = api.onStartGame;
    volumeApply = 0;
    api.onStartGame = 0;
    api.onOpenTool = 0;
    api.onExit = 0;
    if (callback) callback(getState());
  }
  // True when the music file is not at the volume chosen in the settings.
  function musicVolumeChanged(): number | boolean {
    let config = '';
    let level = 0;
    let applied = 15;
    try {
      config = fs.readFileSync(basePath + 'VOLUME_SOUND.cfg') || '';
    } catch (error) {
      return 0;
    }
    if (config.length < 8 || config.charAt(6) !== '1') return 0;
    level = parseInt(config.charAt(7), 16);
    if (isNaN(level) || level <= 0) return 0;
    if (level > 15) level = 15;
    if (config.length >= 9) {
      applied = parseInt(config.charAt(8), 16);
      if (isNaN(applied) || applied < 1 || applied > 15) applied = 15;
    }
    return level !== applied;
  }
  // Patches the music file to the chosen volume, then starts the match.
  function patchMusicThenStart(): void {
    ui.reclaim(1);
    volumeApply = ui.load('CARAVAN_VOLUME_APPLY.min.js', {
      ui: ui,
      fs: fs,
      basePath: basePath,
    });
    if (!(
      volumeApply &&
      volumeApply.apply &&
      volumeApply.apply(startGame) === 2
    ))
      startGame();
  }
  // Bet menu callback: start a match, after patching the music if needed.
  function onPlayMenuStart(state: CaravanSessionState): void {
    setState(state);
    playMenu = 0;
    if (closed) return;
    closed = 1;
    // One comma expression on purpose: written as separate statements, the
    // minifier negates the test and the shipped code would no longer be the
    // code that was tested on the device.
    (ui.input(), musicVolumeChanged() ? patchMusicThenStart() : startGame());
  }
  function openTool(isTutorial: number): void {
    const callback = api.onOpenTool;
    closed = 1;
    ui.input();
    api.onOpenTool = 0;
    api.onStartGame = 0;
    if (callback) callback(isTutorial, getState());
  }
  function exitApp(): void {
    const callback = api.onExit;
    closed = 1;
    ui.input();
    api.onExit = 0;
    if (callback) callback();
  }
  function onKnob1(dir: KnobDirection): void {
    if (closed || playMenu) return;
    if (screen === 1) {
      if (!dir) {
        ui.snd(1);
        screen = 0;
        selection = 2;
        drawMenu();
      }
      return;
    }
    if (dir) {
      selection += dir > 0 ? 1 : -1;
      if (selection < 0) selection = 4;
      if (selection > 4) selection = 0;
      ui.snd(0);
      drawMenu();
      return;
    }
    if (selection !== 3) ui.snd(1);
    if (selection === 0) {
      ui.input();
      ui.reclaim(1);
      playMenu = ui.load('CARAVAN_PLAY_MENU.min.js', {
        ui: ui,
        ante: ante,
        funds: funds,
        opponentFunds: opponentFunds,
        opponent: opponent,
        onStartGame: onPlayMenuStart,
        onBack: onPlayMenuBack,
      });
      if (!playMenu) {
        attachInput();
        drawMenu();
      }
    } else if (selection === 1) openTool(1);
    else if (selection === 2) {
      screen = 1;
      drawControls();
    } else if (selection === 3) openTool(0);
    else exitApp();
  }
  function onKnob2(dir: KnobDirection): void {
    if (dir) onKnob1(dir);
  }
  attachInput();
  drawMenu();
  return {
    remove: function (): void {
      if (volumeApply && volumeApply.cancel) volumeApply.cancel();
      volumeApply = 0;
      if (closed && !playMenu) return;
      closed = 1;
      ui.input();
      if (playMenu && playMenu.remove) playMenu.remove();
      playMenu = 0;
      api.onStartGame = 0;
      api.onOpenTool = 0;
      api.onExit = 0;
    },
  };
};
