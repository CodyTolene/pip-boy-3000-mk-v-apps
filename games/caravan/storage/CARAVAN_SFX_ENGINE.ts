/*
 * CARAVAN - card sound preview for the sound settings
 *
 * CARAVAN_SFX.bin holds every card / discard clip at every volume level as a
 * complete WAV file, and CARAVAN_SFX.idx says where each one is (8 bytes per
 * clip and level: offset and length). A preview copies one clip to
 * CARAVAN_SFX_PLAY.wav and plays that file.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanFileApi,
): CaravanSfxModule {
  const fs = api.fs;
  const basePath = api.basePath;
  const bankPath = basePath + 'CARAVAN_SFX.bin';
  const indexPath = basePath + 'CARAVAN_SFX.idx';
  const playPath = basePath + 'CARAVAN_SFX_PLAY.wav';
  let removed = 0;
  let timer = 0;
  let playing = 0;
  let onDone: CaravanPreviewCallback = 0;
  // Little-endian 32-bit number at `offset` of a binary string.
  function readUInt32(text: string, offset: number): number {
    return (
      (text.charCodeAt(offset) & 255) +
      ((text.charCodeAt(offset + 1) & 255) << 8) +
      ((text.charCodeAt(offset + 2) & 255) << 16) +
      (text.charCodeAt(offset + 3) & 255) * 16777216
    );
  }
  function clearTimer(): void {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
  }
  function info(clip: number, level: number): CaravanSfxInfo {
    if (removed) throw new Error('SFX ENGINE REMOVED');
    if (clip < 0 || clip > 5 || level < 1 || level > 15)
      throw new Error('SFX INDEX RANGE');
    let file: EspruinoFile | 0 = 0;
    try {
      file = E.openFile(indexPath, 'r');
      if (!file) throw new Error('SFX INDEX OPEN');
      file.seek(8 * (16 * clip + level));
      const entry = file.read(8) as string | undefined;
      if (!entry || entry.length !== 8) throw new Error('SFX INDEX READ');
      const offset = readUInt32(entry, 0);
      const length = readUInt32(entry, 4);
      if (!length || length < 94) throw new Error('SFX INDEX EMPTY');
      if (file.close) file.close();
      file = 0;
      return [offset, length];
    } catch (error) {
      try {
        if (file && file.close) file.close();
      } catch (closeError) {}
      throw error;
    }
  }
  // Copies one clip from the bank to the file that is played.
  function copyClip(clip: number, level: number): CaravanSfxInfo {
    const clipInfo = info(clip, level);
    let bank: EspruinoFile | 0 = 0;
    let out: EspruinoFile | 0 = 0;
    let left = clipInfo[1];
    try {
      bank = E.openFile(bankPath, 'r');
      if (!bank) throw new Error('SFX BANK OPEN');
      out = E.openFile(playPath, 'w');
      if (!out) throw new Error('SFX PREVIEW OPEN');
      bank.seek(clipInfo[0]);
      while (left > 0) {
        const chunk = bank.read(left > 1024 ? 1024 : left) as
          string | undefined;
        if (!chunk || !chunk.length) throw new Error('SFX PREVIEW READ');
        if (out.write(chunk) !== chunk.length)
          throw new Error('SFX PREVIEW WRITE');
        left -= chunk.length;
      }
      if (bank.close) bank.close();
      bank = 0;
      if (out.close) out.close();
      out = 0;
    } catch (error) {
      try {
        if (bank && bank.close) bank.close();
      } catch (closeError) {}
      try {
        if (out && out.close) out.close();
      } catch (closeError) {}
      throw error;
    }
    return clipInfo;
  }
  // Playing time of a clip in milliseconds, plus a margin.
  function duration(clipInfo: CaravanSfxInfo): number {
    const blocks = Math.floor((clipInfo[1] - 94) / 256);
    return Math.ceil(31.5625 * blocks) + 120;
  }
  function previewDone(): void {
    const callback = onDone;
    timer = 0;
    playing = 0;
    onDone = 0;
    if (callback) callback();
  }
  function stopPreview(): void {
    const active = playing || timer;
    clearTimer();
    if (active) {
      try {
        Pip.audioStop();
      } catch (error) {}
    }
    playing = 0;
    onDone = 0;
  }
  return {
    info: info,
    readPayload: function (
      clip: number,
      level: number,
      startBlock?: number,
      blockCount?: number,
    ): string {
      const clipInfo = info(clip, level);
      const start = startBlock || 0;
      const payload = clipInfo[1] - 94;
      const length = blockCount ? 256 * blockCount : payload - 256 * start;
      if (start < 0) throw new Error('SFX BLOCK START');
      if (length <= 0 || 256 * start + length > payload)
        throw new Error('SFX BLOCK RANGE');
      let bank: EspruinoFile | 0 = 0;
      try {
        bank = E.openFile(bankPath, 'r');
        if (!bank) throw new Error('SFX BANK OPEN');
        bank.seek(clipInfo[0] + 94 + 256 * start);
        const data = bank.read(length) as string | undefined;
        if (!data || data.length !== length) throw new Error('SFX BANK READ');
        if (bank.close) bank.close();
        bank = 0;
        return data;
      } catch (error) {
        try {
          if (bank && bank.close) bank.close();
        } catch (closeError) {}
        throw error;
      }
    },
    startPreview: function (
      clip: number,
      level: number,
      startedCallback?: CaravanPreviewCallback,
      doneCallback?: CaravanPreviewCallback,
    ): number {
      stopPreview();
      if (removed || level <= 0) return 0;
      try {
        const clipInfo = copyClip(clip, level);
        onDone = doneCallback || 0;
        Pip.audioStart(playPath);
        playing = 1;
        if (startedCallback) startedCallback();
        timer = setTimeout(previewDone, duration(clipInfo));
        return 1;
      } catch (error) {
        onDone = 0;
        playing = 0;
        clearTimer();
        try {
          Pip.audioStop();
        } catch (stopError) {}
        return 0;
      }
    },
    stopPreview: stopPreview,
    isPreviewing: function (): number {
      return playing ? 1 : 0;
    },
    bankPath: bankPath,
    remove: function (): void {
      if (removed) return;
      stopPreview();
      removed = 1;
    },
  };
};
