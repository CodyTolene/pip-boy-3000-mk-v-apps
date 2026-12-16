// =============================================================================
//  Name: CRT Theme Editor
//  Author: BoS-Grim
//  License: MIT
//  Repository: https://github.com/CodyTolene/pip-boy-3000-mk-v-apps
// =============================================================================
//  Picks how the moving scan line looks. The Pip-Boy draws every screen
//  through four tables of 16 colours: normal rows, the dimmer rows in between,
//  and the same two again for rows inside the moving line. The stock line adds
//  an equal amount of red, green and blue, so on a theme whose main colour is
//  already at full it can only turn whiter. The styles here brighten the line
//  along the theme's own colour instead.
//
//  The tables are set with Pip.setPalette and, on SAVE, stored in the OS
//  settings (settings.palette) exactly as the built-in colour menu stores
//  them, so the Pip-Boy loads them at start-up. Choosing "Set to default" in
//  the built-in colour menu puts the stock tables back.

(function (): void {
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  G.flip = (): void => {
    if (G) Pip.blitImage(G, 40, 11);
  };

  const DIR = 'USER/CRTLINE';
  const FILE = 'USER/CRTLINE/SET.JSON';
  const STYLES = [
    'ORIGINAL',
    'TRIAL 1  PURE COLOUR',
    'TRIAL 4  BRIGHT ROWS',
    'TRIAL 5  BALANCED',
  ];
  const GLOWS = ['OFF', 'LOW', 'HIGH'];
  // Per style, in percent: how bright the normal picture is (the rest is
  // headroom for the line), and how far the dim rows rise inside the line.
  const KEEP = [100, 85, 100, 100];
  const LIFT = [0, 0, 100, 50];

  let style = 3,
    glow = 1,
    row = 0,
    note = '',
    lastKnob = 0,
    flipInterval: number | undefined,
    exitTimeout: number | undefined;

  const ok = typeof Pip.setPalette === 'function';
  // The theme colour the built-in colour menu saved, if it ever saved one.
  // Read once: it cannot change while this app is open.
  const col = settings.color as CrtColor | undefined;

  // The four colour tables for a style and glow strength.
  function build(s: number, gl: number): Uint16Array[] {
    const top = !!col && Math.max(col.r || 0, col.g || 0, col.b || 0) >= 64;
    const q = col && top ? [col.r / 255, col.g / 255, col.b / 255] : [0, 1, 0];
    const d =
      1 - (!col || col.scanline === undefined ? 128 : col.scanline) / 255;
    const e = (!col || col.overscan === undefined ? 128 : col.overscan) / 1275;
    const k = KEEP[s] / 100;
    const lift = LIFT[s] / 100;
    const fl = gl / 20;
    const p = [
      new Uint16Array(16),
      new Uint16Array(16),
      new Uint16Array(16),
      new Uint16Array(16),
    ];
    const v = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let b = 0; b < 16; b++) {
      const n = b / 15;
      // The top three shades carry a little white, as in the stock tables
      const c = Math.max(0, (b - 12) / 30);
      // Extra brightness inside the line: the headroom, one shade up for
      // the balanced style, and the glow on black
      let x = (1 - k) * n;
      if (s === 3) x += b === 0 ? fl : 1 / 15;
      else x += fl * (1 - n);
      for (let ch = 0; ch < 3; ch++) {
        const base = Math.min(1, c + q[ch] * n);
        const dim = Math.min(1, c + d * q[ch] * n);
        if (s) {
          v[ch] = k * base;
          v[3 + ch] = k * dim;
          v[6 + ch] = k * base + x * q[ch];
          v[9 + ch] = k * (dim + lift * (base - dim)) + x * q[ch];
        } else {
          // Stock formula, as in the built-in colour menu
          v[ch] = c + q[ch] * n;
          v[3 + ch] = c + d * q[ch] * n;
          v[6 + ch] = c + (e + q[ch]) * n;
          v[9 + ch] = c + (e + d * q[ch]) * n;
        }
      }
      for (let t = 0; t < 4; t++)
        p[t][b] = g.toColor(v[t * 3], v[t * 3 + 1], v[t * 3 + 2]);
    }
    return p;
  }

  function apply(): void {
    if (ok) Pip.setPalette(build(style, glow));
  }

  // Put back what the Pip-Boy would load at start-up.
  function revert(): void {
    if (!ok) return;
    const sp = settings.palette as string | undefined;
    if (sp) {
      const a = sp
        .split(',')
        .map((t: string) => new Uint16Array(E.toArrayBuffer(atob(t))));
      if (a.length === 4 && a[0].length === 16) {
        Pip.setPalette(a);
        return;
      }
    }
    Pip.setPalette(build(0, 0));
  }

  function store(): boolean {
    try {
      if (!style && !col) delete settings.palette;
      else
        settings.palette = build(style, glow)
          .map((a: Uint16Array) => btoa(a.buffer as ArrayBuffer))
          .join(',');
      saveSettings();
      try {
        require('fs').mkdir(DIR);
      } catch (er) {
        // Folder already exists.
      }
      require('fs').writeFileSync(FILE, JSON.stringify({ s: style, g: glow }));
      return true;
    } catch (er) {
      return false;
    }
  }

  function load(): void {
    try {
      const t = require('fs').readFileSync(FILE);
      if (t) {
        const o = JSON.parse(t) as CrtChoice;
        if (o.s >= 0 && o.s < 4) style = o.s;
        if (o.g >= 0 && o.g < 3) glow = o.g;
      }
    } catch (er) {
      // No choice saved yet: start on the balanced style.
    }
  }

  function line(i: number, y: number, t: string): void {
    if (!G) return;
    if (i === row) {
      G.setColor(1).fillRect(24, y - 12, 376, y + 12);
      G.setColor(3).drawRect(24, y - 12, 376, y + 12);
      if (i < 2) t = '< ' + t + ' >';
    }
    G.setColor(3).drawString(t, 200, y);
  }

  function draw(): void {
    if (!G) return;
    G.clear().setFontAlign(0, 0).setColor(3).setFontMonofonto23();
    G.drawString('CRT THEME EDITOR', 200, 24);
    G.setColor(2).drawLine(24, 42, 376, 42);
    G.setFontMonofonto18();
    if (!ok) {
      G.setColor(3).drawString('THIS FIRMWARE CANNOT', 200, 110);
      G.drawString('CHANGE THE SCAN LINE', 200, 134);
      G.setColor(2).drawString('PRESS LEFT WHEEL TO EXIT', 200, 200);
      return;
    }
    line(0, 66, 'STYLE: ' + STYLES[style]);
    line(1, 94, 'GLOW ON BLACK: ' + (style ? GLOWS[glow] : '-'));
    line(2, 122, 'SAVE AND EXIT');
    line(3, 150, 'EXIT WITHOUT SAVING');
    G.setColor(2).setFontMonofonto16();
    G.drawString(note || 'LEFT WHEEL: MOVE   TOP WHEEL: CHANGE', 200, 180);
    // Four blocks, black to bright, for watching the line cross each shade
    for (let i = 0; i < 4; i++) {
      G.setColor(i).fillRect(32 + i * 85, 198, 112 + i * 85, 252);
      G.setColor(2).drawRect(32 + i * 85, 198, 112 + i * 85, 252);
    }
    G.setColor(2).drawString('WATCH THE LINE CROSS THE BLOCKS', 200, 270);
  }

  function unhook(): void {
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    if (exitTimeout) clearTimeout(exitTimeout);
    exitTimeout = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    G = undefined;
    g.clear();
  }

  function exit(): void {
    exitTimeout = undefined;
    if (Pip.remove) Pip.remove();
    delete Pip.remove;
    if (typeof submenuApps === 'function') {
      showMainMenu();
      submenuApps();
    } else E.reboot();
  }

  function change(dir: number): void {
    if (row === 0) style = (style + dir + 4) % 4;
    else if (row === 1 && style) glow = (glow + dir + 3) % 3;
    else return;
    note = '';
    apply();
    draw();
  }

  // Left wheel: positive = up, 0 = press.
  function onKnob1(dir: KnobDirection): void {
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;
    if (!ok) {
      if (!dir && !exitTimeout) exitTimeout = setTimeout(exit, 10);
      return;
    }
    if (dir) {
      Pip.knob1Click(dir);
      row = (row - dir + 4) % 4;
      draw();
    } else if (row < 2) change(1);
    else if (!exitTimeout) {
      if (row === 2) {
        if (!store()) {
          note = 'COULD NOT SAVE (NO SD CARD?)';
          draw();
          return;
        }
      } else revert();
      exitTimeout = setTimeout(exit, 10);
    }
  }

  // Top wheel: positive = right.
  function onKnob2(dir: KnobDirection): void {
    if (!dir || !ok || row > 1) return;
    Pip.knob2Click(dir);
    change(dir > 0 ? 1 : -1);
  }

  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  Pip.remove = unhook;
  load();
  g.clear();
  apply();
  draw();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);
  // The line is drawn each time the screen is sent, so keep sending it
  flipInterval = setInterval(() => {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) unhook();
    else if (G) G.flip();
  }, 50);
})();
