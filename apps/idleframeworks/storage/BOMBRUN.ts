/*
 * PIP-CO Idle Frameworks - built-in "PIP-BOY 3000" screensaver (Mk V)
 *
 * Loaded by RUNTIME from USER/IDLE_FRAMEWORKS/BOMBRUN.min.js. It shows the
 * logo (LOGO.bin) for about 5 seconds, then 14 bombs (BOMB.bin) falling
 * across the screen, with FALLOUT.wav on repeat unless other audio was
 * already playing.
 */

(Pip as IdleFrameworksPip).idleframeworksModule = function (
  screen: Graphics,
  path: string,
  audioBusy: number,
): IdleFrameworksRunner {
  // 83 ms frame timer.
  let frameInterval: number | undefined;
  // 10 s timer that restarts the music if it stopped.
  let audioInterval: number | undefined;
  // 71x67 2bpp bomb sprite; undefined until the logo time is over.
  let bombImage: GraphicsImageObject | undefined;
  // Position of each of the 14 bombs.
  let bombX: Int16Array | undefined;
  let bombY: Int16Array | undefined;
  // Frames the logo stays up before the bombs start.
  let logoFrames = 60;
  // Alternates 0 / 1 so the bombs move 2 px, then 3 px, to the left.
  let phase = 0;
  // 1 while this module is the one playing FALLOUT.wav.
  let ownsAudio = 0;
  // 0 once stop() has run.
  let running = 1;
  // Sends bomb `index` back to its start, above and right of the screen.
  function resetBomb(index: number): void {
    switch (index) {
      case 0:
        bombX![index] = 455;
        bombY![index] = -67;
        break;
      case 1:
        bombX![index] = 520;
        bombY![index] = -125;
        break;
      case 2:
        bombX![index] = 585;
        bombY![index] = -85;
        break;
      case 3:
        bombX![index] = 650;
        bombY![index] = -155;
        break;
      case 4:
        bombX![index] = 715;
        bombY![index] = -215;
        break;
      case 5:
        bombX![index] = 780;
        bombY![index] = -115;
        break;
      case 6:
        bombX![index] = 845;
        bombY![index] = -185;
        break;
      case 7:
        bombX![index] = 910;
        bombY![index] = -255;
        break;
      case 8:
        bombX![index] = 360;
        bombY![index] = -300;
        break;
      case 9:
        bombX![index] = 430;
        bombY![index] = -240;
        break;
      case 10:
        bombX![index] = 500;
        bombY![index] = -330;
        break;
      case 11:
        bombX![index] = 570;
        bombY![index] = -270;
        break;
      case 12:
        bombX![index] = 640;
        bombY![index] = -360;
        break;
      default:
        bombX![index] = 710;
        bombY![index] = -210;
    }
  }
  // Starts the music again if something else stopped it.
  function restartAudio(): void {
    if (running && ownsAudio && Pip.audioIsPlaying && !Pip.audioIsPlaying()) {
      try {
        Pip.audioStart(path + 'FALLOUT.wav', { repeat: true });
      } catch (error) {}
    }
  }
  screen.clear();
  // Draws the 240x227 1-bit logo straight from the card, 32 rows at a time,
  // so the whole image is never in memory.
  (function (): void {
    const strip: IdleFrameworksLogoStrip = {
      width: 240,
      height: 0,
      bpp: 1,
      transparent: 0,
      buffer: undefined,
    };
    let file: EspruinoFile | undefined;
    let rows: number;
    let data: string | Uint8Array | undefined;
    let row = 0;
    try {
      file = E.openFile(path + 'LOGO.bin', 'r');
      while (row < 227) {
        rows = Math.min(32, 227 - row);
        data = file.read(rows * 30);
        if (!data) {
          break;
        }
        rows = (data.length / 30) | 0;
        if (!rows) {
          break;
        }
        strip.height = rows;
        strip.buffer = data;
        screen
          .setColor(3)
          .drawImage(strip as GraphicsImageObject, 80, 36 + row);
        row += rows;
      }
    } catch (error) {}
    try {
      if (file) {
        file.close();
      }
    } catch (error) {}
  })();
  screen.flip();
  // One frame: hold the logo, then load the bombs once, then move them.
  // The anonymous function inside loads BOMB.bin and starts the music; it
  // returns 0 if the sprite is missing, and the logo then stays up.
  frameInterval = setInterval(function (): void {
    let index: number;
    if (running) {
      if (logoFrames > 0) {
        logoFrames--;
        screen.flip();
        return;
      }
      if (
        bombImage ||
        (function (): number {
          let data: string | undefined;
          try {
            data = require('fs').readFileSync(path + 'BOMB.bin');
          } catch (error) {}
          if (!data) {
            return 0;
          }
          bombImage = {
            width: 71,
            height: 67,
            bpp: 2,
            transparent: 0,
            buffer: data,
          };
          bombX = new Int16Array([
            455, 390, 325, 255, 185, 520, 445, 370, 295, 610, 535, 460, 385,
            690,
          ]);
          bombY = new Int16Array([
            -67, -22, 18, 62, 106, -125, -170, -215, -260, -70, -120, -170,
            -220, -130,
          ]);
          if (!audioBusy) {
            try {
              Pip.audioStart(path + 'FALLOUT.wav', { repeat: true });
              ownsAudio = 1;
            } catch (error) {}
            if (ownsAudio) {
              audioInterval = setInterval(restartAudio, 10000);
            }
          }
          return 1;
        })()
      ) {
        screen.clear();
        for (index = 0; index < 14; index++) {
          screen.drawImage(
            bombImage!,
            bombX![index] + -40,
            bombY![index] + -10,
          );
          bombX![index] -= phase ? 3 : 2;
          bombY![index] += 2;
          // Three of the bombs fall a little faster.
          if (index === 1 || index === 5 || index === 10) {
            bombX![index]--;
            bombY![index]++;
          }
          if (bombX![index] < -71 && bombY![index] > 320) {
            resetBomb(index);
          }
        }
        phase = phase ? 0 : 1;
        screen.flip();
      } else {
        logoFrames = 60;
      }
    }
  }, 83);
  return {
    // Stops the timers and the music this module started. Safe to call twice.
    stop: function (): void {
      if (running) {
        running = 0;
        if (frameInterval) {
          clearInterval(frameInterval);
        }
        frameInterval = undefined;
        if (audioInterval) {
          clearInterval(audioInterval);
        }
        audioInterval = undefined;
        if (ownsAudio) {
          try {
            Pip.audioStop();
          } catch (error) {}
        }
        ownsAudio = 0;
        bombImage = bombX = bombY = undefined;
      }
    },
  };
};
