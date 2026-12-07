// =============================================================================
//  Name: Vault-Tec Timer, title screen
//  Authors: @Theeohn, @trekker87
//  License: AGPL-3.0-or-later
//  Repository: https://github.com/Theeohn/Vault-Tec-Timer-3000a
// =============================================================================

(function (V: VaultTecTimerApi): void {
  const G = V.G;
  const C = {
    OPTIONS: ['TIMER', 'STOPWATCH'],
    TARGETS: [
      'USER/VAULT_TEC_TIMER/timer.min.js',
      'USER/VAULT_TEC_TIMER/stopwatch.min.js',
    ],
    // Kept 8px inside the display so the screen bezel doesn't cover them
    BOX_Y1: 250,
    BOX_Y2: 288,
  };

  let selected = 0;
  let bxX1: number[], bxX2: number[];

  // 400x300 2bpp image streamed straight into the screen buffer
  function drawBackground(): void {
    const f = E.openFile('USER/VAULT_TEC_TIMER/title.bin', 'r');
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

  function drawTitleCard(): void {
    G.setColor(3)
      .setFontMonofonto36()
      .setFontAlign(0, 0)
      .drawString('VAULT-TEC TIMER', 200, 29);
    G.setColor(1)
      .setFontMonofonto16()
      .setFontAlign(1, 1)
      .drawString('A product of Vault 919', 390, 69);
  }

  // Computes the fixed x-bounds for the TIMER/STOPWATCH boxes
  function layoutSelector(): void {
    G.setFontMonofonto23();
    const pad = 16;
    const gap = 24;
    const w0 = G.stringWidth(C.OPTIONS[0]) + pad * 2;
    const w1 = G.stringWidth(C.OPTIONS[1]) + pad * 2;
    const x0 = 200 - (w0 + gap + w1) / 2;
    bxX1 = [x0, x0 + w0 + gap];
    bxX2 = [x0 + w0, x0 + w0 + gap + w1];
  }

  // Draws both selector boxes for the current `selected` state
  function drawSelector(): void {
    'ram';
    G.setFontMonofonto23();
    for (let i = 0; i < 2; i++) {
      G.setColor(1).fillRect(bxX1[i], C.BOX_Y1, bxX2[i], C.BOX_Y2);
      G.setColor(i === selected ? 3 : 0);
      for (let o = 1; o <= 3; o++)
        G.drawRect(bxX1[i] - o, C.BOX_Y1 - o, bxX2[i] + o, C.BOX_Y2 + o);
      G.setColor(3)
        .setFontAlign(0, 0)
        .drawString(
          C.OPTIONS[i],
          (bxX1[i] + bxX2[i]) / 2,
          (C.BOX_Y1 + C.BOX_Y2) / 2,
        );
    }
    G.flip();
  }

  function moveCursor(dir: number): void {
    const next = dir > 0 ? 1 : 0;
    if (next === selected) return;
    selected = next;
    drawSelector();
  }

  // Left knob (Mk V: positive = up, 0 = press)
  function onKnob1(dir: KnobDirection): void {
    if (dir) {
      Pip.knob1Click(dir);
      moveCursor(-dir);
    } else {
      V.ok();
      V.goTo(C.TARGETS[selected]);
    }
  }

  // Top knob (positive = right)
  function onKnob2(dir: KnobDirection): void {
    if (!dir) return;
    Pip.knob2Click(dir);
    moveCursor(dir);
  }

  Pip.audioStop();
  drawBackground();
  drawTitleCard();
  layoutSelector();
  drawSelector();
  Pip.on('knob1', onKnob1);
  Pip.on('knob2', onKnob2);

  V.screen = {
    remove: function (): void {
      Pip.removeListener('knob1', onKnob1);
      Pip.removeListener('knob2', onKnob2);
    },
  };
})((Pip as VaultTecTimerPip).VTT!);
