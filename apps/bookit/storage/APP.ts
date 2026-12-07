// =============================================================================
//  Name: Book-It
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Book-It-3000a
//  Pip-Boy 3000 Mk V port of the Book-It 3000a holotape.
// =============================================================================

(function (): void {
  // Close the INV > APPS page that launched us (same as the official apps).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  const fs = require('fs');

  // 400x300 2bpp off-screen buffer covering the visible part of the display.
  // It lives in CCM RAM above the 32KB audio ring buffer (same technique as
  // the official Custom Image app), so it costs no JS heap. Colors 0-3 map to
  // the current Pip-Boy theme palette, just like the 3000a's color indices.
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  G!.flip = () => Pip.blitImage(G, 40, 11);

  // Keep the Pip-Boy awake while reading; restored on exit.
  const idle = settings.idleTimeout;
  settings.idleTimeout = 0;
  if (Pip.idleTimer) clearTimeout(Pip.idleTimer);
  Pip.idleTimer = undefined;

  // state: 0 = browser, 1 = reader
  // items: browser rows, first char is the type:
  //   '<' back/exit, '/' folder, '.' text file (name follows the type char)
  const ROWS = 8; // list rows visible in the library
  const ROW_H = 22; // list row spacing

  let state = 0,
    folder = '',
    items: string[] | undefined = [],
    idx = 0,
    top = 0,
    file = '',
    size = 0, // size of the open book, to spot a changed file
    page = 0, // current page, from 0
    pages = 0, // page starts recorded in the book's .idx file
    off = 0, // byte where the current page starts
    lines: string[] | undefined = [],
    eof = false,
    sub = '',
    lastKnob = 0,
    flipInterval: number | undefined;

  function join(a: string, b: string): string {
    return a ? a + '/' + b : b;
  }

  function isDir(p: string): boolean {
    try {
      const s = fs.statSync(p);
      if (s) return !!s.dir;
    } catch (e) {}
    try {
      fs.readdir(p);
      return true;
    } catch (e) {
      return false;
    }
  }

  function readDir(p: string): string[] {
    for (let i = 0; i < 2; i++) {
      try {
        return fs
          .readdir(p)
          .filter((n) => n !== '.' && n !== '..')
          .sort();
      } catch (e) {
        E.defrag();
      }
    }
    return [];
  }

  // Shorten text with "..." until it fits the given pixel width
  function fit(s: string, w: number): string {
    if (G!.stringWidth(s) <= w) return s;
    while (s.length && G!.stringWidth(s + '...') > w) s = s.slice(0, -1);
    return s + '...';
  }

  // Pick a random subtitle without keeping the whole list in memory
  function pickSub(): void {
    try {
      const s = JSON.parse(
        fs.readFileSync('USER/BOOK_IT/subs.json'),
      ) as string[];
      sub = s[Math.floor(Math.random() * s.length)];
    } catch (e) {
      sub = 'Knowledge is power!';
    }
  }

  function loadBrowser(): void {
    const dir = folder ? 'TXT/' + folder : 'TXT';
    const dirs: string[] = [];
    const txts: string[] = [];
    readDir('/' + dir).forEach((n) => {
      if (n.length > 4 && n.slice(-4).toLowerCase() === '.txt') txts.push(n);
      else if (isDir('/' + dir + '/' + n)) dirs.push(n);
    });
    items = [folder ? '<BACK' : '<EXIT'];
    dirs.forEach((n) => items!.push('/' + n));
    txts.forEach((n) => items!.push('.' + n));
    idx = E.clip(idx, 0, items!.length - 1);
    top = E.clip(top, Math.max(0, idx - ROWS + 1), idx);
  }

  // Move a file's read position to byte n
  function seekTo(f: EspruinoFile, n: number): void {
    if (f.seek) return f.seek(n);
    while (n > 0) {
      const c = f.read(Math.min(n, 1024));
      if (!c) break;
      n -= c.length;
    }
  }

  // Where each page starts is kept in a small binary file next to the book
  // (BOOK.txt.idx, 4 bytes per page), not in RAM, so memory use doesn't grow
  // with the length of the book.
  function idxRead(p: number): number {
    try {
      const f = E.openFile('TXT/' + file + '.idx', 'r');
      seekTo(f, p * 4);
      const b = E.toString(f.read(4)!)!;
      f.close();
      return (
        b.charCodeAt(0) |
        (b.charCodeAt(1) << 8) |
        (b.charCodeAt(2) << 16) |
        (b.charCodeAt(3) << 24)
      );
    } catch (e) {
      return 0;
    }
  }

  function idxAdd(o: number): void {
    try {
      const f = E.openFile('TXT/' + file + '.idx', 'a');
      f.write(
        String.fromCharCode(o & 255, (o >> 8) & 255, (o >> 16) & 255, o >>> 24),
      );
      f.close();
      pages++;
    } catch (e) {}
  }

  function fileSize(p: string): number {
    try {
      const st = fs.statSync(p);
      return st ? st.size : -1;
    } catch (e) {
      return -1;
    }
  }

  // BOOK.txt.sav holds the current page and the book's size. If the book has
  // changed (or the .sav is gone) the page index is started again from page 1.
  function loadSave(): void {
    let j: BookItSaveFile | undefined;
    page = pages = 0;
    size = fileSize('TXT/' + file);
    try {
      j = JSON.parse(fs.readFileSync('TXT/' + file + '.sav')) as BookItSaveFile;
    } catch (e) {}
    if (j && j.s === size) pages = fileSize('TXT/' + file + '.idx') >> 2;
    if (pages > 0) page = E.clip(j!.p | 0, 0, pages - 1);
    else {
      pages = 0;
      try {
        fs.unlink('TXT/' + file + '.idx');
      } catch (e) {}
      idxAdd(0);
    }
  }

  function writeSave(): void {
    try {
      fs.writeFileSync(
        'TXT/' + file + '.sav',
        '{"p":' + page + ',"s":' + size + '}',
      );
    } catch (e) {}
  }

  function fetchPage(p: number): void {
    off = idxRead(p);
    let f: EspruinoFile;
    try {
      f = E.openFile('TXT/' + file, 'r');
    } catch (e) {
      return;
    }
    seekTo(f, off);
    const d = f.read(1500);
    f.close();

    // Swap CR/tab for spaces (same length, so byte offsets stay correct)
    const text = d ? E.toString(d)!.replace(/[\r\t]/g, ' ') : '';
    const w = G!.setFontMonofonto16().wrapString(text, 360);
    lines = w.slice(0, 13);
    eof = w.length <= 13;

    // Remember where the next page starts. Step over the break between
    // lines before matching each one, so a blank line (which matches
    // anywhere) still moves past its newline and isn't shown again at the
    // top of the next page.
    if (!eof && pages === p + 1) {
      let c = 0;
      lines!.forEach((l, k) => {
        if (k) {
          while (text[c] === ' ') c++;
          if (text[c] === '\n') c++;
        }
        const i = text.indexOf(l, c);
        c = i < 0 ? c + l.length : i + l.length;
      });
      while (text[c] === ' ') c++;
      if (text[c] === '\n') c++;
      idxAdd(off + c);
    }
  }

  function drawBrowser(): void {
    'ram';
    G!.clear();
    G!
      .setColor(3)
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString('BOOK-IT', 200, 28);

    G!.setColor(2).setFontMonofonto16();
    const s = G!.wrapString(sub, 380);
    if (s.length > 1) G!.drawString(s[0], 200, 57).drawString(s[1], 200, 73);
    else G!.drawString(s[0], 200, 65);

    G!.drawRect(12, 85, 387, 272).drawRect(13, 86, 386, 271);

    G!.setColor(3).setFontAlign(-1, -1);
    const end = Math.min(top + ROWS, items!.length);
    for (let i = top; i < end; i++) {
      const it = items![i];
      const c = it[0];
      const y = 95 + (i - top) * ROW_H;
      const label = fit(
        c === '<'
          ? '< ' + it.slice(1)
          : c === '/'
            ? '/' + it.slice(1) + '/'
            : it.slice(1, -4),
        356,
      );
      G!.drawString(label, 20, y);
      if (i === idx) {
        const w = G!.stringWidth(label);
        G!
          .drawRect(17, y - 2, 23 + w, y + 19)
          .drawRect(16, y - 3, 24 + w, y + 20);
      }
    }

    if (items!.length === 1) {
      G!
        .setFontMonofonto18()
        .setFontAlign(0, 0)
        .drawString(
          'Place a .txt file in the\nTXT folder, or a sub-folder\nwith files to start reading!',
          200,
          180,
        );
    }
    G!.flip();
  }

  function drawReader(): void {
    'ram';
    G!.clear();
    G!.setColor(3).setFontMonofonto16().setFontAlign(0, -1);
    let n = file.slice(file.lastIndexOf('/') + 1);
    const d = n.lastIndexOf('.');
    if (d > 0) n = n.slice(0, d);
    G!.drawString(fit(n, 312), 200, 8);

    G!.drawRect(12, 27, 387, 271).drawRect(13, 28, 386, 270);

    G!.setFontAlign(-1, -1);
    for (let i = 0; i < lines!.length; i++)
      G!.drawString(lines![i], 20, 32 + i * 18);

    G!
      .setColor(2)
      .setFontAlign(0, 0)
      .drawString('Page ' + (page + 1), 200, 282);
    G!.flip();
  }

  function move(dir: number): void {
    idx = E.clip(idx + dir, 0, items!.length - 1);
    if (idx < top) top = idx;
    if (idx >= top + ROWS) top = idx - ROWS + 1;
    drawBrowser();
  }

  function select(): number | void {
    const it = items![idx];
    const c = it[0];
    if (c === '<') {
      // Defer so this knob press isn't also handled by the APPS menu
      if (!folder) return setTimeout(exit, 10);
      folder = folder.slice(0, Math.max(0, folder.lastIndexOf('/')));
    } else if (c === '/') {
      folder = join(folder, it.slice(1));
    } else {
      file = join(folder, it.slice(1));
      loadSave();
      fetchPage(page);
      state = 1;
      return drawReader();
    }
    idx = top = 0;
    loadBrowser();
    drawBrowser();
  }

  // Left knob (Mk V: positive = up, 0 = press)
  function onKnob1(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;
    if (Pip.knob1Click) Pip.knob1Click(dir);

    if (state) {
      if (dir) {
        // Up = brighter, down = dimmer
        Pip.brightness = E.clip(Pip.brightness + dir, 1, 20);
        Pip.updateBrightness();
      } else {
        state = 0;
        pickSub();
        drawBrowser();
      }
    } else if (dir) move(-dir);
    else select();
  }

  // Top knob (positive = next / down the list)
  function onKnob2(dir: KnobDirection): void {
    'ram';
    if (!dir) return;
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;

    if (!state) {
      if (Pip.knob2Click) Pip.knob2Click(dir);
      return move(dir);
    }
    const p = page;
    if (dir > 0 && !eof && page + 1 < pages) page++;
    else if (dir < 0 && page > 0) page--;
    if (page !== p) {
      if (Pip.knob2Click) Pip.knob2Click(dir);
      fetchPage(page);
      writeSave();
      drawReader();
    }
  }

  // Torch button cycles brightness, like the other Mk V apps
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // The power button watch (see onPower)
  let powerWatch: number | undefined;

  // Unhooks the app. Called by the OS when the mode dial is turned, by exit(),
  // by onPower() just before the power button restarts the Pip-Boy, and by the
  // screen timer if the Pip-Boy goes to sleep. Safe to run more than once.
  function unhook(): void {
    if (powerWatch) clearWatch(powerWatch);
    powerWatch = undefined;
    if (flipInterval) clearInterval(flipInterval);
    flipInterval = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    settings.idleTimeout = idle;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    G = items = lines = undefined;
    g.clear();
  }
  Pip.remove = unhook;

  // One press of the power button restarts the Pip-Boy, the same as the
  // official apps. The app is unhooked first so the settings it changed
  // (sleep timeout, brightness) are put back before the restart.
  function onPower(): void {
    unhook();
    E.reboot();
  }
  powerWatch = setWatch(onPower, BTN_POWER, {
    debounce: 50,
    edge: 'rising',
    repeat: true,
  });

  function exit(): void {
    Pip.remove!();
    delete Pip.remove;
    if (typeof submenuApps === 'function') {
      showMainMenu();
      submenuApps();
    } else E.reboot();
  }

  if (Pip.audioStop) Pip.audioStop();
  g.clear();
  if (!isDir('/TXT')) {
    try {
      fs.mkdir('TXT');
    } catch (e) {}
  }
  pickSub();
  loadBrowser();
  drawBrowser();

  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);

  // Re-blit regularly so the screen keeps the Pip-Boy scanline effect. If the
  // Pip-Boy goes to sleep, the app is unhooked here (the power button restarts
  // the Pip-Boy instead: see onPower).
  flipInterval = setInterval(() => {
    if (Pip.sleeping) unhook();
    else G!.flip();
  }, 50);
})();
