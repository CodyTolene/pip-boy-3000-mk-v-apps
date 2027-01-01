/*
 * PIP-CO Idle Frameworks - resident watcher (Pip-Boy 3000 Mk V)
 *
 * Loaded by the settings app from USER/IDLE_FRAMEWORKS/RUNTIME.min.js and
 * left on Pip.idleframeworks, where it stays until the Pip-Boy restarts.
 *
 * It wraps two OS functions: Pip.kickIdleTimer (called on every wheel event)
 * and showMainMenu. After 2 minutes without input on the OS menu it takes
 * over the screen and the inputs and runs the chosen screensaver module;
 * any input puts the OS page back.
 */

(function (): void {
  // This app's folder on the SD card.
  const BASE = 'USER/IDLE_FRAMEWORKS/';
  // Mesmetron screensavers are blitted without the scanline effect.
  const mesmetronBlit = { noScanEffect: true };
  // Where Espruino keeps the listeners of the three inputs.
  const slots: Array<'#onknob1' | '#onknob2' | '#ontorch'> = [
    '#onknob1',
    '#onknob2',
    '#ontorch',
  ];
  // The OS functions as they were before this file wrapped them.
  const stockKickIdleTimer = Pip.kickIdleTimer as IdleFrameworksHook;
  const stockShowMainMenu = (global as IdleFrameworksGlobal).showMainMenu;
  // Screensaver chosen as the idle screen; undefined = off.
  let selected: IdleFrameworksId | undefined;
  // Pip.remove of the OS main menu. Idle only starts while it is in place,
  // that is, while no app or other page has taken over.
  let menuRemove: (() => void) | undefined;
  // The 2 minute idle timeout.
  let idleTimer: number | undefined;
  // Pending wake() after a wheel event.
  let wakeTimer: number | undefined;
  // 500 ms timer that keeps the radio's music going while idling.
  let radioInterval: number | undefined;
  // The running screensaver.
  let running: IdleFrameworksRunner | undefined;
  // The OS's own input listeners, put aside while the screensaver runs.
  let savedListeners: Array<IdleFrameworksListeners | undefined> | undefined;
  // Pip.radioKPSS as it was when the screensaver started.
  let radioKPSS: PipValue;
  // The submenu page that was open when the screensaver started.
  let savedPage: number | undefined;
  // The object left on Pip.idleframeworks.
  let runtime: IdleFrameworksRuntime;
  // 1 while a screensaver started by the idle timer is up.
  let active = 0;
  // 1 once destroy() has run.
  let destroyed = 0;
  // 1 when the radio or any other audio is playing, so that the built-in
  // screensaver leaves its own music off.
  function audioBusy(): number {
    let stream: string | undefined;
    try {
      if (
        (Pip as IdleFrameworksPip).radioOn ||
        (Pip as IdleFrameworksPip).radioKPSS ||
        (Pip.audioIsPlaying && Pip.audioIsPlaying())
      ) {
        return 1;
      }
      stream = (Pip as IdleFrameworksPip).streamPlaying && Pip.streamPlaying();
      return stream == 'audio' || stream == 'both' ? 1 : 0;
    } catch (error) {
      return 1;
    }
  }
  // Runs a module file, then calls the function it left on Pip[slot] with
  // `args`. Returns the running screensaver, or undefined if it did not start.
  function loadModule(
    path: string,
    slot: 'idleframeworksModule',
    args: IdleFrameworksModuleArg[],
  ): IdleFrameworksRunner | undefined {
    let start: IdleFrameworksPip['idleframeworksModule'];
    let runner: IdleFrameworksStarted | undefined;
    delete (Pip as IdleFrameworksPip)[slot];
    try {
      new Function(require('fs').readFileSync(path))();
      start = (Pip as IdleFrameworksPip)[slot];
      if (typeof start == 'function') {
        runner = start.apply(undefined, args);
      }
    } catch (error) {
      runner = undefined;
    }
    delete (Pip as IdleFrameworksPip)[slot];
    return runner && runner.stop ? (runner as IdleFrameworksRunner) : undefined;
  }
  // A cleared 400-wide 2bpp screen buffer of `height` rows in CCM RAM.
  function createScreen(height: number): Graphics {
    const screen = Graphics.createArrayBuffer(400, height, 2, {
      msb: true,
      buffer: E.toArrayBuffer(E.memoryArea(268468224, 100 * height)),
    });
    screen.clear();
    return screen;
  }
  // Starts screensaver `id` and returns it, or undefined if its files are
  // missing. `busy` is audioBusy() at the time of the call.
  function play(
    id: IdleFrameworksId | undefined,
    busy: number,
  ): IdleFrameworksRunner | undefined {
    let screen: Graphics;
    if (id === 0) {
      screen = createScreen(300);
      screen.flip = (): void => Pip.blitImage(screen, 40, 11);
      return loadModule(BASE + 'BOMBRUN.min.js', 'idleframeworksModule', [
        screen,
        BASE,
        busy,
      ]);
    }
    if (id === '@PIPES' || id === '@PIPESB') {
      screen = createScreen(300);
      screen.flip = (): void => Pip.blitImage(screen, 40, 11);
      // The second argument is 1 for the 3D PIP-PIPES with ball joints.
      return loadModule(BASE + 'PIPESRUN.min.js', 'idleframeworksModule', [
        screen,
        id === '@PIPESB' ? 1 : 0,
      ]);
    }
    if (id === '@PIPQUARIUM') {
      return loadModule(BASE + 'PIPQRUN.min.js', 'idleframeworksModule', [
        'USER/pipquarium.js',
      ]);
    }
    if (typeof id == 'string' && id) {
      // Mesmetron draws on the full 320 rows of the LCD.
      screen = createScreen(320);
      screen.flip = (): void => Pip.blitImage(screen, 40, 0, mesmetronBlit);
      return loadModule(BASE + 'MESIDLE.min.js', 'idleframeworksModule', [
        screen,
        'USER/MESMETRON/',
        id,
      ]);
    }
  }
  // Restarts the 2 minute countdown (if a screensaver is chosen).
  function armIdleTimer(): void {
    if (idleTimer) {
      clearTimeout(idleTimer);
    }
    idleTimer = undefined;
    if (!destroyed && selected !== undefined) {
      idleTimer = setTimeout(onIdle, 120000);
    }
  }
  // The countdown ran out. The anonymous function inside starts the
  // screensaver and returns 1, or returns 0 when this is not the moment
  // (an app or another page is open, the Pip-Boy sleeps, a demo runs...);
  // the countdown then simply starts again.
  function onIdle(): void {
    idleTimer = undefined;
    if (
      !(function (): number {
        let busy: number;
        let index: number;
        if (active || destroyed || selected === undefined) {
          return 1;
        }
        if (
          !menuRemove ||
          Pip.remove !== menuRemove ||
          Pip.sleeping ||
          !Pip.mode ||
          (Pip as IdleFrameworksPip).demoMode ||
          (Pip as IdleFrameworksPip).hideFooter ||
          (Pip as IdleFrameworksPip).HIDenabled ||
          (Pip as IdleFrameworksPip).fadeTimer ||
          (Pip as IdleFrameworksPip)['#onknob1_old'] ||
          (Pip as IdleFrameworksPip)['#onknob2_old']
        ) {
          return 0;
        }
        busy = audioBusy();
        radioKPSS = (Pip as IdleFrameworksPip).radioKPSS;
        savedPage = sm0;
        if (Pip.removeSubmenu) {
          Pip.removeSubmenu();
        }
        delete Pip.removeSubmenu;
        // Put the OS's listeners aside so that only ours receive input.
        savedListeners = [];
        for (index = 0; index < 3; index++) {
          savedListeners[index] = (Pip as IdleFrameworksPip)[slots[index]];
          delete (Pip as IdleFrameworksPip)[slots[index]];
        }
        active = 1;
        Pip.on('knob1', onKnob);
        Pip.on('knob2', onKnob);
        Pip.on('torch', onTorch);
        (Pip as IdleFrameworksPip).hideFooter = 1;
        Pip.removeSubmenu = stopScreensaver;
        if (radioKPSS) {
          (Pip as IdleFrameworksPip).radioKPSS = radioKPSS;
          radioInterval = setInterval(keepRadioPlaying, 500);
        }
        g.setBgColor(0).clear();
        running = play(selected, busy);
        if (running) {
          return 1;
        }
        wake();
        return 0;
      })() &&
      Pip.sleeping !== true
    ) {
      armIdleTimer();
    }
  }
  // Starts the radio's next music clip when the current one has ended.
  function keepRadioPlaying(): void {
    try {
      if ((Pip as IdleFrameworksPip).radioKPSS && !Pip.streamPlaying()) {
        radioPlayClip(CLIP_TYPE.MUSIC).catch((): void => {
          // The radio page reports its own errors.
        });
      }
    } catch (error) {}
  }
  // Either wheel: leave the screensaver.
  function onKnob(): void {
    wake();
  }
  // Torch button: leave the screensaver. The OS does not count a torch press
  // as activity, so restart the countdown here.
  function onTorch(): void {
    wake();
    Pip.kickIdleTimer();
  }
  // Stops the screensaver and gives the screen and inputs back to the OS.
  // Safe to call twice; also installed as Pip.removeSubmenu while idling, so
  // the OS stops the screensaver before it sleeps or changes page.
  function stopScreensaver(): void {
    let index: number;
    let added: IdleFrameworksListeners | undefined;
    if (active) {
      active = 0;
      if (wakeTimer) {
        clearTimeout(wakeTimer);
      }
      wakeTimer = undefined;
      if (radioInterval) {
        clearInterval(radioInterval);
      }
      radioInterval = undefined;
      if (running) {
        try {
          running.stop();
        } catch (error) {}
      }
      running = undefined;
      Pip.removeListener('knob1', onKnob);
      Pip.removeListener('knob2', onKnob);
      Pip.removeListener('torch', onTorch);
      // Put the OS's listeners back, ahead of any added in the meantime.
      for (index = 0; index < 3; index++) {
        added = (Pip as IdleFrameworksPip)[slots[index]];
        if (savedListeners![index] || added) {
          (Pip as IdleFrameworksPip)[slots[index]] = (
            [] as PipCallable[]
          ).concat(savedListeners![index] || [], added || []);
        }
      }
      savedListeners = undefined;
      delete (Pip as IdleFrameworksPip).hideFooter;
      if (Pip.removeSubmenu === stopScreensaver) {
        delete Pip.removeSubmenu;
      }
      if (radioKPSS) {
        (Pip as IdleFrameworksPip).radioKPSS = false;
      }
      if (!Pip.sleeping) {
        g.clear();
        drawFooter();
        armIdleTimer();
      }
    }
  }
  // Leaves the screensaver and redraws the OS page that was open.
  function wake(): void {
    const radioWasOn = radioKPSS;
    let info: FirmwareModeInfo | undefined;
    let pages: string[];
    wakeTimer = undefined;
    if (active) {
      stopScreensaver();
      if (radioWasOn) {
        (Pip as IdleFrameworksPip).radioKPSS = true;
      }
      try {
        info = MODEINFO[Pip.mode] as FirmwareModeInfo | undefined;
        if (info && info.submenu) {
          pages = Object.keys(info.submenu);
          sm0 = savedPage! < pages.length ? savedPage! : 0;
          info.submenu[pages[sm0]]();
        } else if (info && info.fn) {
          info.fn();
        }
        drawHeader(Pip.mode);
      } catch (error) {}
    }
  }
  // Replaces Pip.kickIdleTimer: any wheel event wakes the screensaver or
  // restarts the countdown.
  function kickIdleTimerHook(): void {
    const result = stockKickIdleTimer.apply(Pip, arguments);
    if (!destroyed) {
      if (active) {
        if (!wakeTimer) {
          wakeTimer = setTimeout(wake, 0);
        }
      } else {
        armIdleTimer();
      }
    }
    return result;
  }
  // Replaces showMainMenu: notes the menu's Pip.remove and starts the
  // countdown whenever the OS menu is (re)drawn.
  function showMainMenuHook(): void {
    const result = stockShowMainMenu.apply(undefined, arguments);
    if (!destroyed) {
      menuRemove = Pip.remove;
      armIdleTimer();
    }
    return result;
  }
  runtime = {
    version: 10,
    sel: undefined,
    set: function (id: IdleFrameworksId): void {
      selected = runtime.sel = id;
      armIdleTimer();
    },
    play: play,
    busy: audioBusy,
    // Stops everything and puts the OS functions back.
    destroy: function (): void {
      stopScreensaver();
      if (idleTimer) {
        clearTimeout(idleTimer);
      }
      idleTimer = undefined;
      destroyed = 1;
      if (Pip.kickIdleTimer === kickIdleTimerHook) {
        Pip.kickIdleTimer = stockKickIdleTimer;
      }
      if ((global as IdleFrameworksGlobal).showMainMenu === showMainMenuHook) {
        (global as IdleFrameworksGlobal).showMainMenu = stockShowMainMenu;
      }
      if ((Pip as IdleFrameworksPip).idleframeworks === runtime) {
        delete (Pip as IdleFrameworksPip).idleframeworks;
      }
    },
  };
  Pip.kickIdleTimer = kickIdleTimerHook;
  (global as IdleFrameworksGlobal).showMainMenu = showMainMenuHook;
  (Pip as IdleFrameworksPip).idleframeworks = runtime;
})();
