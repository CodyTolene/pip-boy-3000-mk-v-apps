/*
 * CARAVAN - WAV preview for the sound settings
 *
 * Plays one of the preview WAV files at a chosen volume level and calls back
 * when it has started and when it has ended.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanFileApi,
): CaravanVolumePreviewModule {
  const basePath = api.basePath;
  let removed = 0;
  let playing = 0;
  let timer = 0;
  let fileName = '';
  let level = 15;
  let onStart: CaravanPreviewCallback = 0;
  let onDone: CaravanPreviewCallback = 0;
  let volumeChanged = 0;
  function clearTimer(): void {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
  }
  function restoreVolume(): void {
    if (volumeChanged) {
      try {
        Pip.setVol(33);
      } catch (error) {}
      volumeChanged = 0;
    }
  }
  // The preview has played to its end.
  function finish(): void {
    if (!playing) return;
    clearTimer();
    playing = 0;
    restoreVolume();
    const callback = onDone;
    onStart = 0;
    onDone = 0;
    if (callback) callback();
  }
  function stop(): void {
    const wasPlaying = playing;
    clearTimer();
    if (wasPlaying) {
      try {
        Pip.audioStop();
      } catch (error) {}
    }
    playing = 0;
    restoreVolume();
    onStart = 0;
    onDone = 0;
  }
  return {
    start: function (
      name: string,
      volumeLevel: number,
      startedCallback?: CaravanPreviewCallback,
      doneCallback?: CaravanPreviewCallback,
    ): number {
      stop();
      if (removed || volumeLevel <= 0) return 0;
      fileName = name;
      level = volumeLevel;
      onStart = startedCallback || 0;
      onDone = doneCallback || 0;
      volumeChanged = 1;
      try {
        let volume = Math.round((33 * level) / 15);
        if (volume < 0) volume = 0;
        Pip.setVol(volume);
        Pip.audioStart(basePath + fileName);
        playing = 1;
        if (onStart) onStart();
        timer = setTimeout(
          finish,
          fileName === 'LAZY_DAYS-TIRED_PREVIEW.wav'
            ? 7680
            : fileName === 'BOTTLE_CAP_PREVIEW.wav'
              ? 2050
              : fileName === 'GAME_OVER_WIN.wav'
                ? 1650
                : 1000,
        );
        return 1;
      } catch (error) {
        playing = 0;
        restoreVolume();
        onStart = 0;
        onDone = 0;
        return 0;
      }
    },
    stop: stop,
    remove: function (): void {
      if (removed) return;
      stop();
      removed = 1;
    },
    isActive: function (): number {
      return playing;
    },
    isWaiting: function (): number {
      return 0;
    },
  };
};
