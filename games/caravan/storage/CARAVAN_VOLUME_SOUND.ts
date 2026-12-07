/*
 * CARAVAN - sound settings
 *
 * A list of the five sounds; each opens a page to switch it on or off, set
 * its volume (0-15) and preview it. The settings are kept in
 * VOLUME_SOUND.cfg: an on/off digit and a hex volume level for the card,
 * discard, bottle-cap and music sounds, then the level the music file is
 * currently patched to, then the same pair for the win jingle.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanToolApi,
): CaravanNamedModule {
  const ui = api.ui;
  const g = ui.g;
  const fs = api.fs;
  const basePath = api.basePath;
  // Position in `values` of each sound's on/off flag and volume level, in
  // list order (card, discard, bottle cap, win jingle, music).
  const enabledIndex = [0, 2, 4, 8, 6];
  const levelIndex = [1, 3, 5, 9, 7];
  const titles = [
    'PLAYING CARD SOUND',
    'DISCARD SOUND',
    'BOTTLE CAP',
    'GAME OVER WIN',
    'Lazy Day - Tired',
  ];
  // Preview files of the last three sounds.
  const previewFiles = [
    'BOTTLE_CAP_PREVIEW.wav',
    'GAME_OVER_WIN.wav',
    'LAZY_DAYS-TIRED_PREVIEW.wav',
  ];
  let values = [1, 15, 1, 15, 1, 15, 1, 15, 1, 15];
  // Volume level the music file is patched to.
  let appliedMusicLevel = 15;
  // 0 while the list is shown, 1 on a sound's page.
  let inDetail = 0;
  let selection = 0;
  let sound = 0;
  // 1 while the wheels change the volume.
  let adjusting = 0;
  let closed = 0;
  let sfxModule: CaravanSfxModule | 0 = 0;
  let previewModule: CaravanVolumePreviewModule | 0 = 0;
  let previewPlaying = 0;
  let previewWaiting = 0;
  let previewTimer = 0;
  function hexDigit(value: number): string {
    return '0123456789ABCDEF'.charAt(value);
  }
  function saveConfig(): void {
    try {
      fs.writeFileSync(
        basePath + 'VOLUME_SOUND.cfg',
        '' +
          values[0] +
          hexDigit(values[1]) +
          values[2] +
          hexDigit(values[3]) +
          values[4] +
          hexDigit(values[5]) +
          values[6] +
          hexDigit(values[7]) +
          hexDigit(appliedMusicLevel) +
          values[8] +
          hexDigit(values[9]),
      );
    } catch (error) {}
  }
  function loadConfig(): void {
    let text = '';
    try {
      text = fs.readFileSync(basePath + 'VOLUME_SOUND.cfg') || '';
    } catch (error) {}
    if (text.length >= 6) {
      values[0] = text.charAt(0) === '0' ? 0 : 1;
      values[1] = parseInt(text.charAt(1), 16);
      values[2] = text.charAt(2) === '0' ? 0 : 1;
      values[3] = parseInt(text.charAt(3), 16);
      values[4] = text.charAt(4) === '0' ? 0 : 1;
      values[5] = parseInt(text.charAt(5), 16);
    }
    if (text.length >= 8) {
      values[6] = text.charAt(6) === '0' ? 0 : 1;
      values[7] = parseInt(text.charAt(7), 16);
    }
    if (text.length >= 9) appliedMusicLevel = parseInt(text.charAt(8), 16);
    if (text.length >= 11) {
      values[8] = text.charAt(9) === '0' ? 0 : 1;
      values[9] = parseInt(text.charAt(10), 16);
    }
    if (
      isNaN(appliedMusicLevel) ||
      appliedMusicLevel < 1 ||
      appliedMusicLevel > 15
    )
      appliedMusicLevel = 15;
    for (let k = 1; k < 10; k += 2)
      if (isNaN(values[k]) || values[k] < 0 || values[k] > 15) values[k] = 15;
  }
  function soundEnabled(): number {
    return values[enabledIndex[sound]];
  }
  function soundLevel(): number {
    return values[levelIndex[sound]];
  }
  function drawTitle(): void {
    g.clear()
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(0, -1)
      .drawString('VOLUME ADJUSTMENT', 200, 10)
      .drawLine(16, 32, 384, 32)
      .setFontAlign(-1, -1);
  }
  function drawRow(label: string, y: number, selected: boolean): void {
    g.setColor(3).drawString(label, 36, y);
    if (selected) g.drawRect(22, y - 5, 378, y + 23);
  }
  function drawList(): void {
    if (selection < 0 || selection > 5) selection = 0;
    drawTitle();
    g.drawString('SOUND EFFECTS - Will Be Applied In-Game', 36, 44).drawLine(
      36,
      66,
      364,
      66,
    );
    drawRow('Playing Card', 72, selection === 0);
    drawRow('Discard', 100, selection === 1);
    drawRow('Bottle Cap', 128, selection === 2);
    drawRow('Game Over Win', 156, selection === 3);
    g.drawString(
      'BACKGROUND MUSIC - Will Be Applied In-Game',
      36,
      186,
    ).drawLine(36, 208, 364, 208);
    drawRow('Lazy Day - Tired', 216, selection === 4);
    drawRow('< Back', 252, selection === 5);
  }
  function drawDetail(): void {
    if (selection < 0 || selection > 3) selection = 0;
    drawTitle();
    g.drawString(titles[sound], 36, 54).drawLine(36, 80, 364, 80);
    drawRow(
      (sound === 4 ? 'Music: ' : 'Sound: ') + (soundEnabled() ? 'ON' : 'OFF'),
      96,
      selection === 0,
    );
    drawRow(
      adjusting
        ? 'Volume: < ' + soundLevel() + ' >'
        : 'Volume: ' + soundLevel(),
      134,
      selection === 1,
    );
    drawRow(
      previewPlaying
        ? 'Preview: PLAYING'
        : previewWaiting
          ? 'Preview: WAIT'
          : 'Preview: PLAY',
      172,
      selection === 2,
    );
    drawRow('< Back', 210, selection === 3);
    g.setFont('6x8', 1)
      .drawString(
        adjusting
          ? 'Turn a wheel to adjust. Press to finish.'
          : sound === 4
            ? 'Music by Geoff Harvey from Pixabay'
            : sound === 3
              ? 'Sound Distributed From Wand Company MK V (TV Series) PIP-BOY'
              : sound === 2
                ? 'Sound Distributed From Wand Company PIP-BOY 3000'
                : 'Sound Effect by Alex from Pixabay',
        20,
        258,
      )
      .setFontMonofonto16();
  }
  function stopPreview(): void {
    if (previewTimer) {
      clearTimeout(previewTimer);
      previewTimer = 0;
    }
    if (sfxModule && sfxModule.stopPreview) sfxModule.stopPreview();
    if (previewModule && previewModule.stop) previewModule.stop();
    previewWaiting = previewPlaying = 0;
  }
  function unloadPreview(): void {
    stopPreview();
    if (sfxModule && sfxModule.remove) sfxModule.remove();
    if (previewModule && previewModule.remove) previewModule.remove();
    sfxModule = previewModule = 0;
  }
  function loadModule(
    file: string,
    args: CaravanFileApi,
  ): CaravanLoadedModule | 0 {
    let module: CaravanLoadedModule | 0 = 0;
    ui.reclaim(1);
    module = ui.load(file, args);
    ui.reclaim();
    return module;
  }
  function onPreviewStart(): void {
    previewWaiting = 0;
    previewPlaying = 1;
    if (!closed && inDetail) drawDetail();
  }
  function onPreviewDone(): void {
    previewWaiting = previewPlaying = 0;
    if (!closed && inDetail) drawDetail();
  }
  // Loads the module that plays the selected sound and starts the preview.
  function startPreview(): void {
    previewTimer = 0;
    if (closed || !previewWaiting) return;
    if (sound < 2) {
      if (!sfxModule)
        sfxModule = loadModule('CARAVAN_SFX_ENGINE.min.js', {
          fs: fs,
          basePath: basePath,
        }) as CaravanSfxModule | 0;
      if (!(
        sfxModule &&
        sfxModule.startPreview(
          sound,
          soundLevel(),
          onPreviewStart,
          onPreviewDone,
        )
      )) {
        previewWaiting = 0;
        drawDetail();
      }
      return;
    }
    if (!previewModule)
      previewModule = loadModule('CARAVAN_VOLUME_PREVIEW.min.js', {
        fs: fs,
        basePath: basePath,
      }) as CaravanVolumePreviewModule | 0;
    if (!(
      previewModule &&
      previewModule.start(
        previewFiles[sound - 2],
        soundLevel(),
        onPreviewStart,
        onPreviewDone,
      )
    )) {
      previewWaiting = 0;
      drawDetail();
    }
  }
  function setSoundEnabled(enabled: boolean): void {
    values[enabledIndex[sound]] = enabled ? 1 : 0;
    saveConfig();
    drawDetail();
  }
  function onKnob(dir: KnobDirection): void {
    let last = 0;
    let level = 0;
    if (closed) return;
    if (adjusting) {
      if (dir) {
        level = soundLevel() + (dir > 0 ? 1 : -1);
        if (level < 0) level = 0;
        if (level > 15) level = 15;
        values[levelIndex[sound]] = level;
        saveConfig();
        ui.snd(0, 1);
        drawDetail();
      } else {
        adjusting = 0;
        saveConfig();
        ui.snd(1, 1);
        drawDetail();
      }
      return;
    }
    if (dir) {
      stopPreview();
      last = inDetail ? 3 : 5;
      selection += dir > 0 ? 1 : -1;
      if (selection < 0) selection = last;
      if (selection > last) selection = 0;
      ui.snd(0, 1);
      if (inDetail) drawDetail();
      else drawList();
      return;
    }
    if (!(inDetail && selection === 2)) ui.snd(1, 1);
    if (!inDetail) {
      if (selection === 5) {
        unloadPreview();
        closed = 1;
        ui.input();
        if (api.onBack) api.onBack();
        return;
      }
      sound = selection;
      selection = 0;
      inDetail = 1;
      drawDetail();
      return;
    }
    if (selection === 0) setSoundEnabled(!soundEnabled());
    else if (selection === 1) {
      stopPreview();
      adjusting = 1;
      drawDetail();
    } else if (selection === 2) {
      if (previewPlaying || previewWaiting) {
        stopPreview();
        drawDetail();
      } else if (!(
        closed ||
        previewWaiting ||
        previewPlaying ||
        soundLevel() <= 0
      )) {
        previewWaiting = 1;
        drawDetail();
        previewTimer = setTimeout(startPreview, 80);
      }
    } else {
      unloadPreview();
      inDetail = 0;
      selection = sound;
      drawList();
    }
  }
  loadConfig();
  drawList();
  ui.input(onKnob, function (dir: KnobDirection): void {
    if (dir) onKnob(dir);
  });
  return {
    id: 'CARAVAN_VOLUME',
    remove: function (): void {
      if (!closed) {
        closed = 1;
        unloadPreview();
        ui.input();
      }
    },
  };
};
