/*
 * CARAVAN - music volume patcher
 *
 * The background music is one WAV file whose volume cannot be changed while
 * it plays, so the chosen level is written into the file itself: for the new
 * level CARAVAN_VOLUME.bin holds 3 bytes for each of the file's 812 blocks
 * and one replacement first block. They are written a few blocks at a time
 * so the screen can show progress, and VOLUME_SOUND.cfg then records the
 * level the file is at.
 */
(Pip as CaravanPip).caravanModule = function (
  api: CaravanVolumeApplyApi,
): CaravanVolumeApplyModule {
  const g = api.ui.g;
  const fs = api.fs;
  const basePath = api.basePath;
  // Bytes per volume level in the table: 3 for each of the 812 blocks.
  const TABLE_SIZE = 2436;
  // Size of one block of the music file.
  const BLOCK_SIZE = 1024;
  // Finishes a patch that is running in the background at once.
  let finishNow: (() => void) | 0 = 0;
  return {
    apply: function (done: CaravanVolumeApplyDone | 0): number {
      let config: string | 0 = '';
      let newLevel = 0;
      let appliedLevel = 15;
      let tableFile: EspruinoFile | 0 = 0;
      let musicFile: EspruinoFile | 0 = 0;
      let blockBytes: string | undefined | 0 = 0;
      let firstBlock: string | undefined | 0 = 0;
      let savedUnsync = 0;
      let unsyncChanged = 0;
      let dots = 0;
      let block = 0;
      let timer = 0;
      let finished = 0;
      // Closes the files and, if everything was written, records the level.
      function finish(ok: number): void {
        if (finished) return;
        finished = 1;
        finishNow = 0;
        if (timer) {
          clearTimeout(timer);
          timer = 0;
        }
        try {
          if (tableFile && tableFile.close) tableFile.close();
        } catch (error) {}
        try {
          if (musicFile && musicFile.close) musicFile.close();
        } catch (error) {}
        tableFile = musicFile = 0;
        if (unsyncChanged) {
          try {
            E.setFlags({ unsyncFiles: savedUnsync });
          } catch (error) {}
          unsyncChanged = 0;
        }
        if (ok) {
          try {
            fs.writeFileSync(
              basePath + 'VOLUME_SOUND.cfg',
              (config as string).substr(0, 8) +
                '0123456789ABCDEF'.charAt(newLevel) +
                ((config as string).length > 9
                  ? (config as string).substr(9)
                  : ''),
            );
          } catch (error) {
            ok = 0;
          }
        }
        blockBytes = firstBlock = config = 0;
        if (done) done(ok ? 1 : 0);
      }
      // Patches blocks up to `limit`. Returns 1 when the whole file is done.
      function writeBlocks(limit: number): number {
        while (block < limit) {
          (musicFile as EspruinoFile).seek(94 + block * BLOCK_SIZE);
          if (
            (musicFile as EspruinoFile).write(
              (blockBytes as string).substr(3 * block, 3),
            ) !== 3
          )
            throw new Error('MUSIC WRITE');
          block++;
        }
        if (block < 812) return 0;
        (musicFile as EspruinoFile).seek(3166);
        if (
          (musicFile as EspruinoFile).write(firstBlock as string) !== BLOCK_SIZE
        )
          throw new Error('MUSIC ONSET');
        return 1;
      }
      function drawProgress(): void {
        const suffix = dots === 0 ? '.' : dots === 1 ? '..' : '...';
        if (finished) return;
        g.clear()
          .setColor(3)
          .setFontMonofonto16()
          .setFontAlign(0, 0)
          .drawString('RE-ADJUSTING VOLUME' + suffix, 200, 150)
          .setFontAlign(-1, -1);
        g.flip();
        dots = (dots + 1) % 3;
      }
      try {
        config = fs.readFileSync(basePath + 'VOLUME_SOUND.cfg') || '';
        if (config.length < 8 || config.charAt(6) !== '1') return 1;
        newLevel = parseInt(config.charAt(7), 16);
        if (isNaN(newLevel) || newLevel <= 0) return 1;
        if (newLevel > 15) newLevel = 15;
        if (config.length >= 9) {
          appliedLevel = parseInt(config.charAt(8), 16);
          if (isNaN(appliedLevel) || appliedLevel < 1 || appliedLevel > 15)
            appliedLevel = 15;
        }
        if (newLevel === appliedLevel) return 1;
        tableFile = E.openFile(basePath + 'CARAVAN_VOLUME.bin', 'r');
        if (!tableFile) return 0;
        tableFile.seek(newLevel * TABLE_SIZE);
        blockBytes = tableFile.read(TABLE_SIZE) as string | undefined;
        tableFile.seek(38976 + newLevel * BLOCK_SIZE);
        firstBlock = tableFile.read(BLOCK_SIZE) as string | undefined;
        if (tableFile.close) tableFile.close();
        tableFile = 0;
        if (
          !blockBytes ||
          blockBytes.length !== TABLE_SIZE ||
          !firstBlock ||
          firstBlock.length !== BLOCK_SIZE
        )
          return 0;
        musicFile = E.openFile(basePath + 'LAZY_DAYZ-TIRED.wav', 'r+');
        if (!musicFile) return 0;
        try {
          savedUnsync = E.getFlags().unsyncFiles ? 1 : 0;
          E.setFlags({ unsyncFiles: 1 });
          unsyncChanged = 1;
        } catch (error) {}
        finishNow = function (): void {
          let ok = 0;
          done = 0;
          if (timer) {
            clearTimeout(timer);
            timer = 0;
          }
          try {
            ok = writeBlocks(812);
          } catch (error) {
            ok = 0;
          }
          finish(ok);
        };
        (function step(): void {
          let startedAt = getTime();
          let delay = 0;
          timer = 0;
          if (finished) return;
          drawProgress();
          try {
            if (!writeBlocks(Math.min(block + 16, 812))) {
              delay = 100 - 1000 * (getTime() - startedAt);
              if (delay < 1) delay = 1;
              timer = setTimeout(step, delay);
              return;
            }
            finish(1);
          } catch (error) {
            finish(0);
          }
        })();
        return 2;
      } catch (error) {
        finish(0);
        return 0;
      }
    },
    cancel: function (): void {
      if (finishNow) finishNow();
    },
  };
};
