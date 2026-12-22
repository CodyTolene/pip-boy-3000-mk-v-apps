/**
 * Zion Trail launcher for the Pip-Boy 3000 Mk V.
 *
 * Checks the free memory, makes room by stripping the OS out of memory when
 * there is not enough (the older bootstrap pattern, AGENTS.md 2.6), then runs
 * the game from `USER/ZION_TRAIL/` (CORE, CORE2 and CORE3). The game's scenes
 * are read from ART.pak. If there is still not enough memory the launcher says
 * so and waits: the left wheel starts the game anyway, the power button
 * reboots.
 */
declare let /* OS settings: kept, and created if missing. */
  settings: Partial<PipSettings>;

(function (): void {
  /** Runs the three core files in this scope, in order. */
  function runCore(): void {
    eval(readCore('core.js'));
    eval(readCore('core2.js'));
    eval(readCore('core3.js'));
  }
  const fs = require('fs');
  const D = 'USER/ZION_TRAIL/';
  /** Free blocks the game needs; below it the OS is stripped out first. */
  const NEED = 3900;
  /** Free blocks below which the game asks before it starts. */
  const MIN = 3800;
  let T0: number | undefined;
  let KH: number;
  let PW: number | undefined;
  let ts: number;

  /** Strips the OS out of memory (older bootstrap pattern, AGENTS.md 2.6). */
  let cm: (() => void) | undefined = (): void => {
    if (Pip.remove) Pip.remove();
    if (Pip.removeSubmenu) Pip.removeSubmenu();
    (['demoTimeout', 'idleTimer', 'typeTimer'] as const).forEach((e) => {
      if (Pip[e]) clearTimeout(Pip[e]!);
      Pip[e] = undefined;
    });
    clearInterval();
    clearTimeout();
    clearWatch();
    if (Pip.removeAllListeners) Pip.removeAllListeners();
    g.clear();
    settings = settings || {};
    settings.idleTimeout = 0;
    'BGRECT CHARGE_STAT CLIP_TYPE MEAS_ENB MIN_FW_VER MODEINFO SEQ MODE_SELECTOR RADIO_AUDIO alarmTimeout bC bF bH checkBatteryAndSleep checkMode configureAlarm createDateTimeSubmenu d0 dc drawFooter drawHeader drawText drawVaultNumLogo drawVaultTecLogo enterDemoMode factoryTestMode getRandomExcluding ftm getUserApps getUserAudio getUserVideos icons lastValue leaveDemoMode mPrev modes playBootAnimation rd readRDSData saveSettings showAlarm showMainMenu showVaultAssignment sm0 stationName stationNameSegments stationNameTemp submenuAbout submenuApparel submenuApps submenuAudio submenuBlank submenuClock submenuConnect submenuDiagnostics submenuExtTerminal submenuInvAttach submenuMaintenance submenuMap submenuPalette submenuRad submenuRadio submenuSetAlarm submenuSetAlarmTime submenuSetDateTime submenuStats submenuStatus submenuVideos tm0 ts0 ui wakeFromSleep wakeOnLongPress'
      .split(' ')
      .forEach((e) => {
        try {
          delete global[e];
        } catch (e) {}
      });
    '#onknob1 btnDownPrev btnPlayPrev btnUpPrev clockVertical demoMode demoTimeout fadeOff fadeOn getDateAndTime measurePin offAnimation offOrSleep setDateAndTime typeText'
      .split(' ')
      .forEach((e) => {
        try {
          delete (Pip as PipController & Record<string, PipValue>)[e];
        } catch (e) {}
      });
    if (Pip.addWatches) Pip.addWatches();
  };

  /**
   * Shows one of the launcher's messages (SAY.ts): 0 loading, 1 low, 2 error.
   * `s` is never passed: SAY.ts assigns its function to it, so that stays local.
   */
  const showMsg = (
    k: number,
    f?: number | string,
    s?: ZionTrailMessage,
  ): void => {
    try {
      eval(fs.readFileSync(D + 'say.js'))(k, f, MIN);
    } catch (e) {}
  };

  /** Reads a core file, or throws when it is missing. */
  const readCore = (e: string): string => {
    const r = fs.readFileSync(D + e);
    if (!r) throw 'missing ' + e;
    return r;
  };

  /** Waits for the power button, then reboots. */
  const wait = (): void => {
    PW = setInterval((): void => {
      if (typeof BTN_POWER !== 'undefined' && BTN_POWER.read()) {
        if (PW) clearInterval(PW);
        PW = undefined;
        E.reboot();
      }
    }, 50);
  };

  /** Runs the game; on an error shows it and waits for the power button. */
  const start = (): void => {
    try {
      runCore();
    } catch (e) {
      try {
        showMsg(2, e);
      } catch (e) {}
      wait();
    }
  };

  /** Left wheel press on the low-memory screen: start the game anyway. */
  const goOn = (e: number): void => {
    if (e || getTime() - ts < 0.5) return;
    KH = 0;
    Pip.removeListener('knob1', goOn);
    if (PW) clearInterval(PW);
    PW = undefined;
    start();
  };

  T0 = setTimeout((): void => {
    T0 = undefined;
    try {
      showMsg(0);
      if (process.memory().free < NEED) {
        const e = (Pip as ZionTrailPip)['#ontorch'];
        const t = e ? ('function' == typeof e ? [e] : e.slice()) : [];
        cm!();
        t.forEach((f: () => void): void => Pip.on('torch', f));
      }
      cm = undefined;
      const e = process.memory().free;
      if (e >= MIN) return start();
      KH = 1;
      ts = getTime();
      Pip.on('knob1', goOn);
      wait();
      showMsg(1, e);
    } catch (e) {
      showMsg(2, e);
      wait();
    }
  }, 10);
})();
