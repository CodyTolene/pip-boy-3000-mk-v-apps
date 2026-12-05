// =============================================================================
//  Name: Magic 8 Ball+
//  Author: Theeohn Megistus
//  License: AGPL-3.0-or-later
//  Repository: https://www.github.com/Theeohn/Magic-8-Ball-3000a
//  Pip-Boy 3000 Mk V port of the Magic 8 Ball+ 3000a holotape.
// =============================================================================

(function () {
  // Close the INV > APPS page that launched us (same as the official apps).
  if (Pip.removeSubmenu) Pip.removeSubmenu();
  delete Pip.removeSubmenu;
  if (Pip.remove) Pip.remove();
  delete Pip.remove;

  // 400x300 2bpp off-screen buffer covering the visible part of the display.
  // It lives in CCM RAM above the 32KB audio ring buffer (same technique as
  // the official Custom Image app), so it costs no JS heap. Colors 0-3 map to
  // the current Pip-Boy theme palette (0 = black, 3 = brightest).
  let G = Graphics.createArrayBuffer(400, 300, 2, {
    msb: true,
    buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
  });
  G.flip = () => Pip.blitImage(G, 40, 11);

  // Everything is drawn at least 8px inside the buffer, clear of the rounded
  // screen bezel. The answer lists are held in `let` so Pip.remove can release
  // them.
  let C = {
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
    timer,
    idx = 0,
    cache = [],
    askCount = 0,
    lastKnob = 0,
    flipInterval;

  function rnd(n) {
    return Math.floor(Math.random() * n);
  }

  function click(name) {
    Pip.audioStartVar(Pip.audioBuiltin(name));
  }

  // 400x300 2bpp title image streamed straight into the screen buffer
  function drawTitleBg() {
    const f = E.openFile('USER/MAGIC_8_BALL/title.bin', 'r');
    const a = new Uint8Array(G.buffer);
    let o = 0;
    let b = f.read(2048);
    while (b) {
      a.set(b, o);
      o += b.length;
      b = f.read(2048);
    }
    f.close();
  }

  // Classic / Plus boxes over the title image; the selected one is filled
  function drawTitle() {
    'ram';
    for (let i = 0; i < 2; i++) {
      const y = 196 + i * 49;
      const on = titleSelection === i;
      G.setColor(on ? 3 : 0).fillRect(240, y, 360, y + 40);
      G.setColor(on ? 3 : 2).drawRect(240, y, 360, y + 40);
      G.setColor(on ? 0 : 3)
        .setFontMonofonto23()
        .setFontAlign(0, 0)
        .drawString(i ? 'Plus' : 'Classic', 300, y + 20);
    }
    G.flip();
  }

  function getLines(i) {
    if (cache[i]) return cache[i];
    const text =
      mode === 2 && i >= C.ANSWERS.length
        ? C.SECRETS[i - C.ANSWERS.length]
        : C.ANSWERS[i];
    cache[i] = G.setFontMonofonto28().wrapString(text, 154);
    return cache[i];
  }

  // The ball, shifted by jx/jy while shuffling. i < 0 draws it with no answer.
  function drawBall(jx, jy, i) {
    'ram';
    G.clear();
    G.setColor(2).fillCircle(200 + jx, 150 + jy, 128);
    G.setColor(3).drawCircle(200 + jx, 150 + jy, 128);
    G.setColor(0).fillCircle(200 + jx, 150 + jy, 96);
    G.setColor(3).drawCircle(200 + jx, 150 + jy, 96);

    if (i >= 0) {
      const lines = getLines(i);
      const y0 = 150 + jy - (lines.length - 1) * 16;
      G.setColor(3).setFontMonofonto28().setFontAlign(0, 0);
      for (let k = 0; k < lines.length; k++)
        G.drawString(lines[k], 200 + jx, y0 + k * 32);
    }

    G.setColor(3)
      .setFontMonofonto18()
      .setFontAlign(-1, -1)
      .drawString('Magic', 20, 18)
      .drawString(mode === 1 ? '8 Ball' : '8 Ball+', 20, 39);
    G.setColor(2)
      .setFontMonofonto16()
      .setFontAlign(1, -1)
      .drawString('by Theeohn', 380, 18)
      .setFontAlign(1, 1)
      .drawString('Use a wheel!', 378, 283);
    G.flip();
  }

  function finish() {
    if (mode === 2) {
      askCount++;
      idx =
        askCount % 12 === 0
          ? C.ANSWERS.length + rnd(C.SECRETS.length)
          : rnd(C.ANSWERS.length);
    } else idx = rnd(20); // First 20 are classic answers
    drawBall(0, 0, idx);
  }

  function clickStep() {
    'ram';
    timer = undefined; // this timeout has fired
    click('CLICK');
    drawBall(rnd(9) - 4, rnd(9) - 4, -1);
    step++;
    if (step < 8) timer = setTimeout(clickStep, C.GAPS[step - 1]);
    else finish();
  }

  function shuffle() {
    if (timer) clearTimeout(timer);
    timer = undefined;
    step = 0;
    if (Pip.kickIdleTimer) Pip.kickIdleTimer();
    clickStep();
  }

  // Left knob (Mk V: positive = up, 0 = press)
  function onKnob1(dir) {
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
      mode = titleSelection + 1;
      idx = mode === 1 ? rnd(20) : rnd(C.ANSWERS.length);
      drawBall(0, 0, idx);
    }
  }

  // Top knob (positive = right)
  function onKnob2(dir) {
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
  function onTorch() {
    Pip.brightness = [1, 5, 10, 15, 20].find((v) => v > Pip.brightness) || 1;
    Pip.updateBrightness();
  }

  // Unhooks the app. Called by the OS when the mode dial is turned,
  // and by the screen timer below when the power button is pressed or the
  // Pip-Boy goes to sleep. Safe to run more than once.
  function unhook() {
    if (flipInterval) clearInterval(flipInterval);
    if (timer) clearTimeout(timer);
    flipInterval = timer = undefined;
    Pip.removeListener('knob1', onKnob1);
    Pip.removeListener('knob2', onKnob2);
    Pip.removeListener('torch', onTorch);
    Pip.audioStop();
    G = C = cache = undefined;
    g.clear();
  }
  Pip.remove = unhook;

  Pip.audioStop();
  g.clear();
  E.defrag();
  drawTitleBg();
  drawTitle();

  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);
  Pip.on('torch', onTorch);

  // Re-blit regularly so the screen keeps the Pip-Boy scanline effect. The
  // Mk V OS doesn't unhook apps when the screen goes off, so a press of the
  // power button (or the Pip-Boy going to sleep) unhooks the app here.
  flipInterval = setInterval(() => {
    if (Pip.sleeping || (global.BTN_POWER && BTN_POWER.read())) unhook();
    else G.flip();
  }, 50);
})();
