/*
 * PIP-CO Idle Frameworks - settings app (Pip-Boy 3000 Mk V)
 * Author: @LlamaYeYe
 *
 * Lives in INV > APPS. Lets you choose the idle screensaver and preview it. It
 * does not draw any screensaver itself; it loads
 * USER/IDLE_FRAMEWORKS/RUNTIME.min.js, which stays resident after this app
 * closes and starts the screensaver after 2 minutes of inactivity.
 *
 * Screensavers offered:
 *   PIP-BOY 3000  built-in (BOMBRUN.min.js)
 *   Mesmetron     every screensaver listed by the installed Mesmetron app
 *                 (USER/MESMETRON/title.min.js); it is read, never changed
 *   Pipquarium    the installed Pipquarium app (USER/pipquarium.js), if present
 *
 * Controls
 *   Left wheel   rotate: move   | press: select   | hold 2 s: leave the app
 *   Right wheel  rotate: move
 *   Torch        cycles screen brightness
 *   Any input while a preview plays ends the preview.
 */
(function (): void {
  if (Pip.removeSubmenu) {
    Pip.removeSubmenu();
  }
  delete Pip.removeSubmenu;
  if (Pip.remove) {
    Pip.remove();
  }
  delete Pip.remove;
  // Shorthand for the SD-card file module.
  const fs = require('fs');
  // This app's own folder on the SD card.
  const BASE = 'USER/IDLE_FRAMEWORKS/';
  // Folder of the installed Mesmetron app. Idle only reads from it.
  const MESMETRON = 'USER/MESMETRON/';
  // Launcher script of the installed Pipquarium app. Idle only runs it.
  const PIPQUARIUM_APP = 'USER/pipquarium.js';
  // Screensaver id that stands for the Pipquarium app.
  const PIPQUARIUM_ID = '@PIPQUARIUM';
  // Version of the resident runtime this app was written for (RUNTIME.min.js).
  const RUNTIME_VERSION = 2;
  // The resident watcher (Pip.idleframeworks) once RUNTIME.min.js is loaded.
  let runtime: IdleFrameworksRuntime | undefined;
  // 176x98 1-bit title logo (TITLE.bin); undefined if the file is missing.
  let titleImage: GraphicsImageObject | undefined;
  // Screensaver chosen as the idle screen: 0 = built-in, '@PIPQUARIUM', or a
  // Mesmetron file name (for example 'bombs.min.js'); undefined = off.
  let selected: IdleFrameworksId | undefined;
  // The running preview's { stop() } object.
  let previewing: IdleFrameworksRunner | undefined;
  // Short delay before a preview starts (lets the screen settle).
  let previewTimer: number | undefined;
  // Timeout that removes the message box.
  let noticeTimer: number | undefined;
  // 50 ms timer: redraws the menu, polls the power button and times the 2 s
  // hold.
  let frameInterval: number | undefined;
  // Pending exit-to-apps timeout.
  let exitTimer: number | undefined;
  // 400x300 2bpp menu buffer in CCM RAM, blitted to the LCD at (40, 11).
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(268468224, 30000)),
  });
  // Menu text for the installed screensavers (after the built-in entry).
  let names: string[] | undefined = [];
  // Matching screensaver ids, in the same order as `names`.
  let ids: string[] | undefined = [];
  // 1 while a screensaver's own page (Idle on/off, Preview, Back) is open.
  let inSubmenu = 0;
  // Highlighted row of the screensaver list.
  let listRow = 0;
  // First visible row of the list (5 rows fit).
  let scrollTop = 0;
  // List entry whose page is open.
  let openItem = 0;
  // Highlighted row of that page: 0 = Idle on/off, 1 = Preview, 2 = Back.
  let subRow = 0;
  // Time of the last accepted left-wheel event (30 ms debounce).
  let lastKnobTime = 0;
  // Time the left wheel was pressed; 0 when it is not held.
  let pressStart = 0;
  // Copies the buffer to the LCD.
  const blit = (): void => Pip.blitImage(G, 40, 11);
  // Screensaver id for list entry `index` (entry 0 is the built-in one).
  function providerIdAt(index: number): IdleFrameworksId {
    if (index == 0) {
      return 0;
    } else {
      return ids![index - 1];
    }
  }
  // Draws one line of menu text at height `y`.
  function drawText(y: number, text: string): void {
    G!
      .setColor(3)
      .setFontMonofonto16()
      .setFontAlign(-1, -1)
      .drawString(text, 38, y);
  }
  // Draws one menu row: optional highlight bar, text, and an ENABLED tag.
  function drawRow(
    y: number,
    text: string,
    highlighted: boolean,
    enabled?: boolean,
  ): void {
    if (highlighted) {
      G!.setColor(1).fillRect(26, y - 4, 373, y + 22);
    }
    drawText(y, text);
    if (enabled) {
      G!.setFontAlign(1, -1).drawString('ENABLED', 368, y);
    }
  }
  // Redraws the whole screen: the title, then either the screensaver list or
  // one screensaver's page.
  function render(): void {
    let row: number;
    let totalRows: number;
    let thumbHeight: number;
    let thumbTop: number;
    let id: IdleFrameworksId | undefined;
    if (G && !previewing && !previewTimer) {
      G.clear().setColor(3);
      if (titleImage) {
        G.drawImage(titleImage, 112, 8);
      } else {
        G.setFontMonofonto23()
          .setFontAlign(0, 0)
          .drawString('PIP-CO IDLE FRAMEWORKS', 200, 56);
      }
      if (inSubmenu) {
        id = providerIdAt(openItem);
        drawRow(
          120,
          (openItem == 0 ? 'PIP-BOY 3000' : names![openItem - 1]) +
            ' Idle: ' +
            (id === selected ? 'ENABLED' : 'DISABLED'),
          subRow == 0,
        );
        drawRow(160, 'Preview Screensaver', subRow == 1);
        drawRow(200, '< Back', subRow == 2);
        drawText(240, 'Idle Time: 2 Minutes');
      } else {
        drawText(110, 'Screensaver Idle Animations:');
        totalRows = names!.length + 2;
        if (listRow < scrollTop) {
          scrollTop = listRow;
        }
        if (listRow > scrollTop + 4) {
          scrollTop = listRow - 4;
        }
        scrollTop = E.clip(scrollTop, 0, Math.max(0, totalRows - 5));
        row = scrollTop;
        for (; row < totalRows && row < scrollTop + 5; row++) {
          id = row < totalRows - 1 ? providerIdAt(row) : undefined;
          drawRow(
            136 + (row - scrollTop) * 30,
            row == 0
              ? 'PIP-BOY 3000'
              : row < totalRows - 1
                ? names![row - 1]
                : '< Back',
            row == listRow,
            row < totalRows - 1 && id === selected,
          );
        }
        if (totalRows > 5) {
          thumbHeight = Math.max(18, Math.floor(730 / totalRows));
          thumbTop =
            132 +
            Math.floor(((146 - thumbHeight) * scrollTop) / (totalRows - 5));
          G.setColor(3)
            .drawRect(380, 132, 384, 278)
            .fillRect(381, thumbTop + 1, 383, thumbTop + thumbHeight - 1);
        }
      }
      G.flip();
    }
  }
  // Shows a message box for two seconds, then redraws the menu.
  function showNotice(text: string): void {
    if (G) {
      G.flip = blit;
      G.setColor(0)
        .fillRect(48, 160, 351, 214)
        .setColor(3)
        .drawRect(48, 160, 351, 214)
        .drawRect(50, 162, 349, 212)
        .setFontMonofonto16()
        .setFontAlign(0, 0)
        .drawString(text, 200, 187);
      G.flip();
      if (noticeTimer) {
        clearTimeout(noticeTimer);
      }
      noticeTimer = setTimeout(() => {
        noticeTimer = undefined;
        render();
      }, 2000);
    }
  }
  // Ends a running or pending preview and redraws the menu.
  function stopPreview(): void {
    if (previewTimer) {
      clearTimeout(previewTimer);
    }
    previewTimer = undefined;
    if (previewing) {
      try {
        previewing.stop();
      } catch (error) {}
      // Mesmetron and Pipquarium use the whole screen, so wipe it first.
      g.clear();
    }
    previewing = undefined;
    if (G) {
      G.flip = blit;
      inSubmenu = 1;
      subRow = 1;
      render();
    }
  }
  // Plays the standard UI click for a wheel (1, 2) or the OK sound (0).
  function clickSound(kind: number, dir?: number): void {
    try {
      if (kind == 1) {
        Pip.knob1Click(dir!);
      } else if (kind == 2) {
        Pip.knob2Click(dir!);
      } else {
        Pip.audioStartVar(Pip.audioBuiltin('OK'));
      }
    } catch (error) {}
  }
  // Moves the highlight by `delta`, wrapping around.
  function moveSelection(delta: number): void {
    const totalRows = names!.length + 2;
    if (inSubmenu) {
      subRow = (subRow + delta + 3) % 3;
    } else {
      listRow = (listRow + delta + totalRows) % totalRows;
    }
    render();
  }
  // Left-wheel press. In the list: open the highlighted screensaver's page, or
  // leave on Back. On a page: toggle Idle on/off, start a preview, or go back.
  // The anonymous function inside starts the preview after a 120 ms delay.
  function onPress(): void {
    const id = providerIdAt(openItem);
    if (inSubmenu) {
      if (subRow == 2) {
        clickSound(0);
        inSubmenu = 0;
        listRow = openItem;
        render();
        return;
      } else if (subRow == 0) {
        clickSound(0);
        selected = selected === id ? undefined : id;
        render();
        return;
      } else {
        (function (id: IdleFrameworksId): void {
          if (!previewing && !previewTimer) {
            if (noticeTimer) {
              clearTimeout(noticeTimer);
            }
            noticeTimer = undefined;
            previewTimer = setTimeout(() => {
              previewTimer = undefined;
              if (G) {
                try {
                  previewing = runtime
                    ? runtime.play(id, runtime.busy())
                    : undefined;
                } catch (error) {
                  previewing = undefined;
                }
                if (!previewing) {
                  render();
                  showNotice('SCREENSAVER FILES MISSING');
                }
              }
            }, 120);
          }
        })(id);
        return;
      }
    } else {
      clickSound(0);
      if (listRow == names!.length + 1) {
        quit();
        return;
      } else {
        openItem = listRow;
        inSubmenu = 1;
        subRow = 0;
        render();
        return;
      }
    }
  }
  // Left wheel: rotate moves (direction is reversed on the Mk V), press
  // selects. Any input ends a preview.
  function onKnob1(dir: KnobDirection): void {
    const now = getTime();
    if (!(now - lastKnobTime < 0.03)) {
      lastKnobTime = now;
      if (!dir) {
        pressStart = now;
      }
      if (previewing || previewTimer) {
        stopPreview();
      } else if (dir) {
        clickSound(1, dir);
        moveSelection(dir > 0 ? -1 : 1);
      } else {
        onPress();
      }
    }
  }
  // Right wheel: rotate moves. Any input ends a preview.
  function onKnob2(dir: KnobDirection): void {
    if (dir) {
      if (previewing || previewTimer) {
        stopPreview();
      } else {
        clickSound(2, dir);
        moveSelection(dir > 0 ? 1 : -1);
      }
    }
  }
  // Torch button: cycles the screen brightness.
  function onTorch(): void {
    Pip.brightness =
      [1, 5, 10, 15, 20].find((level) => level > Pip.brightness) || 1;
    Pip.updateBrightness();
  }
  // Releases every timer and listener the app owns and hands the chosen
  // screensaver to the resident watcher. Safe to call more than once; assigned
  // to Pip.remove.
  function unhook(): void {
    if (G) {
      if (frameInterval) {
        clearInterval(frameInterval);
      }
      frameInterval = undefined;
      if (exitTimer) {
        clearTimeout(exitTimer);
      }
      exitTimer = undefined;
      if (noticeTimer) {
        clearTimeout(noticeTimer);
      }
      noticeTimer = undefined;
      if (previewTimer) {
        clearTimeout(previewTimer);
      }
      previewTimer = undefined;
      if (previewing) {
        try {
          previewing.stop();
        } catch (error) {}
      }
      previewing = undefined;
      Pip.removeListener('knob1', onKnob1);
      Pip.removeListener('knob2', onKnob2);
      Pip.removeListener('torch', onTorch);
      if (runtime) {
        if (selected !== undefined) {
          runtime.set(selected);
        } else {
          runtime.destroy();
        }
      }
      G = runtime = titleImage = names = ids = undefined;
      pressStart = 0;
      g.clear();
    }
  }
  // Closes the app and returns to INV > APPS (or reboots if the menu is
  // unavailable).
  function exitToApps(): void {
    exitTimer = undefined;
    Pip.remove!();
    delete Pip.remove;
    if (typeof showMainMenu == 'function') {
      showMainMenu();
      try {
        const appsIndex = Object.keys(
          (MODEINFO[MODE.INV] as FirmwareModeInfo).submenu!,
        ).indexOf('APPS');
        if (appsIndex >= 0) {
          Pip.mode = MODE.INV;
          sm0 = appsIndex;
          drawHeader(MODE.INV);
          drawFooter();
          submenuApps();
        }
      } catch (error) {
        (Pip as IdleFrameworksPip).mode = null;
      }
    } else {
      E.reboot();
    }
  }
  // Defers exitToApps() by 10 ms so the press that triggered it is not reused.
  function quit(): void {
    if (!exitTimer) {
      exitTimer = setTimeout(exitToApps, 10);
    }
  }
  G.flip = blit;
  G.clear();
  Pip.remove = unhook;
  runtime = (function (): IdleFrameworksRuntime | undefined {
    let old: IdleFrameworksId | undefined;
    const resident = (Pip as IdleFrameworksPip).idleframeworks;
    // A runtime from an older Idle version may still be in RAM after an
    // update (it lives until reboot). Replace it, keeping its chosen
    // screensaver.
    if (resident && resident.version !== RUNTIME_VERSION) {
      old = resident.sel;
      try {
        resident.destroy();
      } catch (error) {}
      delete (Pip as IdleFrameworksPip).idleframeworks;
    }
    if (!(Pip as IdleFrameworksPip).idleframeworks) {
      try {
        new Function(fs.readFileSync(BASE + 'RUNTIME.min.js'))();
      } catch (error) {}
      if ((Pip as IdleFrameworksPip).idleframeworks && old !== undefined) {
        (Pip as IdleFrameworksPip).idleframeworks!.sel = old;
      }
    }
    return (Pip as IdleFrameworksPip).idleframeworks;
  })();
  selected = runtime ? runtime.sel : undefined;
  // Find the installed screensavers. Both lookups only read; nothing of
  // Mesmetron or Pipquarium is copied, changed or started here.
  (function (): void {
    // Mesmetron: run its title.min.js against a stand-in for Pip.MSM and ask it
    // for each file in its own list. Nothing is drawn because no screen is
    // given.
    const previous = (Pip as IdleFrameworksPip).MSM;
    const M: IdleFrameworksMesmetron = { path: MESMETRON, sel: 0, err: '' };
    let menu: IdleFrameworksMesmetronModule | undefined;
    let i: number;
    let file: string | undefined;
    let last: string | undefined;
    (Pip as IdleFrameworksPip).MSM = M;
    try {
      new Function(fs.readFileSync(MESMETRON + 'title.min.js'))();
      menu = M.mod;
      for (i = 0; menu && menu.move && menu.file && i < 64; i++) {
        M.sel = i;
        menu.move(0);
        file = menu.file();
        // move() stops at the last entry, so the same file twice means we are
        // done.
        if (!file || file === last) {
          break;
        }
        last = file;
        // A listed file that is missing from the card is simply skipped.
        try {
          if (fs.statSync(MESMETRON + file)) {
            names!.push(file.split('.')[0].toUpperCase());
            ids!.push(file);
          }
        } catch (error) {}
      }
    } catch (error) {}
    if (previous) {
      (Pip as IdleFrameworksPip).MSM = previous;
    } else {
      delete (Pip as IdleFrameworksPip).MSM;
    }
    // Pipquarium: just check that its app is installed.
    try {
      if (fs.statSync(PIPQUARIUM_APP)) {
        names!.push('Pipquarium');
        ids!.push(PIPQUARIUM_ID);
      }
    } catch (error) {}
  })();
  if (typeof selected == 'string' && ids.indexOf(selected) < 0) {
    selected = undefined;
  }
  try {
    const titleData = fs.readFileSync(BASE + 'TITLE.bin');
    if (titleData && titleData.length == 2156) {
      titleImage = {
        width: 176,
        height: 98,
        bpp: 1,
        transparent: 0,
        buffer: titleData,
      };
    }
  } catch (error) {}
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  frameInterval = setInterval(() => {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) {
      unhook();
    } else {
      if (pressStart) {
        if (global.KNOB1_BTN && KNOB1_BTN.read()) {
          if (getTime() - pressStart > 2) {
            pressStart = 0;
            quit();
            return;
          }
        } else {
          pressStart = 0;
        }
      }
      if (!previewing && !previewTimer) {
        G!.flip();
      }
    }
  }, 50);
  render();
  if (!runtime) {
    showNotice('RUNTIME.min.js MISSING');
  }
})();
