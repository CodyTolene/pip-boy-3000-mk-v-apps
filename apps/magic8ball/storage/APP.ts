// =============================================================================
//  Name: Magic 8 Ball+
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://www.github.com/Theeohn/Magic-8-Ball-3000a
//  Pip-Boy 3000 Mk V port of the Magic 8 Ball+ 3000a holotape.
// =============================================================================

(function (): void {
  // Close the INV > APPS page that launched us (same as the official apps).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  // 400x300 2bpp off-screen buffer covering the visible part of the display.
  // It lives in CCM RAM above the 32KB audio ring buffer (same technique as
  // the official Custom Image app), so it costs no JS heap. Colors 0-3 map to
  // the current Pip-Boy theme palette (0 = black, 3 = brightest).
  let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  // The title image is 400x320, the full height of the display: its middle
  // 300 rows go in G, and the 11 rows above G and the 9 rows below it are
  // kept in two small strips that are shown along with G while the title
  // screen is up.
  let edge: [Graphics, Graphics] | undefined;
  G!.flip = () => {
    Pip.blitImage(G, 40, 11);
    if (edge) {
      Pip.blitImage(edge[0], 40, 0);
      Pip.blitImage(edge[1], 40, 311);
    }
  };

  // Everything is drawn at least 8px inside the buffer, clear of the rounded
  // screen bezel. The answer lists are held in `let` so Pip.remove can release
  // them.
  let C: Magic8BallTables | undefined = {
    // Shared and Classic Answers
    ANSWERS: [
      'Yes',
      'YES',
      'It is certain',
      'It is decidedly so',
      'Without a doubt',
      'Yes, definitely',
      'You may rely on it',
      'As I see it, yes',
      'Most likely',
      'Outlook good',
      'Signs point to yes',
      'For sure',
      'Absolutely',
      '100% yes',
      'Reply hazy, try again',
      'Ask again later',
      'Better not tell you now',
      'Cannot predict now',
      'Maybe',
      'Possibly',
      'Concentrate and ask again',
      "Don't count on it",
      'No',
      'NO',
      "Don't",
      'Doubtful',
      'You should reconsider',
      'Very doubtful',
      'My reply is no',
      'My sources say no',
      'Outlook not so good',
      'Absolutely not',
    ],

    // Plus Exclusive Secrets
    SECRETS: [
      'You sure ask a lot of questions',
      "Well, it's possible",
      'Be more realistic',
      'Come again, this time in my ear?',
      'Get good',
      'Maybe?',
      'Tooootally',
      'Very improbable',
      '404: Answer not found',
      'Well yes, but actually no',
      'Well no, but actually yes',
    ],

    // Delay before each of the shuffle's clicks, in ms
    GAPS: [60, 70, 90, 120, 160, 210, 270],
  };

  let mode = 0, // 0 = Title, 1 = Classic, 2 = Plus
    titleSelection = 0, // 0 = Classic, 1 = Plus
    step = 0,
    timer: number | undefined,
    idx = 0,
    cache: string[][] | undefined = [],
    askCount = 0,
    lastKnob = 0,
    flipInterval: number | undefined;

  function rnd(n: number): number {
    return Math.floor(Math.random() * n);
  }

  function click(name: PipBuiltinAudioName): void {
    Pip.audioStartVar(Pip.audioBuiltin(name));
  }

  // Reads the next n bytes of an open file into an ArrayBuffer
  function readInto(f: EspruinoFile, buf: ArrayBuffer, n: number): void {
    const a = new Uint8Array(buf);
    let o = 0,
      b: string | Uint8Array | undefined;
    while (o < n && (b = f.read(Math.min(2048, n - o)))) {
      a.set(b, o);
      o += b.length;
    }
  }

  // 400x320 2bpp title image: the strip above G, G itself, the strip below
  function drawTitleBg(): void {
    const f = E.openFile('USER/MAGIC_8_BALL/title.bin', 'r');
    edge = [
      Graphics.createArrayBuffer(400, 11, 2, { msb: true }),
      Graphics.createArrayBuffer(400, 9, 2, { msb: true }),
    ];
    readInto(f, edge[0].buffer, 1100);
    readInto(f, G!.buffer, 30000);
    readInto(f, edge[1].buffer, 900);
    f.close();
  }

  // Blanks the strips above and below G and lets them go
  function edgesOff(): void {
    if (!edge) return;
    edge[0].clear();
    edge[1].clear();
    Pip.blitImage(edge[0], 40, 0);
    Pip.blitImage(edge[1], 40, 311);
    edge = undefined;
  }

  // Classic / Plus boxes over the title image; the selected one is filled
  function drawTitle(): void {
    'ram';
    for (let i = 0; i < 2; i++) {
      const y = 197 + i * 49;
      const on = titleSelection === i;
      G!.setColor(on ? 3 : 0).fillRect(206, y, 326, y + 40);
      G!.setColor(on ? 3 : 2).drawRect(206, y, 326, y + 40);
      G!
        .setColor(on ? 0 : 3)
        .setFontMonofonto23()
        .setFontAlign(0, 0)
        .drawString(i ? 'Plus' : 'Classic', 266, y + 20);
    }
    G!.flip();
  }

  function getLines(i: number): string[] {
    if (cache![i]) return cache![i];
    const text =
      mode === 2 && i >= C!.ANSWERS.length
        ? C!.SECRETS[i - C!.ANSWERS.length]
        : C!.ANSWERS[i];
    cache![i] = G!.setFontMonofonto28().wrapString(text, 154);
    return cache![i];
  }

  // The ball, shifted by jx/jy while shuffling. i < 0 draws it with no answer.
  function drawBall(jx: number, jy: number, i: number): void {
    'ram';
    G!.clear();
    G!.setColor(2).fillCircle(200 + jx, 150 + jy, 128);
    G!.setColor(3).drawCircle(200 + jx, 150 + jy, 128);
    G!.setColor(0).fillCircle(200 + jx, 150 + jy, 96);
    G!.setColor(3).drawCircle(200 + jx, 150 + jy, 96);

    if (i >= 0) {
      const lines = getLines(i);
      const y0 = 150 + jy - (lines.length - 1) * 16;
      G!.setColor(3).setFontMonofonto28().setFontAlign(0, 0);
      for (let k = 0; k < lines.length; k++)
        G!.drawString(lines[k], 200 + jx, y0 + k * 32);
    }

    G!
      .setColor(3)
      .setFontMonofonto18()
      .setFontAlign(-1, -1)
      .drawString('Magic', 20, 18)
      .drawString(mode === 1 ? '8 Ball' : '8 Ball+', 20, 39);
    G!
      .setColor(2)
      .setFontMonofonto16()
      .setFontAlign(1, -1)
      .drawString('by Theeohn', 380, 18)
      .setFontAlign(1, 1)
      .drawString('Use a wheel!', 378, 283);
    G!.flip();
  }

  function finish(): void {
    if (mode === 2) {
      askCount++;
      idx =
        askCount % 12 === 0
          ? C!.ANSWERS.length + rnd(C!.SECRETS.length)
          : rnd(C!.ANSWERS.length);
    } else idx = rnd(20); // First 20 are classic answers
    drawBall(0, 0, idx);
  }

  function clickStep(): void {
    'ram';
    timer = undefined; // this timeout has fired
    click('CLICK');
    drawBall(rnd(9) - 4, rnd(9) - 4, -1);
    step++;
    if (step < 8) timer = setTimeout(clickStep, C!.GAPS[step - 1]);
    else finish();
  }

  function shuffle(): void {
    if (timer) clearTimeout(timer);
    timer = undefined;
    step = 0;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    clickStep();
  }

  // Left knob (Mk V: positive = up, 0 = press)
  function onKnob1(dir: KnobDirection): void {
    'ram';
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;

    if (mode) return shuffle();
    if (dir) {
      Pip.knob1Click(dir);
      titleSelection = titleSelection ? 0 : 1;
      drawTitle();
    } else {
      click('OK');
      edgesOff();
      mode = titleSelection + 1;
      idx = mode === 1 ? rnd(20) : rnd(C!.ANSWERS.length);
      drawBall(0, 0, idx);
    }
  }

  // Top knob (positive = right)
  function onKnob2(dir: KnobDirection): void {
    if (!dir) return;
    const t = getTime();
    if (t - lastKnob < 0.03) return;
    lastKnob = t;

    if (mode) return shuffle();
    Pip.knob2Click(dir);
    titleSelection = titleSelection ? 0 : 1;
    drawTitle();
  }

  // Torch button cycles brightness, like the other Mk V apps
  function onTorch(): void {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // The power button watch (see onPower)
  let powerWatch: number | undefined;

  // Unhooks the app. Called by the OS when the mode dial is turned, by
  // onPower() just before the power button restarts the Pip-Boy, and by the
  // screen timer if the Pip-Boy goes to sleep. Safe to run more than once.
  function unhook(): void {
    if (powerWatch) clearWatch(powerWatch);
    powerWatch = undefined;
    if (flipInterval) clearInterval(flipInterval);
    if (timer) clearTimeout(timer);
    flipInterval = timer = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    Pip.audioStop();
    G = C = cache = edge = undefined;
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

  Pip.audioStop();
  g.clear();
  E.defrag();
  drawTitleBg();
  drawTitle();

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
