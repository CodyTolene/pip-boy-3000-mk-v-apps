// Shared with the game's other files: each is read into APP.ts's own scope.
declare const C: PipTwistConsts;
declare let colour:
  ((op: number, list: number, unused: number) => number) | undefined;
declare let turned: KnobDirection;
declare let leave: () => void;
declare let setting: boolean;
declare let leaving: number | undefined;
declare let phase: number;
declare let tick: number | undefined;
declare let keepVolume: () => void;
declare function loud(): void;
declare function hush(): void;
declare function dropScene(): void;
declare function dropMenu(): void;
declare function onFrame(): void;
declare function onKnob(dir: KnobDirection, long?: boolean): void;

(function (): void {
  // Pip-Twist for the Pip-Boy 3000 Mk V. It opens on a main menu, where PLAY
  // offers two modes, Nuka-Cola and Sunset Sarsaparilla, each with its own
  // drinks and save. In a game, turn the left wheel to twist the cap off the
  // bottle; when it pops you earn a cap. Press the wheel for the menu, and hold
  // it in a menu to go back. Under FIZZ OPTIONS: the mode's TWIST UPGRADES
  // (flavors that twist the cap off for you while the game sits open, called
  // twisters here; a flavor's twisters stay locked until you buy that drink's
  // cap), BOTTLE UPGRADES (one-time boosts) and the next drink. Then SOUND,
  // SAVE / LOAD GAME, MAIN MENU and EXIT GAME. Only SAVE GAME saves.
  //
  // The game is in parts, each read into this function's own scope. SCENE is
  // for the bottle screen, and MENU and ACTS for the menus. With memory to
  // spare they all stay in, so switching screens is instant; short of it, each
  // screen lets the other's parts go.
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;
  g.clear();
  // A moment later, so that what started the game is done with and its memory
  // is free.
  let starting: number | undefined = setTimeout(function (): void {
    starting = undefined;
    delete Pip.remove;
    const fs = require('fs');
    process.memory(true);
    E.defrag();
    // Everything is drawn here first, off the screen, in the memory the Pip-Boy
    // keeps for an app's picture. It takes nothing from the game's own memory.
    let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
      msb: true,
      buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
    });
    G.clear();
    // Not enough memory for the game: say so, with the figure, rather than
    // have it stop part way through.
    const short: number = process.memory().free;
    if (short < 2500) {
      G.setColor(3)
        .setFontMonofonto16()
        .setFontAlign(0, 0)
        .drawString('NOT ENOUGH MEMORY: ' + short, 200, 130)
        .drawString('PRESS THE LEFT WHEEL', 200, 170);
      Pip.blitImage(G, 40, 11, { noScanEffect: true });
      const unhook = function (): void {
        Pip.removeListener('knob1', out);
        G = undefined;
      };
      const out = function (dir: KnobDirection): void {
        if (dir) return;
        unhook();
        delete Pip.remove;
        if (typeof showMainMenu !== 'function') E.reboot();
        else showMainMenu();
      };
      Pip.remove = unhook;
      Pip.on('knob1', out);
      return;
    }
    // Keeps the game's code compact in memory: the engine packs each function
    // as it reads it in, while the game is open. Put back on the way out.
    let packing: number | undefined;
    try {
      packing = E.getFlags().pretokenise ? 1 : 0;
      E.setFlags({ pretokenise: 1 });
    } catch (e) {
      // Without the setting the game's code just takes more room.
    }
    eval(fs.readFileSync('USER/PIP_TWIST/STATE.min.js'));
    eval(fs.readFileSync('USER/PIP_TWIST/NUKA.min.js'));
    eval(fs.readFileSync('USER/PIP_TWIST/PLAY.min.js'));
    eval(fs.readFileSync('USER/PIP_TWIST/SETUP.min.js'));

    let gone = false;
    // The timer that watches a held wheel, and when it was last pressed.
    let held: number | undefined;
    let pressed = 0;
    // The Pip-Boy does not dim or sleep on its own while the game is open.
    let idle: number | undefined;

    // The left wheel. A turn comes as 1 or -1 and a press as 0.
    const onWheel = function (dir: KnobDirection): void {
      if (dir) {
        turned = dir;
        // This wheel counts the other way round from the 3000a's knob.
        onKnob(-dir as KnobDirection);
        return;
      }
      const t = getTime();
      if (held !== undefined || t - pressed < 0.03) return;
      pressed = t;
      // On the bottle a press only opens the menu, so it does not wait.
      if (!phase || !global.KNOB1_BTN) {
        onKnob(0);
        return;
      }
      // In a menu: let go to pick, or hold to go back.
      held = setInterval(function (): void {
        const down = KNOB1_BTN.read();
        if (down && getTime() - pressed < C.HOLD) return;
        if (held !== undefined) clearInterval(held);
        held = undefined;
        onKnob(0, down);
      }, 20);
    };

    // The torch button still changes the screen's brightness.
    const onTorch = function (): void {
      Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
      Pip.updateBrightness();
    };

    // Puts the game away. Safe to run more than once.
    const unhook = function (): void {
      if (gone) return;
      gone = true;
      if (tick !== undefined) clearInterval(tick);
      tick = undefined;
      if (held !== undefined) clearInterval(held);
      held = undefined;
      // Turned but not yet pressed: keep the volume now.
      if (setting) keepVolume();
      if (leaving !== undefined) clearTimeout(leaving);
      leaving = undefined;
      hush();
      loud();
      Pip.removeListener('knob1', onWheel);
      Pip.removeListener('torch', onTorch);
      if (idle !== undefined) {
        settings.idleTimeout = idle;
        idle = undefined;
        try {
          if (!Pip.sleeping) Pip.kickIdleTimer();
        } catch (e) {
          // The Pip-Boy arms it again at the next turn of a wheel.
        }
      }
      // Let go of the code, menu and pictures now, not when the game is
      // forgotten.
      colour = undefined;
      dropMenu();
      dropScene();
      G = undefined;
      if (packing !== undefined) {
        try {
          E.setFlags({ pretokenise: packing });
        } catch (e) {
          // It was only ever a saving of room.
        }
      }
      g.clear();
    };

    // EXIT GAME: put the game away and go back to the list of apps. MODE here
    // is the game's own drinks, so the Pip-Boy's is asked for as global.MODE.
    leave = function (): void {
      unhook();
      delete Pip.remove;
      if (typeof showMainMenu !== 'function') {
        E.reboot();
        return;
      }
      showMainMenu();
      try {
        const inv = (global.MODE as Record<string, number>).INV;
        const pages = (global.MODEINFO as PipTwistOsPages)[inv].submenu;
        const i = Object.keys(pages).indexOf('APPS');
        if (i >= 0) {
          Pip.mode = inv;
          global.sm0 = i;
          drawHeader(inv);
          drawFooter();
          submenuApps();
        }
      } catch (e) {
        // The main menu is up; the list of apps is a turn away.
        Pip.mode = null!;
      }
    };

    if (typeof settings === 'object') {
      idle = settings.idleTimeout;
      settings.idleTimeout = 0;
      try {
        Pip.kickIdleTimer();
      } catch (e) {
        // Nothing to stop: the timer is not running.
      }
    }
    Pip.remove = unhook;
    Pip.on('knob1', onWheel);
    Pip.on('torch', onTorch);
    tick = setInterval(function (): void {
      // Asleep or powering off: give the screen back first.
      if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) {
        unhook();
        delete Pip.remove;
        return;
      }
      onFrame();
    }, 50);
  }, 10);
  // Put away before it has started: it does not start.
  Pip.remove = function (): void {
    if (starting !== undefined) clearTimeout(starting);
    starting = undefined;
  };
})();
