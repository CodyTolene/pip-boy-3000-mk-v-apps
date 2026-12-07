// =============================================================================
//  Name: Mesmetron, "matrix" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// Code rain. Each column starts on its own at random.
// Variants: fast, medium, slow.
(function (M: MesmetronApi): void {
  const G = M.G,
    R = M.rnd;
  const MCOLS = 48,
    MCHARS = 6,
    CHARSET =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=[]{}|;:,.<>?/~';
  const head = new Int16Array(MCOLS),
    spd = new Uint8Array(MCOLS),
    chars = new Uint8Array(MCOLS * MCHARS);
  let variant = 0,
    needsSetup = 1,
    cellW = 20,
    stepW = 10,
    cellH = 26,
    cols = MCOLS,
    rows = 12;
  const TRAIL = 8,
    MID = 4;

  function ch(c: number, r: number): string {
    'ram';
    return CHARSET.charAt(
      chars[c * MCHARS + (((r % MCHARS) + MCHARS) % MCHARS)],
    );
  }

  function reseed(c: number): void {
    'ram';
    for (let k = 0; k < MCHARS; k++) chars[c * MCHARS + k] = R(CHARSET.length);
  }

  function baseSpd(): number {
    return variant === 0 ? 10 : variant === 1 ? 7 : 5;
  }

  function setupCols(): void {
    const m = G.setFontMonofonto23().stringMetrics('A');
    cellH = m.height + 3;
    const base = Math.min(Math.ceil(400 / (m.width + 3)), 24);
    cols = Math.min(base * 2, MCOLS);
    cellW = 400 / base;
    stepW = cellW / 2;
    rows = Math.ceil(320 / cellH);
    const s = baseSpd();
    for (let c = 0; c < cols; c++) {
      if (!R(4)) {
        spd[c] = s;
        head[c] = R((rows + TRAIL) * 12);
        reseed(c);
      } else head[c] = -1;
    }
    needsSetup = 0;
  }

  M.mod = {
    init: function (v: number): void {
      variant = v;
      needsSetup = 1;
    },
    draw: function (): void {
      'ram';
      if (needsSetup) setupCols();
      const s = baseSpd();
      G.setFontMonofonto23().setFontAlign(-1, -1);
      for (let c = 0; c < cols; c++) {
        if (head[c] < 0) {
          if (R(30)) continue;
          spd[c] = s;
          head[c] = 0;
          reseed(c);
        }
        const x = (c * stepW) | 0,
          xr = Math.min(400, (x + cellW) | 0),
          hv = head[c],
          st = spd[c];
        // Erase the tail, then dim / mid / bright toward the head
        const er = ((hv - TRAIL * 12) / 12) | 0;
        if (er >= 0 && er < rows)
          G.setColor(0).fillRect(x, er * cellH, xr, er * cellH + cellH);
        const dr = ((hv - MID * 12) / 12) | 0;
        if (dr >= 0 && dr < rows)
          G.setColor(1).drawString(ch(c, dr), x, dr * cellH);
        const br = ((hv - st) / 12) | 0;
        if (hv >= st && br >= 0 && br < rows)
          G.setColor(2).drawString(ch(c, br), x, br * cellH);
        const hr = (hv / 12) | 0;
        if (hr < rows) G.setColor(3).drawString(ch(c, hr), x, hr * cellH);
        head[c] += st;
        if (hv - TRAIL * 12 > rows * 12) head[c] = -1;
      }
    },
  };
})((Pip as MesmetronPip).MSM!);
