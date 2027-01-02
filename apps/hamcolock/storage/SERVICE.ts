global.HAMCO_LOCK_AUTO_RESULT = (function (
  startup: boolean,
  requestedMode?: HamcoLockMode,
): boolean {
  // This optional service owns two small reversible RAM wrappers, not the OS.
  // It never calls sleep/wake, never writes storage/config, and never draws.
  // It schedules no recurring timer, including while the device sleeps.
  const filesystem = require('fs');
  const appPath = 'USER/hamcolock.js';
  const configPath = 'USER/HAMCOLOCK/LOCK.JSON';
  const old = global.HAMCO_LOCK_AUTO as Record<string, PipValue>;
  if (old && typeof old.stop === 'function') old.stop();
  let mode: HamcoLockMode = 'off';
  let enabled = false;
  let pendingWake = '';
  let launchTimer: number | undefined;
  // One short RAM status, never written to SD or flash.
  function trace(value: string): void {
    global.HAMCO_LOCK_TRACE = value;
  }
  trace('INSTALL');
  let originalMenu = global.showMainMenu as PipCallable;
  let originalOff = Pip.offOrSleep;
  const startupMode = (): boolean => mode === 'startup' || mode === 'both';
  const wakeMode = (): boolean => mode === 'wake' || mode === 'both';

  // The Espruino regexp engine does not support all JS quantifiers/groups.
  function allDigits(value: string): boolean {
    if (!value.length) return false;
    for (let index = 0; index < value.length; index++) {
      const code = value.charCodeAt(index);
      if (code < 48 || code > 57) return false;
    }
    return true;
  }

  function readMode(): HamcoLockMode {
    try {
      const stat = filesystem.statSync(configPath);
      if (!stat || stat.dir || stat.size > 256) return 'off';
      const data = JSON.parse(
        filesystem.readFileSync(configPath),
      ) as HamcoLockConfig;
      if (
        !data ||
        typeof data.pin !== 'string' ||
        data.pin.length !== 4 ||
        !allDigits(data.pin) ||
        typeof data.faction !== 'number' ||
        data.faction !== Math.floor(data.faction) ||
        data.faction < 0 ||
        data.faction >= 26
      )
        return 'off';
      const value = requestedMode || data.mode;
      if (value === 'startup' || value === 'wake' || value === 'both')
        return value;
    } catch (error) {
      // Missing/unreadable/corrupt settings disable automatic prompting.
    }
    return 'off';
  }

  function cancelLaunch(): void {
    if (launchTimer !== undefined) clearTimeout(launchTimer);
    launchTimer = undefined;
  }

  function stop(): undefined {
    delete global.HAMCO_LOCK_TRACE;
    enabled = false;
    pendingWake = '';
    cancelLaunch();
    // Never remove another app's later wrapper.
    if (global.showMainMenu === menu) global.showMainMenu = originalMenu;
    const ownedSleepHook = Pip.offOrSleep === off;
    if (ownedSleepHook) Pip.offOrSleep = originalOff;
    delete global.HAMCO_LOCK_AUTO;
    delete global.HAMCO_LOCK_AUTO_LAUNCH;
    // Refresh the stock timer only after the service has released its state.
    if (ownedSleepHook && !Pip.sleeping && Pip.kickIdleTimer)
      Pip.kickIdleTimer();
    return undefined;
  }

  /** Launch once, only if the stock menu is still current and memory is ample. */
  function queue(): void {
    if (
      !enabled ||
      launchTimer !== undefined ||
      (Pip.sleeping && Pip.sleeping !== 'BUSY') ||
      typeof Pip.remove !== 'function'
    )
      return;
    trace('QUEUE');
    const menuCleanup = Pip.remove;
    let waits = 0;
    function ready(): void {
      launchTimer = undefined;
      if (
        !enabled ||
        Pip.remove !== menuCleanup ||
        (global.BTN_POWER && BTN_POWER.read()) ||
        (global.KNOB1_BTN && KNOB1_BTN.read())
      ) {
        trace('BYPASS OR MENU CHANGED');
        return;
      }
      // In firmware 1.33 and 1.35 the wake menu opens before the LCD fade clears BUSY.
      // Wait only after the stock menu returned, not during ordinary sleep.
      if (Pip.sleeping === 'BUSY') {
        if (++waits < 12) launchTimer = setTimeout(ready, 250);
        else trace('BUSY TIMEOUT');
        return;
      }
      if (Pip.sleeping) {
        trace('STILL SLEEPING');
        return;
      }
      try {
        if (global.HAMCO_LOCK_ACTIVE) {
          trace('APP ACTIVE');
          return;
        }
        const free = process.memory().free;
        if (free < 1700) {
          trace('LOW RAM ' + free);
          return;
        }
        const data = filesystem.statSync(appPath);
        if (!data || data.dir || data.size > 20000) {
          trace('APP MISSING');
          return;
        }
        global.HAMCO_LOCK_AUTO_LAUNCH = true;
        trace('LAUNCH ' + free);
        new Function(filesystem.readFileSync(appPath))();
        trace(global.HAMCO_LOCK_ACTIVE ? 'LOGIN OPEN' : 'APP NOT ACTIVE');
      } catch (error) {
        trace('LAUNCH ERROR');
        delete global.HAMCO_LOCK_ACTIVE;
        // If failure occurred before the existing stock menu was touched,
        // leave it alone. Otherwise clean the partial app and restore stock UI.
        if (Pip.remove !== menuCleanup) {
          try {
            if (Pip.remove) Pip.remove();
          } catch (restoreError) {
            trace('APP CLEANUP ERROR');
          }
          delete Pip.remove;
          // A stock menu failure is fatal; let the original error surface.
          originalMenu();
        }
      } finally {
        delete global.HAMCO_LOCK_AUTO_LAUNCH;
      }
    }
    launchTimer = setTimeout(ready, 450);
  }

  /** Wake finishes by showing the main menu; ordinary menu navigation is ignored. */
  function menu(argument?: PipValue): undefined {
    originalMenu(argument);
    if (!enabled || !pendingWake || (Pip.sleeping && Pip.sleeping !== 'BUSY'))
      return;
    const reason = pendingWake;
    trace('MENU ' + reason.toUpperCase());
    pendingWake = '';
    if (
      (reason === 'startup' && startupMode()) ||
      (reason === 'wake' && wakeMode())
    )
      queue();
    return undefined;
  }

  /** Let the stock sleep path finish, preserving its options exactly. */
  function off(options?: PipOffOrSleepOptions): void {
    cancelLaunch();
    if (enabled && !Pip.sleeping) {
      // 1.33 and 1.35 set longPressToWake for the boot-animation-style long press.
      // The flag is read only; the stock handler still controls all power.
      pendingWake =
        typeof settings !== 'undefined' && settings.longPressToWake === true
          ? 'startup'
          : 'wake';
      trace('SLEEP ' + pendingWake.toUpperCase());
    }
    try {
      originalOff.call(Pip, options);
    } finally {
      if (!Pip.sleeping) {
        pendingWake = '';
        trace('SLEEP NOT ENTERED');
      }
    }
  }

  mode = readMode();
  if (mode === 'off') {
    trace('MODE OFF OR CONFIG');
    return !requestedMode || requestedMode === 'off';
  }
  // Only the standard 1.33 and 1.35 lifecycles have been inspected; CFW adds a numeric suffix.
  const version = typeof VERSION === 'string' ? VERSION : '';
  const prefix = version.substr(0, 5);
  if (
    version !== '1.33' &&
    version !== '1.35' &&
    ((prefix !== '1.33.' && prefix !== '1.35.') ||
      !allDigits(version.substr(5)))
  ) {
    trace('OS NOT SUPPORTED');
    return false;
  }
  if (typeof originalMenu !== 'function' || typeof originalOff !== 'function') {
    trace('HOOK NOT FOUND');
    return false;
  }
  enabled = true;
  global.HAMCO_LOCK_AUTO = { stop: stop };
  global.showMainMenu = menu;
  Pip.offOrSleep = off;
  trace('ARMED ' + mode.toUpperCase());
  if (!Pip.sleeping && Pip.kickIdleTimer) Pip.kickIdleTimer();
  if (startup && startupMode()) queue();
  return true;
})(
  global.HAMCO_LOCK_BOOT_REQUEST === true,
  global.HAMCO_LOCK_MODE_REQUEST as HamcoLockMode,
);
