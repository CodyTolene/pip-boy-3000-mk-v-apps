/*
 * PIP-CO Idle Frameworks - Mesmetron screensaver module (Pip-Boy 3000 Mk V)
 *
 * Loaded by RUNTIME from USER/IDLE_FRAMEWORKS/MESIDLE.min.js. It runs one
 * screensaver file of the installed Mesmetron app against a stand-in for
 * Pip.MSM, then draws it every 40 ms. Mesmetron's files are read, never
 * changed.
 */
(Pip as IdleFrameworksPip).idleframeworksModule = function (
  screen: Graphics,
  path: string,
  file: string,
): IdleFrameworksRunner | undefined {
  // What a Mesmetron screensaver file expects to find on Pip.MSM.
  const standIn: IdleFrameworksMesmetron = {
    G: screen,
    path: path,
    rnd: function (max: number): number {
      return Math.floor(Math.random() * max);
    },
    mod: undefined,
    sel: 0,
    err: '',
  };
  // The real Pip.MSM, if Mesmetron left one; put back once the file has run.
  const previous = (Pip as IdleFrameworksPip).MSM;
  // The screensaver the file created.
  let saver: IdleFrameworksMesmetronModule | undefined;
  // 40 ms frame timer.
  let frameInterval: number | undefined;
  // Stops drawing and lets go of the screensaver. Safe to call twice.
  function stop(): void {
    if (frameInterval) {
      clearInterval(frameInterval);
    }
    frameInterval = undefined;
    saver = undefined;
    standIn.mod = undefined;
  }
  (Pip as IdleFrameworksPip).MSM = standIn;
  try {
    new Function(require('fs').readFileSync(path + file))();
    saver = standIn.mod;
  } catch (error) {
    saver = undefined;
  }
  if (previous) {
    (Pip as IdleFrameworksPip).MSM = previous;
  } else {
    delete (Pip as IdleFrameworksPip).MSM;
  }
  if (saver && saver.init && saver.draw) {
    try {
      screen.clear();
      saver.init(0);
    } catch (error) {
      stop();
      return;
    }
    frameInterval = setInterval(function (): void {
      try {
        if (saver!.draw!(screen) !== false) {
          screen.flip();
        }
      } catch (error) {
        stop();
      }
    }, 40);
    return { stop: stop };
  }
  stop();
};
