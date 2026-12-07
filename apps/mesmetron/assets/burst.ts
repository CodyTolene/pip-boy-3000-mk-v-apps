// @ts-nocheck Legacy JavaScript source; remove this line to type-check it.
// =============================================================================
//  Name: Mesmetron, "burst" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// Mirrored spokes from the centre, pulsing in and out.
// Variants speed up the spin and the pulse.
(function (M) {
  const G = M.G,
    R = M.rnd;
  const N = 12,
    CX = 200,
    CY = 160;
  const ang = new Float32Array(N),
    spd = new Float32Array(N),
    px = new Float32Array(N),
    py = new Float32Array(N);
  let variant = 0,
    tick = 0;

  function spokes(x, y) {
    'ram';
    const dx = x - CX,
      dy = y - CY;
    G.drawLine(CX, CY, CX + dx, CY + dy)
      .drawLine(CX, CY, CX - dx, CY + dy)
      .drawLine(CX, CY, CX + dx, CY - dy)
      .drawLine(CX, CY, CX - dx, CY - dy);
  }

  M.mod = {
    init: function (v) {
      variant = v;
      tick = 0;
      for (let i = 0; i < N; i++) {
        ang[i] = R(628) / 100;
        spd[i] = ((R(20) + 10) / 1000) * (i % 2 ? 1 : -1);
      }
    },
    draw: function () {
      'ram';
      let i;
      if (tick) {
        G.setColor(0);
        for (i = 0; i < N; i++) spokes(px[i] | 0, py[i] | 0);
      }
      const r = 42 + 167 * Math.abs(Math.sin(tick / (40 - variant * 6)));
      for (i = 0; i < N; i++) {
        ang[i] += spd[i] * (1 + variant * 0.7);
        px[i] = CX + r * Math.cos(ang[i] * (1 + (i % 3) * 0.2));
        py[i] = CY + r * Math.sin(ang[i] * (1 + (i % 2) * 0.3));
      }
      G.setColor(3);
      for (i = 0; i < N; i++) spokes(px[i] | 0, py[i] | 0);
      tick++;
    },
  };
})(Pip.MSM);
