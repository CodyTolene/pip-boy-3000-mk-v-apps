/**
 * Caravan launcher for the Pip-Boy 3000 Mk V (USER/caravan.js).
 *
 * It owns the app's 400 x 300 screen buffer, the wheels and the torch button, the exit (hold the left wheel for 2 seconds)
 * and the idle setting. It checks the free memory, then runs CORE.JS from USER/CARAVAN/ in this scope. The scenes
 * (MENU, GAME, RES, TUT, VOL, APPLY) are read from the card by CORE.JS when they are needed. If there is not enough memory
 * the launcher says so and waits: the left wheel starts the game anyway, holding it for 2 seconds leaves.
 */
(function (): void {
  // close the INV > APPS page that launched this app
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;
  const fs = require('fs'),
    D = 'USER/CARAVAN/',
    GA = 268468224, // the app's screen buffer: 30,000 bytes of CCM RAM (0x10008000), 400 x 300 at 2 bits, shown at (40, 11)
    MIN = 3100; // free blocks below which the game asks before it starts
  let RM: (() => void) | 0 = 0, // CORE.JS's stop()
    K1: ((d: number) => void) | 0 = 0, // the handler of the left wheel (CORE.JS, or the low-memory question)
    K2: ((d: number) => void) | 0 = 0, // the handler of the top wheel
    NAT = 0, // 1 when CORE.JS draws through CNAT.BIN (the screen is then sent when something changed)
    RF: (() => void) | 0 = 0 as (() => void) | 0, // CORE.JS's fl(), the function that sends the picture to the screen
    T0 = 0,
    XT = 0,
    FI = 0,
    HS = 0,
    LK = 0,
    TK = 0,
    gone = 0,
    idle = 0, // 1 while settings.idleTimeout is 0
    idleOld = 0;
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(GA, 30000)),
  });
  G.flip = function (): void {
    Pip.blitImage(G!, 40, 11);
  };
  function say(a: string, b?: string, c?: string): void {
    try {
      G!
        .clear()
        .setColor(3)
        .setFontMonofonto23()
        .setFontAlign(0, 0)
        .drawString('CARAVAN', 200, 90);
      G!.setFontMonofonto16();
      if (a) G!.drawString(a, 200, 140);
      if (b) G!.drawString(b, 200, 170);
      if (c) G!.drawString(c, 200, 200);
      G!.flip();
    } catch (e) {}
  }
  function run(): void {
    eval(fs.readFileSync(D + 'CORE.JS'));
  }
  function start(): void {
    try {
      run();
    } catch (e) {
      say(
        'Could not start',
        String(e).slice(0, 40),
        'Hold the left wheel to leave',
      );
    }
  }
  // the Pip-Boy must not go to sleep while a static screen is open
  function noIdle(): void {
    if (!idle && typeof settings === 'object') {
      idleOld = settings.idleTimeout;
      settings.idleTimeout = 0;
      idle = 1;
      try {
        Pip.kickIdleTimer();
      } catch (e) {}
    }
  }
  function backIdle(): void {
    if (idle) {
      settings.idleTimeout = idleOld;
      idle = 0;
      if (!Pip.sleeping)
        try {
          Pip.kickIdleTimer();
        } catch (e) {}
    }
  }
  // the left wheel (positive = up, 0 = press): remembers when it was pressed for the 2 second hold
  function onKnob1(d: number): void {
    const t = getTime();
    if (!(t - LK < 0.03)) {
      LK = t;
      if (!d) HS = t;
      if (K1) K1(d);
    }
  }
  function onKnob2(d: number): void {
    if (d && K2) K2(d);
  }
  // the torch button cycles the brightness, like in the other Mk V apps
  function onTorch(): void {
    Pip.brightness =
      [1, 5, 10, 15, 20].find(function (v: number): boolean {
        return v > Pip.brightness;
      }) || 1;
    Pip.updateBrightness();
  }
  // the low-memory question: the left wheel press goes on
  function goOn(d: number): void {
    if (!d) {
      K1 = 0;
      start();
    }
  }
  // releases every timer, listener and loaded scene, the sound volume and the idle setting. Safe to call again; it is Pip.remove
  function unhook(): void {
    if (FI) clearInterval(FI);
    FI = 0;
    if (XT) clearTimeout(XT);
    XT = 0;
    if (T0) clearTimeout(T0);
    T0 = 0;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    K1 = K2 = HS = 0;
    if (!gone) {
      gone = 1;
      const r = RM;
      RM = 0;
      try {
        r && r();
      } catch (e) {}
    }
    try {
      Pip.audioStop();
    } catch (e) {}
    try {
      Pip.setVol(33);
    } catch (e) {}
    backIdle();
    G = undefined;
    g.clear();
  }
  // back to INV > APPS (or a restart when the menu is not there)
  function exit(): void {
    XT = 0;
    if (Pip.remove) Pip.remove();
    delete Pip.remove;
    if (typeof showMainMenu === 'function') {
      showMainMenu();
      try {
        const i = Object.keys(
          (MODEINFO[MODE.INV] as CaravanModeInfo).submenu,
        ).indexOf('APPS');
        if (i >= 0) {
          Pip.mode = MODE.INV;
          sm0 = i;
          drawHeader(MODE.INV);
          drawFooter();
          submenuApps();
        }
      } catch (e) {
        (Pip as CaravanPipMode).mode = null;
      }
    } else {
      E.reboot();
    }
  }
  // defers exit() by 10 ms so that the press that asked for it is not handled twice
  function quit(): void {
    if (!XT) XT = setTimeout(exit, 10);
  }
  Pip.remove = unhook;
  g.clear();
  noIdle();
  say('LOADING...');
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  // every 50 ms: the power button, the 2 second hold of the left wheel, and the picture again (the Pip-Boy's own blit every time,
  // the colour screen once a second, because it is sent whenever the game draws something)
  FI = setInterval(function (): void {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) {
      unhook();
      return;
    }
    if (HS) {
      if (global.KNOB1_BTN && KNOB1_BTN.read()) {
        if (getTime() - HS > 2) {
          HS = 0;
          quit();
        }
      } else {
        HS = 0;
      }
    }
    if (!NAT || ++TK >= 20) {
      TK = 0;
      if (G) {
        if (NAT && RF) RF();
        else G.flip();
      }
    }
  }, 50);
  T0 = setTimeout(function (): void {
    T0 = 0;
    try {
      const f = process.memory(true).free;
      if (f >= MIN) return start();
      K1 = goOn;
      say(
        'Low memory: ' + f + ' blocks free',
        'Left wheel: try anyway',
        'Hold left wheel: leave',
      );
    } catch (e) {
      say('Could not start', String(e).slice(0, 40));
    }
  }, 10);
})();
