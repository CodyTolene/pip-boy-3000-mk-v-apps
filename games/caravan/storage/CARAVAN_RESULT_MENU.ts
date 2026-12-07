/*
 * CARAVAN - result screen
 *
 * Shown after a match: who won, the bottle caps won or lost counting up with
 * the bottle-cap sound, then Rematch / Challenge New Opponent / Back (or a
 * single line when one side can no longer afford to play).
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanResultApi,
): CaravanResultModule {
  const ui = api.ui;
  const g = ui.g;
  const fs = api.fs;
  const basePath = api.basePath;
  let visible = 0;
  // 1 once the count has finished and the choices are shown.
  let ready = 0;
  let selection = 0;
  let timer = 0;
  // Count animation: current step, number of steps, delay before the first
  // step and total time (ms), and the time the first step was drawn.
  let step = 0;
  let steps = 20;
  let firstDelay = 100;
  let duration = 1913;
  let startTime = 0;
  let outcome: CaravanOutcome = 'DRAW';
  let delta = 0;
  let opponent = 'Ringo';
  let playerCanPlay: number | boolean = 1;
  let opponentCanPlay: number | boolean = 1;
  let onRematch: CaravanResultCallback = 0;
  let onNewOpponent: CaravanResultCallback = 0;
  let onBack: CaravanResultCallback = 0;
  let volumeTimer = 0;
  let volumeChanged = 0;
  // Double-size, bold, centred text.
  function drawBig(text: string, x: number, y: number): void {
    g.setColor(3)
      .setFont('6x8', 2)
      .setFontAlign(0, -1)
      .drawString(text, x, y)
      .drawString(text, x + 1, y)
      .setFontAlign(-1, -1);
  }
  function restoreVolume(): void {
    if (volumeTimer) {
      clearTimeout(volumeTimer);
      volumeTimer = 0;
    }
    if (volumeChanged) {
      volumeChanged = 0;
      try {
        Pip.setVol(33);
      } catch (error) {}
    }
  }
  function drawOptions(): void {
    g.setColor(0)
      .fillRect(16, 176, 384, 280)
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(-1, -1);
    if (!playerCanPlay) {
      g.drawString(
        'Not enough bottle caps to play...EXIT GAME!',
        28,
        218,
      ).drawRect(20, 213, 380, 241);
      return;
    }
    if (!opponentCanPlay) {
      g.drawString('Oops! You have won too much! GET OUT!', 28, 218).drawRect(
        20,
        213,
        380,
        241,
      );
      return;
    }
    g.drawString('Rematch', 36, 186);
    if (selection === 0) g.drawRect(22, 181, 378, 209);
    g.drawString('Challenge New Opponent', 36, 218);
    if (selection === 1) g.drawRect(22, 213, 378, 241);
    g.drawString('Back', 36, 250);
    if (selection === 2) g.drawRect(22, 245, 378, 273);
  }
  // Plays the bottle-cap sound that matches the amount won or lost.
  function playCaps(): void {
    let config = '';
    let level = 15;
    let amount = Math.abs(delta);
    let file = 'BOTTLE_CAP_RESULT1.wav';
    let volume = 0;
    try {
      config = fs.readFileSync(basePath + 'VOLUME_SOUND.cfg') || '';
    } catch (error) {}
    if (config.length >= 6) {
      if (config.charAt(4) !== '1') return;
      level = parseInt(config.charAt(5), 16);
      if (isNaN(level) || level <= 0) return;
    }
    if (!amount) return;
    if (amount > 24) file = 'BOTTLE_CAP_RESULT3.wav';
    else if (amount > 12) file = 'BOTTLE_CAP_RESULT2.wav';
    restoreVolume();
    try {
      volumeChanged = 1;
      volume = Math.round((33 * level) / 15);
      if (volume < 0) volume = 0;
      Pip.setVol(volume);
      Pip.audioStart(basePath + file);
      volumeTimer = setTimeout(restoreVolume, duration + 1600);
    } catch (error) {
      restoreVolume();
    }
  }
  // One step of the count from 0 to the amount won or lost.
  function animate(): void {
    let total = Math.abs(delta);
    let shown = 0;
    let label = '0';
    let now = 0;
    let elapsed = 0;
    let target = 1;
    let delay = 1;
    timer = 0;
    if (!visible) return;
    now = 1000 * getTime();
    if (!startTime) {
      startTime = now;
      step = 1;
      playCaps();
    } else {
      elapsed = now - startTime;
      target = 1 + Math.floor((elapsed * (steps - 1)) / duration);
      if (target <= step) target = step + 1;
      if (target > steps) target = steps;
      step = target;
    }
    if (total)
      shown = Math.floor((total * step + Math.floor(steps / 2)) / steps);
    if (shown > total) shown = total;
    label = shown ? (delta < 0 ? '-' + shown : '+' + shown) : '0';
    g.setColor(0).fillRect(215, 98, 325, 127);
    drawBig(label, 270, 104);
    if (step >= steps) {
      ready = 1;
      drawOptions();
      return;
    }
    delay = Math.round(
      startTime + (step * duration) / (steps - 1) - 1000 * getTime(),
    );
    if (delay < 1) delay = 1;
    timer = setTimeout(animate, delay);
  }
  // A random opponent other than the current one.
  function pickOpponent(current: string): string {
    const names =
      'Cliff Briscoe|Dale Barton|Amb. Dennis Crocker|Isaac|Private Jake Erwin|Johnson Nash|Jules|Keith|Lacey|Little Buster|Quartermaster Mayes|No-bark Noonan|Ringo|Jed Masterson'.split(
        '|',
      );
    let index = (Date.now() >>> 0) % names.length;
    if (names[index] === current) index = (index + 1) % names.length;
    return names[index];
  }
  function onKnob(dir: KnobDirection): void {
    let callback: CaravanResultCallback = 0;
    let newOpponent: string | 0 = 0;
    if (!visible || !ready) return;
    if (!playerCanPlay || !opponentCanPlay) {
      if (!dir) {
        ui.snd(1, 1);
        callback = onBack;
        hide();
        if (callback) callback();
      }
      return;
    }
    if (dir) {
      selection += dir > 0 ? 1 : -1;
      if (selection < 0) selection = 2;
      if (selection > 2) selection = 0;
      ui.snd(0, 1);
      drawOptions();
      return;
    }
    ui.snd(1, 1);
    if (selection === 0) callback = onRematch;
    else if (selection === 1) {
      callback = onNewOpponent;
      newOpponent = pickOpponent(opponent);
    } else callback = onBack;
    hide();
    if (callback) {
      if (newOpponent) callback(newOpponent);
      else callback();
    }
  }
  function onKnob2(dir: KnobDirection): void {
    if (dir) onKnob(dir);
  }
  function stopAudio(): void {
    try {
      Pip.audioStop();
    } catch (error) {}
    restoreVolume();
  }
  function hide(): void {
    if (!visible) return;
    visible = 0;
    ready = 0;
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    ui.input();
    stopAudio();
    onRematch = 0;
    onNewOpponent = 0;
    onBack = 0;
  }
  // Draws one of the three bottle-cap pictures stored in the caps file.
  function drawCaps(offset: number): void {
    let image: string | undefined | 0 = 0;
    let file: EspruinoFile | 0 = 0;
    try {
      process.memory(true);
      file = E.openFile(basePath + 'CARAVAN_RESULT_CAPS.bin', 'r');
      if (!file) return;
      file.seek(offset);
      image = file.read(2140) as string | undefined;
      if (file.close) file.close();
      file = 0;
      if (image) g.setColor(3).drawImage(image, 110, 84);
    } catch (error) {
      try {
        if (file && file.close) file.close();
      } catch (closeError) {}
    }
    file = 0;
    image = 0;
  }
  return {
    show: function (state: CaravanResultState): void {
      let capsOffset = 0;
      hide();
      visible = 1;
      ready = 0;
      selection = 0;
      step = 0;
      startTime = 0;
      outcome = state.outcome || 'DRAW';
      delta = state.delta || 0;
      if (Math.abs(delta) > 24) {
        steps = 30;
        firstDelay = 98;
        duration = 2934;
      } else if (Math.abs(delta) > 12) {
        steps = 20;
        firstDelay = 96;
        duration = 1913;
      } else {
        steps = 10;
        firstDelay = 89;
        duration = 893;
      }
      opponent = state.opponent || 'Ringo';
      playerCanPlay = state.funds === undefined || state.funds >= 10;
      opponentCanPlay =
        state.opponentFunds === undefined || state.opponentFunds >= 10;
      onRematch = state.onRematch || 0;
      onNewOpponent = state.onNewOpponent || 0;
      onBack = state.onBack || 0;
      g.clear()
        .setColor(3)
        .setFontMonofonto16()
        .setFontAlign(0, -1)
        .drawString('CARAVAN - RESULTS', 200, 10)
        .drawLine(16, 32, 384, 32)
        .setFontAlign(-1, -1);
      if (outcome === 'PLAYER') {
        drawBig('YOU WIN', 200, 46);
        capsOffset = 2140;
      } else if (outcome === 'CPU') {
        drawBig(opponent + ' WINS', 200, 40);
        drawBig('YOU LOSE', 200, 60);
        capsOffset = 4280;
      } else drawBig('DRAW', 200, 46);
      drawCaps(capsOffset);
      drawBig('0', 270, 104);
      drawBig('CAPS', 270, 140);
      ui.input(onKnob, onKnob2);
      timer = setTimeout(animate, firstDelay);
    },
    hide: hide,
    remove: function (): void {
      hide();
    },
  };
};
