/*
 * CARAVAN - win jingle
 *
 * Plays GAME_OVER_WIN.wav at the volume chosen in the sound settings when a
 * match is won or lost, then calls back so the result screen can open. A draw
 * (or the jingle switched off) calls back at once.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanWinAudioApi,
): CaravanDisposable {
  const fs = api[0];
  const basePath = api[1];
  const outcome = api[2];
  let onDone = api[3];
  let finished = 0;
  let timer = 0;
  let savedVolume = -1;
  function restoreVolume(): void {
    if (savedVolume < 0) return;
    try {
      Pip.setVol(savedVolume);
    } catch (error) {}
    savedVolume = -1;
  }
  function finish(): void {
    if (finished) return;
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    try {
      Pip.audioStop();
    } catch (error) {}
    restoreVolume();
    finished = 1;
    if (onDone) {
      const callback = onDone;
      onDone = 0;
      api[3] = 0;
      callback();
    }
  }
  function start(): void {
    let config: string | 0 = '';
    let enabled = 1;
    let level = 15;
    let volume = 0;
    if (outcome === 'DRAW') {
      timer = setTimeout(finish, 1);
      return;
    }
    try {
      config = fs.readFileSync(basePath + 'VOLUME_SOUND.cfg') || '';
    } catch (error) {}
    if (config.length >= 11) {
      enabled = config.charAt(9) === '0' ? 0 : 1;
      level = parseInt(config.charAt(10), 16);
      if (isNaN(level) || level < 0 || level > 15) level = 15;
    }
    config = 0;
    if (!enabled || level <= 0) {
      timer = setTimeout(finish, 1);
      return;
    }
    savedVolume = 33;
    volume = Math.round((savedVolume * level) / 15);
    if (volume < 0) volume = 0;
    try {
      Pip.setVol(volume);
      Pip.audioStart(basePath + 'GAME_OVER_WIN.wav');
      timer = setTimeout(finish, 1600);
    } catch (error) {
      restoreVolume();
      timer = setTimeout(finish, 1);
    }
  }
  start();
  return {
    remove: function (): void {
      if (finished) return;
      finished = 1;
      if (timer) {
        clearTimeout(timer);
        timer = 0;
      }
      try {
        Pip.audioStop();
      } catch (error) {}
      onDone = 0;
      api[3] = 0;
      restoreVolume();
    },
  };
};
