/*
 * PIP-CO Startup Systems - boot wrapper (Pip-Boy 3000 Mk V)
 *
 * Loaded by the settings app from
 * USER/STARTUP_ANIMATIONS/STARTUP_RUNTIME.min.js. It leaves a factory on
 * Pip.startupanimationsModule; the app calls it and puts the wrapper it
 * returns in place of the OS function playBootAnimation.
 *
 * The wrapper runs the stock function unchanged, except that while it runs
 * Pip.videoStart is shadowed: the stock boot movie (BOOT/BOOT.avi) is swapped
 * for the chosen file. The shadow removes itself on first use and when the
 * stock function returns.
 */
(Pip as StartupAnimationsPip).startupanimationsModule = function (
  stock: StartupAnimationsBoot,
  path: string,
  x: number,
  y: number,
  timeoutMs: number,
  index: number,
): StartupAnimationsBoot {
  function wrapper(arg?: PipValue): PipValue {
    // Pip.remove as the stock function left it: still the same when the
    // timeout fires means the boot screen is still up.
    let bootRemove: (() => void) | undefined;
    // 'videoStopped' listener that notes the video ended by itself.
    let onStopped: () => void;
    // 1 once the video has ended.
    let stopped: number | undefined;
    (Pip as StartupAnimationsPip).videoStart = function (
      file: string,
      options?: PipVideoOptions,
    ): void {
      delete (Pip as StartupAnimationsPip).videoStart;
      if (file == 'BOOT/BOOT.avi') {
        try {
          g.clear();
          Pip.videoStart(path, { x: x, y: y });
          onStopped = function (): void {
            stopped = 1;
            Pip.removeListener('videoStopped', onStopped);
          };
          Pip.on('videoStopped', onStopped);
          // Safety net: stop a video that never reports that it ended.
          setTimeout(function (): void {
            Pip.removeListener('videoStopped', onStopped);
            if (!stopped && Pip.remove === bootRemove) {
              Pip.videoStop();
            }
          }, timeoutMs);
          return;
        } catch (error) {}
      }
      Pip.videoStart(file, options);
    };
    try {
      return stock(arg);
    } finally {
      delete (Pip as StartupAnimationsPip).videoStart;
      bootRemove = Pip.remove;
    }
  }
  wrapper.pipcoStock = stock;
  wrapper.pipcoIndex = index;
  return wrapper;
};
