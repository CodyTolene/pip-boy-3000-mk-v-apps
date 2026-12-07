/*
 * PIP-CO Startup Systems - settings app (Pip-Boy 3000 Mk V)
 * Author: @LlamaYeYe
 *
 * Lives in INV > APPS. Lets you choose which animation plays when the Pip-Boy
 * starts up: 14 bundled bootups, in three groups (Special, Faction, NPC), and
 * up to 5 custom bootups. Only animations whose .avi file is on the SD card are
 * listed. Files live in USER/STARTUP_ANIMATIONS/ (custom ones are named
 * Custom_Bootup.AVI, Custom_Bootup_2.AVI ... Custom_Bootup_5.AVI).
 *
 * Choosing an animation loads USER/STARTUP_ANIMATIONS/STARTUP_RUNTIME.min.js,
 * which wraps the OS function playBootAnimation so that the stock boot movie
 * (BOOT/BOOT.avi) is replaced by the chosen file. The change lives in memory,
 * so it lasts until the Pip-Boy restarts. "Default Bootup" puts the stock
 * function back.
 *
 * Controls
 *   Left wheel   rotate: move   | press: select   | hold 2 s: leave the app
 *   Right wheel  rotate: move
 *   Torch        cycles screen brightness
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
  // This app's folder on the SD card.
  const BASE = 'USER/STARTUP_ANIMATIONS/';
  // 176x98 1-bit title logo (TITLE.bin); undefined if the file is missing.
  let titleImage: GraphicsImageObject | undefined;
  // 50 ms timer: redraws the menu, polls the power button and times the 2 s
  // hold.
  let frameInterval: number | undefined;
  // Pending exit-to-apps timeout.
  let exitTimer: number | undefined;
  // Timeout that removes the message box.
  let noticeTimer: number | undefined;
  // Everything about the 19 animations. Index 0-13 are the bundled ones; 14-18
  // are Custom_Bootup files.
  //   files       file name (without .avi) of each bundled animation
  //   labels      menu text of each bundled animation
  //   groups      animation indexes in each of the 4 groups (Special,
  //     Faction, NPC, Custom)
  //   groupNames  menu text of the groups, starting with the default
  let catalog: StartupAnimationsCatalog | undefined = {
    files: [
      'MISTER',
      'VAULTGIRL',
      'DEATHCLAW',
      'YESMAN',
      'ENCLAVE',
      'BOS',
      'MOTHMAN',
      'MINUTEMEN',
      'ENCLAVE_PIPBOY',
      'MRHOUSE',
      'CLASSIC_MRHOUSE',
      'CLASSIC_MRHOUSE_ANIMATED',
      'CLASSIC_MRHOUSE_FULLY_ANIMATED',
      'DOGMEAT',
    ],
    labels: [
      'Mister Handy',
      'Vault Girl',
      'Deathclaw Vault Experiment',
      'YES MAN',
      'The Enclave',
      'The Brotherhood of Steel',
      'Mothman',
      'The Minutemen',
      'Enclave PIP-BOY',
      'Mr. House',
      'Classic Mr. House',
      'Classic Mr. House Animated',
      'Classic Mr. House Fully Animated',
      'Dogmeat',
    ],
    groups: [
      [0, 1, 2, 8],
      [4, 5, 7, 6],
      [3, 9, 10, 11, 12, 13],
      [14, 15, 16, 17, 18],
    ],
    groupNames: [
      'Default Bootup',
      'Special Bootups',
      'Faction Bootups',
      'NPC Bootups',
      'Custom Bootups',
    ],
  };
  // 400x300 2bpp menu buffer in CCM RAM, blitted to the LCD at (40, 11).
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(268468224, 30000)),
  });
  // present[i] is 1 when animation i's file exists on the card.
  let present: Uint8Array | undefined = new Uint8Array(19);
  // Animation now in use: -1 = the stock bootup, otherwise an index into the
  // catalog.
  let activeIndex = -1;
  // Group whose animation list is open (1-4); 0 while the group list is
  // showing.
  let openGroup = 0;
  // Highlighted row of the open list.
  let selectedRow = 0;
  // First visible row of the open animation list (5 rows fit).
  let scrollTop = 0;
  // Time of the last accepted left-wheel event (30 ms debounce).
  let lastKnobTime = 0;
  // Time the left wheel was pressed; 0 when it is not held.
  let pressStart = 0;
  // SD-card path of animation `index`.
  function animationPath(index: number): string {
    return (
      BASE +
      (index < 14
        ? catalog!.files[index] + '.avi'
        : 'Custom_Bootup' + (index > 14 ? '_' + (index - 13) : '') + '.AVI')
    );
  }
  // Menu text of animation `index`.
  function animationLabel(index: number): string {
    if (index < 14) {
      return catalog!.labels[index];
    } else {
      return 'Custom Bootup' + (index > 14 ? ' ' + (index - 13) : '');
    }
  }
  // How many animations of `group` (1-4) have their file on the card.
  function countInGroup(group: number): number {
    let k: number;
    let members = catalog!.groups[group - 1];
    let count = 0;
    for (k = 0; k < members.length; k++) {
      if (present![members[k]]) {
        count++;
      }
    }
    return count;
  }
  // Catalog index of the `position`-th available animation of `group`, or -1.
  function indexInGroup(group: number, position: number): number {
    let k: number;
    let members = catalog!.groups[group - 1];
    let seen = 0;
    for (k = 0; k < members.length; k++) {
      if (present![members[k]]) {
        if (seen == position) {
          return members[k];
        }
        seen++;
      }
    }
    return -1;
  }
  // Which group the top-level menu `row` stands for: 0 = Back, -1 = Default
  // Bootup, 1-4 = a group that has files.
  function groupAtRow(row: number): number {
    let group: number;
    let shown = 1;
    if (!row) {
      return -1;
    }
    for (group = 1; group < 5; group++) {
      if (countInGroup(group) && row == shown++) {
        return group;
      }
    }
    return 0;
  }
  // Number of rows in the top-level menu: Default, each group that has files,
  // and Back.
  function rowCount(): number {
    let group: number;
    let rows = 2;
    for (group = 1; group < 5; group++) {
      if (countInGroup(group)) {
        rows++;
      }
    }
    return rows;
  }
  // Draws one menu row at height `y`: optional highlight bar, text, and an
  // ACTIVE tag.
  function drawRow(
    y: number,
    text: string,
    highlighted: boolean,
    active: boolean,
  ): void {
    if (highlighted) {
      G!.setColor(1).fillRect(26, y - 4, 373, y + 22);
    }
    G!.setColor(3).setFontAlign(-1, -1).drawString(text, 38, y);
    if (active) {
      G!.setFontAlign(1, -1).drawString('ACTIVE', 360, y);
    }
  }
  // Redraws the whole screen: the title, then either the group list or the open
  // group's animations.
  function render(): void {
    let row: number;
    let index: number;
    let count: number;
    let totalRows: number;
    let thumbHeight: number;
    let thumbTop: number;
    let y = 114;
    if (G) {
      G.clear().setColor(3);
      if (titleImage) {
        G.drawImage(titleImage, 112, 8);
      } else {
        G.setFontMonofonto23()
          .setFontAlign(0, 0)
          .drawString('PIP-CO STARTUP SYSTEMS', 200, 56);
      }
      G.setFontMonofonto16();
      if (openGroup) {
        count = countInGroup(openGroup);
        totalRows = count + 1;
        if (selectedRow < scrollTop) {
          scrollTop = selectedRow;
        }
        if (selectedRow > scrollTop + 4) {
          scrollTop = selectedRow - 4;
        }
        scrollTop = E.clip(scrollTop, 0, Math.max(0, totalRows - 5));
        row = scrollTop;
        for (; row < totalRows && row < scrollTop + 5; row++) {
          index = row < count ? indexInGroup(openGroup, row) : -1;
          drawRow(
            y,
            index < 0 ? '< Back' : animationLabel(index),
            selectedRow == row,
            index >= 0 && index == activeIndex,
          );
          y += 30;
        }
        if (totalRows > 5) {
          thumbHeight = Math.max(18, Math.floor(730 / totalRows));
          thumbTop =
            110 +
            Math.floor(((146 - thumbHeight) * scrollTop) / (totalRows - 5));
          G.setColor(3)
            .drawRect(380, 110, 384, 256)
            .fillRect(381, thumbTop + 1, 383, thumbTop + thumbHeight - 1);
        }
      } else {
        totalRows = rowCount();
        row = 0;
        for (; row < totalRows; row++) {
          index = groupAtRow(row);
          drawRow(
            y,
            index ? catalog!.groupNames[index < 0 ? 0 : index] : '< Back',
            selectedRow == row,
            index < 0 && activeIndex < 0,
          );
          y += 30;
        }
      }
      G.flip();
    }
  }
  // Shows a message box for two seconds, then redraws the menu.
  function showNotice(text: string): void {
    if (G) {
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
  // Makes animation `index` the boot animation (-1 restores the stock one).
  // It reads the AVI header for the picture size and length, loads
  // STARTUP_RUNTIME.min.js, and replaces global.playBootAnimation with the
  // wrapper that module builds.
  // The inner function returns [x, y, timeoutMs] for the video, or nothing if
  // the file cannot be played.
  function applyAnimation(index: number): void {
    const current = (global as StartupAnimationsGlobal).playBootAnimation;
    const stock = current && current.pipcoStock ? current.pipcoStock : current;
    let video: [number, number, number] | undefined;
    let source: string | undefined;
    let factory: StartupAnimationsFactory | undefined;
    let wrapper: StartupAnimationsBoot | undefined;
    if (typeof stock != 'function') {
      return showNotice('BOOT SYSTEM NOT FOUND');
    }
    if (index < 0) {
      (global as StartupAnimationsGlobal).playBootAnimation = stock;
      activeIndex = -1;
      return render();
    }
    video = (function (index: number): [number, number, number] | undefined {
      let file: EspruinoFile | undefined;
      let header: string | undefined;
      let width: number;
      let height: number;
      let lengthUs: number;
      try {
        file = E.openFile(animationPath(index), 'r');
        header = file.read(72) as string | undefined;
      } catch (error) {}
      try {
        if (file) {
          file.close();
        }
      } catch (error) {}
      if (
        !header ||
        header.length < 72 ||
        header.substr(0, 4) != 'RIFF' ||
        header.substr(8, 4) != 'AVI ' ||
        header.substr(24, 4) != 'avih'
      ) {
        return;
      }
      // Reads 3 little-endian bytes. The AVI main header (after "RIFF", "AVI ",
      // "avih") holds:
      // microseconds per frame at +32, total frames at +48, width at +64,
      // height at +68.
      const readUInt24 = (offset: number): number =>
        header!.charCodeAt(offset) |
        (header!.charCodeAt(offset + 1) << 8) |
        (header!.charCodeAt(offset + 2) << 16);
      width = readUInt24(64);
      height = readUInt24(68);
      if (!width || !height || width > 480 || height > 320) {
        return undefined;
      } else {
        lengthUs = readUInt24(48) * readUInt24(32);
        return [
          // Centre the video on the 480x320 screen.
          (480 - width) >> 1,
          (320 - height) >> 1,
          // Longest the video may run: 1.5 x its length (microseconds / 666 =
          // milliseconds x 1.5)
          // plus 5 seconds, or 2 minutes if the header gives no length.
          lengthUs ? Math.round(lengthUs / 666) + 5000 : 120000,
        ];
      }
    })(index);
    if (!video) {
      return showNotice("CAN'T PLAY THIS FILE");
    }
    try {
      source = fs.readFileSync(BASE + 'STARTUP_RUNTIME.min.js');
      if (source) {
        new Function(source)();
        source = undefined;
        factory = (Pip as StartupAnimationsPip).startupanimationsModule;
        delete (Pip as StartupAnimationsPip).startupanimationsModule;
        if (typeof factory == 'function') {
          wrapper = factory(
            stock,
            animationPath(index),
            video[0],
            video[1],
            video[2],
            index,
          );
        }
      }
    } catch (error) {}
    delete (Pip as StartupAnimationsPip).startupanimationsModule;
    source = factory = undefined;
    if (typeof wrapper != 'function' || wrapper.pipcoStock !== stock) {
      return showNotice('STARTUP_RUNTIME MISSING');
    }
    (global as StartupAnimationsGlobal).playBootAnimation = wrapper;
    activeIndex = index;
    render();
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
    const lastRow = openGroup ? countInGroup(openGroup) : rowCount() - 1;
    selectedRow += delta;
    if (selectedRow < 0) {
      selectedRow = lastRow;
    }
    if (selectedRow > lastRow) {
      selectedRow = 0;
    }
    render();
  }
  // Left wheel: rotate moves (direction is reversed on the Mk V), press
  // selects. The anonymous function handles the press: open a group, apply an
  // animation, go back, or leave.
  function onKnob1(dir: KnobDirection): void {
    const now = getTime();
    if (!(now - lastKnobTime < 0.03)) {
      lastKnobTime = now;
      if (dir) {
        clickSound(1, dir);
        moveSelection(dir > 0 ? -1 : 1);
      } else {
        pressStart = now;
        (function (): void {
          let target: number;
          let k: number;
          clickSound(0);
          if (!openGroup) {
            target = groupAtRow(selectedRow);
            if (target) {
              if (target < 0) {
                applyAnimation(-1);
              } else {
                openGroup = target;
                selectedRow = scrollTop = 0;
                render();
              }
            } else {
              quit();
            }
            return;
          }
          if (selectedRow != countInGroup(openGroup)) {
            applyAnimation(indexInGroup(openGroup, selectedRow));
          } else {
            target = openGroup;
            openGroup = selectedRow = scrollTop = 0;
            k = 0;
            for (; k < rowCount(); k++) {
              if (groupAtRow(k) == target) {
                selectedRow = k;
                break;
              }
            }
            render();
          }
        })();
      }
    }
  }
  // Right wheel: rotate moves.
  function onKnob2(dir: KnobDirection): void {
    if (dir) {
      clickSound(2, dir);
      moveSelection(dir > 0 ? 1 : -1);
    }
  }
  // Torch button: cycles the screen brightness.
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((t) => t > Pip.brightness) || 1;
    Pip.updateBrightness();
  }
  // Releases every timer and listener the app owns. Safe to call more than
  // once; assigned to Pip.remove.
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
      Pip.removeListener('knob1', onKnob1);
      Pip.removeListener('knob2', onKnob2);
      Pip.removeListener('torch', onTorch);
      G = titleImage = present = catalog = undefined;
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
        (Pip as StartupAnimationsPip).mode = null;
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
  G.flip = () => Pip.blitImage(G, 40, 11);
  G.clear();
  Pip.remove = unhook;
  (function (): void {
    let index: number;
    for (index = 0; index < 19; index++) {
      present![index] = fs.statSync(animationPath(index)) ? 1 : 0;
    }
  })();
  if (
    (global as StartupAnimationsGlobal).playBootAnimation &&
    (global as StartupAnimationsGlobal).playBootAnimation!.pipcoStock
  ) {
    activeIndex =
      (global as StartupAnimationsGlobal).playBootAnimation!.pipcoIndex! | 0;
    if (!present[activeIndex]) {
      (global as StartupAnimationsGlobal).playBootAnimation = (
        global as StartupAnimationsGlobal
      ).playBootAnimation!.pipcoStock;
      activeIndex = -1;
    }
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
  g.clear();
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
          }
        } else {
          pressStart = 0;
        }
      }
      G!.flip();
    }
  }, 50);
  render();
})();
