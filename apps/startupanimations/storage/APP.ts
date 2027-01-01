// PIP-CO Startup Systems for the Pip-Boy 3000 Mk V: the menu. Lives in INV > APPS. Pick a startup (Special, Faction, NPC, Fallout OS and Custom Bootup categories).
// Pressing the wheel on a startup opens its own screen: Preview (plays the startup now; any turn or press of a wheel stops it), Select (makes it the boot animation) and Back.
// Select loads USER/STARTUP_ANIMATIONS/STARTUP_RUNTIME.min.js, which puts a wrapper in place of the OS function playBootAnimation so the stock boot movie is replaced by the chosen file.
// The choice lives in memory, so it lasts until the Pip-Boy restarts. "Default Bootup" puts the stock function back.
// Every startup is a 385x320 video, the size of the Mk V's own boot movie, so it fills the whole screen (12 fps, 16 green levels, sound 16 kHz mono) in USER/STARTUP_ANIMATIONS/; every other AVI in the same folder is a custom bootup (any size up to 480x320): the menu finds them each time it opens, lists them sorted by name under Custom Bootups and names each one after its file (at most 30).
// Everything is drawn into the private 400x300 buffer G inside the bezel's safe area (x 8-391, y 8-291, away from the rounded corners).
// Left wheel: turn = move (the Mk V sends a positive number for up), press = open, hold 2 s = leave the app. Right wheel: turn = move. Torch: brightness.
(function (): void {
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  var fs = require('fs'),
    BASE = 'USER/STARTUP_ANIMATIONS/',
    files = [
      'VAULTGIRL.avi',
      'ENCLAVE_PHASE_2.avi',
      'ROBCO_INDUSTRIES.avi',
      'VAULT_TEC_INDUSTRIES.avi',
      'WEST_TEK.avi',
      'GENERAL_ATOMICS_INTERNATIONAL.avi',
      'HALLUCIGEN.avi',
      'DEATHCLAW_GIRL.avi',
      'MISTER_HANDY.avi',
      'MISTER_UHHH_HANDY.avi',
      'SEXY_VAULT_GIRL.avi',
      'YES_MAN.avi',
      'BROTHERHOOD_OF_STEEL.avi',
      'MINUTEMEN.avi',
      'INSTITUTE.avi',
      'MOTHMAN.avi',
      'VAULT_TEC.avi',
      'NCR.avi',
      'CAESARS_LEGION.avi',
      'RAILROAD.avi',
      'GREAT_KHANS.avi',
      'GUNNERS.avi',
      'KINGS.avi',
      'TUNNEL_SNAKES.avi',
      'CLASSIC_MRHOUSE.avi',
      'CLASSIC_MRHOUSE_ANIMATED.avi',
      'CLASSIC_MRHOUSE_FULLY_ANIMATED.avi',
      'DOGMEAT.avi',
      'MRHOUSE_TV.avi',
      'POSEIDON_ENERGY.avi',
      'MASS_FUSION.avi',
      'RED_ROCKET.avi',
      'CHRYSLUS_MOTORS.avi',
      'NUKA_COLA.avi',
      'ABRAXODYNE.avi',
      'SUPER_DUPER_MART.avi',
      'PULOWSKI_PRESERVATION_SERVICES.avi',
    ],
    labels = [
      'Vault Girl',
      'Enclave Phase 2',
      'RobCo Industries',
      'Vault-Tec Industries',
      'West Tek',
      'General Atomics International',
      'Hallucigen',
      'Deathclaw Girl',
      'Mister Handy',
      'Mister uhhh Handy?',
      'Sexy Vault Girl',
      'Yes Man',
      'Brotherhood of Steel',
      'The Minutemen',
      'The Institute',
      'Mothman',
      'Vault-Tec',
      'NCR',
      "Caesar's Legion",
      'The Railroad',
      'Great Khans',
      'Gunners',
      'The Kings',
      'Tunnel Snakes',
      'Classic Mr. House',
      'Classic Mr. House Animated',
      'Classic Mr. House Fully Animated',
      'Dogmeat',
      'Mr. House (TV Show)',
      'Poseidon Energy',
      'Mass Fusion',
      'Red Rocket',
      'Chryslus Motors',
      'Nuka-Cola',
      'Abraxodyne',
      'Super-Duper Mart',
      'Pulowski Preservation Services',
    ],
    groups = [
      [0, 7, 8, 9, 10],
      [1, 12, 13, 14, 17, 18, 19, 20, 21, 22, 23, 15, 16],
      [24, 25, 26, 27, 28, 11],
      [2, 3, 4, 5, 6, 29, 30, 31, 32, 33, 34, 35, 36],
      [],
    ],
    names = [
      'Default Bootup',
      'Special Bootups',
      'Faction Bootups',
      'NPC Bootups',
      'Fallout OS',
      'Custom Bootups',
    ],
    G = Graphics.createArrayBuffer(400, 300, 2, {
      msb: true,
      buffer: E.toArrayBuffer(E.memoryArea(268468224, 30000)),
    }),
    ROWS = 8,
    secs = new Uint8Array([
      11, 40, 24, 24, 24, 24, 24, 17, 20, 21, 12, 17, 19, 16, 15, 18, 17, 16,
      14, 15, 14, 14, 16, 15, 19, 21, 20, 18, 18, 24, 24, 24, 24, 24, 24, 24,
      24,
    ]), // the length of each built-in video in seconds
    present = new Uint8Array(37),
    list!: number[][], // list[g - 1]: the startups of group g whose file is on the card
    menu!: number[], // the main menu rows: -1 Default Bootup, 1-5 a group that has files, 0 Back
    title: GraphicsImageObject | undefined,
    cur: StartupAnimationsBoot | undefined, // the OS boot function or the wrapper in place of it (while the app starts)
    active = -1, // the startup in use: -1 = the stock bootup
    openGroup = 0, // the group whose list is open (1-5), 0 on the main menu
    row = 0,
    first = 0, // first visible row of the open list
    panel = -1, // the startup whose own screen is open, or -1
    panelRow = 0,
    vid: StartupAnimationsVideo | undefined, // [x, y, timeout ms, seconds] of the video on that screen; undefined if it cannot be played
    previewing = 0,
    previewTimer: number | undefined,
    settleTimer: number | undefined,
    noticeTimer: number | undefined,
    exitTimer: number | undefined,
    frame: number | undefined,
    lastKnob = 0,
    pressStart = 0;

  function click(kind: number, dir?: number): void {
    try {
      if (kind == 1) Pip.knob1Click(dir as number);
      else if (kind == 2) Pip.knob2Click(dir as number);
      else Pip.audioStartVar(Pip.audioBuiltin('OK'));
    } catch (e) {
      // no click sound is not worth stopping for
    }
  }

  // the AVI header holds the size, the microseconds per frame (at 32), the frame count (at 48), the width (at 64) and the height (at 68)
  function u24(s: string, o: number): number {
    return (
      s.charCodeAt(o) | (s.charCodeAt(o + 1) << 8) | (s.charCodeAt(o + 2) << 16)
    );
  }

  function readVideo(index: number): StartupAnimationsVideo | undefined {
    var f!: EspruinoFile, hd!: string, w!: number, h!: number, us!: number;
    try {
      f = E.openFile(BASE + files[index], 'r');
      hd = f.read(72) as string;
    } catch (e) {
      // a missing or unreadable file gives no video
    }
    try {
      if (f) f.close();
    } catch (e) {
      // already closed
    }
    if (
      !hd ||
      hd.length < 72 ||
      hd.substr(0, 4) != 'RIFF' ||
      hd.substr(8, 4) != 'AVI ' ||
      hd.substr(24, 4) != 'avih'
    )
      return;
    w = u24(hd, 64);
    h = u24(hd, 68);
    if (!w || !h || w > 480 || h > 320) return;
    us = u24(hd, 48) * u24(hd, 32);
    // centred on the middle of the Mk V screen as it looks, about x 236 (the stock boot movie is 385x320 at x 40; a 385x320 video lands at x 44, y 0 and a 405x245 one at x 34, y 37); never left of x 0
    // the longest it may run: 1.5 x its length + 5 s (2 minutes if the header gives no length)
    return [
      Math.max(0, 44 + ((385 - w) >> 1)),
      (320 - h) >> 1,
      us ? Math.round(us / 666) + 5000 : 120000,
      Math.round(us / 1e6),
    ];
  }

  // ---------------------------------------------------------------- drawing

  // The look of PIP-CO Idle Frameworks and of the 3000a version of this app: the logo and what is enabled on the left, the list on the right, a scroll bar at the edge.
  // All text is Monofonto16 (colour 3 is the brightest, 2 and 1 are dimmer). Everything stays inside the bezel's safe area (x 8-391, y 8-291, outside the rounded corners).

  function put(
    x: number,
    y: number,
    text: string,
    color: number,
    align?: number,
  ): void {
    G.setColor(color)
      .setFontMonofonto16()
      .setFontAlign(align || -1, -1)
      .drawString(text, x, y);
  }

  // a name cut to n characters, with two dots at the end
  function cut(text: string, n: number): string {
    if (text.length <= n) return text;
    text = text.slice(0, n - 2);
    while (text.charAt(text.length - 1) == ' ') text = text.slice(0, -1);
    return text + '..';
  }

  // a name in at most `count` lines of at most n characters, broken at spaces (the last line is cut if it is still too long)
  function wrap(text: string, n: number, count: number): string[] {
    var out: string[] = [],
      at!: number;
    while (text.length > n && out.length < count - 1) {
      at = text.lastIndexOf(' ', n);
      if (at < 1) at = n;
      out.push(text.slice(0, at));
      text = text.slice(text.charAt(at) == ' ' ? at + 1 : at);
    }
    out.push(cut(text, n));
    return out;
  }

  function mmss(s: number): string {
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  // a row of the right side: the chosen row gets a box of dim lines inside an outline and keeps its bright text; `right` is a dim count at the end of the row; line is a spare variable
  function drawRow(
    y: number,
    text: string,
    on: boolean,
    right?: string,
    line?: number,
  ): void {
    'ram';
    if (on) {
      G.setColor(1);
      for (line = y - 3; line < y + 22; line += 2)
        G.fillRect(152, line, 372, line);
      G.setColor(3).drawRect(152, y - 4, 372, y + 22);
    }
    put(158, y, cut(text, right ? 22 : 26), 3);
    if (right) put(366, y, right, on ? 3 : 2, 1);
  }

  // the scroll bar at the right edge: a dim track and a bright block that shows which part of the list is on the screen
  function drawScroll(total: number, from: number, visible: number): void {
    var th!: number, ty!: number;
    if (total <= visible) return;
    th = Math.max(20, Math.floor((216 * visible) / total));
    ty = 46 + Math.floor(((216 - th) * from) / (total - visible));
    G.setColor(1).fillRect(381, 46, 385, 262);
    G.setColor(3).fillRect(379, ty, 387, ty + th - 1);
  }

  // the left side: the logo, which bootup is enabled (a long name takes up to three lines), the length of the startup in view, and where you are in the list
  function drawLeft(length: string, counter: string): void {
    var lines = wrap(active < 0 ? names[0] : labels[active], 16, 3),
      i!: number;
    if (title)
      G.setColor(3).drawImage(
        title,
        18,
        18,
        title.width > 136 ? { scale: 0.75 } : {},
      );
    else put(14, 40, 'PIP-CO STARTUP', 3);
    G.setColor(2).drawLine(150, 12, 150, 286);
    put(14, 108, 'Bootup Enabled:', 2);
    for (i = 0; i < lines.length; i++) put(14, 128 + i * 18, lines[i], 3);
    if (length) {
      put(14, 190, 'Length', 2);
      put(14, 208, length, 3);
    }
    if (counter) put(14, 252, counter, 3);
  }

  function drawMain(): void {
    'ram';
    var i!: number, t!: number;
    drawLeft('', row + 1 + ' of ' + menu.length);
    for (i = 0; i < menu.length; i++) {
      t = menu[i];
      drawRow(
        16 + i * 28,
        t < 0 ? names[0] : t ? names[t] : '< Back',
        row == i,
        t > 0 ? '' + list[t - 1].length : '',
      );
    }
  }

  function drawList(): void {
    'ram';
    var items = list[openGroup - 1],
      n = items.length,
      total = n + 1,
      i!: number,
      r!: number;
    drawLeft(
      row < n && items[row] < 37 && secs[items[row]]
        ? mmss(secs[items[row]])
        : '',
      row + 1 + ' of ' + total,
    );
    put(158, 14, names[openGroup], 3);
    G.setColor(2).drawLine(152, 38, 372, 38);
    if (row < first) first = row;
    if (row >= first + ROWS) first = row - ROWS + 1;
    first = E.clip(first, 0, Math.max(0, total - ROWS));
    for (i = 0; i < ROWS && first + i < total; i++) {
      r = first + i;
      drawRow(50 + i * 28, r < n ? labels[items[r]] : '< Back', row == r, '');
    }
    drawScroll(total, first, ROWS);
  }

  // the screen of one startup: its name (two lines if it is long), and Preview / Select / Back (its length is on the left)
  function drawPanel(): void {
    'ram';
    var s = vid ? vid[3] : 0,
      t = wrap(labels[panel], 26, 2),
      i!: number;
    drawLeft(vid ? (s ? mmss(s) : '') : '-:--', '');
    put(158, t.length > 1 ? 8 : 16, t[0], 3);
    if (t.length > 1) put(158, 27, t[1], 3);
    G.setColor(2).drawLine(
      152,
      t.length > 1 ? 48 : 46,
      372,
      t.length > 1 ? 48 : 46,
    );
    for (i = 0; i < 3; i++)
      drawRow(
        58 + i * 38,
        i == 0 ? 'Preview' : i == 1 ? 'Select' : '< Back',
        panelRow == i,
        '',
      );
    if (vid) {
      put(158, 196, 'Turn or press a wheel', 2);
      put(158, 214, 'to stop a preview', 2);
    } else put(158, 196, "Can't play this file", 2);
  }

  function render(): void {
    'ram';
    if (!G) return;
    G.clear();
    if (panel >= 0) drawPanel();
    else if (openGroup) drawList();
    else drawMain();
    G.flip();
  }

  // a message box for two seconds, then the menu again
  function notice(text: string): void {
    if (!G) return;
    G.setColor(0)
      .fillRect(40, 116, 359, 184)
      .setColor(3)
      .drawRect(40, 116, 359, 184)
      .drawRect(42, 118, 357, 182)
      .setFontMonofonto16()
      .setFontAlign(0, 0)
      .drawString(text, 200, 150);
    G.flip();
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function (): void {
      noticeTimer = undefined;
      render();
    }, 2000);
  }

  // ---------------------------------------------------------------- the boot animation

  // makes startup `index` the boot animation (-1 puts the stock one back): the runtime is loaded from the card and builds a wrapper for the OS function playBootAnimation
  function apply(index: number): void {
    var stock = cur && cur.pipcoStock ? cur.pipcoStock : cur,
      src: string | undefined,
      factory: StartupAnimationsFactory | undefined,
      wrapper: StartupAnimationsBoot | undefined;
    if (typeof stock != 'function') return notice('BOOT SYSTEM NOT FOUND');
    if (index < 0) {
      (global as StartupAnimationsGlobal).playBootAnimation = cur = stock;
      active = -1;
      return render();
    }
    if (!vid) return notice("CAN'T PLAY THIS FILE");
    try {
      src = fs.readFileSync(BASE + 'STARTUP_RUNTIME.min.js');
      if (src) {
        new Function(src)();
        src = undefined;
        factory = (Pip as StartupAnimationsPip).startupanimationsModule;
        delete (Pip as StartupAnimationsPip).startupanimationsModule;
        if (typeof factory == 'function')
          wrapper = factory(
            stock,
            BASE + files[index],
            vid[0],
            vid[1],
            vid[2],
            index,
          );
      }
    } catch (e) {
      // the notice below says it
    }
    delete (Pip as StartupAnimationsPip).startupanimationsModule;
    src = factory = undefined;
    if (typeof wrapper != 'function' || wrapper.pipcoStock !== stock)
      return notice('STARTUP_RUNTIME MISSING');
    wrapper.pipcoFile = files[index]; // a custom bootup is found again by its file name
    (global as StartupAnimationsGlobal).playBootAnimation = cur = wrapper;
    active = index;
    panel = -1;
    render();
  }

  // ---------------------------------------------------------------- preview

  function stopMedia(): void {
    try {
      Pip.videoStop();
    } catch (e) {
      // playback may already be over
    }
    try {
      Pip.audioStop();
    } catch (e) {
      // so may its sound
    }
  }

  // the video is over, or a wheel was used: stop it, clear the whole screen, give the video layer a moment, then show the startup's screen again with the cursor on Select
  function endPreview(): void {
    if (!previewing) return;
    previewing = 0;
    Pip.removeListener('videoStopped', endPreview);
    if (previewTimer) clearTimeout(previewTimer);
    previewTimer = undefined;
    stopMedia();
    g.clear();
    panelRow = 1;
    settleTimer = setTimeout(function (): void {
      settleTimer = undefined;
      render();
    }, 160);
  }

  function startPreview(): void {
    if (!vid) return notice("CAN'T PLAY THIS FILE");
    stopMedia();
    G.clear();
    G.flip();
    try {
      Pip.videoStart(BASE + files[panel], { x: vid[0], y: vid[1] });
    } catch (e) {
      return render();
    }
    previewing = 1;
    Pip.on('videoStopped', endPreview);
    previewTimer = setTimeout(
      function (): void {
        previewTimer = undefined;
        endPreview();
      },
      vid[3] ? vid[3] * 1000 + 3000 : 120000,
    );
  }

  // ---------------------------------------------------------------- leaving

  // releases every timer and listener the app owns; safe to run more than once (the power button check, then the OS)
  function unhook(): void {
    if (!G) return;
    if (frame) clearInterval(frame);
    frame = undefined;
    if (exitTimer) clearTimeout(exitTimer);
    exitTimer = undefined;
    if (noticeTimer) clearTimeout(noticeTimer);
    noticeTimer = undefined;
    if (previewTimer) clearTimeout(previewTimer);
    previewTimer = undefined;
    if (settleTimer) clearTimeout(settleTimer);
    settleTimer = undefined;
    if (previewing) {
      previewing = 0;
      Pip.removeListener('videoStopped', endPreview);
      stopMedia();
    }
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    G =
      title =
      present =
      list =
      menu =
      vid =
      cur =
      files =
      labels =
      groups =
      names =
      secs =
        undefined as never; // let go of everything: nothing reads it again
    pressStart = 0;
    g.clear();
  }

  // back to INV > APPS (or a restart if the menu is not there)
  function exitToApps(): void {
    var i!: number;
    exitTimer = undefined;
    if (Pip.remove) Pip.remove();
    delete Pip.remove;
    if (typeof showMainMenu == 'function') {
      showMainMenu();
      try {
        i = Object.keys(MODEINFO[MODE.INV].submenu).indexOf('APPS');
        if (i >= 0) {
          (Pip as StartupAnimationsPip).mode = MODE.INV;
          sm0 = i;
          drawHeader(MODE.INV);
          drawFooter();
          submenuApps();
        }
      } catch (e) {
        (Pip as StartupAnimationsPip).mode = null;
      }
    } else E.reboot();
  }

  // 10 ms later, so the press that asked is not used again by the apps menu
  function quit(): void {
    if (!exitTimer) exitTimer = setTimeout(exitToApps, 10);
  }

  // ---------------------------------------------------------------- the wheels

  function move(delta: number): void {
    var last!: number;
    if (panel >= 0) panelRow = (panelRow + delta + 3) % 3;
    else {
      last = openGroup ? list[openGroup - 1].length : menu.length - 1;
      row += delta;
      if (row < 0) row = last;
      if (row > last) row = 0;
    }
    render();
  }

  function press(): void {
    var t!: number;
    click(0);
    if (panel >= 0) {
      if (panelRow === 0) startPreview();
      else if (panelRow === 1) apply(panel);
      else {
        panel = -1;
        render();
      }
      return;
    }
    if (!openGroup) {
      t = menu[row];
      if (!t) quit();
      else if (t < 0) apply(-1);
      else {
        openGroup = t;
        row = first = 0;
        render();
      }
      return;
    }
    if (row < list[openGroup - 1].length) {
      panel = list[openGroup - 1][row];
      panelRow = 0;
      vid = readVideo(panel);
    } else {
      t = openGroup;
      openGroup = first = 0;
      row = menu.indexOf(t);
    }
    render();
  }

  // left wheel: a turn moves (the Mk V sends a positive number for up), a press opens
  function onKnob1(dir: number): void {
    'ram';
    var now = getTime();
    if (now - lastKnob < 0.03) return;
    lastKnob = now;
    if (!dir) pressStart = now;
    if (previewing) return endPreview(); // any use of a wheel stops the preview
    if (settleTimer) return;
    if (dir) {
      click(1, dir);
      move(dir > 0 ? -1 : 1);
    } else press();
  }

  // right wheel: a turn moves
  function onKnob2(dir: number): void {
    'ram';
    if (!dir) return;
    if (previewing) return endPreview();
    if (settleTimer) return;
    click(2, dir);
    move(dir > 0 ? 1 : -1);
  }

  // torch button: cycles the screen brightness
  function onTorch(): void {
    Pip.brightness =
      [1, 5, 10, 15, 20].find(function (v) {
        return v > Pip.brightness;
      }) || 1;
    Pip.updateBrightness();
  }

  // ---------------------------------------------------------------- start

  G.flip = function () {
    Pip.blitImage(G, 40, 11);
  };
  Pip.remove = unhook;
  (function (): void {
    var i!: number,
      k!: number,
      data!: string,
      all!: string[],
      known: Record<string, number> = {};
    for (i = 0; i < 37; i++) {
      present[i] = files[i] && fs.statSync(BASE + files[i]) ? 1 : 0;
      known[files[i].toUpperCase()] = 1;
    }
    list = groups.map(function (m: number[]): number[] {
      return m.filter(function (j: number): number {
        return present[j];
      });
    });
    // every other AVI in the folder is a custom bootup: sorted by name, at most 30, named after its file
    all = [];
    for (k = 0; k < 2 && !all.length; k++) {
      try {
        all = fs.readdir(k ? BASE : BASE.slice(0, -1)) || []; // the folder written without the closing slash first (the way the other Pip-Boy apps read it), then with it
      } catch (e) {
        all = [];
      }
    }
    list[4] = all
      .filter(function (n: string): boolean {
        var u = n.toUpperCase();
        return u.slice(-4) == '.AVI' && !known[u] && n.charAt(0) != '.';
      })
      .sort(function (a: string, b: string): number {
        a = a.toUpperCase();
        b = b.toUpperCase();
        return a < b ? -1 : a > b ? 1 : 0;
      })
      .slice(0, 30)
      .map(function (n: string, j: number): number {
        files[37 + j] = n;
        labels[37 + j] = n.slice(0, -4).split('_').join(' ').slice(0, 32);
        return 37 + j;
      });
    menu = [-1];
    for (k = 1; k < 6; k++) if (list[k - 1].length) menu.push(k);
    menu.push(0);
    cur = global.playBootAnimation;
    if (cur && cur.pipcoStock) {
      // a wrapper from this app that survives from before (still in memory) stays, found again by its file name; one from an older version of the app, or one whose file is gone, is taken out
      k = cur.pipcoFile ? files.indexOf(cur.pipcoFile) : -1;
      if (cur.pipcoCat === 2 && k >= 0 && (k > 36 || present[k])) active = k;
      else cur = global.playBootAnimation = cur.pipcoStock;
    }
    try {
      data = fs.readFileSync(BASE + 'TITLE.bin');
      // the logo: 136 x 76 drawn as it is (the new one), or 176 x 98 drawn at 0.75 (the one from before)
      if (data && data.length == 1292)
        title = {
          width: 136,
          height: 76,
          bpp: 1,
          transparent: 0,
          buffer: data,
        };
      else if (data && data.length == 2156)
        title = {
          width: 176,
          height: 98,
          bpp: 1,
          transparent: 0,
          buffer: data,
        };
    } catch (e) {
      // the app draws its name in text instead
    }
  })();
  g.clear();
  render();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  frame = setInterval(function (): void {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) unhook();
    else {
      if (pressStart) {
        if (global.KNOB1_BTN && KNOB1_BTN.read()) {
          if (getTime() - pressStart > 2) {
            pressStart = 0;
            quit();
          }
        } else pressStart = 0;
      }
      if (G && !previewing) G.flip();
    }
  }, 50);
})();
