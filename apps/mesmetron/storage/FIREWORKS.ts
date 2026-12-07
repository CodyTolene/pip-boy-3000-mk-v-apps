// =============================================================================
//  Name: Mesmetron, "fireworks" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// Mortar shells arc up from the bottom and burst into particles.
// Variants allow 3, 4 or 5 shells in the air at once.
(function (M: MesmetronApi): void {
  const G = M.G,
    R = M.rnd;
  const W = 400,
    H = 320,
    SHELLS = 5,
    PARTS = 50,
    GRAV = 0.3;
  // Shells and particles live in typed arrays (no objects to garbage collect)
  const sx = new Float32Array(SHELLS),
    sy = new Float32Array(SHELLS),
    svx = new Float32Array(SHELLS),
    svy = new Float32Array(SHELLS),
    sty = new Float32Array(SHELLS),
    son = new Uint8Array(SHELLS);
  const px = new Float32Array(PARTS),
    py = new Float32Array(PARTS),
    pvx = new Float32Array(PARTS),
    pvy = new Float32Array(PARTS),
    page = new Uint8Array(PARTS),
    plife = new Uint8Array(PARTS),
    ptype = new Uint8Array(PARTS),
    pon = new Uint8Array(PARTS);
  let activeMax = 3,
    spawnTimer = 0;

  function spawnShell(): void {
    'ram';
    for (let i = 0; i < activeMax; i++) {
      if (son[i]) continue;
      sx[i] = 117 + R(167);
      sy[i] = H;
      // Peaks between 38px from the top and halfway down
      const ty = 38 + R(122),
        dy = H - ty;
      svy[i] = -Math.sqrt(2 * GRAV * dy);
      // Lean no more than 25 degrees either way
      const md = (dy * 932) / 1000,
        lo = Math.max(33, sx[i] - md),
        hi = Math.min(367, sx[i] + md),
        tx = lo + R(hi - lo + 1);
      svx[i] = (tx - sx[i]) / (-svy[i] / GRAV);
      sty[i] = ty;
      son[i] = 1;
      return;
    }
  }

  function explode(x: number, y: number): void {
    'ram';
    let n = 10 + R(6);
    // Types 0-5; type 5 (streamers) is twice as likely
    const roll = R(7),
      type = roll === 6 ? 5 : roll,
      base = type === 5 ? 2.5 : 1.5;
    for (let i = 0; i < PARTS && n > 0; i++) {
      if (pon[i]) continue;
      const a = R(360) * 0.017453292519943295,
        s = base + R(30) / 10;
      pon[i] = 1;
      px[i] = x;
      py[i] = y;
      pvx[i] = Math.cos(a) * s;
      pvy[i] = Math.sin(a) * s;
      page[i] = 0;
      plife[i] = 15 + R(20);
      ptype[i] = type;
      n--;
    }
  }

  M.mod = {
    init: function (v: number): void {
      activeMax = 3 + v;
      son.fill(0);
      pon.fill(0);
      spawnTimer = R(10);
    },
    draw: function (): void {
      'ram';
      let i: number, ox: number, oy: number;
      G.clear();
      if (spawnTimer > 0) spawnTimer--;
      else {
        spawnShell();
        spawnTimer = 4 + R(12);
      }
      // Rising shells, 2px trails
      G.setColor(3);
      for (i = 0; i < activeMax; i++) {
        if (!son[i]) continue;
        ox = sx[i];
        oy = sy[i];
        sx[i] += svx[i];
        svy[i] += GRAV;
        sy[i] += svy[i];
        G.drawLine(ox, oy, sx[i], sy[i]).drawLine(ox + 1, oy, sx[i] + 1, sy[i]);
        if (svy[i] >= 0 || sy[i] <= sty[i]) {
          son[i] = 0;
          explode(sx[i], sy[i]);
        }
      }
      // Particles
      for (i = 0; i < PARTS; i++) {
        if (!pon[i]) continue;
        ox = px[i];
        oy = py[i];
        px[i] += pvx[i];
        pvy[i] += GRAV * 0.4;
        py[i] += pvy[i];
        if (++page[i] >= plife[i]) {
          pon[i] = 0;
          continue;
        }
        const t = ptype[i];
        let c: number;
        if (t < 3)
          c = t + 1; // solid dim / mid / bright
        else if (t === 3)
          c = plife[i] - page[i] < 8 && !R(2) ? 0 : 3; // strobes as it dies
        else {
          const f = page[i] / plife[i]; // fades bright > mid > dim
          c = f < 0.33 ? 3 : f < 0.66 ? 2 : 1;
        }
        if (!c) continue;
        G.setColor(c);
        if (t === 5)
          G.drawLine(ox - pvx[i] * 1.5, oy - pvy[i] * 1.5, px[i], py[i]);
        else G.fillRect(px[i], py[i], px[i] + 1, py[i] + 1);
      }
    },
  };
})((Pip as MesmetronPip).MSM!);
