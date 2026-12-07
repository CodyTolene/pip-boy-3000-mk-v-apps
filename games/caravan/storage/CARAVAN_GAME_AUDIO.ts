/*
 * CARAVAN - in-game audio
 *
 * Plays the background music and the card / discard sounds during a match.
 * The two card sounds are ADPCM clips read from CARAVAN_SFX.bin, at the
 * volume chosen in the sound settings, into one buffer that is reused for
 * the whole match and mixed into the music.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanGameAudioApi,
): CaravanGameAudio {
  const fs = api[0];
  const basePath = api[1];
  const bankPath = basePath + 'CARAVAN_SFX.bin';
  const playOptions: PipAudioVarOptions = {
    encoding: 'adpcm',
    sampleRate: 16000,
    blockAlign: 256,
    overlap: true,
  };
  let removed = 0;
  let started = 0;
  // VOLUME_SOUND.cfg: an on/off digit and a hex volume level per sound.
  let config = '1F1F1F1F';
  let bankFile: EspruinoFile | 0 = 0;
  // Clip buffer; the discard clip only uses its first 1536 bytes.
  let cardBuffer: Uint8Array | 0 = 0;
  let discardBuffer: Uint8Array | 0 = 0;
  let bufferAddress = 0;
  // Clip waiting to be played (0 card, 1 discard); -1 when there is none.
  let pendingKind = -1;
  let playTimer = 0;
  // Clip and volume level the buffer holds at the moment.
  let loadedKind = -1;
  let loadedLevel = 0;
  function openBank(): number {
    if (bankFile) return 1;
    try {
      bankFile = E.openFile(bankPath, 'r');
    } catch (error) {
      bankFile = 0;
    }
    return bankFile ? 1 : 0;
  }
  function allocateBuffer(): number {
    if (cardBuffer) return 1;
    try {
      cardBuffer = new Uint8Array(2560);
      discardBuffer = new Uint8Array(cardBuffer.buffer, 0, 1536);
      bufferAddress = E.getAddressOf(cardBuffer.buffer as ArrayBuffer, true);
      if (!bufferAddress) throw new Error('SFX BUFFER');
      return 1;
    } catch (error) {
      cardBuffer = discardBuffer = 0;
      bufferAddress = 0;
      return 0;
    }
  }
  function musicEnabled(): boolean {
    const level = parseInt(config.charAt(7), 16);
    return config.charAt(6) === '1' && !isNaN(level) && level > 0;
  }
  function closeBank(): void {
    if (bankFile) {
      try {
        bankFile.close();
      } catch (error) {}
      bankFile = 0;
    }
  }
  function loadConfig(): void {
    try {
      const text = fs.readFileSync(basePath + 'VOLUME_SOUND.cfg');
      if (text && text.length >= 8) config = text;
    } catch (error) {}
  }
  // Volume level (1-15) of a card sound; 0 when it is switched off.
  function soundLevel(kind: number): number {
    const enabledIndex = kind ? 2 : 0;
    const levelIndex = kind ? 3 : 1;
    let level;
    if (config.charAt(enabledIndex) !== '1') return 0;
    level = parseInt(config.charAt(levelIndex), 16);
    if (isNaN(level) || level <= 0) return 0;
    return level > 15 ? 15 : level;
  }
  // Reads a clip into the buffer unless it is already there.
  function loadClip(kind: number, level: number): number {
    const size = kind ? 1536 : 2560;
    const offset = 818700 + 4284 * (level - 1) + (kind ? 2654 : 0) + 94;
    let done = 0;
    let chunk: string | undefined | 0 = 0;
    let count = 0;
    if (loadedKind === kind && loadedLevel === level && cardBuffer) return 1;
    if (!allocateBuffer() || !openBank()) return 0;
    try {
      (bankFile as EspruinoFile).seek(offset);
      while (done < size) {
        count = size - done > 256 ? 256 : size - done;
        chunk = (bankFile as EspruinoFile).read(count) as string | undefined;
        if (!chunk || chunk.length !== count) throw new Error('SFX READ');
        poke8(bufferAddress + done, chunk);
        chunk = 0;
        done += count;
      }
      loadedKind = kind;
      loadedLevel = level;
      return 1;
    } catch (error) {
      chunk = 0;
      loadedKind = -1;
      loadedLevel = 0;
      return 0;
    }
  }
  // Plays the pending clip once the music has left room in the audio buffer.
  function playPending(): void {
    if (removed || !started || pendingKind < 0) return;
    const kind = pendingKind;
    const needed = kind ? 13354 : 11334;
    playTimer = 0;
    if (musicEnabled() && Pip.audioGetFree) {
      try {
        if (Pip.audioGetFree() > needed) {
          playTimer = setTimeout(playPending, 8);
          return;
        }
      } catch (error) {}
    }
    pendingKind = -1;
    try {
      Pip.audioStartVar(
        (kind ? discardBuffer : cardBuffer) as Uint8Array,
        playOptions,
      );
    } catch (error) {}
  }
  function stop(): void {
    if (removed) return;
    started = 0;
    if (playTimer) clearTimeout(playTimer);
    playTimer = 0;
    pendingKind = -1;
    try {
      Pip.audioStop();
    } catch (error) {}
    closeBank();
    cardBuffer = discardBuffer = 0;
    bufferAddress = 0;
    loadedKind = -1;
    loadedLevel = 0;
  }
  return [
    function (): void {
      if (removed || started) return;
      started = 1;
      loadConfig();
      allocateBuffer();
      openBank();
      if (musicEnabled()) {
        try {
          Pip.audioStart(basePath + 'LAZY_DAYZ-TIRED.wav', { repeat: true });
        } catch (error) {}
      }
    },
    function (kind: number): void {
      const level = soundLevel(kind);
      if (!removed && started && level && loadClip(kind, level)) {
        pendingKind = kind;
        if (playTimer) clearTimeout(playTimer);
        playTimer = setTimeout(playPending, 90);
      }
    },
    stop,
    function (): void {
      if (removed) return;
      stop();
      removed = 1;
    },
  ];
};
